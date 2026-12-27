import {afterAll, beforeAll, beforeEach, describe, expect, it} from 'vitest';
import request from 'supertest';
import {FastifyInstance} from 'fastify';
import {buildApp} from '../src/app';
import {resetTestDatabase, TestQuestion} from './support/fake-prisma';

let app: FastifyInstance;

const question = (
    id: number,
    month: number,
    day: number,
    playlist_id = 1,
): TestQuestion => ({
    id,
    month,
    day,
    playlist_id,
    question_text: `Question ${id}`,
});

beforeAll(async () => {
    app = buildApp();
    await app.ready();
});

beforeEach(() => {
    resetTestDatabase({
        questions: [question(1, 1, 1)],
    });
});

afterAll(async () => {
    await app.close();
});

describe('GET /questions/day/:month/:day', () => {
    it('✖️ 400 invalid date type', async () => {
        const res = await request(app.server).get('/v1/questions/day/ab/5');
        expect(res.statusCode).toBe(400);
    });

    it('✖️ 404 question not found', async () => {
        const res = await request(app.server).get('/v1/questions/day/13/32');
        expect(res.statusCode).toBe(404);
    });

    it('✔️ 200 date matches', async () => {
        const res = await request(app.server).get('/v1/questions/day/1/1');
        expect(res.statusCode).toBe(200);
        expect(res.body.question.month).toBe(1);
        expect(res.body.question.day).toBe(1);
    });

    it('✔️ 200 guests use playlist 1 even if a playlist is supplied', async () => {
        const res = await request(app.server).get(
            '/v1/questions/day/1/1?playlist_id=2',
        );
        expect(res.statusCode).toBe(200);
        expect(res.body.question.playlist_id).toBe(1);
    });

    it('✔️ 200 uses the signed-in user playlist by default', async () => {
        resetTestDatabase({
            users: [
                {
                    id: 1,
                    email: 'test',
                    password: 'unused',
                    name: 'test',
                    default_playlist_id: 2,
                    created_at: new Date(),
                },
            ],
            questions: [question(1, 1, 1), question(2, 1, 1, 2)],
        });
        const res = await request(app.server)
            .get('/v1/questions/day/1/1')
            .set('Authorization', `Bearer ${app.jwt.sign({userId: '1'})}`);
        expect(res.statusCode).toBe(200);
        expect(res.body.question.id).toBe(2);

        const explicit = await request(app.server)
            .get('/v1/questions/day/1/1?playlist_id=1')
            .set('Authorization', `Bearer ${app.jwt.sign({userId: '1'})}`);
        expect(explicit.statusCode).toBe(200);
        expect(explicit.body.question.id).toBe(2);
    });

    it('✖️ 401 invalid token when selecting a user playlist', async () => {
        const res = await request(app.server)
            .get('/v1/questions/day/1/1')
            .set('Authorization', 'Bearer invalid');
        expect(res.statusCode).toBe(401);
    });
});
