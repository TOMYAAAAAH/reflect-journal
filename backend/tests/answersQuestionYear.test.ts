import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app';
import { resetTestDatabase, TestAnswer, TestQuestion, TestUser } from './support/fake-prisma';

let app: FastifyInstance;

const user = (id: number, email: string): TestUser => ({
    id,
    email,
    password: 'unused-password-hash',
    name: email,
    default_playlist_id: 1,
    created_at: new Date('2024-01-01T00:00:00.000Z'),
});

const question = (id: number): TestQuestion => ({
    id,
    day: id,
    month: 1,
    question_text: `Question ${id}`,
    playlist_id: 1,
});

const answer = (id: number, question_id: number): TestAnswer => ({
    id,
    user_id: 1,
    question_id,
    answer_text: 'Fine',
    text_length: 4,
    year: 2025,
    created_at: new Date('2025-01-01T00:00:00.000Z'),
});

beforeAll(async () => {
    app = buildApp();
    await app.ready();
});

beforeEach(() => {
    resetTestDatabase({
        users: [user(1, 'test'), user(2, 'other')],
        questions: [question(30), question(31), question(32)],
        answers: [answer(1, 31), answer(2, 32)],
    });
});

afterAll(async () => {
    await app.close();
});

const tokenFor = (userId: number) => app.jwt.sign({ userId: String(userId) });

describe('POST /answers/question/:questionId/year/:year', () => {
    it('✖️ 400 invalid content', async () => {
        const res = await request(app.server)
            .post('/v1/answers/question/30/year/2025')
            .set('Authorization', `Bearer ${tokenFor(1)}`)
            .send({ nothing: 'Great' });
        expect(res.statusCode).toBe(400);
    });

    it('✖️ 409 answer already exists', async () => {
        const res = await request(app.server)
            .post('/v1/answers/question/31/year/2025')
            .set('Authorization', `Bearer ${tokenFor(1)}`)
            .send({ content: 'Great' });
        expect(res.statusCode).toBe(409);
    });

    it('✖️ 404 question not found', async () => {
        const res = await request(app.server)
            .post('/v1/answers/question/99999/year/2025')
            .set('Authorization', `Bearer ${tokenFor(1)}`)
            .send({ content: 'Great' });
        expect(res.statusCode).toBe(404);
    });

    it('✖️ 401 not connected', async () => {
        const res = await request(app.server)
            .post('/v1/answers/question/30/year/2025')
            .send({ content: 'Great' });
        expect(res.statusCode).toBe(401);
    });

    it('✔️ 200', async () => {
        const res = await request(app.server)
            .post('/v1/answers/question/30/year/2025')
            .set('Authorization', `Bearer ${tokenFor(1)}`)
            .send({ content: 'Great' });
        expect(res.statusCode).toBe(200);
        expect(res.body.answer.answer_text).toBe('Great');
        expect(res.body.answer.text_length).toBe(5);
    });
});

describe('PUT /answers/question/:questionId/year/:year', () => {
    it('✖️ 400 invalid content', async () => {
        const res = await request(app.server)
            .put('/v1/answers/question/31/year/2025')
            .set('Authorization', `Bearer ${tokenFor(1)}`)
            .send({ nothing: 'Fabulous' });
        expect(res.statusCode).toBe(400);
    });

    it('✖️ 404 answer not found', async () => {
        const res = await request(app.server)
            .put('/v1/answers/question/31/year/1')
            .set('Authorization', `Bearer ${tokenFor(1)}`)
            .send({ content: 'Great' });
        expect(res.statusCode).toBe(404);
    });

    it('✖️ 401 not connected', async () => {
        const res = await request(app.server)
            .put('/v1/answers/question/31/year/2025')
            .send({ content: 'Great' });
        expect(res.statusCode).toBe(401);
    });

    it('✖️ 404 answer of an other person', async () => {
        const res = await request(app.server)
            .put('/v1/answers/question/31/year/2025')
            .set('Authorization', `Bearer ${tokenFor(2)}`)
            .send({ content: 'Great' });
        expect(res.statusCode).toBe(404);
    });

    it('✔️ 200', async () => {
        const res = await request(app.server)
            .put('/v1/answers/question/31/year/2025')
            .set('Authorization', `Bearer ${tokenFor(1)}`)
            .send({ content: 'Fabulous' });
        expect(res.statusCode).toBe(200);
        expect(res.body.answer.answer_text).toBe('Fabulous');
        expect(res.body.answer.text_length).toBe(8);
    });
});

describe('DELETE /answers/question/:questionId/year/:year', () => {
    it('✖️ 404 answer not found', async () => {
        const res = await request(app.server)
            .delete('/v1/answers/question/32/year/1')
            .set('Authorization', `Bearer ${tokenFor(1)}`);
        expect(res.statusCode).toBe(404);
    });

    it('✖️ 400 invalid params', async () => {
        const res = await request(app.server)
            .delete('/v1/answers/question/abc/year/2025')
            .set('Authorization', `Bearer ${tokenFor(1)}`);
        expect(res.statusCode).toBe(400);
    });

    it('✖️ 401 not connected', async () => {
        const res = await request(app.server).delete('/v1/answers/question/32/year/2025');
        expect(res.statusCode).toBe(401);
    });

    it('✖️ 404 answer of an other person', async () => {
        const res = await request(app.server)
            .delete('/v1/answers/question/32/year/2025')
            .set('Authorization', `Bearer ${tokenFor(2)}`);
        expect(res.statusCode).toBe(404);
    });

    it('✔️ 200', async () => {
        const res = await request(app.server)
            .delete('/v1/answers/question/32/year/2025')
            .set('Authorization', `Bearer ${tokenFor(1)}`);
        expect(res.statusCode).toBe(200);
    });
});
