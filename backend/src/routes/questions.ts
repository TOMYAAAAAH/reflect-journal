import {FastifyInstance} from 'fastify';
import {prisma} from '../prisma/prisma';
import {captureServerError} from '../helper/captureServerError';
import {getUserIdFromToken} from '../helper/getUserIdFromToken';

export default async function questionsRoutes(fastify: FastifyInstance) {
    fastify.get('/questions/day/:month/:day', async (request, reply) => {
        const {month, day} = request.params as {month: string; day: string};

        if (
            !Number.isInteger(Number(month)) ||
            !Number.isInteger(Number(day))
        ) {
            return reply.status(400).send({error: 'Invalid date'});
        }

        try {
            let playlistId = 1;
            if (request.headers.authorization) {
                let userId: number;
                try {
                    userId = await getUserIdFromToken(request);
                } catch {
                    return reply.status(401).send({error: 'Not authenticated'});
                }
                const user = await prisma.users.findUnique({
                    where: {id: userId},
                    select: {default_playlist_id: true},
                });
                if (!user)
                    return reply.status(404).send({error: 'User not found'});
                playlistId = user.default_playlist_id;
            }
            const question = await prisma.questions.findFirst({
                where: {
                    month: Number(month),
                    day: Number(day),
                    playlist_id: playlistId,
                },
            });

            if (!question) {
                return reply.status(404).send({error: 'Question not found'});
            }

            return reply.status(200).send({question});
        } catch (err) {
            console.error('Question request failed');
            captureServerError(err, request);
            return reply.status(500).send({error: 'Failed to fetch question'});
        }
    });
}
