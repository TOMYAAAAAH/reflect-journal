import {afterAll, beforeAll, beforeEach, describe, expect, it} from 'vitest';
import request from 'supertest';
import bcrypt from 'bcrypt';
import {FastifyInstance} from 'fastify';
import {buildApp} from '../src/app';
import {resetTestDatabase, testPrisma, TestUser} from './support/fake-prisma';

let app: FastifyInstance;
let passwordHash: string;

const user = (
    id: number,
    email: string,
    password: string,
    name: string | null = null,
): TestUser => ({
    id,
    email,
    password,
    name,
    default_playlist_id: 1,
    created_at: new Date('2024-01-01T00:00:00.000Z'),
});

beforeAll(async () => {
    app = buildApp();
    await app.ready();
});

beforeEach(async () => {
    passwordHash = await bcrypt.hash('StrongPassword123!', 10);
    resetTestDatabase({
        users: [
            user(1, 'test', passwordHash, 'test'),
            user(2, 'test2', passwordHash),
        ],
    });
});

afterAll(async () => {
    await app.close();
});

describe('POST /register', () => {
    it('✖️ 409 user already exists', async () => {
        const res = await request(app.server)
            .post('/v1/register')
            .send({email: 'test2', password: 'StrongPassword123*'});
        expect(res.statusCode).toBe(409);
    });

    it('✔️ 200', async () => {
        const res = await request(app.server)
            .post('/v1/register')
            .send({email: 'new-user', password: 'StrongPassword123*'});
        expect(res.statusCode).toBe(200);
        expect(res.body.user.email).toBe('new-user');
        expect(res.body.user.timeZone).toBe('UTC');

        const registeredUser = await testPrisma.users.findUnique({
            where: {email: 'new-user'},
        });
        expect(registeredUser?.password).toContain('$2b$10$');

        const login = await request(app.server)
            .post('/v1/login')
            .send({email: 'new-user', password: 'StrongPassword123*'});
        expect(login.statusCode).toBe(200);
        expect(login.body.user.timeZone).toBe('UTC');
    });

    it('✔️ 200 captures the registration time zone', async () => {
        const res = await request(app.server).post('/v1/register').send({
            email: 'new-zone-user',
            password: 'StrongPassword123*',
            timeZone: 'Europe/Paris',
        });
        expect(res.statusCode).toBe(200);
        expect(res.body.user.timeZone).toBe('Europe/Paris');
    });
});

describe('POST /login', () => {
    it('✔️ 200 refreshes the time zone on login', async () => {
        const res = await request(app.server).post('/v1/login').send({
            email: 'test2',
            password: 'StrongPassword123!',
            timeZone: 'America/New_York',
        });
        expect(res.statusCode).toBe(200);
        expect(res.body.user.timeZone).toBe('America/New_York');
    });

    it('✖️ 400 rejects an invalid time zone', async () => {
        const res = await request(app.server).post('/v1/login').send({
            email: 'test2',
            password: 'StrongPassword123!',
            timeZone: 'Not/AZone',
        });
        expect(res.statusCode).toBe(400);
    });
    it('✖️ 401 wrong password', async () => {
        const res = await request(app.server)
            .post('/v1/login')
            .send({email: 'test2', password: 'WrongPassword123!'});
        expect(res.statusCode).toBe(401);
    });

    it('✖️ 401 user does not exist', async () => {
        const res = await request(app.server)
            .post('/v1/login')
            .send({email: 'missing-user', password: 'WrongPassword123!'});
        expect(res.statusCode).toBe(401);
    });

    it('✔️ 200', async () => {
        const res = await request(app.server)
            .post('/v1/login')
            .send({email: 'test2', password: 'StrongPassword123!'});
        expect(res.statusCode).toBe(200);
        expect(res.body.user.email).toBe('test2');
    });
});

describe('GET /me', () => {
    it('✖️ 401 not authenticated', async () => {
        const res = await request(app.server).get('/v1/me');
        expect(res.statusCode).toBe(401);
    });

    it('✔️ 200', async () => {
        const token = app.jwt.sign({userId: '1'});
        const res = await request(app.server)
            .get('/v1/me')
            .set('Authorization', `Bearer ${token}`);
        expect(res.statusCode).toBe(200);
        expect(res.body.user.id).toBe(1);
        expect(res.body.user.name).toBe('test');
    });
});
