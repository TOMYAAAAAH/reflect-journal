import {renderToStaticMarkup} from 'react-dom/server';
import {MemoryRouter} from 'react-router-dom';
import {afterEach, describe, expect, it, vi} from 'vitest';
import Login from '../src/routes/Login';
import {NetworkError} from '../src/api/client';
import {dismissToast, getToast} from '../src/services/toast';

const mutation = vi.hoisted(() => ({
    onError: (error: Error) => { throw error; },
}));

vi.mock('@tanstack/react-query', () => ({
    useMutation: (options: {onError: (error: Error) => void}) => {
        mutation.onError = options.onError;
        return {isPending: false, mutate: vi.fn()};
    },
}));

vi.mock('../src/hooks/useAuth.ts', () => ({
    useAuth: () => ({login: vi.fn()}),
}));

describe('login errors', () => {
    afterEach(() => dismissToast());

    it.each([400, 401])('shows an invalid credentials toast for status %s', status => {
        renderToStaticMarkup(<MemoryRouter><Login/></MemoryRouter>);
        mutation.onError(Object.assign(new Error('Failed'), {status}));

        expect(getToast()).toMatchObject({
            label: 'Adresse e-mail ou mot de passe incorrect.',
            severity: 'warning',
        });
    });

    it('shows a generic toast for an unexpected error', () => {
        renderToStaticMarkup(<MemoryRouter><Login/></MemoryRouter>);
        mutation.onError(new Error('Server error'));

        expect(getToast()).toMatchObject({title: 'Erreur inconnue', severity: 'danger'});
    });

    it('shows a network toast for an unreachable server', () => {
        renderToStaticMarkup(<MemoryRouter><Login/></MemoryRouter>);
        mutation.onError(new NetworkError(new TypeError('Failed to fetch')));

        expect(getToast()).toMatchObject({title: 'Serveur inaccessible'});
    });
});
