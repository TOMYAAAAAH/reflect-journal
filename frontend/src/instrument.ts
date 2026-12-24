import * as Sentry from '@sentry/react';

Sentry.init({
    dsn: import.meta.env.VITE_SENTRY_DSN,
    environment: import.meta.env.MODE,
    maxBreadcrumbs: 0,
    integrations: [
        Sentry.browserTracingIntegration(),
        Sentry.replayIntegration(),
        Sentry.feedbackIntegration(),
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
        if (typeof error === 'object' && error !== null && 'status' in error &&
            typeof error.status === 'number' && error.status >= 400 && error.status < 500) {
            return null;
        }
        delete event.message;
        delete event.logentry;
        delete event.extra;
        for (const exception of event.exception?.values ?? []) {
            exception.value = '[redacted]';
        }
        return event;
    },
});
