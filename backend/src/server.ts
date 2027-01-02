import './instrument';
import * as Sentry from '@sentry/node';
import {buildApp} from './app';

const fastify = buildApp();

const start = async (): Promise<void> => {
    try {
        const port = parseInt(process.env.PORT || '3000');
        await fastify.listen({port, host: '0.0.0.0'});
        console.log(`🚀 Server is running on http://localhost:${port}/v1`);
        console.log(
            `📚 Documentation available at http://localhost:${port}/v1/documentation`,
        );
    } catch (err) {
        fastify.log.error(
            {event: 'server_start_failed'},
            'Server failed to start',
        );
        Sentry.captureException(err, {
            level: 'error',
            tags: {sensitive: 'true'},
        });
        await Sentry.flush(2000);
        process.exit(1);
    }
};
start();
