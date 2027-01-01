import * as Sentry from '@sentry/node';
import {createSafePushAgent} from './pushDestination';
import {configurePushDelivery, sendPush} from './pushDelivery';
import {reminderRepository} from './reminderRepository';
import {runReminderScheduler} from './reminderScheduler';

export async function runReminderJob() {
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
                console.error(
                    JSON.stringify({
                        timestamp: new Date().toISOString(),
                        event,
                        ...attributes,
                    }),
                );
                Sentry.logger.error(event, attributes);
            } else {
                Sentry.logger.info(event, attributes);
            }
        },
    });
    console.log(
        JSON.stringify({
            timestamp: new Date().toISOString(),
            event: 'reminder_job_complete',
            ...totals,
        }),
    );
    Sentry.logger.info('reminder_job_complete', totals);
    return totals;
}
