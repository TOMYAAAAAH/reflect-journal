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
            'https://api.example.com/v1/admin/stats/nb_answers_by_date',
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
