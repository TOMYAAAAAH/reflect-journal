import {createHash} from 'node:crypto';
import type {FastifyInstance} from 'fastify';
import {getUserIdFromToken} from '../helper/getUserIdFromToken';
import {isValidTimeZone} from '../helper/validateTimeZone';
import {prisma} from '../prisma/prisma';
import {captureServerError} from '../helper/captureServerError';
import {isAllowedPushEndpoint} from '../services/pushDestination';

function endpointHash(endpoint: unknown): string | null {
    if (typeof endpoint !== 'string' || endpoint.length > 4096) return null;
    try {
        const url = new URL(endpoint);
        if (
            url.protocol !== 'https:' ||
            url.username ||
            url.password ||
            url.hash
        )
            return null;
    } catch {
        return null;
    }
    return createHash('sha256').update(endpoint, 'utf8').digest('hex');
}

function validKey(value: unknown, length: number): value is string {
    if (typeof value !== 'string' || !/^[A-Za-z0-9_-]+$/.test(value))
        return false;
    const bytes = Buffer.from(value, 'base64url');
    return (
        bytes.length === length &&
        bytes.toString('base64url') === value &&
        (length !== 65 || bytes[0] === 4)
    );
}

export default async function pushSubscriptionRoutes(fastify: FastifyInstance) {
    fastify.setErrorHandler((error, request, reply) => {
        const statusCode =
            typeof error === 'object' && error !== null && 'statusCode' in error
                ? error.statusCode
                : undefined;
        const status =
            typeof statusCode === 'number' &&
            statusCode >= 400 &&
            statusCode < 500
                ? statusCode
                : 500;
        if (status === 500) {
            request.log.error(
                {event: 'push_request_failed'},
                'Push request failed',
            );
            captureServerError(new Error('Push request failed'), request);
        }
        return reply.status(status).send({
            error: status === 500 ? 'Push request failed' : 'Invalid request',
        });
    });
    fastify.addHook('preHandler', async (request, reply) => {
        try {
            await getUserIdFromToken(request);
        } catch {
            return reply.status(401).send({error: 'Not authenticated'});
        }
    });

    fastify.get('/push/public-key', async (_request, reply) => {
        const publicKey = process.env.VAPID_PUBLIC_KEY;
        if (!validKey(publicKey, 65)) {
            return reply
                .status(503)
                .send({error: 'Push notifications are not configured'});
        }
        return {publicKey};
    });

    fastify.post('/push/status', async (request, reply) => {
        const body = request.body as {endpoint?: unknown} | null;
        const hash = endpointHash(body?.endpoint);
        if (!hash) return reply.status(400).send({error: 'Invalid endpoint'});
        const userId = await getUserIdFromToken(request);
        const subscription = await prisma.push_subscriptions.findUnique({
            where: {endpoint_hash: hash},
        });
        return {enabled: subscription?.user_id === userId};
    });

    fastify.post('/push/subscribe', async (request, reply) => {
        const body = request.body as {
            endpoint?: unknown;
            expirationTime?: unknown;
            keys?: {p256dh?: unknown; auth?: unknown};
            timeZone?: unknown;
        } | null;
        const hash = endpointHash(body?.endpoint);
        const expirationTime = body?.expirationTime;
        const p256dh = body?.keys?.p256dh;
        const auth = body?.keys?.auth;
        if (
            !hash ||
            typeof body?.endpoint !== 'string' ||
            !validKey(p256dh, 65) ||
            !validKey(auth, 16) ||
            (body.timeZone !== undefined && !isValidTimeZone(body.timeZone)) ||
            (expirationTime !== null &&
                (typeof expirationTime !== 'number' ||
                    !Number.isSafeInteger(expirationTime) ||
                    expirationTime < 0 ||
                    expirationTime > 253402300799999))
        ) {
            return reply.status(400).send({error: 'Invalid subscription'});
        }
        if (!isAllowedPushEndpoint(body.endpoint)) {
            return reply.status(400).send({error: 'Unsupported push service'});
        }
        const userId = await getUserIdFromToken(request);
        const {endpoint, timeZone} = body;
        const expiresAt =
            expirationTime === null ? null : new Date(expirationTime);
        await prisma.$transaction(async (tx) => {
            const existing = await tx.push_subscriptions.findUnique({
                where: {endpoint_hash: hash},
            });
            const subscription = await tx.push_subscriptions.upsert({
                where: {endpoint_hash: hash},
                create: {
                    user_id: userId,
                    endpoint,
                    endpoint_hash: hash,
                    p256dh,
                    auth,
                    expires_at: expiresAt,
                },
                update: {
                    user_id: userId,
                    endpoint,
                    p256dh,
                    auth,
                    expires_at: expiresAt,
                },
            });
            if (existing && existing.user_id !== userId) {
                await tx.push_delivery_attempts.deleteMany({
                    where: {subscription_id: subscription.id},
                });
            }
            if (typeof timeZone === 'string') {
                await tx.users.update({
                    where: {id: userId},
                    data: {time_zone: timeZone},
                });
            }
        });
        return {enabled: true};
    });

    fastify.post('/push/unsubscribe', async (request, reply) => {
        const body = request.body as {endpoint?: unknown} | null;
        const hash = endpointHash(body?.endpoint);
        if (!hash) return reply.status(400).send({error: 'Invalid endpoint'});
        const userId = await getUserIdFromToken(request);
        await prisma.push_subscriptions.deleteMany({
            where: {endpoint_hash: hash, user_id: userId},
        });
        return reply.status(204).send();
    });
}
