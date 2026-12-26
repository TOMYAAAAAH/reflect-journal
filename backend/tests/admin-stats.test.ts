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

describe('GET /v1/admin/stats/nb_answers_by_time', () => {
    const timeUrl = '/v1/admin/stats/nb_answers_by_time';
    it.each([5, 10, 15, 30, 60])(
        '✔️ 200 groups the inclusive UTC range into %s-minute buckets',
        async (group) => {
            resetTestDatabase({
                users: [admin],
                questions: [question(1, 2, 29), question(2, 3, 1)],
                answers: [
                    answer(1, '2024-02-28T23:59:59Z', 1, 2024),
                    answer(2, '2024-02-29T00:00:00Z', 1, 2024),
                    answer(3, '2024-03-01T00:04:59Z', 1, 2024),
                    answer(4, '2024-03-01T23:59:59Z', 2, 2024),
                    answer(5, '2024-03-02T00:00:00Z', 2, 2024),
                    answer(
                        6,
                        `2024-03-01T00:${String(group).padStart(2, '0')}:00Z`.replace(
                            '00:60',
                            '01:00',
                        ),
                        2,
                        2024,
                    ),
                ],
            });
            const token = app.jwt.sign({userId: '1', scope: 'admin'});
            const res = await request(app.server)
                .get(timeUrl)
                .query({start: '2024-02-29', end: '2024-03-01', group})
                .auth(token, {type: 'bearer'});
            expect(res.statusCode).toBe(200);
            expect(res.body.buckets).toHaveLength(1440 / group);
            expect(res.body.buckets[0]).toEqual({
                time: '00:00',
                total: 2,
                sameDay: 1,
            });
            expect(res.body.buckets[1].total).toBe(1);
            expect(res.body.buckets[2].total).toBe(0);
            expect(res.body.buckets.at(-1)).toEqual({
                time: `23:${String(60 - group).padStart(2, '0')}`,
                total: 1,
                sameDay: 1,
            });
        },
    );
    it.each([
        ['?group=20', 'Invalid grouping'],
        ['?group=5&group=10', 'Invalid grouping'],
        ['?start=2024-02-30&end=2024-03-01', 'Invalid date range'],
        ['?start=2024-03-01', 'Invalid date range'],
    ])('✖️ 400 rejects invalid parameters %s', async (query, error) => {
        const token = app.jwt.sign({userId: '1', scope: 'admin'});
        const res = await request(app.server)
            .get(timeUrl + query)
            .auth(token, {type: 'bearer'});
        expect(res.statusCode).toBe(400);
        expect(res.body.error).toBe(error);
    });
    it('✔️ 200 defaults to 30 days and hourly buckets', async () => {
        const token = app.jwt.sign({userId: '1', scope: 'admin'});
        const res = await request(app.server)
            .get(timeUrl)
            .auth(token, {type: 'bearer'});
        expect(res.statusCode).toBe(200);
        expect(res.body.buckets).toHaveLength(24);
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
        [
            'week',
            '2024-01-09',
            [
                {date: '2023-12-25', total: 2, sameDay: 1},
                {date: '2024-01-01', total: 1, sameDay: 1},
                {date: '2024-01-08', total: 1, sameDay: 1},
            ],
        ],
        [
            'month',
            '2024-03-03',
            [
                {date: '2023-12-01', total: 2, sameDay: 1},
                {date: '2024-01-01', total: 2, sameDay: 2},
                {date: '2024-02-01', total: 0, sameDay: 0},
                {date: '2024-03-01', total: 1, sameDay: 1},
            ],
        ],
        [
            'year',
            '2025-01-01',
            [
                {date: '2023-01-01', total: 2, sameDay: 1},
                {date: '2024-01-01', total: 4, sameDay: 3},
                {date: '2025-01-01', total: 0, sameDay: 0},
            ],
        ],
    ])(
        '✔️ 200 groups answers by %s with partial and empty periods',
        async (group, end, expected) => {
            resetTestDatabase({
                users: [admin],
                questions: [
                    question(1, 12, 30),
                    question(2, 12, 31),
                    question(3, 1, 1),
                    question(4, 1, 9),
                    question(5, 3, 3),
                ],
                answers: [
                    answer(1, '2023-12-29T23:59:59Z', 1, 2023),
                    answer(2, '2023-12-30T00:00:00Z', 1, 2023),
                    answer(3, '2023-12-31T23:59:59Z', 2, 2022),
                    answer(4, '2024-01-01T00:00:00Z', 3, 2024),
                    answer(5, '2024-01-09T23:59:59Z', 4, 2024),
                    answer(6, '2024-03-03T23:59:59Z', 5, 2024),
                    answer(7, '2024-03-04T00:00:00Z', 5, 2024),
                ],
            });
            const token = app.jwt.sign(
                {userId: '1', scope: 'admin'},
                {expiresIn: '7d'},
            );
            const res = await request(app.server)
                .get(url)
                .query({start: '2023-12-30', end, group})
                .auth(token, {type: 'bearer'});
            expect(res.statusCode).toBe(200);
            expect(res.body.days).toEqual(expected);
        },
    );

    it.each([
        ['day', ['2024-02-29', '2024-03-01']],
        ['week', ['2024-02-26']],
        ['month', ['2024-02-01', '2024-03-01']],
        ['year', ['2024-01-01']],
    ])(
        '✔️ 200 includes empty %s periods across leap day',
        async (group, dates) => {
            const token = app.jwt.sign(
                {userId: '1', scope: 'admin'},
                {expiresIn: '7d'},
            );
            const res = await request(app.server)
                .get(url)
                .query({start: '2024-02-29', end: '2024-03-01', group})
                .auth(token, {type: 'bearer'});
            expect(res.statusCode).toBe(200);
            expect(res.body.days).toEqual(
                dates.map((date) => ({date, total: 0, sameDay: 0})),
            );
        },
    );

    it('✔️ 200 groups the full supported date range by year', async () => {
        const token = app.jwt.sign(
            {userId: '1', scope: 'admin'},
            {expiresIn: '7d'},
        );
        const res = await request(app.server)
            .get(url)
            .query({start: '0001-01-01', end: '9999-12-31', group: 'year'})
            .auth(token, {type: 'bearer'});
        expect(res.statusCode).toBe(200);
        expect(res.body.days).toHaveLength(9999);
        expect(res.body.days[0].date).toBe('0001-01-01');
        expect(res.body.days[9998].date).toBe('9999-01-01');
    });

    it('✔️ 200 includes empty weeks between answers', async () => {
        resetTestDatabase({
            users: [admin],
            questions: [question(1, 1, 1), question(2, 1, 21)],
            answers: [
                answer(1, '2024-01-01T00:00:00Z', 1, 2024),
                answer(2, '2024-01-21T23:59:59Z', 2, 2024),
            ],
        });
        const token = app.jwt.sign(
            {userId: '1', scope: 'admin'},
            {expiresIn: '7d'},
        );
        const res = await request(app.server)
            .get(url)
            .query({start: '2024-01-01', end: '2024-01-21', group: 'week'})
            .auth(token, {type: 'bearer'});
        expect(res.statusCode).toBe(200);
        expect(res.body.days).toEqual([
            {date: '2024-01-01', total: 1, sameDay: 1},
            {date: '2024-01-08', total: 0, sameDay: 0},
            {date: '2024-01-15', total: 1, sameDay: 1},
        ]);
    });

    it.each(['?group=decade', '?group=', '?group=day&group=week'])(
        '✖️ 400 rejects invalid grouping %s',
        async (query) => {
            const token = app.jwt.sign(
                {userId: '1', scope: 'admin'},
                {expiresIn: '7d'},
            );
            const res = await request(app.server)
                .get(url + query)
                .auth(token, {type: 'bearer'});
            expect(res.statusCode).toBe(400);
            expect(res.body.error).toBe('Invalid grouping');
        },
    );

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
