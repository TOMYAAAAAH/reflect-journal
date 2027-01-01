import {timingSafeEqual} from 'node:crypto';
import type {FastifyInstance} from 'fastify';
import {runReminderJob} from '../services/reminderJob';

let isRunning = false;

function hasValidToken(
    authorization: string | undefined,
    expectedToken: string,
): boolean {
    const prefix = 'Bearer ';
    if (!authorization?.startsWith(prefix)) return false;

    const provided = Buffer.from(authorization.slice(prefix.length));
    const expected = Buffer.from(expectedToken);
    return (
        provided.length === expected.length &&
        provided.length > 0 &&
        timingSafeEqual(provided, expected)
    );
}

export default async function reminderJobRoutes(fastify: FastifyInstance) {
    fastify.post('/internal/jobs/reminders', async (request, reply) => {
        const expectedToken = process.env.REMINDER_JOB_TOKEN;
        if (!expectedToken) {
            request.log.error('REMINDER_JOB_TOKEN is not configured');
            return reply
                .status(503)
                .send({error: 'Reminder job is not configured'});
        }
        if (!hasValidToken(request.headers.authorization, expectedToken)) {
            return reply.status(401).send({error: 'Unauthorized'});
        }
        if (isRunning) {
            return reply
                .status(409)
                .send({error: 'Reminder job already running'});
        }

        isRunning = true;
        try {
            const totals = await runReminderJob();
            return reply.status(totals.failed > 0 ? 500 : 200).send({
                timestamp: new Date().toISOString(),
                event: 'reminder_job_complete',
                ...totals,
            });
        } finally {
            isRunning = false;
        }
    });
}
