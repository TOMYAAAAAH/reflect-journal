import dotenv from 'dotenv';
import * as Sentry from '@sentry/node';

dotenv.config();

Sentry.init({
    dsn: process.env.SENTRY_DSN,
    environment: process.env.NODE_ENV,
    integrations: [
        Sentry.consoleLoggingIntegration(),
        Sentry.pinoIntegration(),
    ],
    defaultIntegrations: false,
    maxBreadcrumbs: 0,
    dataCollection: {
        userInfo: false,
        cookies: false,
        httpHeaders: false,
        httpBodies: [],
        urlQueryParams: false,
        stackFrameVariables: false,
    },
    beforeSend(event) {
        delete event.extra;
        if (event.tags?.sensitive === 'true') {
            delete event.message;
            delete event.logentry;
            for (const exception of event.exception?.values ?? []) {
                exception.value = '[redacted]';
            }
        }
        return event;
    },
});
