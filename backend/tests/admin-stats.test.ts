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

describe('GET /v1/admin/stats/answers_by_length', () => {
    const endpoint = '/v1/admin/stats/answers_by_length';

    it('✔️ 200 returns length counts for the inclusive UTC range', async () => {
        resetTestDatabase({
            users: [admin],
            answers: [
                {...answer(1, '2026-02-28T23:59:59Z', 1), text_length: 99},
                {...answer(2, '2026-03-01T00:00:00Z', 1), text_length: 5},
                {...answer(3, '2026-03-01T23:59:59Z', 1), text_length: 5},
                {...answer(4, '2026-03-01T12:00:00Z', 1), text_length: 10},
                {...answer(5, '2026-03-02T00:00:00Z', 1), text_length: 99},
            ],
        });
        const token = app.jwt.sign({userId: '1', scope: 'admin'});
        const res = await request(app.server)
            .get(endpoint)
            .query({start: '2026-03-01', end: '2026-03-01'})
            .auth(token, {type: 'bearer'});
        expect(res.statusCode).toBe(200);
        expect(res.body.lengths).toEqual([
            {length: 5, total: 2},
            {length: 10, total: 1},
        ]);
    });

    it('✔️ 200 handles empty and all-time periods', async () => {
        const token = app.jwt.sign({userId: '1', scope: 'admin'});
        const empty = await request(app.server)
            .get(endpoint)
            .query({all: 'true'})
            .auth(token, {type: 'bearer'});
        expect(empty.statusCode).toBe(200);
        expect(empty.body.lengths).toEqual([]);
        resetTestDatabase({
            users: [admin],
            answers: [answer(1, '2020-01-01T00:00:00Z', 1)],
        });
        const all = await request(app.server)
            .get(endpoint)
            .query({all: 'true'})
            .auth(token, {type: 'bearer'});
        expect(all.statusCode).toBe(200);
        expect(all.body.lengths).toEqual([{length: 1, total: 1}]);
    });

    it('✖️ 400 rejects an invalid range', async () => {
        const token = app.jwt.sign({userId: '1', scope: 'admin'});
        const res = await request(app.server)
            .get(endpoint)
            .query({start: '2026-02-30', end: '2026-03-01'})
            .auth(token, {type: 'bearer'});
        expect(res.statusCode).toBe(400);
        expect(res.body.error).toBe('Invalid date range');
    });

    it('✖️ 401 rejects unauthenticated requests', async () => {
        expect((await request(app.server).get(endpoint)).statusCode).toBe(401);
    });

    it('✖️ 403 rejects non-admin users', async () => {
        const token = app.jwt.sign({userId: '2', scope: 'admin'});
        expect(
            (
                await request(app.server)
                    .get(endpoint)
                    .auth(token, {type: 'bearer'})
            ).statusCode,
        ).toBe(403);
    });
});

describe.each([
    ['/v1/admin/stats/nb_answers_by_date', 'days'],
    ['/v1/admin/stats/nb_answers_by_time', 'buckets'],
])('GET %s all time', (endpoint, field) => {
    it('✔️ 200 includes past and future answers', async () => {
        resetTestDatabase({
            users: [admin],
            questions: [question(1, 3, 1)],
            answers: [
                answer(1, '2026-03-01T00:01:00Z', 1),
                answer(2, '2026-03-03T00:06:00Z', 1),
            ],
        });
        const token = app.jwt.sign({userId: '1', scope: 'admin'});
        const res = await request(app.server)
            .get(endpoint)
            .query({all: 'true'})
            .auth(token, {type: 'bearer'});
        expect(res.statusCode).toBe(200);
        const buckets = res.body[field] as {total: number; sameDay: number}[];
        expect(buckets.reduce((sum, bucket) => sum + bucket.total, 0)).toBe(2);
        expect(buckets[0]).toMatchObject({total: 1, sameDay: 1});
        expect(buckets[field === 'days' ? 1 : 2].total).toBe(0);
    });

    it('✔️ 200 handles no answers', async () => {
        const token = app.jwt.sign({userId: '1', scope: 'admin'});
        const res = await request(app.server)
            .get(endpoint)
            .query({all: 'true'})
            .auth(token, {type: 'bearer'});
        expect(res.statusCode).toBe(200);
        expect(res.body[field]).toHaveLength(field === 'days' ? 0 : 288);
    });

    it('✖️ 400 rejects the removed grouping parameter', async () => {
        const token = app.jwt.sign({userId: '1', scope: 'admin'});
        const res = await request(app.server)
            .get(endpoint)
            .query({group: 'day'})
            .auth(token, {type: 'bearer'});
        expect(res.statusCode).toBe(400);
        expect(res.body.error).toBe('Grouping is not supported');
    });
});

