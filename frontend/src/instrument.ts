import * as Sentry from '@sentry/react';

function redactSensitiveFields(value: unknown): void {
    if (typeof value !== 'object' || value === null) {
        return;
    }

    for (const [key, child] of Object.entries(value)) {
        if (/^(?:password\d*|content|answer[_-]?text)$/i.test(key)) {
            Reflect.set(value, key, '[redacted]');
        } else {
            redactSensitiveFields(child);
        }
    }
}

if (import.meta.env.PROD) {
    Sentry.init({
        dsn: import.meta.env.VITE_SENTRY_DSN,
        environment: import.meta.env.MODE,
        integrations: [
            Sentry.browserTracingIntegration(),
            Sentry.replayIntegration(),
            Sentry.consoleLoggingIntegration({
                levels: ['log', 'warn', 'error'],
            }),
        ],
        tracesSampleRate: 0.1,
        tracePropagationTargets: [new URL(import.meta.env.VITE_API_URL).origin],
        replaysSessionSampleRate: 0.1,
        replaysOnErrorSampleRate: 1.0,
        dataCollection: {
            userInfo: false,
            cookies: false,
            httpHeaders: false,
            httpBodies: [],
            urlQueryParams: false,
            stackFrameVariables: false,
        },
        beforeSend(event, hint) {
            const error = hint.originalException;
            if (
                typeof error === 'object' &&
                error !== null &&
                'status' in error &&
                typeof error.status === 'number' &&
                error.status >= 400 &&
                error.status < 500
            ) {
                return null;
            }
            redactSensitiveFields(event);
            return event;
        },
        beforeSendLog(log) {
            redactSensitiveFields(log);
            return log;
        },
    });
}
