import * as Sentry from '@sentry/react';

const BASE_URL = import.meta.env.VITE_API_URL;
const API_VERSION = import.meta.env.VITE_API_VERSION || '/v1';

export class NetworkError extends Error {
    constructor(cause: unknown) {
        super('Unable to reach the server', {cause});
        this.name = 'NetworkError';
    }
}

export async function api(path: string, options: RequestInit = {}) {
    const token = localStorage.getItem('token');

    const headers = {
        ...(options.method !== 'DELETE'
            ? {'Content-Type': 'application/json'}
            : {}),
        ...options.headers,
        ...(token ? {Authorization: `Bearer ${token}`} : {}),
    };

    const url = BASE_URL + API_VERSION + path;

    let res: Response;
    try {
        res = await fetch(url, {
            ...options,
            headers,
            body: options.body ?? undefined,
        });
    } catch (error) {
        if (error instanceof TypeError) {
            const requestUrl = new URL(url);
            const client = window.navigator;
            Sentry.captureException(error, {
                tags: {
                    api_method: options.method ?? 'GET',
                    api_path: requestUrl.pathname,
                    api_origin: requestUrl.origin,
                    client_origin: window.location.origin,
                },
                contexts: {
                    client_diagnostics: {
                        user_agent: client.userAgent,
                        platform: client.platform,
                        online: client.onLine,
                    },
                },
            });
            throw new NetworkError(error);
        }
        throw error;
    }

    let data: any;
    try {
        data = await res.json();
    } catch {
        data = null;
    }

    if (!res.ok) {
        const err = new Error(
            data?.message || res.statusText || 'Unknown error',
        ) as any;
        err.status = res.status;
        err.statusText = res.statusText;
        err.route = url;
        err.method = options.method;
        throw err;
    }

    return data;
}
