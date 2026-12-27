self.addEventListener('install', (event) => {
    event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
    event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
    event.waitUntil(
        (async () => {
            let payload;
            try {
                payload = event.data?.json();
            } catch {
                console.error('Invalid push notification payload');
            }
            const valid =
                payload &&
                typeof payload.question === 'string' &&
                payload.question.length > 0 &&
                typeof payload.date === 'string' &&
                /^\d{4}-\d{2}-\d{2}$/.test(payload.date);
            if (!valid)
                console.error('Missing push notification question or date');
            const isTest = valid && payload.test === true;
            await self.registration.showNotification(
                isTest ? 'Test de notification' : 'Question du jour',
                {
                    body: valid
                        ? payload.question
                        : 'Votre question du jour vous attend.',
                    icon: '/journal-192.png',
                    tag: isTest
                        ? 'test-notification'
                        : valid
                          ? `daily-question-${payload.date}`
                          : 'daily-question',
                },
            );
        })(),
    );
});

self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    event.waitUntil(
        (async () => {
            const windows = await self.clients.matchAll({
                type: 'window',
                includeUncontrolled: true,
            });
            const today = windows.find((client) => {
                const url = new URL(client.url);
                return (
                    url.origin === self.location.origin && url.pathname === '/'
                );
            });
            if (today) {
                await today.focus();
            } else {
                await self.clients.openWindow('/');
            }
        })(),
    );
});
