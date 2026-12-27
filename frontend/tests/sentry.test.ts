import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import * as Sentry from '@sentry/react';

vi.mock('@sentry/react', () => ({
    init: vi.fn(),
    browserTracingIntegration: vi.fn(() => ({name: 'BrowserTracing'})),
    replayIntegration: vi.fn(() => ({name: 'Replay'})),
    consoleLoggingIntegration: vi.fn(() => ({name: 'ConsoleLogging'})),
    feedbackIntegration: vi.fn(() => ({name: 'Feedback'})),
}));

describe('Sentry privacy', () => {
    beforeEach(async () => {
        vi.resetModules();
        vi.clearAllMocks();
        vi.stubEnv('PROD', true);
        await import('../src/instrument');
    });

    afterEach(() => {
        vi.unstubAllEnvs();
    });

    it('does not initialize Sentry in development', async () => {
        vi.resetModules();
        vi.clearAllMocks();
        vi.stubEnv('PROD', false);

        await import('../src/instrument');

        expect(Sentry.init).not.toHaveBeenCalled();
    });

    it('redacts sensitive fields while preserving useful error details', () => {
        const options = vi.mocked(Sentry.init).mock.calls[0][0]!;
        const event = {
            message: 'Request failed',
            extra: {content: 'private answer', password: 'secret'},
            exception: {
                values: [
                    {
                        type: 'Error',
                        value: 'Network error',
                        stacktrace: {frames: [{filename: 'app.js'}]},
                    },
                ],
            },
        };
        const result = options.beforeSend!(event, {});

        expect(result).toMatchObject({
            message: 'Request failed',
            extra: {content: '[redacted]', password: '[redacted]'},
            exception: {
                values: [
                    {
                        type: 'Error',
                        value: 'Network error',
                        stacktrace: {frames: [{filename: 'app.js'}]},
                    },
                ],
            },
        });
        expect(options.dataCollection?.httpBodies).toEqual([]);
    });

    it('redacts sensitive fields in logs without removing the log message', () => {
        const options = vi.mocked(Sentry.init).mock.calls[0][0]!;
        const log = {
            level: 'error' as const,
            message: 'Request failed',
            attributes: {content: 'private answer', password: 'secret'},
        };

        expect(options.beforeSendLog!(log)).toEqual({
            level: 'error',
            message: 'Request failed',
            attributes: {content: '[redacted]', password: '[redacted]'},
        });
    });

    it('does not report expected client response errors', () => {
        const options = vi.mocked(Sentry.init).mock.calls[0][0]!;
        expect(
            options.beforeSend!(
                {
                    type: undefined,
                },
                {originalException: {status: 401}},
            ),
        ).toBeNull();
    });

    it('enables tracing, replay, and console logging with limited sampling and API-only trace headers', () => {
        const options = vi.mocked(Sentry.init).mock.calls[0][0]!;

        expect(Sentry.browserTracingIntegration).toHaveBeenCalledOnce();
        expect(Sentry.replayIntegration).toHaveBeenCalledOnce();
        expect(Sentry.consoleLoggingIntegration).toHaveBeenCalledOnce();
        expect(options.tracesSampleRate).toBe(0.1);
        expect(options.tracePropagationTargets).toEqual([
            'http://localhost:3000',
        ]);
        expect(options.replaysSessionSampleRate).toBe(0.1);
        expect(options.replaysOnErrorSampleRate).toBe(1.0);
    });
});
