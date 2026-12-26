// @vitest-environment jsdom
import {act} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import App from '../src/App';

vi.mock('@mui/x-charts/BarChart', () => ({
    BarChart: ({series}: {series: {data: number[]; stack: string}[]}) => (
        <div data-chart>
            {series
                .map((item) => `${item.stack}:${item.data.join(',')}`)
                .join('|')}
        </div>
    ),
}));

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
    Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true});
    vi.spyOn(Date, 'now').mockReturnValue(
        new Date('2026-03-01T12:00:00Z').getTime(),
    );
    vi.stubEnv('VITE_API_URL', 'https://api.example.com');
    sessionStorage.setItem('backoffice-token', 'admin-token');
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
});

afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    sessionStorage.clear();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
});

describe('answer statistics', () => {
    it('shows a loading state while the request is pending', async () => {
        vi.stubGlobal(
            'fetch',
            vi.fn(() => new Promise(() => {})),
        );
        await act(async () => root.render(<App />));
        expect(container.querySelector('[role="status"]')?.textContent).toBe(
            'Chargement…',
        );
    });

    it('loads authenticated daily counts and displays chart data', async () => {
        const fetch = vi.fn().mockResolvedValue(
            new Response(
                JSON.stringify({
                    days: [
                        {date: '2026-02-28', total: 0, sameDay: 0},
                        {date: '2026-03-01', total: 3, sameDay: 1},
                    ],
                }),
                {status: 200},
            ),
        );
        vi.stubGlobal('fetch', fetch);
        await act(async () => root.render(<App />));

        expect(fetch).toHaveBeenCalledWith(
            'https://api.example.com/v1/admin/stats/nb_answers_by_date?start=2026-01-31&end=2026-03-01&group=day',
            expect.objectContaining({
                headers: {Authorization: 'Bearer admin-token'},
                signal: expect.any(AbortSignal),
            }),
        );
        expect(container.querySelector('[data-chart]')?.textContent).toBe(
            'answers:0,1|answers:0,2',
        );
        expect(container.querySelector('table')?.textContent).toContain(
            '2026-03-0131',
        );
    });

    it.each([
        ['Semaine (7 jours)', '2026-02-23'],
        ['Mois (30 jours)', '2026-01-31'],
        ['Année (365 jours)', '2025-03-02'],
    ])('applies the %s shortcut', async (label, start) => {
        const fetch = vi
            .fn()
            .mockResolvedValue(new Response('{"days":[]}', {status: 200}));
        vi.stubGlobal('fetch', fetch);
        await act(async () => root.render(<App />));
        const button = [...container.querySelectorAll('button')].find(
            (item) => item.textContent?.trim() === label,
        )!;
        await act(async () => button.click());
        expect(fetch).toHaveBeenLastCalledWith(
            `https://api.example.com/v1/admin/stats/nb_answers_by_date?start=${start}&end=2026-03-01&group=day`,
            expect.objectContaining({signal: expect.any(AbortSignal)}),
        );
        expect(
            (container.querySelector('#stats-start') as HTMLInputElement).value,
        ).toBe(start);
        expect(
            (container.querySelector('#stats-end') as HTMLInputElement).value,
        ).toBe('2026-03-01');
    });

    it('submits a custom range and rejects a reversed range', async () => {
        const fetch = vi
            .fn()
            .mockResolvedValue(new Response('{"days":[]}', {status: 200}));
        vi.stubGlobal('fetch', fetch);
        await act(async () => root.render(<App />));
        const start = container.querySelector(
            '#stats-start',
        ) as HTMLInputElement;
        const end = container.querySelector('#stats-end') as HTMLInputElement;
        const setValue = Object.getOwnPropertyDescriptor(
            HTMLInputElement.prototype,
            'value',
        )!.set!;
        await act(async () => {
            setValue.call(start, '2024-02-29');
            start.dispatchEvent(new Event('input', {bubbles: true}));
            setValue.call(end, '2024-03-01');
            end.dispatchEvent(new Event('input', {bubbles: true}));
        });
        await act(async () => {
            container
                .querySelector('form')!
                .dispatchEvent(
                    new Event('submit', {bubbles: true, cancelable: true}),
                );
        });
        expect(fetch).toHaveBeenLastCalledWith(
            'https://api.example.com/v1/admin/stats/nb_answers_by_date?start=2024-02-29&end=2024-03-01&group=day',
            expect.objectContaining({signal: expect.any(AbortSignal)}),
        );

        await act(async () => {
            setValue.call(start, '2024-03-02');
            start.dispatchEvent(new Event('input', {bubbles: true}));
        });
        await act(async () => {
            container
                .querySelector('form')!
                .dispatchEvent(
                    new Event('submit', {bubbles: true, cancelable: true}),
                );
        });
        expect(
            container.querySelector('[role="alert"]')?.textContent,
        ).toContain('période valide');
        expect(fetch).toHaveBeenCalledTimes(2);
    });

    it.each(['week', 'month', 'year', 'day'])(
        'applies %s grouping to the selected date range',
        async (group) => {
            const fetch = vi.fn().mockImplementation(() =>
                Promise.resolve(
                    new Response(
                        JSON.stringify({
                            days: [{date: '2026-01-01', total: 3, sameDay: 1}],
                        }),
                        {status: 200},
                    ),
                ),
            );
            vi.stubGlobal('fetch', fetch);
            await act(async () => root.render(<App />));
            const select = container.querySelector(
                '#stats-group',
            ) as HTMLSelectElement;
            await act(async () => {
                select.value = group;
                select.dispatchEvent(new Event('change', {bubbles: true}));
            });
            await act(async () => {
                container
                    .querySelector('form')!
                    .dispatchEvent(
                        new Event('submit', {bubbles: true, cancelable: true}),
                    );
            });
            expect(fetch).toHaveBeenLastCalledWith(
                `https://api.example.com/v1/admin/stats/nb_answers_by_date?start=2026-01-31&end=2026-03-01&group=${group}`,
                expect.objectContaining({signal: expect.any(AbortSignal)}),
            );
            expect(container.querySelector('[data-chart]')?.textContent).toBe(
                'answers:1|answers:2',
            );
        },
    );

    it('applies the selected grouping when using a date shortcut', async () => {
        const fetch = vi
            .fn()
            .mockResolvedValue(new Response('{"days":[]}', {status: 200}));
        vi.stubGlobal('fetch', fetch);
        await act(async () => root.render(<App />));
        const select = container.querySelector(
            '#stats-group',
        ) as HTMLSelectElement;
        await act(async () => {
            select.value = 'month';
            select.dispatchEvent(new Event('change', {bubbles: true}));
        });
        const button = [...container.querySelectorAll('button')].find(
            (item) => item.textContent?.trim() === 'Année (365 jours)',
        )!;
        await act(async () => button.click());
        expect(fetch).toHaveBeenLastCalledWith(
            'https://api.example.com/v1/admin/stats/nb_answers_by_date?start=2025-03-02&end=2026-03-01&group=month',
            expect.objectContaining({signal: expect.any(AbortSignal)}),
        );
    });

    it('ignores a response from a superseded range', async () => {
        let resolveFirst!: (response: Response) => void;
        const fetch = vi
            .fn()
            .mockImplementationOnce(
                () =>
                    new Promise<Response>((resolve) => {
                        resolveFirst = resolve;
                    }),
            )
            .mockResolvedValueOnce(
                new Response(
                    JSON.stringify({
                        days: [{date: '2026-03-01', total: 3, sameDay: 1}],
                    }),
                    {status: 200},
                ),
            );
        vi.stubGlobal('fetch', fetch);
        await act(async () => root.render(<App />));
        const button = [...container.querySelectorAll('button')].find(
            (item) => item.textContent?.trim() === 'Semaine (7 jours)',
        )!;
        await act(async () => button.click());
        await act(async () =>
            resolveFirst(
                new Response(
                    JSON.stringify({
                        days: [{date: '2026-03-01', total: 99, sameDay: 1}],
                    }),
                    {status: 200},
                ),
            ),
        );
        expect(container.querySelector('[data-chart]')?.textContent).toBe(
            'answers:1|answers:2',
        );
    });

    it('shows an empty state when all counts are zero', async () => {
        vi.stubGlobal(
            'fetch',
            vi.fn().mockResolvedValue(
                new Response(
                    JSON.stringify({
                        days: [{date: '2026-03-01', total: 0, sameDay: 0}],
                    }),
                    {status: 200},
                ),
            ),
        );
        await act(async () => root.render(<App />));
        expect(container.textContent).toContain(
            'Aucune réponse pendant cette période.',
        );
    });

    it.each([401, 403])(
        'returns to login when the API responds %s',
        async (status) => {
            vi.stubGlobal(
                'fetch',
                vi.fn().mockResolvedValue(new Response('', {status})),
            );
            await act(async () => root.render(<App />));
            expect(sessionStorage.getItem('backoffice-token')).toBeNull();
            expect(
                container.querySelector('[role="alert"]')?.textContent,
            ).toContain('Veuillez vous reconnecter');
        },
    );

    it.each([
        () => Promise.resolve(new Response('', {status: 500})),
        () =>
            Promise.resolve(
                new Response('{"days":[{"date":"2026-03-01","total":-1}]}', {
                    status: 200,
                }),
            ),
        () =>
            Promise.resolve(
                new Response(
                    '{"days":[{"date":"2026-03-01","total":1,"sameDay":2}]}',
                    {status: 200},
                ),
            ),
        () => Promise.reject(new TypeError('Network error')),
    ])('reports a statistics loading failure', async (response) => {
        vi.stubGlobal('fetch', vi.fn(response));
        await act(async () => root.render(<App />));
        expect(container.querySelector('[role="alert"]')?.textContent).toBe(
            'Impossible de charger les statistiques.',
        );
    });
});
