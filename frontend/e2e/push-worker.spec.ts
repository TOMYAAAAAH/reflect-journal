import {expect, test} from '@playwright/test';

test('registers the push service worker from the app origin', async ({
    page,
}) => {
    await page.addInitScript(() => localStorage.setItem('visited', 'true'));
    await page.goto('/profile');
    const scriptURL = await page.evaluate(async () => {
        const registration =
            await navigator.serviceWorker.register('/push-sw.js');
        const ready = await navigator.serviceWorker.ready;
        const url = ready.active?.scriptURL;
        await registration.unregister();
        return url;
    });
    expect(scriptURL).toBe('http://localhost:5173/push-sw.js');
});
