// @vitest-environment jsdom
import {act} from 'react';
import type {ReactNode} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import App from '../src/App';

vi.mock('@mui/x-charts/BarChart', () => ({
    BarChart: ({
        series,
        children,
        xAxis,
    }: {
        series: {data: number[]; stack: string}[];
        children?: ReactNode;
        xAxis: {label: string}[];
    }) => (
        <div data-chart data-axis-label={xAxis[0].label}>
            {series
                .map((item) => `${item.stack}:${item.data.join(',')}`)
                .join('|')}
            {children}
        </div>
    ),
}));

vi.mock('@mui/x-charts/ChartsReferenceLine', () => ({
    ChartsReferenceLine: ({
        y,
        lineStyle,
    }: {
        y: number;
        lineStyle: {stroke: string};
    }) => <span data-reference-y={y} data-color={lineStyle.stroke} />,
}));

let container: HTMLDivElement;
let root: Root;

async function submit() {
    await act(async () => {
        container
            .querySelector('form')!
            .dispatchEvent(
                new Event('submit', {bubbles: true, cancelable: true}),
            );
    });
}

async function renderChart() {
    await act(async () => root.render(<App />));
    await submit();
}

beforeEach(() => {
    Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true});
    window.history.replaceState(null, '', '/');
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
    it.each(['5', '10', '15', '30', '60'])(
        'loads time-of-day counts with %s-minute grouping',
        async (group) => {
            const interval = Number(group);
            const buckets = Array.from(
                {length: 1440 / interval},
                (_, index) => {
                    const minute = index * interval;
                    return {
                        time: `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`,
                        total: index === 0 ? 3 : 0,
                        sameDay: index === 0 ? 1 : 0,
                    };
                },
            );
            const fetch = vi
                .fn()
                .mockResolvedValue(
                    new Response(JSON.stringify({buckets}), {status: 200}),
                );
            vi.stubGlobal('fetch', fetch);
            await act(async () => root.render(<App />));
            await act(async () =>
                container.querySelectorAll('nav a')[2].click(),
            );
            const radio = container.querySelector(
                `input[name="stats-group"][value="${group}"]`,
            ) as HTMLInputElement;
            await act(async () => radio.click());
            const week = [...container.querySelectorAll('button')].find(
                (button) => button.textContent?.trim() === 'Semaine (7 jours)',
            )!;
            await act(async () => week.click());
            expect(fetch).not.toHaveBeenCalled();
            await submit();
            expect(fetch).toHaveBeenCalledWith(
                `https://api.example.com/v1/admin/stats/nb_answers_by_time?start=2026-02-23&end=2026-03-01&group=${group}`,
                expect.objectContaining({
                    headers: {Authorization: 'Bearer admin-token'},
                    signal: expect.any(AbortSignal),
                }),
            );
            const chart = container.querySelector('[data-chart]')!;
            expect(chart.getAttribute('data-axis-label')).toBe('Heure (UTC)');
            expect(chart.textContent).toBe(
                `answers:${buckets.map((bucket) => bucket.sameDay).join(',')}|answers:${buckets.map((bucket) => bucket.total - bucket.sameDay).join(',')}`,
            );
            const legend = container.querySelector(
                '[aria-label="Légende du graphique"]',
            )!;
            expect(legend.textContent).toContain('Le jour de la question');
            expect(legend.textContent).toContain('Un autre jour');
            expect(legend.textContent).not.toContain('Moyenne');
            expect(container.querySelector('[data-reference-y]')).toBeNull();
        },
    );

    it('reports an invalid time-of-day response', async () => {
        vi.stubGlobal(
            'fetch',
            vi
                .fn()
                .mockResolvedValue(
                    new Response('{"buckets":[]}', {status: 200}),
                ),
        );
        await act(async () => root.render(<App />));
        await act(async () => container.querySelectorAll('nav a')[2].click());
        await submit();
        expect(container.querySelector('[role="alert"]')?.textContent).toBe(
            'Impossible de charger les statistiques.',
        );
    });

    it('loads only after validation and navigates between pages', async () => {
        const fetch = vi
            .fn()
            .mockResolvedValue(new Response('{"days":[]}', {status: 200}));
        vi.stubGlobal('fetch', fetch);
        await act(async () => root.render(<App />));
        expect(fetch).not.toHaveBeenCalled();
        expect(container.querySelector('[data-chart]')).toBeNull();
        expect(container.querySelector('[role="status"]')).toBeNull();

        const buttons = [...container.querySelectorAll('nav a')];
        await act(async () => buttons[0].click());
        expect(container.querySelector('main')?.textContent).toBe(
            'Hello world',
        );
        expect(window.location.pathname).toBe('/home');
        expect(buttons[0].getAttribute('aria-current')).toBe('page');
        expect(fetch).not.toHaveBeenCalled();
        await act(async () => buttons[1].click());
        expect(buttons[1].getAttribute('aria-current')).toBe('page');
        expect(fetch).not.toHaveBeenCalled();
        await submit();
        expect(fetch).toHaveBeenCalledTimes(1);
        expect(container.querySelector('[data-chart]')).not.toBeNull();
    });

    it('supports direct links, refresh and browser history', async () => {
        window.history.replaceState(null, '', '/answers-by-time');
        await act(async () => root.render(<App />));
        expect(container.querySelector('h1')?.textContent).toBe(
            'Réponses au cours de la journée',
        );
        expect(
            container
                .querySelector('nav a[aria-current="page"]')
                ?.getAttribute('href'),
        ).toBe('/answers-by-time');

        await act(async () => root.unmount());
        root = createRoot(container);
        await act(async () => root.render(<App />));
        expect(container.querySelector('h1')?.textContent).toBe(
            'Réponses au cours de la journée',
        );
        await act(async () =>
            container
                .querySelector<HTMLAnchorElement>('a[href="/answers-by-date"]')!
                .click(),
        );
        expect(window.location.pathname).toBe('/answers-by-date');
        await act(async () => {
            const popped = new Promise<void>((resolve) =>
                window.addEventListener('popstate', () => resolve(), {
                    once: true,
                }),
            );
            window.history.back();
            await popped;
        });

        expect(window.location.pathname).toBe('/answers-by-time');
        expect(container.querySelector('h1')?.textContent).toBe(
            'Réponses au cours de la journée',
        );
    });

    it('serves the home page directly after refresh', async () => {
        window.history.replaceState(null, '', '/home');
        await act(async () => root.render(<App />));
        expect(container.querySelector('h1')?.textContent).toBe('Hello world');
        expect(
            container
                .querySelector('nav a[aria-current="page"]')
                ?.getAttribute('href'),
        ).toBe('/home');
    });

    it('shows a loading state while the request is pending', async () => {
        vi.stubGlobal(
            'fetch',
            vi.fn(() => new Promise(() => {})),
        );
        await renderChart();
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
        await renderChart();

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
        expect(container.querySelector('details')).toBeNull();
    });

    it.each([
        [[9, 0, 3, 7, 0], '3,8', [3.8]],
        [[0, 3], '1,5', [1.5]],
        [[0, 0, 1], '0,3', [1 / 3]],
        [[1, 2, 2], '1,7', [5 / 3]],
        [[0, 0], '0', [0]],
        [[7], '7', [7]],
        [[], '—', []],
    ])(
        'displays the average for totals %j',
        async (totals, average, lineValues) => {
            vi.stubGlobal(
                'fetch',
                vi.fn().mockResolvedValue(
                    new Response(
                        JSON.stringify({
                            days: totals.map((total, index) => ({
                                date: `2026-03-${String(index + 1).padStart(2, '0')}`,
                                total,
                                sameDay: 0,
                            })),
                        }),
                        {status: 200},
                    ),
                ),
            );
            await renderChart();

            const legend = container.querySelector(
                '[aria-label="Légende du graphique"]',
            );
            expect(legend?.textContent).toContain(`Moyenne : ${average}`);
            expect(legend?.textContent).not.toContain('Médiane');
            const lines = [...container.querySelectorAll('[data-reference-y]')];
            expect(
                lines.map((line) =>
                    Number(line.getAttribute('data-reference-y')),
                ),
            ).toEqual(lineValues);
        },
    );

    it('recalculates the average when grouping changes', async () => {
        const fetch = vi.fn((url: string) => {
            const totals =
                new URL(url).searchParams.get('group') === 'month'
                    ? [0, 0, 6]
                    : [2, 8];
            return Promise.resolve(
                new Response(
                    JSON.stringify({
                        days: totals.map((total, index) => ({
                            date: `2026-0${index + 1}-01`,
                            total,
                            sameDay: 0,
                        })),
                    }),
                    {status: 200},
                ),
            );
        });
        vi.stubGlobal('fetch', fetch);
        await renderChart();
        expect(
            container.querySelector('[aria-label="Légende du graphique"]')
                ?.textContent,
        ).toContain('Moyenne : 5');

        const radio = container.querySelector(
            'input[name="stats-group"][value="month"]',
        ) as HTMLInputElement;
        await act(async () => {
            radio.click();
        });
        expect(fetch).toHaveBeenCalledTimes(1);
        expect(
            container.querySelector('[aria-label="Légende du graphique"]')
                ?.textContent,
        ).toContain('Moyenne : 5');
        await submit();
        const legend = container.querySelector(
            '[aria-label="Légende du graphique"]',
        );
        expect(legend?.textContent).toContain('Moyenne : 2');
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
        expect(fetch).not.toHaveBeenCalled();
        await submit();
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
        expect(fetch).toHaveBeenCalledTimes(1);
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
            const radio = container.querySelector(
                `input[name="stats-group"][value="${group}"]`,
            ) as HTMLInputElement;
            await act(async () => {
                radio.click();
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
            expect(
                container
                    .querySelector('[data-chart]')
                    ?.getAttribute('data-axis-label'),
            ).toBe('Date');
        },
    );

    it('applies the selected grouping when using a date shortcut', async () => {
        const fetch = vi
            .fn()
            .mockResolvedValue(new Response('{"days":[]}', {status: 200}));
        vi.stubGlobal('fetch', fetch);
        await act(async () => root.render(<App />));
        const radio = container.querySelector(
            'input[name="stats-group"][value="month"]',
        ) as HTMLInputElement;
        await act(async () => {
            radio.click();
        });
        const button = [...container.querySelectorAll('button')].find(
            (item) => item.textContent?.trim() === 'Année (365 jours)',
        )!;
        await act(async () => button.click());
        expect(fetch).not.toHaveBeenCalled();
        await submit();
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
        await renderChart();
        const button = [...container.querySelectorAll('button')].find(
            (item) => item.textContent?.trim() === 'Semaine (7 jours)',
        )!;
        await act(async () => button.click());
        expect(fetch).toHaveBeenCalledTimes(1);
        await submit();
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
        await renderChart();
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
            await renderChart();
            expect(sessionStorage.getItem('backoffice-token')).toBeNull();
            expect(window.location.pathname).toBe('/login');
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
        await renderChart();
        expect(container.querySelector('[role="alert"]')?.textContent).toBe(
            'Impossible de charger les statistiques.',
        );
    });
});
