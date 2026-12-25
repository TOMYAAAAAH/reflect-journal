import {FastifyReply, FastifyRequest} from 'fastify';
import {prisma} from '../prisma/prisma';

type AdminPayload = {userId?: unknown; scope?: unknown; exp?: unknown};

export async function requireAdmin(request: FastifyRequest, reply: FastifyReply) {
    let payload: AdminPayload;
    try {
        payload = await request.jwtVerify<AdminPayload>();
    } catch {
        return reply.status(401).send({error: 'Not authenticated'});
    }

    if (!payload || payload.scope !== 'admin' || typeof payload.exp !== 'number' ||
        typeof payload.userId !== 'string' || !/^[1-9]\d*$/.test(payload.userId) ||
        !Number.isSafeInteger(Number(payload.userId)) || Number(payload.userId) > 2147483647) {
        return reply.status(401).send({error: 'Not authenticated'});
    }

    const user = await prisma.users.findUnique({where: {id: Number(payload.userId)}});
    if (!user?.is_admin) return reply.status(403).send({error: 'Forbidden'});
}
