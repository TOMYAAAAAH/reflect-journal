import {renderToStaticMarkup} from 'react-dom/server';
import {MemoryRouter} from 'react-router-dom';
import {afterEach, describe, expect, it, vi} from 'vitest';
import Register from '../src/routes/Register';

const mutation = vi.hoisted(() => ({
    error: null as Error | null,
    onError: (error: Error) => { throw error; },
}));

vi.mock('@tanstack/react-query', () => ({
    useMutation: (options: {onError: (error: Error) => void}) => {
        mutation.onError = options.onError;
        return {error: mutation.error, isPending: false, mutate: vi.fn()};
    },
}));

vi.mock('../src/hooks/useAuth.ts', () => ({
    useAuth: () => ({login: vi.fn()}),
}));

function renderRegister() {
    return renderToStaticMarkup(<MemoryRouter><Register/></MemoryRouter>);
}

describe('registration errors', () => {
    afterEach(() => {
        mutation.error = null;
        vi.unstubAllGlobals();
    });

    it('shows an inline message without a browser alert for an existing account', () => {
        const alert = vi.fn();
        vi.stubGlobal('alert', alert);
        mutation.error = Object.assign(new Error('Conflict'), {status: 409});

        const html = renderRegister();
        mutation.onError(mutation.error);

        expect(html).toContain('role="alert"');
        expect(html).toContain('Un compte existe déjà avec cette adresse e-mail.');
        expect(alert).not.toHaveBeenCalled();
    });

    it('keeps the existing alert for other errors', () => {
        const alert = vi.fn();
        vi.stubGlobal('alert', alert);
        mutation.error = Object.assign(new Error('Server error'), {status: 500});

        const html = renderRegister();
        mutation.onError(mutation.error);

        expect(html).not.toContain('Un compte existe déjà avec cette adresse e-mail.');
        expect(alert).toHaveBeenCalledWith('Server error');
    });
});
