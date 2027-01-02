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
import type {FastifyInstance} from 'fastify';
import {buildApp} from '../src/app';
import {resetTestDatabase, type TestUser} from './support/fake-prisma';

let app: FastifyInstance;
const user: TestUser = {
    id: 1,
    email: 'one@example.com',
    password: 'unused',
    name: null,
    default_playlist_id: 1,
    created_at: new Date('2024-01-01T00:00:00Z'),
    time_zone: 'America/Los_Angeles',
};

beforeAll(async () => {
    app = buildApp();
    await app.ready();
});
beforeEach(() => {
    resetTestDatabase({
        users: [user, {...user, id: 2, email: 'two@example.com'}],
    });
});
afterEach(() => vi.useRealTimers());
afterAll(async () => app.close());

describe('reminder preferences', () => {
    const token = () => app.jwt.sign({userId: '1'});
    const preferences = () =>
        request(app.server)
            .get('/v1/reminder-preferences')
            .auth(token(), {type: 'bearer'});

    it('✔️ 200 reads and updates only the current user’s settings', async () => {
        expect((await preferences()).body).toEqual({
            reminderMinutes: 1080,
            weekdays: [
                'monday',
                'tuesday',
                'wednesday',
                'thursday',
                'friday',
                'saturday',
                'sunday',
            ],
            resumeDate: null,
            timeZone: 'America/Los_Angeles',
        });
        const updated = await request(app.server)
            .post('/v1/reminder-preferences')
            .auth(token(), {type: 'bearer'})
            .send({
                reminderMinutes: 495,
                weekdays: ['friday', 'monday', 'wednesday'],
            });
        expect(updated.statusCode).toBe(200);
        expect(updated.body).toEqual({
            reminderMinutes: 495,
            weekdays: ['monday', 'wednesday', 'friday'],
            resumeDate: null,
            timeZone: 'America/Los_Angeles',
        });
        const other = await request(app.server)
            .get('/v1/reminder-preferences')
            .auth(app.jwt.sign({userId: '2'}), {type: 'bearer'});
        expect(other.body.reminderMinutes).toBe(1080);
        expect((await preferences()).body).toEqual(updated.body);
        const repeated = await request(app.server)
            .post('/v1/reminder-preferences')
            .auth(token(), {type: 'bearer'})
            .send({
                reminderMinutes: 495,
                weekdays: ['monday', 'wednesday', 'friday'],
            });
        expect(repeated.statusCode).toBe(200);
        const disabled = await request(app.server)
            .post('/v1/reminder-preferences')
            .auth(token(), {type: 'bearer'})
            .send({reminderMinutes: 0, weekdays: []});
        expect(disabled.statusCode).toBe(200);
        expect(disabled.body.weekdays).toEqual([]);
    });

    it('✖️ 400 rejects invalid reminder settings', async () => {
        for (const body of [
            {reminderMinutes: 16, weekdays: ['monday']},
            {reminderMinutes: -15, weekdays: ['monday']},
            {reminderMinutes: 1440, weekdays: ['monday']},
            {reminderMinutes: 0, weekdays: ['notaday']},
            {reminderMinutes: 0, weekdays: ['monday', 'monday']},
            {reminderMinutes: 0, weekdays: 'monday'},
            {reminderMinutes: 0, weekdays: [], timeZone: 'Invalid/Zone'},
        ]) {
            const response = await request(app.server)
                .post('/v1/reminder-preferences')
                .auth(token(), {type: 'bearer'})
                .send(body);
            expect(response.statusCode).toBe(400);
        }
    });

    it('✔️ 200 updates only supplied preference fields', async () => {
        const response = await request(app.server)
            .post('/v1/reminder-preferences')
            .auth(token(), {type: 'bearer'})
            .send({timeZone: 'Europe/Paris'});
        expect(response.statusCode).toBe(200);
        expect(response.body.timeZone).toBe('Europe/Paris');
        const updated = await request(app.server)
            .post('/v1/reminder-preferences')
            .auth(token(), {type: 'bearer'})
            .send({reminderMinutes: 540});
        expect(updated.statusCode).toBe(200);
        expect(updated.body.reminderMinutes).toBe(540);
        expect(updated.body.timeZone).toBe('Europe/Paris');
        expect(updated.body.weekdays).toEqual(response.body.weekdays);
    });

    it('✖️ 404 rejects PUT and PATCH updates', async () => {
        for (const method of ['put', 'patch'] as const) {
            const response = await request(app.server)
                [method]('/v1/reminder-preferences')
                .auth(token(), {type: 'bearer'})
                .send({reminderMinutes: 600});
            expect(response.statusCode).toBe(404);
        }
    });

    it('✖️ 400 rejects empty and invalid partial updates', async () => {
        for (const body of [
            {},
            {reminderMinutes: null},
            {weekdays: ['monday', 'monday']},
            {timeZone: 'Invalid/Zone'},
        ]) {
            const response = await request(app.server)
                .post('/v1/reminder-preferences')
                .auth(token(), {type: 'bearer'})
                .send(body);
            expect(response.statusCode).toBe(400);
        }
    });

    it('✔️ 204 permits cross-origin partial preference updates', async () => {
        const response = await request(app.server)
            .options('/v1/reminder-preferences')
            .set('Origin', 'https://journal.tomalmarcha.fr')
            .set('Access-Control-Request-Method', 'POST')
            .set(
                'Access-Control-Request-Headers',
                'authorization,content-type',
            );
        expect(response.statusCode).toBe(204);
        expect(response.headers['access-control-allow-methods']).toContain(
            'POST',
        );
    });

    it('✔️ 200 snoozes from the current local date and can resume early', async () => {
        vi.useFakeTimers({toFake: ['Date']});
        vi.setSystemTime(new Date('2026-03-08T07:30:00Z'));
        const snooze = await request(app.server)
            .post('/v1/reminder-preferences/snooze')
            .auth(token(), {type: 'bearer'})
            .send({days: 3});
        expect(snooze.statusCode).toBe(200);
        expect(snooze.body).toEqual({resumeDate: '2026-03-10'});
        expect((await preferences()).body.resumeDate).toBe('2026-03-10');
        const repeated = await request(app.server)
            .post('/v1/reminder-preferences/snooze')
            .auth(token(), {type: 'bearer'})
            .send({days: 3});
        expect(repeated.statusCode).toBe(200);
        const cancel = await request(app.server)
            .delete('/v1/reminder-preferences/snooze')
            .auth(token(), {type: 'bearer'});
        expect(cancel.statusCode).toBe(200);
        expect(cancel.body).toEqual({resumeDate: null});
        expect((await preferences()).body.resumeDate).toBeNull();
        const repeatedCancel = await request(app.server)
            .delete('/v1/reminder-preferences/snooze')
            .auth(token(), {type: 'bearer'});
        expect(repeatedCancel.statusCode).toBe(200);
    });

    it('✖️ 400 rejects invalid snooze durations', async () => {
        for (const days of [0, 31, 1.5, '3']) {
            const response = await request(app.server)
                .post('/v1/reminder-preferences/snooze')
                .auth(token(), {type: 'bearer'})
                .send({days});
            expect(response.statusCode).toBe(400);
        }
    });

    it('✔️ 200 snoozes using UTC when no time zone was supplied', async () => {
        resetTestDatabase({users: [{...user, time_zone: undefined}]});
        vi.useFakeTimers({toFake: ['Date']});
        vi.setSystemTime(new Date('2026-03-08T07:30:00Z'));
        const response = await request(app.server)
            .post('/v1/reminder-preferences/snooze')
            .auth(token(), {type: 'bearer'})
            .send({days: 3});
        expect(response.statusCode).toBe(200);
        expect(response.body).toEqual({resumeDate: '2026-03-11'});
    });

    it('✖️ 500 reports an invalid stored time zone', async () => {
        resetTestDatabase({users: [{...user, time_zone: 'Invalid/Zone'}]});
        const response = await request(app.server)
            .post('/v1/reminder-preferences/snooze')
            .auth(token(), {type: 'bearer'})
            .send({days: 1});
        expect(response.statusCode).toBe(500);
    });
    it('✖️ 401 requires authentication', async () => {
        expect(
            (await request(app.server).get('/v1/reminder-preferences'))
                .statusCode,
        ).toBe(401);
    });
});
