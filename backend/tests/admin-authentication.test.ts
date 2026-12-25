import {afterAll, beforeAll, beforeEach, describe, expect, it} from 'vitest';
import request from 'supertest';
import bcrypt from 'bcrypt';
import {FastifyInstance} from 'fastify';
import {buildApp} from '../src/app';
import {requireAdmin} from '../src/helper/requireAdmin';
import {resetTestDatabase, TestUser} from './support/fake-prisma';

let app: FastifyInstance;
let admin: TestUser;
let regularUser: TestUser;

beforeAll(async () => {
    const password = await bcrypt.hash('password', 10);
    const user = (id: number, email: string, is_admin: boolean): TestUser => ({
        id, email, password, is_admin, name: null,
        default_playlist_id: 1, created_at: new Date('2024-01-01T00:00:00Z'),
    });
    admin = user(1, 'admin@example.com', true);
    regularUser = user(2, 'user@example.com', false);
    app = buildApp();
    app.get('/test-admin', {preHandler: requireAdmin}, async () => ({ok: true}));
    await app.ready();
});

beforeEach(() => resetTestDatabase({users: [{...admin}, {...regularUser}]}));
afterAll(async () => { await app.close(); });

async function login(email = 'admin@example.com', password = 'password') {
    return request(app.server).post('/v1/admin/login').send({email, password});
}

describe('POST /v1/admin/login', () => {
    it('✔️ 200 authenticates an admin with a seven-day admin token', async () => {
        const res = await login();
        expect(res.statusCode).toBe(200);
        expect(res.body.user).toEqual({id: 1, email: admin.email});
        const payload = app.jwt.verify<{userId: string; scope: string; iat: number; exp: number}>(res.body.token);
        expect(payload).toMatchObject({userId: '1', scope: 'admin'});
        expect(payload.exp - payload.iat).toBe(7 * 24 * 60 * 60);
        expect((await request(app.server).get('/test-admin').auth(res.body.token, {type: 'bearer'})).statusCode).toBe(200);
    });

    it('✖️ 401 rejects invalid credentials and non-admins', async () => {
        for (const [email, password] of [
            [admin.email, 'wrong'], ['missing@example.com', 'password'], [regularUser.email, 'password'],
        ]) {
            const res = await login(email, password);
            expect(res.statusCode).toBe(401);
            expect(res.body).toEqual({error: 'Invalid credentials'});
        }
    });

    it('✖️ 400 rejects malformed credentials', async () => {
        const res = await request(app.server).post('/v1/admin/login').send({email: admin.email});
        expect(res.statusCode).toBe(400);
    });
});

describe('admin route protection', () => {
    it('✖️ 401 rejects missing, invalid, journal, and expired tokens', async () => {
        const journal = await request(app.server).post('/v1/login').send({email: admin.email, password: 'password'});
        expect(journal.statusCode).toBe(200);
        const expired = app.jwt.sign({userId: '1', scope: 'admin'}, {expiresIn: -1});
        const malformedId = app.jwt.sign({userId: '1.0', scope: 'admin'});
        for (const token of ['', 'invalid', journal.body.token, expired, malformedId]) {
            const req = request(app.server).get('/test-admin');
            if (token) req.auth(token, {type: 'bearer'});
            expect((await req).statusCode).toBe(401);
        }
    });

    it('✖️ 403 rejects revoked or deleted admins on the next request', async () => {
        const res = await login();
        expect(res.statusCode).toBe(200);
        resetTestDatabase({users: [{...admin, is_admin: false}]});
        expect((await request(app.server).get('/test-admin').auth(res.body.token, {type: 'bearer'})).statusCode).toBe(403);
        resetTestDatabase();
        expect((await request(app.server).get('/test-admin').auth(res.body.token, {type: 'bearer'})).statusCode).toBe(403);
    });

    it('✖️ 403 rejects a signed admin-scoped token for a regular user', async () => {
        const token = app.jwt.sign({userId: '2', scope: 'admin'});
        expect((await request(app.server).get('/test-admin').auth(token, {type: 'bearer'})).statusCode).toBe(403);
    });

    it('✔️ 200 accepts admin tokens on journal endpoints', async () => {
        const res = await login();
        expect((await request(app.server).get('/v1/me').auth(res.body.token, {type: 'bearer'})).statusCode).toBe(200);
    });
});
