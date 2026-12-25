import {it, expect, beforeAll, afterAll, vi} from 'vitest'
import request from 'supertest'
import {FastifyInstance} from "fastify";
import {buildApp} from '../src/app';
import * as Sentry from '@sentry/node';

vi.mock('@sentry/node', () => ({captureMessage: vi.fn(), captureException: vi.fn()}));

let app: FastifyInstance;

function buildAppForEnvironment(nodeEnv: string): FastifyInstance {
    const previousNodeEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = nodeEnv;
    try {
        return buildApp();
    } finally {
        if (previousNodeEnv === undefined) {
            delete process.env.NODE_ENV;
        } else {
            process.env.NODE_ENV = previousNodeEnv;
        }
    }
}

beforeAll(async () => {
    app = buildApp();
    app.get('/v1/test-redirect', async (_request, reply) => reply
        .code(307)
        .header('location', 'https://api.example.com/v1/login?ignored=secret')
        .send());
    await app.ready();
});
afterAll(async () => {
    await app.close();
});

it('✔️ 200 index', async () => {
    const res = await request(app.server).get('/v1')
    expect(res.statusCode).toBe(200)
})

it('✔️ 200 health check ok', async () => {
    const res = await request(app.server).get('/v1/health')
    expect(res.statusCode).toBe(200)
})

it('logs and reports redirects without logging query parameters', async () => {
    const res = await request(app.server)
        .get('/v1/test-redirect')
        .set('Origin', 'https://journal.tomalmarcha.fr');

    expect(res.statusCode).toBe(307);
    expect(vi.mocked(Sentry.captureMessage)).toHaveBeenCalledWith('Unexpected API redirect', {
        level: 'warning',
        tags: expect.objectContaining({
            status_code: '307',
            method: 'GET',
            route: '/v1/test-redirect',
            origin: 'https://journal.tomalmarcha.fr',
            location: 'https://api.example.com/v1/login',
        }),
    });
    expect(JSON.stringify(vi.mocked(Sentry.captureMessage).mock.calls)).not.toContain('ignored=secret');
})

it('✔️ 200 with CORS headers in development', async () => {
    const developmentApp = buildAppForEnvironment('development');
    await developmentApp.ready();
    try {
        const res = await request(developmentApp.server)
            .get('/v1/health')
            .set('Origin', 'https://example.com');
        expect(res.statusCode).toBe(200);
        expect(res.headers['access-control-allow-origin']).toBe('https://example.com');
    } finally {
        await developmentApp.close();
    }
})

it('✔️ 200 with CORS headers for the frontend in production', async () => {
    const productionApp = buildAppForEnvironment('production');
    await productionApp.ready();
    try {
        const res = await request(productionApp.server)
            .get('/v1/health')
            .set('Origin', 'https://journal.tomalmarcha.fr');
        expect(res.statusCode).toBe(200);
        expect(res.headers['access-control-allow-origin']).toBe('https://journal.tomalmarcha.fr');
    } finally {
        await productionApp.close();
    }
})

it('✔️ 200 without CORS headers for other origins in production', async () => {
    const productionApp = buildAppForEnvironment('production');
    await productionApp.ready();
    try {
        const res = await request(productionApp.server)
            .get('/v1/health')
            .set('Origin', 'https://example.com');
        expect(res.statusCode).toBe(200);
        expect(res.headers['access-control-allow-origin']).toBeUndefined();
    } finally {
        await productionApp.close();
    }
})

it('✖️ 404 invalid url', async () => {
    const res = await request(app.server).get('/v1/invalid-url')
    expect(res.statusCode).toBe(404)
})