import {expect, test, type Page} from '@playwright/test';

type Options = {
    permission?: NotificationPermission | 'unsupported';
    subscribeFailure?: 'denied' | 'error';
    existing?: boolean;
    authenticated?: boolean;
    saveFailure?: boolean;
    removalFailure?: boolean;
};

async function openProfile(page: Page, options: Options = {}) {
    let enabled = options.existing ?? false;
    let savedBody: Record<string, unknown> | undefined;
    let removalFailure = options.removalFailure ?? false;
    let saveFailure = options.saveFailure ?? false;
    const endpoint = 'https://push.example.com/device';
    await page.addInitScript(
        ({options, endpoint}) => {
            if (!sessionStorage.getItem('mock-initialized')) {
                sessionStorage.setItem('mock-initialized', 'true');
                localStorage.setItem('visited', 'true');
                if (options.authenticated !== false)
                    localStorage.setItem('token', 'test-token');
                if (options.existing) {
                    localStorage.setItem('pushSubscriptionEndpoint', endpoint);
                    localStorage.setItem('mock-subscription', 'true');
                }
            }
            if (options.permission === 'unsupported') {
                Reflect.deleteProperty(window, 'Notification');
                return;
            }
            const notification = {permission: options.permission ?? 'default'};
            Object.defineProperty(window, 'Notification', {
                value: notification,
                configurable: true,
            });
            Object.defineProperty(window, 'PushManager', {
                value: class {},
                configurable: true,
            });
            const subscription = {
                endpoint,
                toJSON: () => ({
                    endpoint,
                    expirationTime: null,
                    keys: {p256dh: 'public', auth: 'secret'},
                }),
                unsubscribe: async () => {
                    localStorage.removeItem('mock-subscription');
                    return true;
                },
            };
            const registration = {
                pushManager: {
                    getSubscription: async () =>
                        localStorage.getItem('mock-subscription')
                            ? subscription
                            : null,
                    subscribe: async () => {
                        if (options.subscribeFailure === 'denied')
                            notification.permission = 'denied';
                        if (options.subscribeFailure)
                            throw new Error('Subscription failed');
                        notification.permission = 'granted';
                        localStorage.setItem('mock-subscription', 'true');
                        return subscription;
                    },
                },
            };
            Object.defineProperty(navigator, 'serviceWorker', {
                configurable: true,
                value: {
                    register: async () => registration,
                    getRegistration: async () => registration,
                    ready: Promise.resolve(registration),
                },
            });
        },
        {options, endpoint},
    );

    await page.route('**/v1/**', async (route) => {
        const path = new URL(route.request().url()).pathname;
        if (path === '/v1/login') {
            await route.fulfill({json: {token: 'test-token', user: {id: 1}}});
        } else if (path === '/v1/me') {
            await route.fulfill({
                json: {user: {id: 1, email: 'test@example.com'}},
            });
        } else if (path === '/v1/push/public-key') {
            await route.fulfill({json: {publicKey: 'BA'}});
        } else if (path === '/v1/push/status') {
            await route.fulfill({json: {enabled}});
        } else if (path === '/v1/push/subscribe') {
            savedBody = route.request().postDataJSON();
            enabled = true;
            if (saveFailure) {
                saveFailure = false;
                await route.abort();
            } else {
                await route.fulfill({json: {enabled: true}});
            }
        } else if (path === '/v1/push/unsubscribe') {
            if (removalFailure) {
                removalFailure = false;
                await route.fulfill({
                    status: 503,
                    json: {error: 'Unavailable'},
                });
            } else {
                enabled = false;
                await route.fulfill({json: {removed: true}});
            }
        } else {
            await route.fulfill({json: {}});
        }
    });
    await page.goto('/profile');
    return {getSavedBody: () => savedBody, isEnabled: () => enabled};
}

test('registers the device and captures its time zone', async ({page}) => {
    const state = await openProfile(page);
    await page.getByRole('button', {name: 'Activer les notifications'}).click();
    await expect(page.getByRole('status')).toHaveText(
        'Les notifications sont activées sur cet appareil.',
    );
    expect(state.getSavedBody()).toMatchObject({
        endpoint: 'https://push.example.com/device',
        timeZone: await page.evaluate(
            () => Intl.DateTimeFormat().resolvedOptions().timeZone,
        ),
    });
    await page.reload();
    await expect(page.getByRole('status')).toContainText(
        'Les notifications sont activées',
    );
});

