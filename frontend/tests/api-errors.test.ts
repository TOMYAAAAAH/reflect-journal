import {afterEach, describe, expect, it, vi} from 'vitest';
import * as Sentry from '@sentry/react';
import {api, NetworkError} from '../src/api/client';

vi.mock('@sentry/react', () => ({captureException: vi.fn()}));

describe('API request errors', () => {
    afterEach(() => vi.unstubAllGlobals());

    it('marks a rejected fetch as a network error', async () => {
        vi.stubGlobal('localStorage', {getItem: () => null});
        vi.stubGlobal('window', {
            location: {origin: 'https://journal.tomalmarcha.fr'},
            navigator: {
                userAgent: 'TestBrowser/1.0',
                platform: 'TestOS',
                onLine: true,
            },
        });
        vi.stubGlobal(
            'fetch',
            vi.fn().mockRejectedValue(new TypeError('Failed to fetch')),
        );

        await expect(api('/test')).rejects.toBeInstanceOf(NetworkError);
        expect(vi.mocked(Sentry.captureException)).toHaveBeenCalledWith(
            expect.any(TypeError),
            {
                tags: expect.objectContaining({
                    api_method: 'GET',
                    api_path: '/v1/test',
                    client_origin: 'https://journal.tomalmarcha.fr',
                }),
                contexts: {
                    client_diagnostics: {
                        user_agent: 'TestBrowser/1.0',
                        platform: 'TestOS',
                        online: true,
                    },
                },
            },
        );
    });

    it('keeps server responses distinct from network errors', async () => {
        vi.stubGlobal('localStorage', {getItem: () => null});
        vi.stubGlobal(
            'fetch',
            vi.fn().mockResolvedValue({
                ok: false,
                status: 500,
                statusText: 'Internal Server Error',
                json: () => Promise.resolve({}),
            }),
        );

        await expect(api('/test')).rejects.toMatchObject({status: 500});
    });
});
