import {describe, expect, it, vi} from 'vitest';
import Fastify from 'fastify';
import * as Sentry from '@sentry/node';
import {captureServerError} from '../src/helper/captureServerError';

vi.mock('@sentry/node', () => ({
    init: vi.fn(),
    captureException: vi.fn(),
    consoleLoggingIntegration: vi.fn(() => ({name: 'ConsoleLogs'})),
    pinoIntegration: vi.fn(() => ({name: 'Pino'})),
}));
vi.mock('dotenv', () => ({default: {config: vi.fn()}}));

describe('Sentry privacy', () => {
    it('redacts sensitive error messages without removing stack traces', async () => {
        await import('../src/instrument');
        const options = vi.mocked(Sentry.init).mock.calls[0][0]!;
        const event = {
            tags: {sensitive: 'true'},
            extra: {body: 'password'},
            exception: {
                values: [
                    {
                        type: 'Error',
                        value: 'private answer',
                        stacktrace: {frames: [{filename: 'app.js'}]},
                    },
                ],
            },
        };
        const result = options.beforeSend!(event, {});
        expect(result).toMatchObject({
            exception: {
                values: [
                    {
                        type: 'Error',
                        value: '[redacted]',
                        stacktrace: {frames: [{filename: 'app.js'}]},
                    },
                ],
            },
        });
        expect(result).not.toHaveProperty('extra');
        expect(options.dataCollection?.httpBodies).toEqual([]);
        expect(options.maxBreadcrumbs).toBe(0);
        expect(options.integrations).toEqual([
            expect.objectContaining({name: 'ConsoleLogs'}),
            expect.objectContaining({name: 'Pino'}),
        ]);
    });

    it('marks login, registration and answer submissions as sensitive', async () => {
        const app = Fastify();
        await app.register(
            async (routes) => {
                const paths = [
                    '/login',
                    '/admin/login',
                    '/register',
                    '/answers/question/:questionId/year/:year',
                    '/push/subscribe',
                    '/other',
                ];
                for (const path of paths) {
                    routes.post(path, async (request) => {
                        captureServerError(new Error('failure'), request);
                        return {};
                    });
                }
            },
            {prefix: '/v1'},
        );
        try {
            for (const path of [
                '/v1/login',
                '/v1/admin/login',
                '/v1/register',
                '/v1/answers/question/1/year/2026',
                '/v1/push/subscribe',
                '/v1/other',
            ]) {
                await app.inject({method: 'POST', url: path});
            }
            expect(
                vi
                    .mocked(Sentry.captureException)
                    .mock.calls.map((call) => call[1]),
            ).toEqual([
                {level: 'error', tags: {sensitive: 'true'}},
                {level: 'error', tags: {sensitive: 'true'}},
                {level: 'error', tags: {sensitive: 'true'}},
                {level: 'error', tags: {sensitive: 'true'}},
                {level: 'error', tags: {sensitive: 'true'}},
                {level: 'error', tags: {sensitive: 'false'}},
            ]);
        } finally {
            await app.close();
        }
    });
});
