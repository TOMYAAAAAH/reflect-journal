import {expect, test} from '@playwright/test';

for (const mode of ['login', 'register'] as const) {
    test(`${mode} sends the device time zone`, async ({page}) => {
        let body: Record<string, unknown> | undefined;
        await page.addInitScript(() => localStorage.setItem('visited', 'true'));
        await page.route('**/v1/**', async (route) => {
            const path = new URL(route.request().url()).pathname;
            if (path === `/v1/${mode}`) {
                body = route.request().postDataJSON();
                await route.fulfill({
                    json: {token: 'test-token', user: {id: 1}},
                });
            } else if (path === '/v1/me') {
                await route.fulfill({json: {user: {id: 1}}});
            } else {
                await route.fulfill({json: {}});
            }
        });
        await page.goto(`/${mode}`);
        if (mode === 'login') {
            await page
                .getByPlaceholder('Adresse e-mail')
                .fill('test@example.com');
            await page
                .getByPlaceholder('Mot de passe', {exact: true})
                .fill('Password123!');
            await page
                .getByRole('button', {name: 'Se connecter', exact: true})
                .click();
        } else {
            await page.getByLabel('Adresse e-mail').fill('test@example.com');
            await page
                .getByLabel('Mot de passe', {exact: true})
                .fill('Password123!');
            await page
                .getByLabel('Confirmer le mot de passe')
                .fill('Password123!');
            await page.getByRole('button', {name: 'Créer un compte'}).click();
        }
        await expect
            .poll(() => body?.timeZone)
            .toBe(
                await page.evaluate(
                    () => Intl.DateTimeFormat().resolvedOptions().timeZone,
                ),
            );
    });
}
