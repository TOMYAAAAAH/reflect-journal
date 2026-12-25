import {FastifyInstance} from 'fastify';
import bcrypt from 'bcrypt';
import {prisma} from '../prisma/prisma';

export default async function adminAuthenticationRoutes(fastify: FastifyInstance) {
    fastify.post('/admin/login', async (request, reply) => {
        const body = request.body as {email?: unknown; password?: unknown} | null;
        if (!body || typeof body.email !== 'string' || typeof body.password !== 'string') {
            return reply.status(400).send({error: 'Email and password are required'});
        }

        const user = await prisma.users.findUnique({where: {email: body.email}});
        if (!user || !await bcrypt.compare(body.password, user.password) || !user.is_admin) {
            return reply.status(401).send({error: 'Invalid credentials'});
        }

        const token = fastify.jwt.sign({userId: user.id.toString(), scope: 'admin'}, {expiresIn: '7d'});
        return reply.status(200).send({token, user: {id: user.id, email: user.email}});
    });
}
