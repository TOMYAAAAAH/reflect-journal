import {FastifyInstance} from 'fastify';
import {prisma} from '../prisma/prisma';
import bcrypt from 'bcrypt';
import {getUserIdFromToken} from '../helper/getUserIdFromToken';
import {isValidTimeZone} from '../helper/validateTimeZone';

export default async function authenticationRoutes(fastify: FastifyInstance) {
    fastify.post('/login', async (request, reply) => {
        const {email, password, timeZone} = request.body as {
            email: string;
            password: string;
            timeZone?: unknown;
        };
        if (timeZone !== undefined && !isValidTimeZone(timeZone)) {
            return reply.status(400).send({error: 'Invalid time zone'});
        }

        const user = await prisma.users.findUnique({where: {email: email}});

        if (!user)
            return reply.status(401).send({error: 'Invalid credentials'});

        const valid = await bcrypt.compare(password, user.password);
        if (!valid)
            return reply.status(401).send({error: 'Invalid credentials'});

        if (typeof timeZone === 'string') {
            await prisma.users.update({
                where: {id: user.id},
                data: {time_zone: timeZone},
            });
        }

        const token = fastify.jwt.sign({userId: user.id.toString()});

        return reply
            .status(200)
            .send({
                token,
                user: {
                    id: user.id,
                    email: user.email,
                    timeZone: timeZone ?? user.time_zone,
                },
            });
    });

    fastify.post('/register', async (request, reply) => {
        const {email, password, timeZone} = request.body as {
            email: string;
            password: string;
            timeZone?: unknown;
        };
        if (timeZone !== undefined && !isValidTimeZone(timeZone)) {
            return reply.status(400).send({error: 'Invalid time zone'});
        }

        const existingUser = await prisma.users.findUnique({
            where: {email: email},
        });
        if (existingUser)
            return reply.status(409).send({error: 'User already exists'});

        const hashedPassword = await bcrypt.hash(password, 10);

        const user = await prisma.users.create({
            data: {
                email: email,
                password: hashedPassword,
                time_zone: typeof timeZone === 'string' ? timeZone : undefined,
            },
        });

        const token = fastify.jwt.sign({userId: user.id.toString()});

        return reply
            .status(200)
            .send({
                token,
                user: {
                    id: user.id,
                    email: user.email,
                    timeZone: user.time_zone,
                },
            });
    });

    fastify.get('/me', async (request, reply) => {
        let userId: number;
        try {
            userId = await getUserIdFromToken(request);
        } catch {
            return reply.status(401).send({error: 'Not authenticated'});
        }

        const user = await prisma.users.findUnique({
            where: {id: userId},
        });

        if (!user) return reply.status(404).send({error: 'User not found'});

        const userDto = {
            email: user.email,
            name: user.name,
            playlistId: user.default_playlist_id,
            createdAt: user.created_at,
        };

        return reply.status(200).send({user: userDto});
    });
}
