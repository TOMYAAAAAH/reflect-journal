import {randomBytes} from 'node:crypto';
import {describe, expect, it} from 'vitest';
import * as webPush from 'web-push';

describe('Web Push integration', () => {
    it('builds a notification request with the configured expiration', () => {
        const vapid = webPush.generateVAPIDKeys();
        const browser = webPush.generateVAPIDKeys();
        webPush.setVapidDetails(
            'mailto:push@example.com',
            vapid.publicKey,
            vapid.privateKey,
        );
        const request = webPush.generateRequestDetails(
            {
                endpoint: 'https://fcm.googleapis.com/fcm/send/test',
                keys: {
                    p256dh: browser.publicKey,
                    auth: randomBytes(16).toString('base64url'),
                },
            },
            JSON.stringify({question: 'Question ?', date: '2026-03-10'}),
            {TTL: 3600},
        );
        expect(request.method).toBe('POST');
        expect(request.headers.TTL).toBe(3600);
        expect(request.headers.Authorization).toMatch(/^vapid /);
        expect(request.body.length).toBeGreaterThan(0);
    });
});
