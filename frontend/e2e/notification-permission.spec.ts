import {expect, test, type Page} from '@playwright/test';

async function openProfile(
    page: Page,
    options: {
        permission?: NotificationPermission | 'unsupported';
        result?: NotificationPermission | 'error';
        authenticated?: boolean;
    } = {},
) {
    const {
        permission = 'default',
        result = 'granted',
        authenticated = true,
    } = options;
    await page.addInitScript(
        ({permission, result, authenticated}) => {
            localStorage.setItem('visited', 'true');
            if (authenticated) localStorage.setItem('token', 'test-token');
            if (permission === 'unsupported') {
                Reflect.deleteProperty(window, 'Notification');
            } else {
                Object.defineProperty(window, 'PushManager', {
                    value: class {},
                    configurable: true,
                });
                Object.defineProperty(window, 'Notification', {
                    configurable: true,
                    value: {
                        permission,
                        requestPermission: async () => {
                            localStorage.setItem(
                                'permission-requested',
                                'true',
                            );
                            if (result === 'error')
                                throw new Error('Permission request failed');
                            return result;
                        },
                    },
                });
            }
        },
        {permission, result, authenticated},
    );
    await page.route('**/v1/me', (route) =>
        route.fulfill({json: {user: {id: 1, email: 'test@example.com'}}}),
    );
    await page.goto('/profile');
}

test('requests permission without claiming reminders are enabled', async ({
    page,
}) => {
    await openProfile(page);
    await expect(
        page.getByText(
            'Les rappels ne sont pas encore disponibles, même après autorisation.',
        ),
    ).toBeVisible();
    await page
        .getByRole('button', {name: 'Autoriser les notifications'})
        .click();
    await expect(page.getByRole('status')).toHaveText(
        'Autorisation accordée. Les rappels ne sont pas encore actifs.',
    );
    await expect
        .poll(() =>
            page.evaluate(() => localStorage.getItem('permission-requested')),
        )
        .toBe('true');
    await expect(
        page.getByRole('button', {name: 'Autoriser les notifications'}),
    ).toHaveCount(0);
});

test('explains denied permission', async ({page}) => {
    await openProfile(page, {result: 'denied'});
    await page
        .getByRole('button', {name: 'Autoriser les notifications'})
        .click();
    await expect(page.getByRole('status')).toContainText(
        'Les notifications sont bloquées.',
    );
    await expect(
        page.getByRole('button', {name: 'Autoriser les notifications'}),
    ).toHaveCount(0);
});

test('shows an existing permission without requesting it again', async ({
    page,
}) => {
    await openProfile(page, {permission: 'granted'});
    await expect(page.getByRole('status')).toHaveText(
        'Autorisation accordée. Les rappels ne sont pas encore actifs.',
    );
    await expect(
        page.getByRole('button', {name: 'Autoriser les notifications'}),
    ).toHaveCount(0);
    expect(
        await page.evaluate(() => localStorage.getItem('permission-requested')),
    ).toBeNull();
});

test('allows another request when the permission prompt is dismissed', async ({
    page,
}) => {
    await openProfile(page, {result: 'default'});
    await page
        .getByRole('button', {name: 'Autoriser les notifications'})
        .click();
    await expect(
        page.getByRole('button', {name: 'Autoriser les notifications'}),
    ).toBeEnabled();
    await expect(page.getByRole('status')).toContainText(
        'Les rappels ne sont pas encore disponibles',
    );
});

test('explains unsupported browsers', async ({page}) => {
    await openProfile(page, {permission: 'unsupported'});
    await expect(page.getByRole('status')).toContainText(
        'ne sont pas prises en charge',
    );
    await expect(
        page.getByRole('button', {name: 'Autoriser les notifications'}),
    ).toHaveCount(0);
});

test('reports permission request failures and allows retry', async ({page}) => {
    await openProfile(page, {result: 'error'});
    await page
        .getByRole('button', {name: 'Autoriser les notifications'})
        .click();
    await expect(page.getByRole('status')).toContainText(
        "Impossible de demander l'autorisation.",
    );
    await expect(
        page.getByRole('button', {name: 'Autoriser les notifications'}),
    ).toBeEnabled();
});

test('does not offer permission to signed-out users', async ({page}) => {
    await openProfile(page, {authenticated: false});
    await expect(
        page.getByRole('button', {name: 'Autoriser les notifications'}),
    ).toHaveCount(0);
});
