import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app';
import { resetTestDatabase, TestAnswer, TestQuestion, TestUser } from './support/fake-prisma';

let app: FastifyInstance;
const year = 2026;
const month = 2;
const day = 3;

const user: TestUser = {
    id: 1,
    email: 'test',
    password: 'unused-password-hash',
    name: 'test',
    default_playlist_id: 1,
    created_at: new Date('2024-01-01T00:00:00.000Z'),
};
const question: TestQuestion = {
    id: 40,
    month,
    day,
    playlist_id: 1,
    question_text: 'Question of the day',
};
const answer: TestAnswer = {
    id: 1,
    user_id: user.id,
    question_id: question.id,
    answer_text: 'Marvellous',
    text_length: 10,
    year,
    created_at: new Date(`${year}-01-01T00:00:00.000Z`),
};

beforeAll(async () => {
    app = buildApp();
    await app.ready();
});

beforeEach(() => {
    resetTestDatabase({ users: [user], questions: [question], answers: [answer] });
});

afterAll(async () => {
    await app.close();
});

const token = () => app.jwt.sign({ userId: '1' });

describe('GET /calendar/:year', () => {
    it('✖️ 401 not authenticated', async () => {
        const res = await request(app.server).get(`/v1/calendar/${year}`);
        expect(res.statusCode).toBe(401);
    });

    it('✖️ 400 invalid year', async () => {
        const res = await request(app.server)
            .get('/v1/calendar/abc')
            .set('Authorization', `Bearer ${token()}`);
        expect(res.statusCode).toBe(400);
    });

    it('✔️ 200', async () => {
        const res = await request(app.server)
            .get(`/v1/calendar/${year}`)
            .set('Authorization', `Bearer ${token()}`);
        expect(res.statusCode).toBe(200);

        const dates = res.body.dates as Record<string, number[]>;
        expect(dates).toHaveProperty(month.toString());
        expect(dates[month.toString()]).toContain(day);

        const stats = res.body.stats as Record<string, number>;
        expect(stats).toHaveProperty(month.toString());
        expect(stats[month.toString()]).toBeGreaterThan(0);
    });
});
