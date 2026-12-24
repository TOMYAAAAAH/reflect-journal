import {beforeEach, describe, expect, it, vi} from 'vitest';
import * as Sentry from '@sentry/react';

vi.mock('@sentry/react', () => ({
    init: vi.fn(),
    browserTracingIntegration: vi.fn(() => ({name: 'BrowserTracing'})),
    replayIntegration: vi.fn(() => ({name: 'Replay'})),
    feedbackIntegration: vi.fn(() => ({name: 'Feedback'})),
}));

describe('Sentry privacy', () => {
    beforeEach(async () => {
        vi.resetModules();
        vi.clearAllMocks();
        await import('../src/instrument');
    });

    it('removes error messages and extra data while preserving stack traces', () => {
        const options = vi.mocked(Sentry.init).mock.calls[0][0]!;
        const event = {
            message: 'password',
            extra: {body: 'private answer'},
            exception: {values: [{type: 'Error', value: 'private answer', stacktrace: {frames: [{filename: 'app.js'}]}}]},
        };
        const result = options.beforeSend!(event, {});

        expect(result).toMatchObject({
            exception: {values: [{type: 'Error', value: '[redacted]', stacktrace: {frames: [{filename: 'app.js'}]}}]},
        });
        expect(result).not.toHaveProperty('message');
        expect(result).not.toHaveProperty('extra');
        expect(options.dataCollection?.httpBodies).toEqual([]);
        expect(options.maxBreadcrumbs).toBe(0);
    });

    it('does not report expected client response errors', () => {
        const options = vi.mocked(Sentry.init).mock.calls[0][0]!;
        expect(options.beforeSend!({}, {originalException: {status: 401}})).toBeNull();
    });

    it('enables tracing, replay, and feedback with limited sampling and API-only trace headers', () => {
        const options = vi.mocked(Sentry.init).mock.calls[0][0]!;

        expect(Sentry.browserTracingIntegration).toHaveBeenCalledOnce();
        expect(Sentry.replayIntegration).toHaveBeenCalledOnce();
        expect(Sentry.feedbackIntegration).toHaveBeenCalledOnce();
        expect(options.tracesSampleRate).toBe(0.1);
        expect(options.tracePropagationTargets).toEqual(['http://localhost:3000']);
        expect(options.replaysSessionSampleRate).toBe(0.1);
        expect(options.replaysOnErrorSampleRate).toBe(1.0);
    });
});
