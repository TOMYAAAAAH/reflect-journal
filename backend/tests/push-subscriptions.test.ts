import {
    afterAll,
    afterEach,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
} from 'vitest';
import request from 'supertest';
import bcrypt from 'bcrypt';
import type {FastifyInstance} from 'fastify';
import {buildApp} from '../src/app';
import {resetTestDatabase, type TestUser} from './support/fake-prisma';

let app: FastifyInstance;
const user: TestUser = {
    id: 1,
    email: 'one@example.com',
    password: bcrypt.hashSync('Password123!', 10),
    name: null,
    default_playlist_id: 1,
    created_at: new Date('2024-01-01T00:00:00Z'),
};
const subscription = {
    endpoint: 'https://fcm.googleapis.com/fcm/send/subscription-one',
    expirationTime: null,
    keys: {
        p256dh: Buffer.concat([Buffer.from([4]), Buffer.alloc(64)]).toString(
            'base64url',
        ),
        auth: Buffer.alloc(16).toString('base64url'),
    },
    timeZone: 'Europe/Paris',
};

beforeAll(async () => {
    app = buildApp();
    await app.ready();
});
beforeEach(() =>
    resetTestDatabase({
        users: [{...user}, {...user, id: 2, email: 'two@example.com'}],
    }),
);
afterAll(async () => {
    await app.close();
});
afterEach(() => {
    delete process.env.VAPID_PUBLIC_KEY;
});

describe('Push subscriptions', () => {
    it('✔️ 200 returns the configured public key', async () => {
        process.env.VAPID_PUBLIC_KEY = subscription.keys.p256dh;
        const token = app.jwt.sign({userId: '1'});
        const response = await request(app.server)
            .get('/v1/push/public-key')
            .auth(token, {type: 'bearer'});
        expect(response.statusCode).toBe(200);
        expect(response.body).toEqual({publicKey: subscription.keys.p256dh});
    });

    it('✖️ 503 reports missing push configuration', async () => {
        delete process.env.VAPID_PUBLIC_KEY;
        const token = app.jwt.sign({userId: '1'});
        const response = await request(app.server)
            .get('/v1/push/public-key')
            .auth(token, {type: 'bearer'});
        expect(response.statusCode).toBe(503);
    });
    it('✔️ 204 removes only the current user’s subscription and is idempotent', async () => {
        const first = app.jwt.sign({userId: '1'});
        const second = app.jwt.sign({userId: '2'});
        const post = (path: string, token: string, body: object) =>
            request(app.server)
                .post(`/v1/push/${path}`)
                .auth(token, {type: 'bearer'})
                .send(body);

        expect((await post('subscribe', first, subscription)).body).toEqual({
            enabled: true,
        });
        const login = await request(app.server)
            .post('/v1/login')
            .send({email: user.email, password: 'Password123!'});
        expect(login.body.user.timeZone).toBe('Europe/Paris');
        expect((await post('subscribe', first, subscription)).statusCode).toBe(
            200,
        );
        expect((await post('status', first, subscription)).body).toEqual({
            enabled: true,
        });
        const otherUserUnsubscribe = await post(
            'unsubscribe',
            second,
            subscription,
        );
        expect(otherUserUnsubscribe.statusCode).toBe(204);
        expect(otherUserUnsubscribe.text).toBe('');
        expect((await post('status', first, subscription)).body).toEqual({
            enabled: true,
        });
        const unsubscribe = await post('unsubscribe', first, subscription);
        expect(unsubscribe.statusCode).toBe(204);
        expect(unsubscribe.text).toBe('');
        const repeatedUnsubscribe = await post(
            'unsubscribe',
            first,
            subscription,
        );
        expect(repeatedUnsubscribe.statusCode).toBe(204);
        expect(repeatedUnsubscribe.text).toBe('');
        expect((await post('status', first, subscription)).body).toEqual({
            enabled: false,
        });
    });

    it('✔️ 200 moves a browser subscription to the currently signed-in user', async () => {
        const first = app.jwt.sign({userId: '1'});
        const second = app.jwt.sign({userId: '2'});
        await request(app.server)
            .post('/v1/push/subscribe')
            .auth(first, {type: 'bearer'})
            .send(subscription);
        const response = await request(app.server)
            .post('/v1/push/subscribe')
            .auth(second, {type: 'bearer'})
            .send(subscription);
        expect(response.statusCode).toBe(200);
        const status = (token: string) =>
            request(app.server)
                .post('/v1/push/status')
                .auth(token, {type: 'bearer'})
                .send(subscription);
        expect((await status(first)).body.enabled).toBe(false);
        expect((await status(second)).body.enabled).toBe(true);
    });

    it('✔️ 200 keeps the selected time zone when subscribing without one', async () => {
        resetTestDatabase({users: [{...user, time_zone: 'America/New_York'}]});
        const token = app.jwt.sign({userId: '1'});
        const {timeZone: _timeZone, ...withoutTimeZone} = subscription;
        const response = await request(app.server)
            .post('/v1/push/subscribe')
            .auth(token, {type: 'bearer'})
            .send(withoutTimeZone);
        expect(response.statusCode).toBe(200);
        const preferences = await request(app.server)
            .get('/v1/reminder-preferences')
            .auth(token, {type: 'bearer'});
        expect(preferences.body.timeZone).toBe('America/New_York');
    });

    it('✖️ 400 rejects invalid subscription details', async () => {
        const token = app.jwt.sign({userId: '1'});
        for (const body of [
            {...subscription, endpoint: 'http://example.com'},
            {...subscription, endpoint: 'https://untrusted.example.com/push'},
            {...subscription, keys: {...subscription.keys, auth: 'invalid'}},
            {...subscription, timeZone: '+02:00'},
            {...subscription, expirationTime: -1},
        ]) {
            const response = await request(app.server)
                .post('/v1/push/subscribe')
                .auth(token, {type: 'bearer'})
                .send(body);
            expect(response.statusCode).toBe(400);
        }
    });

    it('✖️ 401 requires authentication', async () => {
        const response = await request(app.server)
            .post('/v1/push/subscribe')
            .send(subscription);
        expect(response.statusCode).toBe(401);
    });
});
