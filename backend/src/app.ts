import Fastify, {FastifyInstance} from 'fastify';
import cors from '@fastify/cors';
import swagger from '@fastify/swagger';
import swaggerUI from '@fastify/swagger-ui';
import routes from './routes';
import fastifyJwt from "@fastify/jwt";
import {captureServerError} from './helper/captureServerError';
export function buildApp(): FastifyInstance {
    const app: FastifyInstance = Fastify({
        logger: {level: 'error'},
    });

    app.register(cors, {
        origin: process.env.NODE_ENV === 'development'
            ? true
            : ['https://journal.tomalmarcha.fr', 'https://backoffice.journal.tomalmarcha.fr'],
        methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    });

    // JWT authentication
    app.register(fastifyJwt, {
        secret: process.env.JWT_SECRET || 'supersecret',
        sign: {expiresIn: '365d'}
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
        // Log and respond
        app.log.error(error);
        const statusCode = 'statusCode' in error ? error.statusCode : undefined;
        if (typeof statusCode !== 'number' || statusCode >= 500) {
            captureServerError(error, request);
        }
        await reply.status(500).send({
            error: 'Internal Server Error',
            message: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    });

    app.register(routes, {prefix: '/v1'});

    return app;
}