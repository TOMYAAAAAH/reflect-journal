import {it, expect, beforeAll, afterAll} from 'vitest'
import request from 'supertest'
import {FastifyInstance} from "fastify";
import {buildApp} from '../src/app';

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