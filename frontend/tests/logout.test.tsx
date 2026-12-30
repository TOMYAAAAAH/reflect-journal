import {QueryClientProvider, QueryObserver} from '@tanstack/react-query';
import {renderToStaticMarkup} from 'react-dom/server';
import {afterEach, describe, expect, it, vi} from 'vitest';
import * as Sentry from '@sentry/react';
import {queryClient} from '../src/api/queryClient';
import {handleAuthError, useAuth} from '../src/hooks/useAuth';
import {dismissToast, getToast} from '../src/services/toast';

vi.mock('@sentry/react', () => ({
    setUser: vi.fn(),
}));

function renderAuth() {
    let auth: ReturnType<typeof useAuth> | undefined;
    function Auth() {
        auth = useAuth();
        return null;
    }
    renderToStaticMarkup(
        <QueryClientProvider client={queryClient}>
            <Auth />
        </QueryClientProvider>,
    );
    if (!auth) throw new Error('Auth hook was not rendered');
    return auth;
}

describe('logout', () => {
    afterEach(() => {
        queryClient.clear();
        dismissToast();
        vi.unstubAllGlobals();
        vi.clearAllMocks();
    });

    it('sets Sentry user to the database id after login', () => {
        const storage = new Map<string, string>();
        const localStorage = {
            getItem: (key: string) => storage.get(key) ?? null,
            setItem: (key: string, value: string) => storage.set(key, value),
            removeItem: (key: string) => storage.delete(key),
        };
        vi.stubGlobal('localStorage', localStorage);
        vi.stubGlobal('window', {localStorage});

        const auth = renderAuth();
        auth.login('token', 123);

        expect(Sentry.setUser).toHaveBeenCalledWith({id: '123'});
        expect(storage.get('token')).toBe('token');
    });

    it('clears private and question queries without refetching or showing a toast', async () => {
        const storage = new Map([['token', 'token']]);
        const localStorage = {
            getItem: (key: string) => storage.get(key) ?? null,
            removeItem: (key: string) => storage.delete(key),
        };
        vi.stubGlobal('localStorage', localStorage);
        vi.stubGlobal('window', {localStorage});

        const fetchPrivate = vi.fn(() =>
            Promise.reject(
                Object.assign(new Error('Unauthorized'), {status: 401}),
            ),
        );
        const keys = [
            ['me'],
            ['answers', 3, 12],
            ['calendar', 2026],
            ['question', 3, 12, true],
        ];
        const unsubscribe = keys.map((queryKey) => {
            queryClient.setQueryData(queryKey, {private: true});
            const observer = new QueryObserver(queryClient, {
                queryKey,
                queryFn: fetchPrivate,
                staleTime: Infinity,
                retry: false,
                meta: {handleError: handleAuthError},
            });
            return observer.subscribe(() => {});
        });
        queryClient.setQueryData(['question', 3, 12, false], {public: true});

        const auth = renderAuth();
        expect(auth.isAuthenticated).toBe(true);
        await auth.logout();
        await new Promise((resolve) => setTimeout(resolve, 0));

        expect(Sentry.setUser).toHaveBeenCalledWith(null);
        expect(storage.has('token')).toBe(false);
        expect(fetchPrivate).not.toHaveBeenCalled();
        expect(getToast()).toBeNull();
        for (const key of keys)
            expect(queryClient.getQueryData(key)).toBeUndefined();
        expect(
            queryClient.getQueryData(['question', 3, 12, false]),
        ).toBeUndefined();
        expect(renderAuth().isAuthenticated).toBe(false);
        unsubscribe.forEach((unsubscribe) => unsubscribe());
    });

    it('ignores a private request that fails after logout', async () => {
        const storage = new Map([['token', 'token']]);
        const localStorage = {
            getItem: (key: string) => storage.get(key) ?? null,
            removeItem: (key: string) => storage.delete(key),
        };
        vi.stubGlobal('localStorage', localStorage);
        vi.stubGlobal('window', {localStorage});

        let rejectRequest: (error: Error) => void = () => {
            throw new Error('Request was not started');
        };
        const pending = queryClient
            .fetchQuery({
                queryKey: ['me'],
                queryFn: () =>
                    new Promise((_resolve, reject) => {
                        rejectRequest = reject;
                    }),
                meta: {handleError: handleAuthError},
                retry: false,
            })
            .catch(() => {});

        renderAuth().logout();
        rejectRequest(Object.assign(new Error('Unauthorized'), {status: 401}));
        await pending;
        await new Promise((resolve) => setTimeout(resolve, 0));

        expect(getToast()).toBeNull();
        expect(queryClient.getQueryData(['me'])).toBeUndefined();
    });
});
