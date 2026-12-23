import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app';
import { resetTestDatabase, testPrisma, TestAnswer, TestQuestion, TestUser } from './support/fake-prisma';
import { createAnswerEncryptionService } from '../src/services/answer-encryption';

const encryption = createAnswerEncryptionService('01'.repeat(32));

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
    answer_text: encryption.encrypt('Fine'),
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
        const [stored] = await testPrisma.answers.findMany({where: {user_id: 1, question_id: 30}});
        expect(stored.answer_text).not.toContain('Great');
        expect(encryption.decrypt(stored.answer_text)).toBe('Great');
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
        const [stored] = await testPrisma.answers.findMany({where: {user_id: 1, question_id: 31}});
        expect(stored.answer_text).not.toContain('Fabulous');
        expect(encryption.decrypt(stored.answer_text)).toBe('Fabulous');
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

describe('GET /answers/day/:month/:day', () => {
    const month = 1;
    const day = 1;
    const createdYear = 2024;
    const currentYear = new Date().getFullYear();

    const dayUser: TestUser = {
        id: 1,
        email: 'test',
        password: 'unused-password-hash',
        name: 'test',
        default_playlist_id: 1,
        created_at: new Date(`${createdYear}-01-01T12:00:00.000Z`),
    };

    const dayQuestion: TestQuestion = {
        id: 1,
        month,
        day,
        playlist_id: 1,
        question_text: 'Question of the day',
    };

    const existingDayAnswer: TestAnswer = {
        id: 1,
        user_id: dayUser.id,
        question_id: dayQuestion.id,
        answer_text: encryption.encrypt('Wonderful'),
        text_length: 9,
        year: createdYear,
        created_at: new Date(`${createdYear}-01-01T12:00:00.000Z`),
    };

    beforeEach(() => {
        resetTestDatabase({ users: [dayUser], questions: [dayQuestion], answers: [existingDayAnswer] });
    });

    it('reads created and updated answers from the same encrypted row', async () => {
        const url = `/v1/answers/question/${dayQuestion.id}/year/2025`;
        const authorization = `Bearer ${tokenFor(1)}`;

        const created = await request(app.server).post(url).set('Authorization', authorization).send({content: 'First'});
        expect(created.statusCode).toBe(200);
        const updated = await request(app.server).put(url).set('Authorization', authorization).send({content: 'Second'});
        expect(updated.statusCode).toBe(200);

        const stored = await testPrisma.answers.findMany({where: {user_id: 1, question_id: dayQuestion.id, year: 2025}});
        expect(stored).toHaveLength(1);
        expect(stored[0].id).toBe(created.body.answer.id);
        expect(stored[0].answer_text).not.toContain('Second');
        const fetched = await request(app.server).get(`/v1/answers/day/${month}/${day}`).set('Authorization', authorization);
        expect(fetched.statusCode).toBe(200);
        expect(fetched.body.answers.find((answer: {year: number}) => answer.year === 2025).answer_text).toBe('Second');
    });

    it('✖️ 400 invalid date', async () => {
        const res = await request(app.server)
            .get('/v1/answers/day/ab/bc')
            .set('Authorization', `Bearer ${app.jwt.sign({ userId: '1' })}`);
        expect(res.statusCode).toBe(400);
    });

    it('✖️ 401 not connected', async () => {
        const res = await request(app.server).get(`/v1/answers/day/${month}/${day}`);
        expect(res.statusCode).toBe(401);
    });

    it('✔️ 200 connected', async () => {
        const token = app.jwt.sign({ userId: '1' });
        const res = await request(app.server)
            .get(`/v1/answers/day/${month}/${day}`)
            .set('Authorization', `Bearer ${token}`);
        expect(res.statusCode).toBe(200);
        expect(res.body.answers).toHaveLength(currentYear - createdYear + 1);
        expect(res.body.answers[0].isExisting).toBe(true);
        expect(res.body.answers[0].answer_text).toBe('Wonderful');
        expect(res.body.answers[1].isExisting).toBe(false);
    });

    it('fails rather than returning an unencrypted legacy answer', async () => {
        resetTestDatabase({
            users: [dayUser],
            questions: [dayQuestion],
            answers: [{...existingDayAnswer, answer_text: 'legacy plaintext'}],
        });
        const res = await request(app.server)
            .get(`/v1/answers/day/${month}/${day}`)
            .set('Authorization', `Bearer ${tokenFor(1)}`);
        expect(res.statusCode).toBe(500);
        expect(JSON.stringify(res.body)).not.toContain('legacy plaintext');
    });
});
