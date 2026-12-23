import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app';
import { resetTestDatabase, TestQuestion } from './support/fake-prisma';

let app: FastifyInstance;

const question = (id: number, month: number, day: number, playlist_id = 1): TestQuestion => ({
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

    it('✖️ 404 no playlist_id correspond', async () => {
        const res = await request(app.server).get('/v1/questions/day/1/1?playlist_id=99999');
        expect(res.statusCode).toBe(404);
    });

    it('✖️ 400 invalid playlist_id', async () => {
        const res = await request(app.server).get('/v1/questions/day/1/1?playlist_id=abc');
        expect(res.statusCode).toBe(400);
    });

    it('✔️ 200 playlist_id matches', async () => {
        const res = await request(app.server).get('/v1/questions/day/1/1?playlist_id=1');
        expect(res.statusCode).toBe(200);
        expect(res.body.question.playlist_id).toBe(1);
    });
});