test('explains denied and unsupported browser permissions', async ({page}) => {
    await openProfile(page, {subscribeFailure: 'denied'});
    await page.getByRole('button', {name: 'Activer les notifications'}).click();
    await expect(page.getByRole('status')).toContainText(
        'Les notifications sont bloquées.',
    );
});

test('explains unsupported browsers', async ({page}) => {
    await openProfile(page, {permission: 'unsupported'});
    await expect(page.getByRole('status')).toContainText(
        'ne sont pas prises en charge',
    );
    await expect(
        page.getByRole('button', {name: 'Activer les notifications'}),
    ).toHaveCount(0);
});

test('reports subscription failures and lets the user retry', async ({
    page,
}) => {
    await openProfile(page, {subscribeFailure: 'error'});
    await page.getByRole('button', {name: 'Activer les notifications'}).click();
    await expect(page.getByRole('status')).toContainText(
        "Impossible de préparer ou d'activer",
    );
    await page
        .getByRole('button', {name: 'Réessayer les notifications'})
        .click();
    await expect(
        page.getByRole('button', {name: 'Activer les notifications'}),
    ).toBeVisible();
});

test('keeps the user signed in if removal fails, then logs out on retry', async ({
    page,
}) => {
    const state = await openProfile(page, {
        existing: true,
        removalFailure: true,
    });
    await expect(page.getByRole('status')).toContainText(
        'Les notifications sont activées',
    );
    await page.getByRole('button', {name: 'Me déconnecter'}).click();
    await expect(page.getByRole('alert')).toContainText(
        'Déconnexion impossible',
    );
    expect(await page.evaluate(() => localStorage.getItem('token'))).toBe(
        'test-token',
    );
    expect(state.isEnabled()).toBe(true);
    await page.getByRole('button', {name: 'Me déconnecter'}).click();
    await expect
        .poll(() => page.evaluate(() => localStorage.getItem('token')))
        .toBeNull();
    expect(state.isEnabled()).toBe(false);
    expect(
        await page.evaluate(() => localStorage.getItem('mock-subscription')),
    ).toBeNull();
});

test('removes a subscription even if its registration response was lost', async ({
    page,
}) => {
    const state = await openProfile(page, {saveFailure: true});
    await page.getByRole('button', {name: 'Activer les notifications'}).click();
    await expect(page.getByRole('status')).toContainText(
        "Impossible de préparer ou d'activer",
    );
    expect(state.isEnabled()).toBe(true);
    await page.getByRole('button', {name: 'Me déconnecter'}).click();
    await expect
        .poll(() => page.evaluate(() => localStorage.getItem('token')))
        .toBeNull();
    expect(state.isEnabled()).toBe(false);
});

test('requires enabling again after logout and a new login', async ({page}) => {
    await openProfile(page);
    await page.getByRole('button', {name: 'Activer les notifications'}).click();
    await expect(page.getByRole('status')).toContainText(
        'Les notifications sont activées',
    );
    await page.getByRole('button', {name: 'Me déconnecter'}).click();
    await expect
        .poll(() => page.evaluate(() => localStorage.getItem('token')))
        .toBeNull();
    await page.goto('/login');
    await page.getByPlaceholder('Adresse e-mail').fill('test@example.com');
    await page
        .getByPlaceholder('Mot de passe', {exact: true})
        .fill('Password123!');
    await page.getByRole('button', {name: 'Se connecter', exact: true}).click();
    await expect
        .poll(() => page.evaluate(() => localStorage.getItem('token')))
        .toBe('test-token');
    await page.goto('/profile');
    await expect(
        page.getByRole('button', {name: 'Activer les notifications'}),
    ).toBeVisible();
});

test('does not offer notifications to signed-out users', async ({page}) => {
    await openProfile(page, {authenticated: false});
    await expect(
        page.getByRole('button', {name: 'Activer les notifications'}),
    ).toHaveCount(0);
});
