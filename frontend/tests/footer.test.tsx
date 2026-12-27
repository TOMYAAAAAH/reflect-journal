import {renderToStaticMarkup} from 'react-dom/server';
import {MemoryRouter, Route, Routes} from 'react-router-dom';
import {describe, expect, it, vi} from 'vitest';
import Layout from '../src/Layout';

vi.mock('../src/hooks/useDayNavigate.ts', () => ({
    useDayNavigate: () => ({
        prevDay: vi.fn(),
        nextDay: vi.fn(),
        goToToday: vi.fn(),
    }),
}));

function renderRoute(path: string) {
    return renderToStaticMarkup(
        <MemoryRouter initialEntries={[path]}>
            <Routes>
                <Route element={<Layout />}>
                    <Route path="*" element={<div />} />
                </Route>
            </Routes>
        </MemoryRouter>,
    );
}

describe('footer navigation', () => {
    it('shows the day navigation on day screens', () => {
        for (const path of ['/', '/day/3/12']) {
            const html = renderRoute(path);
            expect(html).toContain('Jour précédent');
            expect(html).toContain('Jour suivant');
            expect(html).not.toContain('inert=""');
        }
    });

    it('keeps day navigation inert on calendar screens', () => {
        for (const path of ['/month', '/year']) {
            const html = renderRoute(path);
            expect(html).toContain('Aujourd&#x27;hui');
            expect(html.match(/inert="" aria-hidden="true"/g)).toHaveLength(2);
        }
    });

    it('does not show the footer on other screens', () => {
        expect(renderRoute('/profile')).not.toContain('<footer');
    });
});
