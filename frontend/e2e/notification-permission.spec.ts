import {expect, test, type Page} from '@playwright/test';

type Options = {
    permission?: NotificationPermission | 'unsupported';
    subscribeFailure?: 'denied' | 'error';
    existing?: boolean;
    authenticated?: boolean;
    saveFailure?: boolean;
    preferencesFailure?: boolean;
    subscribeSaveFailure?: boolean;
    removalFailure?: boolean;
};

async function openProfile(page: Page, options: Options = {}) {
    let enabled = options.existing ?? false;
    let savedBody: Record<string, unknown> | undefined;
    let saveFailure = options.saveFailure ?? false;
    let preferencesFailure = options.preferencesFailure ?? false;
    let subscribeSaveFailure = options.subscribeSaveFailure ?? false;
    let removalFailure = options.removalFailure ?? false;
    let preferences = {
        reminderMinutes: 495,
        weekdays: ['monday', 'wednesday', 'friday'],
        timeZone: 'Europe/Paris',
        resumeDate: null as string | null,
    };
    const endpoint = 'https://push.example.com/device';
    await page.addInitScript(
        ({options, endpoint}) => {
            localStorage.setItem('visited', 'true');
            if (
                options.authenticated !== false &&
                !sessionStorage.getItem('mock-initialized')
            )
                localStorage.setItem('token', 'test-token');
            if (
                options.existing &&
                !sessionStorage.getItem('mock-initialized')
            ) {
                localStorage.setItem('pushSubscriptionEndpoint', endpoint);
                localStorage.setItem('mock-subscription', 'true');
            }
            sessionStorage.setItem('mock-initialized', 'true');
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
        const method = route.request().method();
        if (path === '/v1/login') {
            savedBody = route.request().postDataJSON();
            await route.fulfill({json: {token: 'test-token', user: {id: 1}}});
        } else if (path === '/v1/me') {
            await route.fulfill({
                json: {
                    user: {email: 'test@example.com'},
                },
            });
        } else if (path === '/v1/push/public-key') {
            await route.fulfill({json: {publicKey: 'BA'}});
        } else if (path === '/v1/push/status') {
            await route.fulfill({json: {enabled}});
        } else if (path === '/v1/push/subscribe') {
            savedBody = route.request().postDataJSON();
            enabled = true;
            if (subscribeSaveFailure) {
                subscribeSaveFailure = false;
                await route.abort();
            } else {
                await route.fulfill({json: {enabled}});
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
        } else if (path === '/v1/reminder-preferences' && method === 'GET') {
            if (preferencesFailure) {
                preferencesFailure = false;
                await route.fulfill({
                    status: 503,
                    json: {error: 'Unavailable'},
                });
            } else {
                await route.fulfill({json: preferences});
            }
        } else if (path === '/v1/reminder-preferences' && method === 'PATCH') {
            savedBody = route.request().postDataJSON();
            if (saveFailure) {
                saveFailure = false;
                await route.fulfill({
                    status: 503,
                    json: {error: 'Unavailable'},
                });
            } else {
                preferences = {
                    ...preferences,
                    ...route.request().postDataJSON(),
                };
                await route.fulfill({json: preferences});
            }
        } else if (path === '/v1/reminder-preferences/snooze') {
            preferences.resumeDate = method === 'DELETE' ? null : '2099-01-01';
            await route.fulfill({json: {resumeDate: preferences.resumeDate}});
        } else {
            await route.fulfill({json: {}});
        }
    });
    await page.goto('/profile');
    return {
        getSavedBody: () => savedBody,
        isEnabled: () => enabled,
        getPreferences: () => preferences,
        setPreferences: (changes: Partial<typeof preferences>) => {
            preferences = {...preferences, ...changes};
        },
    };
}

async function openSettings(page: Page) {
    await page.getByRole('link', {name: /Notifications :/}).click();
    await expect(page).toHaveURL(/\/notifications$/);
}

test('enables and disables notifications on this device', async ({page}) => {
    const state = await openProfile(page);
    await expect(
        page.getByRole('link', {name: 'Notifications : off'}),
    ).toBeVisible();
    await openSettings(page);
    const toggle = page.getByRole('switch', {name: 'Notifications'});
    await expect(toggle).toBeEnabled();
    await toggle.click();
    await expect(toggle).toBeChecked();
    expect(state.getSavedBody()).toMatchObject({
        endpoint: 'https://push.example.com/device',
    });
    expect(state.getSavedBody()).not.toHaveProperty('timeZone');
    await expect(page.getByLabel('Heure')).toHaveValue('495');
    await toggle.click();
    await expect(toggle).not.toBeChecked();
    await expect(page.getByLabel('Heure')).toHaveCount(0);
    expect(state.isEnabled()).toBe(false);
    await page.getByRole('link', {name: 'Retour'}).click();
    await expect(page).toHaveURL(/\/profile$/);
});

test('loads and saves account preferences, including pause and resume', async ({
    page,
}) => {
    const state = await openProfile(page, {existing: true});
    await expect(
        page.getByRole('link', {name: 'Notifications : on'}),
    ).toBeVisible();
    await openSettings(page);
    await expect(page.getByLabel('Heure')).toHaveValue('495');
    await expect(page.getByRole('button', {name: 'Lundi'})).toHaveAttribute(
        'aria-pressed',
        'true',
    );
    await page.getByLabel('Heure').selectOption('1425');
    await expect.poll(() => state.getPreferences().reminderMinutes).toBe(1425);
    expect(state.getSavedBody()).toEqual({reminderMinutes: 1425});
    await page.getByRole('button', {name: 'Mardi'}).click();
    await expect
        .poll(() => state.getPreferences().weekdays)
        .toContain('tuesday');
    await page.getByLabel('Fuseau horaire').selectOption('America/New_York');
    await expect
        .poll(() => state.getPreferences().timeZone)
        .toBe('America/New_York');
    await page
        .getByLabel('Mettre les notifications en pause pendant')
        .fill('3');
    await page.getByRole('button', {name: 'Valider'}).click();
    await expect(page.getByText(/En pause pendant encore/)).toBeVisible();
    await page.getByRole('button', {name: 'Arrêter la pause'}).click();
    await expect(
        page.getByLabel('Mettre les notifications en pause pendant'),
    ).toBeVisible();
    await page.reload();
    await expect(page.getByLabel('Heure')).toHaveValue('1425');
    await expect(page.getByLabel('Fuseau horaire')).toHaveValue(
        'America/New_York',
    );
});

test('preserves preferences changed elsewhere when saving a different field', async ({
    page,
}) => {
    const state = await openProfile(page, {existing: true});
    await openSettings(page);
    await expect(page.getByLabel('Heure')).toHaveValue('495');
    state.setPreferences({timeZone: 'America/New_York'});
    await page.getByLabel('Heure').selectOption('600');
    await expect(page.getByLabel('Fuseau horaire')).toHaveValue(
        'America/New_York',
    );
    expect(state.getSavedBody()).toEqual({reminderMinutes: 600});
});

test('warns and restores the previous value when saving fails', async ({
    page,
}) => {
    await openProfile(page, {existing: true, saveFailure: true});
    await openSettings(page);
    await page.getByLabel('Heure').selectOption('600');
    await expect(page.getByRole('alert')).toContainText(
        'Impossible d’enregistrer l’heure',
    );
    await expect(page.getByLabel('Heure')).toHaveValue('495');
});

test('retries loading preferences after a request failure', async ({page}) => {
    await openProfile(page, {existing: true, preferencesFailure: true});
    await openSettings(page);
    await expect(page.getByRole('alert')).toContainText(
        'Impossible de charger les préférences',
    );
    await page.getByRole('button', {name: 'Réessayer', exact: true}).click();
    await expect(page.getByLabel('Heure')).toHaveValue('495');
});

test('explains denied and unsupported browser permissions', async ({page}) => {
    await openProfile(page, {subscribeFailure: 'denied'});
    await openSettings(page);
    const toggle = page.getByRole('switch', {name: 'Notifications'});
    await toggle.click();
    await expect(page.getByRole('status')).toContainText(
        'Les notifications sont bloquées',
    );
    await expect(toggle).toBeDisabled();
});

test('disables the toggle when notifications are unsupported', async ({
    page,
}) => {
    await openProfile(page, {permission: 'unsupported'});
    await openSettings(page);
    await expect(page.getByRole('status')).toContainText(
        'ne sont pas prises en charge',
    );
    await expect(
        page.getByRole('switch', {name: 'Notifications'}),
    ).toBeDisabled();
});

test('recovers after a subscription response is lost', async ({page}) => {
    await openProfile(page, {subscribeSaveFailure: true});
    await openSettings(page);
    await page.getByRole('switch', {name: 'Notifications'}).click();
    await expect(page.getByRole('status')).toContainText(
        'Impossible de vérifier ou de modifier',
    );
    await expect(
        page.getByRole('switch', {name: 'Notifications'}),
    ).toBeDisabled();
    await page
        .getByRole('button', {name: 'Réessayer les notifications'})
        .click();
    await expect(
        page.getByRole('switch', {name: 'Notifications'}),
    ).toBeChecked();
});

test('keeps the enabled state visible and retries after a removal failure', async ({
    page,
}) => {
    const state = await openProfile(page, {
        existing: true,
        removalFailure: true,
    });
    await openSettings(page);
    const toggle = page.getByRole('switch', {name: 'Notifications'});
    await expect(toggle).toBeChecked();
    await toggle.click();
    await expect(toggle).toBeChecked();
    await expect(toggle).toBeDisabled();
    expect(state.isEnabled()).toBe(true);
    await page
        .getByRole('button', {name: 'Réessayer les notifications'})
        .click();
    await expect(toggle).toBeEnabled();
    await toggle.click();
    await expect(toggle).not.toBeChecked();
});

test('keeps the user signed in if removal fails, then logs out on retry', async ({
    page,
}) => {
    const state = await openProfile(page, {
        existing: true,
        removalFailure: true,
    });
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
});

test('removes a subscription when its registration response was lost', async ({
    page,
}) => {
    const state = await openProfile(page, {subscribeSaveFailure: true});
    await openSettings(page);
    await page.getByRole('switch', {name: 'Notifications'}).click();
    await expect(page.getByRole('status')).toContainText(
        'Impossible de vérifier ou de modifier',
    );
    expect(state.isEnabled()).toBe(true);
    await page.getByRole('button', {name: 'Fermer la notification'}).click();
    await page.getByRole('link', {name: 'Retour'}).click();
    await page.getByRole('button', {name: 'Me déconnecter'}).click();
    await expect
        .poll(() => page.evaluate(() => localStorage.getItem('token')))
        .toBeNull();
    expect(state.isEnabled()).toBe(false);
});

test('does not overwrite the selected time zone at login', async ({page}) => {
    const state = await openProfile(page, {authenticated: false});
    await page.goto('/login');
    await page.getByPlaceholder('Adresse e-mail').fill('test@example.com');
    await page
        .getByPlaceholder('Mot de passe', {exact: true})
        .fill('Password123!');
    await page.getByRole('button', {name: 'Se connecter', exact: true}).click();
    await expect
        .poll(() => page.evaluate(() => localStorage.getItem('token')))
        .toBe('test-token');
    expect(state.getSavedBody()).toEqual({
        email: 'test@example.com',
        password: 'Password123!',
    });
});

test('does not offer notifications to signed-out users', async ({page}) => {
    await openProfile(page, {authenticated: false});
    await expect(page.getByRole('link', {name: /Notifications :/})).toHaveCount(
        0,
    );
});
