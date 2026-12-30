import {useEffect} from 'react';
import {useQuery, useQueryClient} from '@tanstack/react-query';
import * as Sentry from '@sentry/react';
import {api} from '../api/client.ts';
import type {User} from '../types/User.ts';
import {showToast, ToastSeverity} from '../services/toast.ts';
import {removePushForLogout} from '../services/pushSubscriptions.ts';

type UserDto = {
    user: User;
};

async function fetchMe(): Promise<UserDto> {
    return api('/me');
}

export function handleAuthError(error: unknown): boolean {
    if (
        typeof error !== 'object' ||
        error === null ||
        !('status' in error) ||
        error.status !== 401
    )
        return false;
    showToast({
        title: 'Session expirée',
        label: 'Connectez-vous à nouveau pour accéder à votre compte.',
        severity: ToastSeverity.Warning,
    });
    return true;
}

export function useAuth() {
    const qc = useQueryClient();

    const token =
        typeof window !== 'undefined'
            ? window.localStorage.getItem('token')
            : null;
    const hasToken = !!token;

    const query = useQuery({
        queryKey: ['me'],
        queryFn: fetchMe,
        meta: {handleError: handleAuthError},
        staleTime: 5 * 60 * 1000, // cache for 5 min
        refetchOnWindowFocus: false,
        retry: false, // don’t retry if 401
        enabled: hasToken, // hook always runs, query only runs if token exists
    });

    useEffect(() => {
        const userId = query.data?.user?.id;
        if (userId !== undefined) {
            Sentry.setUser({id: String(userId)});
        }
    }, [query.data?.user?.id]);

    const logout = async () => {
        await removePushForLogout();
        Sentry.setUser(null);
        localStorage.removeItem('token');
        qc.removeQueries({queryKey: ['me']});
        qc.removeQueries({queryKey: ['reminder-preferences']});
        qc.removeQueries({queryKey: ['question']});
        qc.removeQueries({queryKey: ['answers']});
        qc.removeQueries({queryKey: ['calendar']});
    };

    const login = (token: string, userId: number) => {
        localStorage.setItem('token', token);
        Sentry.setUser({id: String(userId)});
        qc.removeQueries({queryKey: ['reminder-preferences']});
        qc.removeQueries({queryKey: ['question']});
        qc.removeQueries({queryKey: ['answers']});
        qc.invalidateQueries({queryKey: ['me']});
    };

    return {
        isAuthenticated: hasToken && !!query.data,
        isLoading: query.isLoading,
        logout,
        login,
    };
}
