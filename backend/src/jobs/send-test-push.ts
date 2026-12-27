import 'dotenv/config';
import {prisma} from '../prisma/prisma';
import {configurePushDelivery, sendPush} from '../services/pushDelivery';
import {createSafePushAgent} from '../services/pushDestination';

async function main() {
    if (process.env.NODE_ENV !== 'development') {
        throw new Error('Test push is available only in development');
    }
    const argument = process.argv[2];
    if (
        process.argv.length !== 3 ||
        !argument ||
        !/^[1-9]\d*$/.test(argument) ||
        !Number.isSafeInteger(Number(argument)) ||
        Number(argument) > 2147483647
    ) {
        throw new Error('Provide one subscription ID');
    }
    const subscription = await prisma.push_subscriptions.findUnique({
        where: {id: Number(argument)},
        select: {endpoint: true, p256dh: true, auth: true},
    });
    if (!subscription) throw new Error('Subscription not found');
    configurePushDelivery();
    const agent = await createSafePushAgent(subscription.endpoint);
    try {
        await sendPush(
            subscription,
            JSON.stringify({
                test: true,
                question: 'Ceci est une notification de test.',
                date: new Date().toISOString().slice(0, 10),
            }),
            60,
            agent,
        );
    } finally {
        agent.destroy();
    }
    console.log('Test notification accepted by the push service.');
}

main()
    .catch((error: unknown) => {
        const message =
            error instanceof Error &&
            [
                'Test push is available only in development',
                'Provide one subscription ID',
                'Subscription not found',
                'Missing VAPID configuration',
                'VAPID key pair does not match',
                'Unsupported push service',
                'Push service resolved to an unsafe address',
            ].includes(error.message)
                ? error.message
                : 'Test push failed; check configuration and provider connectivity.';
        console.error(message);
        if (
            typeof error === 'object' &&
            error !== null &&
            'statusCode' in error &&
            typeof error.statusCode === 'number'
        ) {
            console.error(`Push provider HTTP status: ${error.statusCode}`);
        }
        process.exitCode = 1;
    })
    .finally(async () => {
        try {
            await prisma.$disconnect();
        } catch {
            console.error('Unable to close the test push database connection.');
            process.exitCode = 1;
        }
    });
