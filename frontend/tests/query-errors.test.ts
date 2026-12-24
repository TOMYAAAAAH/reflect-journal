import {afterEach, describe, expect, it} from 'vitest';
import {queryClient} from '../src/api/queryClient';
import {NetworkError} from '../src/api/client';
import {handleAuthError} from '../src/hooks/useAuth';
import {dismissToast, getToast} from '../src/services/toast';

describe('global query and mutation errors', () => {
    afterEach(() => {
        queryClient.clear();
        dismissToast();
    });

    it('shows a generic toast for failed queries', async () => {
        await expect(queryClient.fetchQuery({
            queryKey: ['question', 1, 1],
            queryFn: () => Promise.reject(new Error('Network error')),
            retry: false,
        })).rejects.toThrow('Network error');

        expect(getToast()).toMatchObject({title: 'Erreur inconnue', severity: 'danger'});
    });

    it('shows a session message for an unauthorized account lookup', async () => {
        await expect(queryClient.fetchQuery({
            queryKey: ['me'],
            queryFn: () => Promise.reject(Object.assign(new Error('Unauthorized'), {status: 401})),
            meta: {handleError: handleAuthError},
            retry: false,
        })).rejects.toThrow();

        expect(getToast()).toMatchObject({title: 'Session expirée', severity: 'warning'});
    });

    it('does not special-case the account query without its local handler', async () => {
        await expect(queryClient.fetchQuery({
            queryKey: ['me'],
            queryFn: () => Promise.reject(Object.assign(new Error('Unauthorized'), {status: 401})),
            retry: false,
        })).rejects.toThrow();

        expect(getToast()).toMatchObject({title: 'Erreur inconnue'});
    });

    it('shows a server-unreachable toast when a request receives no response', async () => {
        await expect(queryClient.fetchQuery({
            queryKey: ['question'],
            queryFn: () => Promise.reject(new NetworkError(new TypeError('Failed to fetch'))),
            retry: false,
        })).rejects.toThrow();

        expect(getToast()).toMatchObject({title: 'Serveur inaccessible', severity: 'warning'});
    });

    it('shows a generic toast for unhandled mutations but not for locally handled ones', async () => {
        const unhandled = queryClient.getMutationCache().build(queryClient, {
            mutationFn: () => Promise.reject(new Error('Save failed')),
        });
        await expect(unhandled.execute(undefined)).rejects.toThrow();
        expect(getToast()).toMatchObject({title: 'Erreur inconnue'});

        dismissToast();
        const handled = queryClient.getMutationCache().build(queryClient, {
            mutationFn: () => Promise.reject(new Error('Handled')),
            meta: {handlesErrors: true},
        });
        await expect(handled.execute(undefined)).rejects.toThrow();
        expect(getToast()).toBeNull();
    });
});
