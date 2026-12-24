import {afterEach, describe, expect, it, vi} from 'vitest';
import {api, NetworkError} from '../src/api/client';

describe('API request errors', () => {
    afterEach(() => vi.unstubAllGlobals());

    it('marks a rejected fetch as a network error', async () => {
        vi.stubGlobal('localStorage', {getItem: () => null});
        vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));

        await expect(api('/test')).rejects.toBeInstanceOf(NetworkError);
    });

    it('keeps server responses distinct from network errors', async () => {
        vi.stubGlobal('localStorage', {getItem: () => null});
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
            ok: false,
            status: 500,
            statusText: 'Internal Server Error',
            json: () => Promise.resolve({}),
        }));

        await expect(api('/test')).rejects.toMatchObject({status: 500});
    });
});
