// @vitest-environment jsdom
import {act} from 'react';
import type {ReactNode} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import App from '../src/App';

vi.mock('@mui/x-charts/BarChart', () => ({
    BarChart: ({
        xAxis,
        series,
        children,
    }: {
        xAxis: {data: number[]; valueFormatter: (value: number) => string}[];
        series: {data: number[]}[];
        children: ReactNode;
    }) => (
        <div data-chart>
            {xAxis[0].data.map((start, index) => (
                <span key={start} data-bar={series[0].data[index]}>
                    {xAxis[0].valueFormatter(start)}
                </span>
            ))}
            {children}
        </div>
    ),
}));

vi.mock('@mui/x-charts/ChartsReferenceLine', () => ({
    ChartsReferenceLine: ({x, axisId}: {x: number; axisId: string}) => (
        <span data-reference-x={x} data-axis={axisId} />
    ),
}));

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
    Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true});
    window.history.replaceState(null, '', '/answers-by-length');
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

describe('answer length statistics', () => {
    it('groups length counts and shows exact weighted median and average', async () => {
        const fetch = vi.fn().mockResolvedValue(
            new Response(
                JSON.stringify({
                    lengths: [
                        {length: 1, total: 1},
                        {length: 5, total: 2},
                        {length: 6, total: 1},
                        {length: 10, total: 1},
                        {length: 11, total: 1},
                    ],
                }),
                {status: 200},
            ),
        );
        vi.stubGlobal('fetch', fetch);
        await act(async () => root.render(<App />));
        expect(fetch).not.toHaveBeenCalled();
        await act(async () => {
            [...container.querySelectorAll('button')]
                .find((button) => button.textContent === 'Depuis toujours')!
                .click();
        });
        expect(fetch).toHaveBeenCalledWith(
            'https://api.example.com/v1/admin/stats/answers_by_length?all=true',
            expect.objectContaining({signal: expect.any(AbortSignal)}),
        );
        const legend = container.querySelector(
            '[aria-label="Légende du graphique"]',
        )!;
        expect(legend.textContent).toContain('Moyenne : 6,3');
        expect(legend.textContent).toContain('Médiane : 5,5');
        const expected: Record<string, string[]> = {
            '1': ['1:1', '5:2', '6:1', '10:1', '11:1'],
            '5': ['1–5:3', '6–10:2', '11–15:1'],
            '10': ['1–10:5', '11–20:1'],
            '20': ['1–20:6'],
            '50': ['1–50:6'],
        };
        for (const [group, titles] of Object.entries(expected)) {
            await act(async () =>
                (
                    container.querySelector(
                        `input[value="${group}"]`,
                    ) as HTMLInputElement
                ).click(),
            );
            expect(
                [...container.querySelectorAll('[data-bar]')]
                    .filter((bar) => bar.getAttribute('data-bar') !== '0')
                    .map(
                        (bar) =>
                            `${bar.textContent}:${bar.getAttribute('data-bar')}`,
                    ),
            ).toEqual(titles);
            expect(legend.textContent).toContain('Médiane : 5,5');
        }
        expect(fetch).toHaveBeenCalledTimes(1);
        const lines = container.querySelectorAll('[data-reference-x]');
        expect(lines).toHaveLength(2);
        expect(lines[0].getAttribute('data-reference-x')).toBe(String(38 / 6));
        expect(lines[1].getAttribute('data-reference-x')).toBe('5.5');
        expect(lines[0].getAttribute('data-axis')).toBe('length');
        expect(container.textContent).not.toContain('Le jour de la question');
        expect(container.textContent).not.toContain('Données du graphique');
        expect(container.querySelector('table')).toBeNull();
    });

    it('handles empty and malformed responses', async () => {
        const fetch = vi
            .fn()
            .mockResolvedValueOnce(
                new Response('{"lengths":[]}', {status: 200}),
            )
            .mockResolvedValueOnce(
                new Response('{"lengths":[{"length":-1,"total":1}]}', {
                    status: 200,
                }),
            );
        vi.stubGlobal('fetch', fetch);
        await act(async () => root.render(<App />));
        const form = container.querySelector('form')!;
        await act(async () =>
            form.dispatchEvent(
                new Event('submit', {bubbles: true, cancelable: true}),
            ),
        );
        expect(container.textContent).toContain(
            'Aucune réponse pendant cette période.',
        );
        expect(container.querySelector('[data-chart]')).toBeNull();
        await act(async () =>
            form.dispatchEvent(
                new Event('submit', {bubbles: true, cancelable: true}),
            ),
        );
        expect(container.querySelector('[role="alert"]')?.textContent).toBe(
            'Impossible de charger les statistiques.',
        );
    });

    it('shows zero-length data and an odd median', async () => {
        vi.stubGlobal(
            'fetch',
            vi
                .fn()
                .mockResolvedValue(
                    new Response(
                        '{"lengths":[{"length":0,"total":1},{"length":5,"total":2}]}',
                        {status: 200},
                    ),
                ),
        );
        await act(async () => root.render(<App />));
        await act(async () =>
            container
                .querySelector('form')!
                .dispatchEvent(
                    new Event('submit', {bubbles: true, cancelable: true}),
                ),
        );
        expect(container.textContent).toContain('Médiane : 5');
        expect(container.textContent).toContain('Moyenne : 3,3');
        expect(container.querySelector('[data-bar]')?.textContent).toBe('0');
        expect(
            container.querySelector('[data-bar]')?.getAttribute('data-bar'),
        ).toBe('1');
    });
});
