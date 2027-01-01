import '../instrument';
import * as Sentry from '@sentry/node';
import {prisma} from '../prisma/prisma';
import {runReminderJob} from '../services/reminderJob';

async function main() {
    const totals = await runReminderJob();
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
