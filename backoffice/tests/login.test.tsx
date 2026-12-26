// @vitest-environment jsdom
import {act} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import App from '../src/App';

vi.mock('../src/AnswersByDate', () => ({
    default: () => <main>Nombre de réponses par date</main>,
}));
vi.mock('../src/AnswersByTime', () => ({
    default: () => <main>Réponses au cours de la journée</main>,
}));

let container: HTMLDivElement;
let root: Root;

async function render() {
    await act(async () => root.render(<App />));
}

async function submit(email: string, password: string) {
    const inputs = container.querySelectorAll('input');
    const setter = Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        'value',
    )!.set!;
    await act(async () => {
        setter.call(inputs[0], email);
        inputs[0].dispatchEvent(new Event('input', {bubbles: true}));
        setter.call(inputs[1], password);
        inputs[1].dispatchEvent(new Event('input', {bubbles: true}));
    });
    await act(async () => {
        container
            .querySelector('form')!
            .dispatchEvent(
                new Event('submit', {bubbles: true, cancelable: true}),
            );
    });
}

beforeEach(() => {
    Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true});
    window.history.replaceState(null, '', '/');
    vi.stubEnv('VITE_API_URL', 'https://api.example.com');
    sessionStorage.clear();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
});

afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
});

describe('admin login', () => {
    it('serves the login page directly and redirects authenticated users', async () => {
        window.history.replaceState(null, '', '/login');
        await render();
        expect(window.location.pathname).toBe('/login');
        expect(container.querySelector('h1')?.textContent).toBe(
            'Connexion administrateur',
        );

        vi.stubGlobal(
            'fetch',
            vi.fn().mockResolvedValue(
                new Response(JSON.stringify({token: 'admin-token'}), {
                    status: 200,
                }),
            ),
        );
        await submit('admin@example.com', 'password');
        expect(window.location.pathname).toBe('/answers-by-date');

        await act(async () => root.unmount());
        root = createRoot(container);
        window.history.replaceState(null, '', '/login');
        await render();
        expect(window.location.pathname).toBe('/answers-by-date');
    });

    it('opens the requested page after login', async () => {
        window.history.replaceState(null, '', '/answers-by-time');
        vi.stubGlobal(
            'fetch',
            vi.fn().mockResolvedValue(
                new Response(JSON.stringify({token: 'admin-token'}), {
                    status: 200,
                }),
            ),
        );
        await render();
        expect(window.location.pathname).toBe('/login');
        await submit('admin@example.com', 'password');
        expect(window.location.pathname).toBe('/answers-by-time');
        expect(container.querySelector('main')?.textContent).toBe(
            'Réponses au cours de la journée',
        );
    });

    it('authenticates and retains the session on refresh', async () => {
        const fetch = vi.fn().mockResolvedValue(
            new Response(JSON.stringify({token: 'admin-token'}), {
                status: 200,
            }),
        );
        vi.stubGlobal('fetch', fetch);
        await render();
        await submit('admin@example.com', 'password');

        expect(fetch).toHaveBeenCalledWith(
            'https://api.example.com/v1/admin/login',
            {
                method: 'POST',
                headers: {'Content-Type': 'application/json'},
                body: JSON.stringify({
                    email: 'admin@example.com',
                    password: 'password',
                }),
            },
        );
        expect(container.querySelector('main')?.textContent).toBe(
            'Nombre de réponses par date',
        );
        expect(sessionStorage.getItem('backoffice-token')).toBe('admin-token');

        await act(async () => root.unmount());
        root = createRoot(container);
        await render();
        expect(container.querySelector('main')?.textContent).toBe(
            'Nombre de réponses par date',
        );
    });

    it('rejects invalid credentials and non-admin users', async () => {
        vi.stubGlobal(
            'fetch',
            vi.fn().mockResolvedValue(new Response('', {status: 401})),
        );
        await render();
        await submit('user@example.com', 'password');

        expect(
            container.querySelector('[role="alert"]')?.textContent,
        ).toContain('accès administrateur refusé');
        expect(sessionStorage.getItem('backoffice-token')).toBeNull();
    });

    it.each([
        [
            'server error',
            () => Promise.resolve(new Response('', {status: 500})),
        ],
        ['network error', () => Promise.reject(new TypeError('Network error'))],
        [
            'invalid response',
            () => Promise.resolve(new Response('{}', {status: 200})),
        ],
    ])('reports a %s without authenticating', async (_name, response) => {
        vi.stubGlobal('fetch', vi.fn(response));
        await render();
        await submit('admin@example.com', 'password');

        expect(
            container.querySelector('[role="alert"]')?.textContent,
        ).toContain('La connexion a échoué');
        expect(sessionStorage.getItem('backoffice-token')).toBeNull();
    });
});
