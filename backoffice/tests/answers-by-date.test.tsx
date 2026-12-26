// @vitest-environment jsdom
import {act} from 'react';
import type {ReactNode} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import App from '../src/App';
import {clearStatsCache} from '../src/services/stats-cache';

vi.mock('@mui/x-charts/BarChart', () => ({
    BarChart: ({
        series,
        children,
        xAxis,
    }: {
        series: {data: number[]; stack: string}[];
        children?: ReactNode;
        xAxis: {label: string; data: string[]}[];
    }) => (
        <div
            data-chart
            data-axis-label={xAxis[0].label}
            data-axis-values={xAxis[0].data.join(',')}
        >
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

async function renderChart() {
    await act(async () => root.render(<App />));
}

beforeEach(() => {
    clearStatsCache();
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
    it('aggregates daily counts into seven Monday-first UTC weekdays', async () => {
        const fetch = vi.fn().mockResolvedValue(
            new Response(
                JSON.stringify({
                    days: [
                        {date: '2026-02-22', total: 4, sameDay: 1},
                        {date: '2026-02-23', total: 3, sameDay: 2},
                        {date: '2026-03-01', total: 2, sameDay: 2},
                        {date: '2026-02-16', total: 5, sameDay: 1},
                    ],
                }),
                {status: 200},
            ),
        );
        vi.stubGlobal('fetch', fetch);
        await act(async () => root.render(<App />));
        await act(async () =>
            container
                .querySelector<HTMLAnchorElement>(
                    'a[href="/answers-by-weekday"]',
                )!
                .click(),
        );
        expect(window.location.pathname).toBe('/answers-by-weekday');
        expect(container.textContent).not.toContain('Regroupement');
        expect(fetch).toHaveBeenCalledTimes(1);
        expect(fetch).toHaveBeenCalledWith(
            'https://api.example.com/v1/admin/stats/nb_answers_by_date?all=true',
            expect.objectContaining({signal: expect.any(AbortSignal)}),
        );
        const chart = container.querySelector('[data-chart]')!;
        expect(chart.getAttribute('data-axis-values')).toBe(
            'Lundi,Mardi,Mercredi,Jeudi,Vendredi,Samedi,Dimanche',
        );
        expect(chart.textContent).toBe(
            'answers:3,0,0,0,0,0,3|answers:5,0,0,0,0,0,3',
        );
        expect(container.textContent).not.toContain('Moyenne');
        expect(container.querySelector('[data-reference-y]')).toBeNull();
    });

    it('shows seven empty weekdays for an empty range', async () => {
        window.history.replaceState(null, '', '/answers-by-weekday');
        vi.stubGlobal(
            'fetch',
            vi
                .fn()
                .mockResolvedValue(new Response('{"days":[]}', {status: 200})),
        );
        await renderChart();
        expect(container.querySelector('[data-chart]')?.textContent).toBe(
            'answers:0,0,0,0,0,0,0|answers:0,0,0,0,0,0,0',
        );
        expect(container.textContent).toContain(
            'Aucune réponse pendant cette période.',
        );
    });

    it('reports invalid dates in weekday statistics', async () => {
        window.history.replaceState(null, '', '/answers-by-weekday');
        vi.stubGlobal(
            'fetch',
            vi
                .fn()
                .mockResolvedValue(
                    new Response(
                        '{"days":[{"date":"2026-02-30","total":1,"sameDay":1}]}',
                        {status: 200},
                    ),
                ),
        );
        await renderChart();
        expect(container.querySelector('[role="alert"]')?.textContent).toBe(
            'Impossible de charger les statistiques.',
        );
    });

    it.each(['5', '10', '15', '30', '60'])(
        'loads time-of-day counts with %s-minute grouping',
        async (group) => {
            window.history.replaceState(null, '', '/answers-by-time');
            const buckets = Array.from({length: 288}, (_, index) => {
                const minute = index * 5;
                return {
                    time: `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`,
                    total: index < 3 ? 3 : 0,
                    sameDay: index < 3 ? 1 : 0,
                };
            });
            const fetch = vi
                .fn()
                .mockImplementation(() =>
                    Promise.resolve(
                        new Response(JSON.stringify({buckets}), {status: 200}),
                    ),
                );
            vi.stubGlobal('fetch', fetch);
            await act(async () => root.render(<App />));
            const week = [...container.querySelectorAll('button')].find(
                (button) => button.textContent?.trim() === 'Semaine (7 jours)',
            )!;
            await act(async () => week.click());
            const radio = container.querySelector(
                `input[name="stats-group"][value="${group}"]`,
            ) as HTMLInputElement;
            await act(async () => radio.click());
            expect(fetch).toHaveBeenCalledTimes(2);
            expect(fetch).toHaveBeenCalledWith(
                `https://api.example.com/v1/admin/stats/nb_answers_by_time?start=2026-02-23&end=2026-03-01`,
                expect.objectContaining({
                    headers: {Authorization: 'Bearer admin-token'},
                    signal: expect.any(AbortSignal),
                }),
            );
            const chart = container.querySelector('[data-chart]')!;
            expect(chart.getAttribute('data-axis-label')).toBe('Heure (UTC)');
            const size = Number(group) / 5;
            const grouped = Array.from({length: 288 / size}, (_, index) => {
                const values = buckets.slice(index * size, (index + 1) * size);
                return {
                    total: values.reduce(
                        (sum, bucket) => sum + bucket.total,
                        0,
                    ),
                    sameDay: values.reduce(
                        (sum, bucket) => sum + bucket.sameDay,
                        0,
                    ),
                };
            });
            expect(chart.textContent).toBe(
                `answers:${grouped.map((bucket) => bucket.sameDay).join(',')}|answers:${grouped.map((bucket) => bucket.total - bucket.sameDay).join(',')}`,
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
        expect(container.querySelector('[role="alert"]')?.textContent).toBe(
            'Impossible de charger les statistiques.',
        );
    });

    it('loads all-time data on entry and reuses it when navigating', async () => {
        const fetch = vi
            .fn()
            .mockResolvedValue(new Response('{"days":[]}', {status: 200}));
        vi.stubGlobal('fetch', fetch);
        await act(async () => root.render(<App />));
        expect(fetch).toHaveBeenCalledTimes(1);
        expect(fetch).toHaveBeenCalledWith(
            'https://api.example.com/v1/admin/stats/nb_answers_by_date?all=true',
            expect.anything(),
        );
        expect(container.querySelector('[data-chart]')).not.toBeNull();

        const buttons = [...container.querySelectorAll('nav a')];
        await act(async () => buttons[0].click());
        expect(container.querySelector('main')?.textContent).toBe(
            'Hello world',
        );
        expect(window.location.pathname).toBe('/home');
        expect(buttons[0].getAttribute('aria-current')).toBe('page');
        expect(fetch).toHaveBeenCalledTimes(1);
        await act(async () => buttons[1].click());
        expect(buttons[1].getAttribute('aria-current')).toBe('page');
        expect(fetch).toHaveBeenCalledTimes(1);
        expect(container.querySelector('[data-chart]')).not.toBeNull();
    });

    it('reuses the selected range when returning to a chart', async () => {
        const buckets = Array.from({length: 288}, (_, index) => {
            const minute = index * 5;
            return {
                time: `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`,
                total: 0,
                sameDay: 0,
            };
        });
        const fetch = vi.fn((url: string) =>
            Promise.resolve(
                new Response(
                    JSON.stringify(
                        url.includes('nb_answers_by_time')
                            ? {buckets}
                            : {days: []},
                    ),
                ),
            ),
        );
        vi.stubGlobal('fetch', fetch);
        await act(async () => root.render(<App />));
        const week = [...container.querySelectorAll('button')].find(
            (button) => button.textContent?.trim() === 'Semaine (7 jours)',
        )!;
        await act(async () => week.click());
        await act(async () =>
            container
                .querySelector<HTMLAnchorElement>('a[href="/answers-by-time"]')!
                .click(),
        );
        await act(async () =>
            container
                .querySelector<HTMLAnchorElement>('a[href="/answers-by-date"]')!
                .click(),
        );
        expect(fetch).toHaveBeenCalledTimes(3);
        expect(
            container.querySelector<HTMLInputElement>('#stats-start')?.value,
        ).toBe('2026-02-23');
        expect(container.querySelector('[data-chart]')).not.toBeNull();
    });

    it('supports direct links, refresh and browser history', async () => {
        vi.stubGlobal(
            'fetch',
            vi.fn(() => new Promise(() => {})),
        );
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
            'https://api.example.com/v1/admin/stats/nb_answers_by_date?all=true',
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
        const fetch = vi.fn(() => {
            const totals = [2, 8];
            return Promise.resolve(
                new Response(
                    JSON.stringify({
                        days: totals.map((total, index) => ({
                            date: `2026-01-0${index + 1}`,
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
        ).toContain('Moyenne : 10');
        const legend = container.querySelector(
            '[aria-label="Légende du graphique"]',
        );
        expect(legend?.textContent).toContain('Moyenne : 10');
    });

    it('regroups dates instantly across week, month, year and leap-day boundaries', async () => {
        const fetch = vi.fn().mockResolvedValue(
            new Response(
                JSON.stringify({
                    days: [
                        {date: '2023-12-31', total: 2, sameDay: 1},
                        {date: '2024-01-01', total: 3, sameDay: 2},
                        {date: '2024-02-29', total: 0, sameDay: 0},
                        {date: '2024-03-01', total: 4, sameDay: 1},
                    ],
                }),
                {status: 200},
            ),
        );
        vi.stubGlobal('fetch', fetch);
        await renderChart();
        for (const [group, dates, series] of [
            [
                'week',
                '2023-12-25,2024-01-01,2024-02-26',
                'answers:1,2,1|answers:1,1,3',
            ],
            [
                'month',
                '2023-12-01,2024-01-01,2024-02-01,2024-03-01',
                'answers:1,2,0,1|answers:1,1,0,3',
            ],
            ['year', '2023-01-01,2024-01-01', 'answers:1,3|answers:1,4'],
            [
                'day',
                '2023-12-31,2024-01-01,2024-02-29,2024-03-01',
                'answers:1,2,0,1|answers:1,1,0,3',
            ],
        ]) {
            const radio = container.querySelector<HTMLInputElement>(
                `input[name="stats-group"][value="${group}"]`,
            )!;
            await act(async () => radio.click());
            const chart = container.querySelector('[data-chart]')!;
            expect(chart.getAttribute('data-axis-values')).toBe(dates);
            expect(chart.textContent).toBe(series);
        }
        expect(fetch).toHaveBeenCalledTimes(1);
    });

    it('shares all-time and shortcut periods between the three charts', async () => {
        const buckets = Array.from({length: 288}, (_, index) => {
            const minute = index * 5;
            return {
                time: `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`,
                total: 0,
                sameDay: 0,
            };
        });
        const fetch = vi.fn((url: string) =>
            Promise.resolve(
                new Response(
                    JSON.stringify(
                        url.includes('nb_answers_by_time')
                            ? {buckets}
                            : {days: []},
                    ),
                    {status: 200},
                ),
            ),
        );
        vi.stubGlobal('fetch', fetch);
        await act(async () => root.render(<App />));
        const all = [...container.querySelectorAll('button')].find(
            (button) => button.textContent?.trim() === 'Depuis toujours',
        )!;
        expect(all.getAttribute('aria-pressed')).toBe('true');
        expect(fetch).toHaveBeenLastCalledWith(
            'https://api.example.com/v1/admin/stats/nb_answers_by_date?all=true',
            expect.anything(),
        );
        await act(async () =>
            container
                .querySelector<HTMLAnchorElement>('a[href="/answers-by-time"]')!
                .click(),
        );
        expect(fetch).toHaveBeenLastCalledWith(
            'https://api.example.com/v1/admin/stats/nb_answers_by_time?all=true',
            expect.anything(),
        );
        expect(
            container.querySelector('button[aria-pressed="true"]')?.textContent,
        ).toBe('Depuis toujours');
        const week = [...container.querySelectorAll('button')].find(
            (button) => button.textContent?.trim() === 'Semaine (7 jours)',
        )!;
        await act(async () => week.click());
        await act(async () =>
            container
                .querySelector<HTMLAnchorElement>(
                    'a[href="/answers-by-weekday"]',
                )!
                .click(),
        );
        expect(fetch).toHaveBeenLastCalledWith(
            'https://api.example.com/v1/admin/stats/nb_answers_by_date?start=2026-02-23&end=2026-03-01',
            expect.anything(),
        );
        expect(
            container.querySelector<HTMLInputElement>('#stats-start')?.value,
        ).toBe('2026-02-23');
        expect(fetch).toHaveBeenCalledTimes(4);
    });

    it.each([
        ['Semaine (7 jours)', '2026-02-23'],
        ['Mois (30 jours)', '2026-01-31'],
        ['Année (365 jours)', '2025-03-02'],
    ])('applies the %s shortcut', async (label, start) => {
        const fetch = vi
            .fn()
            .mockImplementation(() =>
                Promise.resolve(new Response('{"days":[]}', {status: 200})),
            );
        vi.stubGlobal('fetch', fetch);
        await act(async () => root.render(<App />));
        const button = [...container.querySelectorAll('button')].find(
            (item) => item.textContent?.trim() === label,
        )!;
        await act(async () => button.click());
        expect(fetch).toHaveBeenCalledTimes(2);
        expect(fetch).toHaveBeenLastCalledWith(
            `https://api.example.com/v1/admin/stats/nb_answers_by_date?start=${start}&end=2026-03-01`,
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
            .mockImplementation(() =>
                Promise.resolve(new Response('{"days":[]}', {status: 200})),
            );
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
            'https://api.example.com/v1/admin/stats/nb_answers_by_date?start=2024-02-29&end=2024-03-01',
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
                `https://api.example.com/v1/admin/stats/nb_answers_by_date?start=2026-01-31&end=2026-03-01`,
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
            .mockImplementation(() =>
                Promise.resolve(new Response('{"days":[]}', {status: 200})),
            );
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
        expect(fetch).toHaveBeenCalledTimes(2);
        expect(fetch).toHaveBeenLastCalledWith(
            'https://api.example.com/v1/admin/stats/nb_answers_by_date?start=2025-03-02&end=2026-03-01',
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
        expect(fetch).toHaveBeenCalledTimes(2);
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
