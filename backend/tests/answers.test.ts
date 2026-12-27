import {
    afterAll,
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
import {createAnswerEncryptionService} from '../src/services/answer-encryption';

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

const tokenFor = (userId: number) => app.jwt.sign({userId: String(userId)});

describe('POST /answers/question/:questionId/year/:year', () => {
    it('✖️ 400 invalid content', async () => {
        const res = await request(app.server)
            .post('/v1/answers/question/30/year/2025')
            .set('Authorization', `Bearer ${tokenFor(1)}`)
            .send({nothing: 'Great'});
        expect(res.statusCode).toBe(400);
    });

    it('✔️ 200 update existing answer', async () => {
        const res = await request(app.server)
            .post('/v1/answers/question/31/year/2025')
            .set('Authorization', `Bearer ${tokenFor(1)}`)
            .send({content: 'Fabulous'});
        expect(res.statusCode).toBe(200);
        expect(res.body.answer.answer_text).toBe('Fabulous');
    });

    it('✔️ 200 trims content before saving', async () => {
        const res = await request(app.server)
            .post('/v1/answers/question/31/year/2025')
            .set('Authorization', `Bearer ${tokenFor(1)}`)
            .send({content: ' \n Fabulous \t'});
        expect(res.statusCode).toBe(200);
        expect(res.body.answer.answer_text).toBe('Fabulous');

        const fetched = await request(app.server)
            .get('/v1/answers/day/1/31')
            .set('Authorization', `Bearer ${tokenFor(1)}`);
        expect(
            fetched.body.answers.find(
                (answer: {year: number}) => answer.year === 2025,
            ).answer_text,
        ).toBe('Fabulous');
    });

    it('✔️ 200 update answer created by a concurrent request', async () => {
        const upsert = vi
            .spyOn(testPrisma.answers, 'upsert')
            .mockRejectedValueOnce({code: 'P2002'});
        try {
            const res = await request(app.server)
                .post('/v1/answers/question/31/year/2025')
                .set('Authorization', `Bearer ${tokenFor(1)}`)
                .send({content: 'Concurrent'});
            expect(res.statusCode).toBe(200);
            expect(res.body.answer.answer_text).toBe('Concurrent');
        } finally {
            upsert.mockRestore();
        }
    });

    it('✖️ 404 question not found', async () => {
        const res = await request(app.server)
            .post('/v1/answers/question/99999/year/2025')
            .set('Authorization', `Bearer ${tokenFor(1)}`)
            .send({content: 'Great'});
        expect(res.statusCode).toBe(404);
    });

    it('✖️ 401 not connected', async () => {
        const res = await request(app.server)
            .post('/v1/answers/question/30/year/2025')
            .send({content: 'Great'});
        expect(res.statusCode).toBe(401);
    });

    it('✔️ 200', async () => {
        const res = await request(app.server)
            .post('/v1/answers/question/30/year/2025')
            .set('Authorization', `Bearer ${tokenFor(1)}`)
            .send({content: 'Great'});
        expect(res.statusCode).toBe(200);
        expect(res.body.answer.answer_text).toBe('Great');
    });

    it('✔️ 200 create separate answer for another user', async () => {
        const res = await request(app.server)
            .post('/v1/answers/question/31/year/2025')
            .set('Authorization', `Bearer ${tokenFor(2)}`)
            .send({content: 'Great'});
        expect(res.statusCode).toBe(200);
        expect(res.body.answer.answer_text).toBe('Great');
        const original = await request(app.server)
            .get('/v1/answers/day/1/31')
            .set('Authorization', `Bearer ${tokenFor(1)}`);
        expect(
            original.body.answers.find(
                (answer: {year: number}) => answer.year === 2025,
            ).answer_text,
        ).toBe('Fine');
    });

    it('✔️ 200 create separate answer for another year', async () => {
        const res = await request(app.server)
            .post('/v1/answers/question/31/year/2024')
            .set('Authorization', `Bearer ${tokenFor(1)}`)
            .send({content: 'Great'});
        expect(res.statusCode).toBe(200);
        expect(res.body.answer.answer_text).toBe('Great');
        const original = await request(app.server)
            .get('/v1/answers/day/1/31')
            .set('Authorization', `Bearer ${tokenFor(1)}`);
        expect(
            original.body.answers.find(
                (answer: {year: number}) => answer.year === 2025,
            ).answer_text,
        ).toBe('Fine');
    });

    it.each(['', ' \t\n '])(
        '✔️ 200 delete an answer with empty content %j',
        async (content) => {
            const url = '/v1/answers/question/32/year/2025';
            const authorization = `Bearer ${tokenFor(1)}`;
            const res = await request(app.server)
                .post(url)
                .set('Authorization', authorization)
                .send({content});
            expect(res.statusCode).toBe(200);
            expect(res.body).toEqual({message: 'Answer deleted'});

            const fetched = await request(app.server)
                .get('/v1/answers/day/1/32')
                .set('Authorization', authorization);
            expect(
                fetched.body.answers.find(
                    (answer: {year: number}) => answer.year === 2025,
                ),
            ).toEqual({year: 2025, answer_text: ''});
        },
    );

    it('✔️ 200 empty content for a missing answer leaves another user’s answer intact', async () => {
        const res = await request(app.server)
            .post('/v1/answers/question/32/year/2025')
            .set('Authorization', `Bearer ${tokenFor(2)}`)
            .send({content: ''});
        expect(res.statusCode).toBe(200);
        expect(res.body).toEqual({message: 'Answer deleted'});

        const original = await request(app.server)
            .get('/v1/answers/day/1/32')
            .set('Authorization', `Bearer ${tokenFor(1)}`);
        expect(
            original.body.answers.find(
                (answer: {year: number}) => answer.year === 2025,
            ).answer_text,
        ).toBe('Fine');
    });

    it('✖️ 400 invalid params with empty content', async () => {
        const res = await request(app.server)
            .post('/v1/answers/question/abc/year/2025')
            .set('Authorization', `Bearer ${tokenFor(1)}`)
            .send({content: ''});
        expect(res.statusCode).toBe(400);
    });

    it('✖️ 404 question not found with empty content', async () => {
        const res = await request(app.server)
            .post('/v1/answers/question/99999/year/2025')
            .set('Authorization', `Bearer ${tokenFor(1)}`)
            .send({content: ''});
        expect(res.statusCode).toBe(404);
    });

    it('✖️ 401 empty content while not connected', async () => {
        const res = await request(app.server)
            .post('/v1/answers/question/32/year/2025')
            .send({content: ''});
        expect(res.statusCode).toBe(401);
    });

    it('✖️ 500 failed deletion', async () => {
        const deletion = vi
            .spyOn(testPrisma.answers, 'deleteMany')
            .mockRejectedValueOnce(new Error('Database error'));
        const log = vi.spyOn(console, 'error').mockImplementation(() => {});
        try {
            const res = await request(app.server)
                .post('/v1/answers/question/32/year/2025')
                .set('Authorization', `Bearer ${tokenFor(1)}`)
                .send({content: ''});
            expect(res.statusCode).toBe(500);
        } finally {
            deletion.mockRestore();
            log.mockRestore();
        }
    });

    it('✖️ 404 DELETE endpoint is no longer available', async () => {
        const res = await request(app.server)
            .delete('/v1/answers/question/32/year/2025')
            .set('Authorization', `Bearer ${tokenFor(1)}`);
        expect(res.statusCode).toBe(404);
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
        resetTestDatabase({
            users: [dayUser],
            questions: [dayQuestion],
            answers: [existingDayAnswer],
        });
    });

    it('✔️ 200 read updated answer', async () => {
        const url = `/v1/answers/question/${dayQuestion.id}/year/2025`;
        const authorization = `Bearer ${tokenFor(1)}`;

        const created = await request(app.server)
            .post(url)
            .set('Authorization', authorization)
            .send({content: 'First'});
        expect(created.statusCode).toBe(200);
        const updated = await request(app.server)
            .post(url)
            .set('Authorization', authorization)
            .send({content: 'Second'});
        expect(updated.statusCode).toBe(200);

        const fetched = await request(app.server)
            .get(`/v1/answers/day/${month}/${day}`)
            .set('Authorization', authorization);
        expect(fetched.statusCode).toBe(200);
        expect(
            fetched.body.answers.find(
                (answer: {year: number}) => answer.year === 2025,
            ).answer_text,
        ).toBe('Second');
    });

    it('✖️ 400 invalid date', async () => {
        const res = await request(app.server)
            .get('/v1/answers/day/ab/bc')
            .set('Authorization', `Bearer ${app.jwt.sign({userId: '1'})}`);
        expect(res.statusCode).toBe(400);
    });

    it('✖️ 401 not connected', async () => {
        const res = await request(app.server).get(
            `/v1/answers/day/${month}/${day}`,
        );
        expect(res.statusCode).toBe(401);
    });

    it('✔️ 200 connected', async () => {
        const token = app.jwt.sign({userId: '1'});
        const res = await request(app.server)
            .get(`/v1/answers/day/${month}/${day}`)
            .set('Authorization', `Bearer ${token}`);
        expect(res.statusCode).toBe(200);
        expect(res.body.answers).toHaveLength(currentYear - createdYear + 1);
        expect(res.body.answers[0]).toEqual({
            year: createdYear,
            answer_text: 'Wonderful',
        });
        expect(res.body.answers[1]).toEqual({
            year: createdYear + 1,
            answer_text: '',
        });
    });

    it('✔️ 200 reads answers from the signed-in user playlist by default', async () => {
        resetTestDatabase({
            users: [{...dayUser, default_playlist_id: 2}],
            questions: [dayQuestion, {...dayQuestion, id: 2, playlist_id: 2}],
            answers: [{...existingDayAnswer, question_id: 2}],
        });
        const authorization = `Bearer ${tokenFor(1)}`;
        const res = await request(app.server)
            .get(`/v1/answers/day/${month}/${day}`)
            .set('Authorization', authorization);
        expect(res.statusCode).toBe(200);
        expect(res.body.answers[0].answer_text).toBe('Wonderful');

        const explicit = await request(app.server)
            .get(`/v1/answers/day/${month}/${day}?playlist_id=1`)
            .set('Authorization', authorization);
        expect(explicit.statusCode).toBe(200);
        expect(explicit.body.answers[0].answer_text).toBe('Wonderful');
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
