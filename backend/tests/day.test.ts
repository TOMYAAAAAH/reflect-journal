import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app';
import { resetTestDatabase, TestAnswer, TestQuestion, TestUser } from './support/fake-prisma';

let app: FastifyInstance;
const month = 1;
const day = 1;
const createdYear = 2024;
const currentYear = new Date().getFullYear();

const user: TestUser = {
    id: 1,
    email: 'test',
    password: 'unused-password-hash',
    name: 'test',
    default_playlist_id: 1,
    created_at: new Date(`${createdYear}-01-01T12:00:00.000Z`),
};

const question: TestQuestion = {
    id: 1,
    month,
    day,
    playlist_id: 1,
    question_text: 'Question of the day',
};

const existingAnswer: TestAnswer = {
    id: 1,
    user_id: user.id,
    question_id: question.id,
    answer_text: 'Wonderful',
    text_length: 9,
    year: createdYear,
    created_at: new Date(`${createdYear}-01-01T12:00:00.000Z`),
};

beforeAll(async () => {
    app = buildApp();
    await app.ready();
});

beforeEach(() => {
    resetTestDatabase({ users: [user], questions: [question], answers: [existingAnswer] });
});

afterAll(async () => {
    await app.close();
});

describe('GET /answers/day/:month/:day', () => {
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
        expect(res.body.answers[1].isExisting).toBe(false);
    });
});