describe('GET /v1/admin/stats/nb_answers_by_time', () => {
    const timeUrl = '/v1/admin/stats/nb_answers_by_time';
    it('✔️ 200 returns five-minute buckets for the inclusive UTC range', async () => {
        resetTestDatabase({
            users: [admin],
            questions: [question(1, 2, 29), question(2, 3, 1)],
            answers: [
                answer(1, '2024-02-28T23:59:59Z', 1, 2024),
                answer(2, '2024-02-29T00:00:00Z', 1, 2024),
                answer(3, '2024-03-01T00:04:59Z', 1, 2024),
                answer(4, '2024-03-01T23:59:59Z', 2, 2024),
                answer(5, '2024-03-02T00:00:00Z', 2, 2024),
                answer(6, '2024-03-01T00:05:00Z', 2, 2024),
            ],
        });
        const token = app.jwt.sign({userId: '1', scope: 'admin'});
        const res = await request(app.server)
            .get(timeUrl)
            .query({start: '2024-02-29', end: '2024-03-01'})
            .auth(token, {type: 'bearer'});
        expect(res.statusCode).toBe(200);
        expect(res.body.buckets).toHaveLength(288);
        expect(res.body.buckets[0]).toEqual({
            time: '00:00',
            total: 2,
            sameDay: 1,
        });
        expect(res.body.buckets[1].total).toBe(1);
        expect(res.body.buckets[2].total).toBe(0);
        expect(res.body.buckets.at(-1)).toEqual({
            time: '23:55',
            total: 1,
            sameDay: 1,
        });
    });
    it.each([
        ['?start=2024-02-30&end=2024-03-01', 'Invalid date range'],
        ['?start=2024-03-01', 'Invalid date range'],
        ['?all=false', 'Invalid date range'],
        ['?all=true&start=2024-03-01', 'Invalid date range'],
    ])('✖️ 400 rejects invalid parameters %s', async (query, error) => {
        const token = app.jwt.sign({userId: '1', scope: 'admin'});
        const res = await request(app.server)
            .get(timeUrl + query)
            .auth(token, {type: 'bearer'});
        expect(res.statusCode).toBe(400);
        expect(res.body.error).toBe(error);
    });
    it('✔️ 200 defaults to 30 days and five-minute buckets', async () => {
        const token = app.jwt.sign({userId: '1', scope: 'admin'});
        const res = await request(app.server)
            .get(timeUrl)
            .auth(token, {type: 'bearer'});
        expect(res.statusCode).toBe(200);
        expect(res.body.buckets).toHaveLength(288);
        expect(res.body.buckets[0]).toEqual({
            time: '00:00',
            total: 0,
            sameDay: 0,
        });
    });
    it('✖️ 401 rejects unauthenticated requests', async () => {
        expect((await request(app.server).get(timeUrl)).statusCode).toBe(401);
    });
    it('✖️ 403 rejects non-admin users', async () => {
        const token = app.jwt.sign({userId: '2', scope: 'admin'});
        expect(
            (
                await request(app.server)
                    .get(timeUrl)
                    .auth(token, {type: 'bearer'})
            ).statusCode,
        ).toBe(403);
    });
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

    it('✔️ 200 uses the inclusive requested UTC date range', async () => {
        resetTestDatabase({
            users: [admin],
            questions: [question(1, 2, 29), question(2, 3, 1)],
            answers: [
                answer(1, '2024-02-27T23:59:59Z', 1, 2024),
                answer(2, '2024-02-29T00:00:00Z', 1, 2024),
                answer(3, '2024-02-29T23:59:59Z', 1, 2023),
                answer(4, '2024-03-01T23:59:59Z', 2, 2024),
                answer(5, '2024-03-02T00:00:00Z', 2, 2024),
            ],
        });
        const token = app.jwt.sign(
            {userId: '1', scope: 'admin'},
            {expiresIn: '7d'},
        );
        const res = await request(app.server)
            .get(url)
            .query({start: '2024-02-28', end: '2024-03-01'})
            .auth(token, {type: 'bearer'});
        expect(res.statusCode).toBe(200);
        expect(res.body.days).toEqual([
            {date: '2024-02-28', total: 0, sameDay: 0},
            {date: '2024-02-29', total: 2, sameDay: 1},
            {date: '2024-03-01', total: 1, sameDay: 1},
        ]);
    });

    it('✔️ 200 accepts a single-day range', async () => {
        const token = app.jwt.sign(
            {userId: '1', scope: 'admin'},
            {expiresIn: '7d'},
        );
        const res = await request(app.server)
            .get(url)
            .query({start: '2026-03-01', end: '2026-03-01'})
            .auth(token, {type: 'bearer'});
        expect(res.statusCode).toBe(200);
        expect(res.body.days).toEqual([
            {date: '2026-03-01', total: 0, sameDay: 0},
        ]);
    });

    it('✔️ 200 accepts ranges longer than five years', async () => {
        const token = app.jwt.sign(
            {userId: '1', scope: 'admin'},
            {expiresIn: '7d'},
        );
        const res = await request(app.server)
            .get(url)
            .query({start: '2020-01-01', end: '2026-01-01'})
            .auth(token, {type: 'bearer'});
        expect(res.statusCode).toBe(200);
        expect(res.body.days).toHaveLength(2193);
        expect(res.body.days[0].date).toBe('2020-01-01');
        expect(res.body.days[2192].date).toBe('2026-01-01');
    });

    it.each([
        '?start=2026-03-01',
        '?end=2026-03-01',
        '?start=2026-03-02&end=2026-03-01',
        '?start=2025-02-29&end=2026-03-01',
        '?start=0000-01-01&end=2026-03-01',
        '?start=2026-03-01&start=2026-03-02&end=2026-03-03',
    ])('✖️ 400 rejects invalid date range %s', async (query) => {
        const token = app.jwt.sign(
            {userId: '1', scope: 'admin'},
            {expiresIn: '7d'},
        );
        const res = await request(app.server)
            .get(url + query)
            .auth(token, {type: 'bearer'});
        expect(res.statusCode).toBe(400);
        expect(res.body.error).toBe('Invalid date range');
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
