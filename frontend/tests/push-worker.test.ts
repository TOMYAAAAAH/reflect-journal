import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {describe, expect, it, vi} from 'vitest';

type TestEvent = {
    data?: {json: () => unknown};
    notification: {close: () => void};
    waitUntil: (promise: Promise<unknown>) => void;
};

function worker() {
    const listeners = new Map<string, (event: TestEvent) => void>();
    const showNotification = vi.fn(async () => {});
    const focus = vi.fn(async () => {});
    const openWindow = vi.fn(async () => {});
    const matchAll = vi.fn(
        async () => [] as {url: string; focus: typeof focus}[],
    );
    const logError = vi.fn();
    const self = {
        addEventListener: (name: string, handler: (event: TestEvent) => void) =>
            listeners.set(name, handler),
        registration: {showNotification},
        clients: {matchAll, openWindow},
        location: {origin: 'https://journal.example'},
        skipWaiting: async () => {},
    };
    const source = readFileSync(
        new URL('../public/push-sw.js', import.meta.url),
        'utf8',
    );
    runInNewContext(source, {self, URL, console: {error: logError}});
    async function dispatch(name: string, data?: {json: () => unknown}) {
        let pending: Promise<unknown> | undefined;
        const close = vi.fn();
        const handler = listeners.get(name);
        if (!handler) throw new Error(`Missing ${name} handler`);
        handler({
            data,
            notification: {close},
            waitUntil: (promise) => {
                pending = promise;
            },
        });
        if (!pending) throw new Error('Event was not kept alive');
        await pending;
        return {close};
    }
    return {dispatch, showNotification, focus, openWindow, matchAll, logError};
}

describe('push service worker', () => {
    it('displays the question and uses a per-day notification tag', async () => {
        const sw = worker();
        await sw.dispatch('push', {
            json: () => ({
                question: 'Comment allez-vous ?',
                date: '2026-03-10',
            }),
        });
        expect(sw.showNotification).toHaveBeenCalledWith(
            'Question du jour',
            expect.objectContaining({
                body: 'Comment allez-vous ?',
                tag: 'daily-question-2026-03-10',
            }),
        );
    });

    it('reports an invalid payload and displays a fallback notification', async () => {
        const sw = worker();
        await sw.dispatch('push', {
            json: () => {
                throw new Error('Invalid JSON');
            },
        });
        expect(sw.logError).toHaveBeenCalled();
        expect(sw.showNotification).toHaveBeenCalledWith(
            'Question du jour',
            expect.objectContaining({
                body: 'Votre question du jour vous attend.',
            }),
        );
    });

    it('labels test notifications separately from daily reminders', async () => {
        const sw = worker();
        await sw.dispatch('push', {
            json: () => ({test: true, question: 'Test', date: '2026-03-10'}),
        });
        expect(sw.showNotification).toHaveBeenCalledWith(
            'Test de notification',
            expect.objectContaining({body: 'Test', tag: 'test-notification'}),
        );
    });

    it('focuses an open today page when a notification is clicked', async () => {
        const sw = worker();
        sw.matchAll.mockResolvedValue([
            {url: 'https://journal.example/', focus: sw.focus},
        ]);
        const {close} = await sw.dispatch('notificationclick');
        expect(close).toHaveBeenCalledOnce();
        expect(sw.focus).toHaveBeenCalledOnce();
        expect(sw.openWindow).not.toHaveBeenCalled();
    });

    it('opens the today page without disturbing another page', async () => {
        const sw = worker();
        sw.matchAll.mockResolvedValue([
            {url: 'https://journal.example/day/1/1', focus: sw.focus},
        ]);
        await sw.dispatch('notificationclick');
        expect(sw.openWindow).toHaveBeenCalledWith('/');
        expect(sw.focus).not.toHaveBeenCalled();
    });
});
