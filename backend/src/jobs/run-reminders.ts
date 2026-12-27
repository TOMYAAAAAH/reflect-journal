import 'dotenv/config';
import {prisma} from '../prisma/prisma';
import {createSafePushAgent} from '../services/pushDestination';
import {configurePushDelivery, sendPush} from '../services/pushDelivery';
import {reminderRepository} from '../services/reminderRepository';
import {runReminderScheduler} from '../services/reminderScheduler';

async function main() {
    configurePushDelivery();
    const totals = await runReminderScheduler({
        repository: reminderRepository,
        createAgent: createSafePushAgent,
        now: () => new Date(),
        send: sendPush,
        report: (event, subscriptionId, statusCode) => {
            console.error(JSON.stringify({event, subscriptionId, statusCode}));
        },
    });
    console.log(JSON.stringify({event: 'reminder_job_complete', ...totals}));
    if (totals.failed > 0) process.exitCode = 1;
}

main()
    .catch(() => {
        console.error(
            'Reminder job failed; check configuration and database availability.',
        );
        process.exitCode = 1;
    })
    .finally(async () => {
        try {
            await prisma.$disconnect();
        } catch {
            console.error('Unable to close the reminder database connection.');
            process.exitCode = 1;
        }
    });
