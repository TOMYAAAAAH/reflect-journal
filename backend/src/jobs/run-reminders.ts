import '../instrument';
import * as Sentry from '@sentry/node';
import {prisma} from '../prisma/prisma';
import {createSafePushAgent} from '../services/pushDestination';
import {configurePushDelivery, sendPush} from '../services/pushDelivery';
import {reminderRepository} from '../services/reminderRepository';
import {runReminderScheduler} from '../services/reminderScheduler';

async function main() {
    Sentry.logger.info('reminder_job_started');
    configurePushDelivery();
    const totals = await runReminderScheduler({
        repository: reminderRepository,
        createAgent: createSafePushAgent,
        now: () => new Date(),
        send: sendPush,
        report: (event, subscriptionId, statusCode) => {
            const attributes =
                statusCode === undefined
                    ? {subscriptionId}
                    : {subscriptionId, statusCode};
            if (
                event === 'invalid_time_zone' ||
                event === 'question_not_found' ||
                event.endsWith('_failed')
            ) {
                console.error(JSON.stringify({event, ...attributes}));
                Sentry.logger.error(event, attributes);
            } else {
                Sentry.logger.info(event, attributes);
            }
        },
    });
    console.log(JSON.stringify({event: 'reminder_job_complete', ...totals}));
    Sentry.logger.info('reminder_job_complete', totals);
    if (totals.failed > 0) process.exitCode = 1;
}

main()
    .catch(() => {
        console.error(
            'Reminder job failed; check configuration and database availability.',
        );
        Sentry.logger.error('reminder_job_failed');
        process.exitCode = 1;
    })
    .finally(async () => {
        try {
            await prisma.$disconnect();
        } catch {
            console.error('Unable to close the reminder database connection.');
            Sentry.logger.error('reminder_database_disconnect_failed');
            process.exitCode = 1;
        }
        try {
            if (!(await Sentry.flush(2000))) {
                console.error('Unable to flush reminder logs to Sentry.');
            }
        } catch {
            console.error('Unable to flush reminder logs to Sentry.');
        }
    });
