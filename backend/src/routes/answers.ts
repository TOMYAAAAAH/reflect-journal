import {FastifyInstance, FastifyRequest} from 'fastify';
import {prisma} from '../prisma/prisma';
import {getUserIdFromToken} from "../helper/getUserIdFromToken";
import getValidatedPlaylistId from '../helper/validatePlaylistId';
import {createAnswerEncryptionService} from '../services/answer-encryption';

export default async function answersRoutes(fastify: FastifyInstance) {
    const answerEncryption = createAnswerEncryptionService(process.env.ANSWER_ENCRYPTION_KEY);

    fastify.get('/answers/day/:month/:day', async (request, reply) => {
        const {month, day} = request.params as { month: string, day: string }

        if (!Number.isInteger(Number(month)) || !Number.isInteger(Number(day))) {
            return reply.status(400).send({error: 'Invalid date'});
        }

        const {playlist_id} = request.query as { playlist_id?: string }
        const validatedPlaylistId = getValidatedPlaylistId(playlist_id);
        if (validatedPlaylistId === -1) {
            return reply.status(400).send({error: 'Invalid playlist ID'});
        }

        let userId: number;
        try {
            userId = await getUserIdFromToken(request)
        } catch {
            return reply.status(401).send({error: 'Not authenticated'})
        }

        try {
            const question = await prisma.questions.findFirst({
                where: {
                    month: Number(month),
                    day: Number(day),
                    playlist_id: validatedPlaylistId
                }
            });

            if (!question) {
                return reply.status(404).send({error: 'Question not found'});
            }

            const answers = await prisma.answers.findMany({
                where: {
                    question_id: Number(question.id),
                    user_id: userId
                },
            })
            const user = await prisma.users.findUnique({
                where: {
                    id: userId
                },
            });
            if (!user) {
                return reply.status(404).send({error: 'User not found'});
            }

            const startYear = user.created_at.getFullYear();
            const endYear = new Date().getFullYear();

            const answersDto: { answer_text: string, year: number, isExisting: boolean }[] = [];

            for (let year = startYear; year <= endYear; year++) {
                const existing = answers.find(a => a.year === year);
                answersDto.push({
                    year,
                    answer_text: existing ? answerEncryption.decrypt(existing.answer_text) : "",
                    isExisting: !!existing
                });
            }
            return reply.status(200).send({answers: answersDto});

        } catch (err) {
            console.error(err);
            return reply.status(500).send({error: 'Failed to fetch question'});
        }
    })
    
    type ParsedBodyAndParams = {
        content: string
        questionId: number
        year: number
    }

    const getBodyAndParams = (request: FastifyRequest): ParsedBodyAndParams => {
        const {content} = request.body as { content: string }
        const {questionId, year} = request.params as { questionId: string; year: string }

        if (typeof content !== 'string' || !content) throw new Error('content')
        if (!Number.isInteger(Number(questionId))) throw new Error('questionId')
        if (!Number.isInteger(Number(year))) throw new Error('year')

        return {
            content,
            questionId: Number(questionId),
            year: Number(year),
        }
    }
    
    type ParsedParams = {
        questionId: number
        year: number
    }

    const getParams = (request: FastifyRequest): ParsedParams => {
        const {questionId, year} = request.params as { questionId: string; year: string }

        if (!Number.isInteger(Number(questionId))) throw new Error('questionId')
        if (!Number.isInteger(Number(year))) throw new Error('year')

        return {
            questionId: Number(questionId),
            year: Number(year),
        }
    }

    fastify.post('/answers/question/:questionId/year/:year', async (request, reply) => {

        let userId: number;
        try {
            userId = await getUserIdFromToken(request)
        } catch {
            return reply.status(401).send({error: 'Not authenticated'})
        }

        let input: ParsedBodyAndParams
        try {
            input = getBodyAndParams(request)
        } catch {
            return reply.status(400).send({error: 'Invalid body or params'})
        }
        const {content, questionId, year} = input

        try {
            const question = await prisma.questions.findUnique({
                where: {
                    id: questionId,
                }
            });
            if (!question) {
                return reply.status(404).send({error: 'Question not found'});
            }

            try {
                const answer = await prisma.answers.create({
                    data: {
                        user_id: userId,
                        question_id: questionId,
                        answer_text: answerEncryption.encrypt(content),
                        text_length: content.length,
                        year: year
                    }
                });

                return reply.status(200).send({answer: {...answer, answer_text: content}});

            } catch (err: any) {
                if (err.code === 'P2002') {
                    return reply.status(409).send({error: 'Answer already exists'})
                }
                throw err;
            }
        } catch (err) {
            console.error(err);
            return reply.status(500).send({error: 'Failed to post answer'});
        }
    })

    fastify.put('/answers/question/:questionId/year/:year', async (request, reply) => {

        let userId: number;
        try {
            userId = await getUserIdFromToken(request)
        } catch {
            return reply.status(401).send({error: 'Not authenticated'})
        }

        let input: ParsedBodyAndParams
        try {
            input = getBodyAndParams(request)
        } catch {
            return reply.status(400).send({error: 'Invalid body or params'})
        }
        const {content, questionId, year} = input

        try {
            const answer = await prisma.answers.update({
                where: {
                    user_id_question_id_year: { // composite key
                        user_id: userId,
                        question_id: questionId,
                        year: year,
                    }
                },
                data: {
                    answer_text: answerEncryption.encrypt(content),
                    text_length: content.length,
                },
            })
            return reply.status(200).send({answer: {...answer, answer_text: content}})

        } catch (err: any) {
            if (err.code === 'P2025') {
                return reply.status(404).send({error: 'Answer not found'})
            }
            console.error(err)
            return reply.status(500).send({error: 'Failed to update answer'})
        }
    })

    fastify.delete('/answers/question/:questionId/year/:year', async (request, reply) => {

        let userId: number;
        try {
            userId = await getUserIdFromToken(request)
        } catch {
            return reply.status(401).send({error: 'Not authenticated'})
        }

        let input: ParsedParams
        try {
            input = getParams(request)
        } catch {
            return reply.status(400).send({error: 'Invalid params'})
        }
        const {questionId, year} = input

        try {

            try {
                await prisma.answers.delete({
                    where: {
                        user_id_question_id_year: { // composite key
                            user_id: userId,
                            question_id: questionId,
                            year: year,
                        }
                    }
                })

                return reply.status(200).send({message: 'Answer deleted'})

            } catch (err: any) {
                if (err.code === 'P2025') {
                    return reply.status(404).send({error: 'Answer not found'})
                }
            }

        } catch (err) {
            console.error(err);
            return reply.status(500).send({error: 'Failed to post answer'});
        }
    })

}