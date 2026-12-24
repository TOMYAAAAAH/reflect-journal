import {renderToStaticMarkup} from 'react-dom/server';
import {MemoryRouter} from 'react-router-dom';
import {afterEach, describe, expect, it, vi} from 'vitest';
import Register from '../src/routes/Register';
import {dismissToast, getToast} from '../src/services/toast';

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
        dismissToast();
        vi.unstubAllGlobals();
    });

    it('shows a toast without an inline message or browser alert for an existing account', () => {
        const alert = vi.fn();
        vi.stubGlobal('alert', alert);
        mutation.error = Object.assign(new Error('Conflict'), {status: 409});

        const html = renderRegister();
        mutation.onError(mutation.error);

        expect(html).not.toContain('Un compte existe déjà avec cette adresse e-mail.');
        expect(getToast()).toMatchObject({
            label: 'Un compte existe déjà avec cette adresse e-mail.',
            severity: 'warning',
        });
        expect(alert).not.toHaveBeenCalled();
    });

    it('shows a generic toast for other errors', () => {
        const alert = vi.fn();
        vi.stubGlobal('alert', alert);
        mutation.error = Object.assign(new Error('Server error'), {status: 500});

        const html = renderRegister();
        mutation.onError(mutation.error);

        expect(html).not.toContain('Un compte existe déjà avec cette adresse e-mail.');
        expect(alert).not.toHaveBeenCalled();
        expect(getToast()).toMatchObject({title: 'Erreur inconnue', severity: 'danger'});
    });
});
