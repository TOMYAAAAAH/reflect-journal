import {
    afterAll,
    afterEach,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import request from 'supertest';
import {FastifyInstance} from 'fastify';
import {buildApp} from '../src/app';
import {
    resetTestDatabase,
    testPrisma,
    TestAnswer,
    TestQuestion,
    TestUser,
} from './support/fake-prisma';

let app: FastifyInstance;
const admin: TestUser = {
    id: 1,
    email: 'admin@example.com',
    password: 'unused',
    name: null,
    is_admin: true,
    default_playlist_id: 1,
    created_at: new Date('2024-01-01T00:00:00Z'),
};
const answer = (
    id: number,
    createdAt: string,
    question_id: number,
    year = 2026,
): TestAnswer => ({
    id,
    user_id: 1,
    question_id,
    answer_text: 'unused',
    text_length: 1,
    year,
    created_at: new Date(createdAt),
});
const question = (id: number, month: number, day: number): TestQuestion => ({
    id,
    month,
    day,
    question_text: 'unused',
    playlist_id: 1,
});
const url = '/v1/admin/stats/nb_answers_by_date';

beforeAll(async () => {
    app = buildApp();
    await app.ready();
});
beforeEach(() => {
    vi.spyOn(Date, 'now').mockReturnValue(
        new Date('2026-03-01T12:00:00Z').getTime(),
    );
    resetTestDatabase({users: [admin, {...admin, id: 2, is_admin: false}]});
});
afterEach(() => vi.restoreAllMocks());
afterAll(async () => {
    await app.close();
});

describe('GET /v1/admin/stats/nb_answers_by_date', () => {
    it('✔️ 200 counts answers in the last 30 UTC days including empty dates', async () => {
        resetTestDatabase({
            users: [admin],
            questions: [
                question(1, 1, 31),
                question(2, 2, 28),
                question(3, 3, 1),
            ],
            answers: [
                answer(1, '2026-01-30T23:59:59Z', 1),
                answer(2, '2026-01-31T00:00:00Z', 1),
                answer(3, '2026-02-28T23:59:59Z', 2),
                answer(4, '2026-03-01T00:00:00Z', 3),
                answer(5, '2026-03-01T23:59:59Z', 3, 2025),
                answer(6, '2026-03-02T00:00:00Z', 3),
                answer(7, '2026-03-01T12:00:00Z', 2),
            ],
        });
        const token = app.jwt.sign(
            {userId: '1', scope: 'admin'},
            {expiresIn: '7d'},
        );
        const res = await request(app.server)
            .get(url)
            .auth(token, {type: 'bearer'});
        expect(res.statusCode).toBe(200);
        expect(res.body.days).toHaveLength(30);
        expect(res.body.days[0]).toEqual({
            date: '2026-01-31',
            total: 1,
            sameDay: 1,
        });
        expect(res.body.days[1]).toEqual({
            date: '2026-02-01',
            total: 0,
            sameDay: 0,
        });
        expect(res.body.days[28]).toEqual({
            date: '2026-02-28',
            total: 1,
            sameDay: 1,
        });
        expect(res.body.days[29]).toEqual({
            date: '2026-03-01',
            total: 3,
            sameDay: 1,
        });
    });

    it('✖️ 401 rejects unauthenticated and non-admin-scoped requests', async () => {
        expect((await request(app.server).get(url)).statusCode).toBe(401);
        const token = app.jwt.sign({userId: '1'}, {expiresIn: '7d'});
        expect(
            (await request(app.server).get(url).auth(token, {type: 'bearer'}))
                .statusCode,
        ).toBe(401);
    });

    it('✖️ 403 rejects a non-admin user with an admin-scoped token', async () => {
        const token = app.jwt.sign(
            {userId: '2', scope: 'admin'},
            {expiresIn: '7d'},
        );
        expect(
            (await request(app.server).get(url).auth(token, {type: 'bearer'}))
                .statusCode,
        ).toBe(403);
    });

    it('✖️ 500 reports a database failure', async () => {
        vi.spyOn(testPrisma, '$queryRaw').mockRejectedValueOnce(
            new Error('Database error'),
        );
        const token = app.jwt.sign(
            {userId: '1', scope: 'admin'},
            {expiresIn: '7d'},
        );
        const res = await request(app.server)
            .get(url)
            .auth(token, {type: 'bearer'});
        expect(res.statusCode).toBe(500);
        expect(res.body.error).toBe('Internal Server Error');
    });
});
