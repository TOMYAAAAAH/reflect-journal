// @vitest-environment jsdom
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {clearSession} from '../src/services/auth';
import {clearStatsCache} from '../src/services/stats-cache';
import {getAnswersByDate, SessionExpiredError} from '../src/services/stats';

const all = {all: 'true'} as const;
const week = {start: '2026-01-01', end: '2026-01-07'};
const signal = () => new AbortController().signal;
const response = (total: number) =>
    new Response(
        JSON.stringify({
            days: [{date: '2026-01-01', total, sameDay: 0}],
        }),
        {status: 200},
    );

beforeEach(() => {
    clearStatsCache();
    sessionStorage.setItem('backoffice-token', 'admin-token');
    vi.stubEnv('VITE_API_URL', 'https://api.example.com');
});

afterEach(() => {
    sessionStorage.clear();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

describe('statistics cache', () => {
    it('caches each period for ten minutes and refreshes after expiry', async () => {
        const now = vi.spyOn(Date, 'now').mockReturnValue(1_000);
        const fetch = vi
            .fn()
            .mockImplementationOnce(() => Promise.resolve(response(1)))
            .mockImplementationOnce(() => Promise.resolve(response(2)))
            .mockImplementationOnce(() => Promise.resolve(response(3)));
        vi.stubGlobal('fetch', fetch);

        expect((await getAnswersByDate(all, signal())).days[0].total).toBe(1);
        expect((await getAnswersByDate(week, signal())).days[0].total).toBe(2);
        now.mockReturnValue(600_999);
        expect((await getAnswersByDate(all, signal())).days[0].total).toBe(1);
        now.mockReturnValue(601_000);
        expect((await getAnswersByDate(all, signal())).days[0].total).toBe(3);
        expect(fetch).toHaveBeenCalledTimes(3);
    });

    it('does not cache invalid responses and clears cached data on session expiry', async () => {
        const fetch = vi
            .fn()
            .mockImplementationOnce(() =>
                Promise.resolve(new Response('{"days":[{}]}')),
            )
            .mockImplementationOnce(() => Promise.resolve(response(1)))
            .mockImplementationOnce(() =>
                Promise.resolve(new Response('', {status: 403})),
            )
            .mockImplementationOnce(() => Promise.resolve(response(2)));
        vi.stubGlobal('fetch', fetch);

        await expect(getAnswersByDate(all, signal())).rejects.toThrow(
            'Invalid answer statistics response',
        );
        await getAnswersByDate(all, signal());
        await expect(getAnswersByDate(week, signal())).rejects.toBeInstanceOf(
            SessionExpiredError,
        );
        expect((await getAnswersByDate(all, signal())).days[0].total).toBe(2);
        expect(fetch).toHaveBeenCalledTimes(4);
    });

    it('does not cache an in-flight response after the session is cleared', async () => {
        let resolve!: (value: Response) => void;
        const fetch = vi
            .fn()
            .mockImplementationOnce(
                () =>
                    new Promise<Response>((done) => {
                        resolve = done;
                    }),
            )
            .mockImplementationOnce(() => Promise.resolve(response(2)));
        vi.stubGlobal('fetch', fetch);

        const pending = getAnswersByDate(all, signal());
        clearSession();
        sessionStorage.setItem('backoffice-token', 'admin-token');
        resolve(response(1));
        await pending;
        expect((await getAnswersByDate(all, signal())).days[0].total).toBe(2);
        expect(fetch).toHaveBeenCalledTimes(2);
    });

    it('reuses an in-flight request when navigating away and back', async () => {
        let resolve!: (value: Response) => void;
        const fetch = vi.fn(
            () =>
                new Promise<Response>((done) => {
                    resolve = done;
                }),
        );
        vi.stubGlobal('fetch', fetch);
        const controller = new AbortController();
        const first = getAnswersByDate(all, controller.signal);
        controller.abort();
        const second = getAnswersByDate(all, signal());
        expect(fetch).toHaveBeenCalledTimes(1);
        resolve(response(1));
        await first;
        expect((await second).days[0].total).toBe(1);
        expect((await getAnswersByDate(all, signal())).days[0].total).toBe(1);
        expect(fetch).toHaveBeenCalledTimes(1);
    });
});
