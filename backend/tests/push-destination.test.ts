import {lookup} from 'node:dns/promises';
import {beforeEach, describe, expect, it, vi} from 'vitest';
import {
    createSafePushAgent,
    isAllowedPushEndpoint,
    isPublicAddress,
} from '../src/services/pushDestination';

vi.mock('node:dns/promises', () => ({lookup: vi.fn()}));

describe('push destinations', () => {
    beforeEach(() => vi.resetAllMocks());
    it.each([
        'https://fcm.googleapis.com/fcm/send/token',
        'https://android.googleapis.com/gcm/send/token',
        'https://updates.push.services.mozilla.com/wpush/token',
        'https://web.push.apple.com/token',
        'https://example.push.apple.com/token',
        'https://example.notify.windows.com/token',
    ])('accepts a known push service: %s', (url) => {
        expect(isAllowedPushEndpoint(url)).toBe(true);
    });

    it.each([
        'http://fcm.googleapis.com/token',
        'https://fcm.googleapis.com:444/token',
        'https://user@fcm.googleapis.com/token',
        'https://fcm.googleapis.com.evil.example/token',
        'https://push.apple.com.evil.example/token',
        'https://127.0.0.1/token',
    ])('rejects an unsafe destination: %s', (url) => {
        expect(isAllowedPushEndpoint(url)).toBe(false);
    });

    it.each([
        '127.0.0.1',
        '10.0.0.1',
        '169.254.169.254',
        '::1',
        'fc00::1',
        '::ffff:127.0.0.1',
    ])('rejects a non-public resolved address: %s', (address) =>
        expect(isPublicAddress(address)).toBe(false),
    );

    it.each(['8.8.8.8', '2001:4860:4860::8888'])(
        'accepts a public resolved address: %s',
        (address) => {
            expect(isPublicAddress(address)).toBe(true);
        },
    );

    it('rejects a trusted hostname if any DNS answer is private', async () => {
        vi.mocked(lookup).mockResolvedValueOnce([
            {address: '8.8.8.8', family: 4},
            {address: '127.0.0.1', family: 4},
        ]);
        await expect(
            createSafePushAgent('https://fcm.googleapis.com/token'),
        ).rejects.toThrow('unsafe address');
    });

    it('pins the connection to the validated DNS address', async () => {
        vi.mocked(lookup).mockResolvedValueOnce([
            {address: '8.8.8.8', family: 4},
        ]);
        const agent = await createSafePushAgent(
            'https://fcm.googleapis.com/token',
        );
        const resolve = agent.options.lookup;
        expect(resolve).toBeDefined();
        await new Promise<void>((done, fail) => {
            if (!resolve) return fail(new Error('Missing pinned lookup'));
            resolve(
                'fcm.googleapis.com',
                {family: 0, hints: 0},
                (error, address, family) => {
                    if (error) return fail(error);
                    expect(address).toBe('8.8.8.8');
                    expect(family).toBe(4);
                    done();
                },
            );
        });
        agent.destroy();
    });
});
