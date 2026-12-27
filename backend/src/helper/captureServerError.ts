import * as Sentry from '@sentry/node';
import type {FastifyRequest} from 'fastify';

export function captureServerError(
    error: unknown,
    request: FastifyRequest,
): void {
    const route = request.routeOptions.url;
    const sensitive =
        request.method === 'POST' &&
        (route === '/v1/login' ||
            route === '/v1/admin/login' ||
            route === '/v1/register' ||
            route === '/v1/answers/question/:questionId/year/:year' ||
            route?.startsWith('/v1/push/') === true);
    Sentry.captureException(error, {
        level: 'error',
        tags: {sensitive: String(sensitive)},
    });
}
