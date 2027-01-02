import Fastify, {FastifyInstance} from 'fastify';
import cors from '@fastify/cors';
import swagger from '@fastify/swagger';
import swaggerUI from '@fastify/swagger-ui';
import routes from './routes';
import fastifyJwt from '@fastify/jwt';
import {captureServerError} from './helper/captureServerError';
import * as Sentry from '@sentry/node';
export function buildApp(): FastifyInstance {
    const app: FastifyInstance = Fastify({
        logger: {level: 'error'},
    });

    app.addHook('onResponse', (request, reply, done) => {
        const statusCode = reply.statusCode;
        if (statusCode >= 400 && statusCode < 500) {
            const route = request.routeOptions.url ?? request.url.split('?')[0];
            Sentry.captureMessage('API client error response', {
                level: 'info',
                tags: {
                    status_code: String(statusCode),
                    method: request.method,
                    route,
                    request_id: request.id,
                },
            });
            done();
            return;
        }

        if (statusCode < 300 || statusCode >= 400) {
            done();
            return;
        }

        const route = request.routeOptions.url ?? request.url.split('?')[0];
        const locationHeader = reply.getHeader('location');
        const location =
            typeof locationHeader === 'string'
                ? locationHeader.split(/[?#]/, 1)[0]
                : 'none';
        const tags = {
            status_code: String(statusCode),
            method: request.method,
            route,
            origin: request.headers.origin ?? 'none',
            location,
            request_id: request.id,
        };

        request.log.error(
            {event: 'unexpected_api_redirect', ...tags},
            'Unexpected API redirect',
        );
        Sentry.captureMessage('Unexpected API redirect', {
            level: 'warning',
            tags,
        });
        done();
    });

    app.register(cors, {
        origin:
            process.env.NODE_ENV === 'development'
                ? true
                : [
                      'https://journal.tomalmarcha.fr',
                      'https://backoffice.journal.tomalmarcha.fr',
                  ],
        methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    });

    // JWT authentication
    app.register(fastifyJwt, {
        secret: process.env.JWT_SECRET || 'supersecret',
        sign: {expiresIn: '365d'},
    });

    app.register(swagger, {
        swagger: {
            info: {
                title: 'Reflect Journal API',
                description: 'API for daily reflection questions and answers',
                version: '1.0',
            },
            host: 'localhost:3000',
            basePath: '/v1',
            schemes: ['http'],
            consumes: ['application/json'],
            produces: ['application/json'],
        },
    });

    app.register(swaggerUI, {
        routePrefix: '/v1/documentation',
        uiConfig: {
            docExpansion: 'list',
            deepLinking: false,
        },
    });

    app.setErrorHandler(async (error: Error, request, reply) => {
        const statusCode = 'statusCode' in error ? error.statusCode : undefined;
        const responseStatusCode =
            typeof statusCode === 'number' &&
            statusCode >= 400 &&
            statusCode < 600
                ? statusCode
                : 500;
        if (responseStatusCode >= 500) {
            app.log.error(
                {
                    event: 'api_request_failed',
                    status_code: responseStatusCode,
                    method: request.method,
                    route: request.routeOptions.url ?? 'unknown',
                    request_id: request.id,
                },
                'API request failed',
            );
            captureServerError(error, request);
        }
        await reply.status(responseStatusCode).send({
            error:
                responseStatusCode >= 500
                    ? 'Internal Server Error'
                    : error.message,
            message:
                process.env.NODE_ENV === 'development'
                    ? error.message
                    : undefined,
        });
    });

    app.register(routes, {prefix: '/v1'});

    return app;
}
