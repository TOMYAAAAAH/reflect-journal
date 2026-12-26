import {clearStatsCache} from './stats-cache';

const TOKEN_KEY = 'backoffice-token';

export class InvalidCredentialsError extends Error {}

export function getSession(): boolean {
    return sessionStorage.getItem(TOKEN_KEY) !== null;
}

export function getToken(): string | null {
    return sessionStorage.getItem(TOKEN_KEY);
}

export function clearSession(): void {
    clearStatsCache();
    sessionStorage.removeItem(TOKEN_KEY);
}

export async function login(email: string, password: string): Promise<void> {
    const response = await fetch(
        `${import.meta.env.VITE_API_URL}/v1/admin/login`,
        {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({email, password}),
        },
    );

    if (response.status === 401) throw new InvalidCredentialsError();
    if (!response.ok) throw new Error('Admin login failed');

    const data: unknown = await response.json();
    if (
        typeof data !== 'object' ||
        data === null ||
        !('token' in data) ||
        typeof data.token !== 'string' ||
        !data.token
    ) {
        throw new Error('Invalid admin login response');
    }

    clearStatsCache();
    sessionStorage.setItem(TOKEN_KEY, data.token);
}
