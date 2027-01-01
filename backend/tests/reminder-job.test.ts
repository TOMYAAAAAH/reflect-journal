import Fastify from 'fastify';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import reminderJobRoutes from '../src/routes/reminder-job';
import {runReminderJob} from '../src/services/reminderJob';

vi.mock('../src/services/reminderJob', () => ({
    runReminderJob: vi.fn(),
}));

const totals = {sent: 2, skipped: 3, failed: 0};
let app: ReturnType<typeof Fastify>;
let previousToken: string | undefined;

beforeEach(async () => {
    previousToken = process.env.REMINDER_JOB_TOKEN;
    process.env.REMINDER_JOB_TOKEN = 'test-reminder-token';
    vi.mocked(runReminderJob).mockReset();
    vi.mocked(runReminderJob).mockResolvedValue(totals);
    app = Fastify();
    await app.register(reminderJobRoutes);
    await app.ready();
});

afterEach(async () => {
    await app.close();
    if (previousToken === undefined) {
        delete process.env.REMINDER_JOB_TOKEN;
    } else {
        process.env.REMINDER_JOB_TOKEN = previousToken;
    }
});

describe('reminder job endpoint', () => {
    it('✖️ 503 when the job token is not configured', async () => {
        delete process.env.REMINDER_JOB_TOKEN;

        const response = await app.inject({
            method: 'POST',
            url: '/internal/jobs/reminders',
        });

        expect(response.statusCode).toBe(503);
        expect(runReminderJob).not.toHaveBeenCalled();
    });

    it('✖️ 401 when the bearer token is invalid', async () => {
        const response = await app.inject({
            method: 'POST',
            url: '/internal/jobs/reminders',
            headers: {authorization: 'Bearer wrong-token'},
        });

        expect(response.statusCode).toBe(401);
        expect(runReminderJob).not.toHaveBeenCalled();
    });

    it('✔️ 200 runs the reminder job with a valid bearer token', async () => {
        const response = await app.inject({
            method: 'POST',
            url: '/internal/jobs/reminders',
            headers: {authorization: 'Bearer test-reminder-token'},
        });

        expect(response.statusCode).toBe(200);
        expect(response.json()).toMatchObject({
            timestamp: expect.stringMatching(
                /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/,
            ),
            event: 'reminder_job_complete',
            ...totals,
        });
        expect(runReminderJob).toHaveBeenCalledOnce();
    });

    it('✖️ 409 rejects a second run while the first is active', async () => {
        let finishRun!: (result: typeof totals) => void;
        vi.mocked(runReminderJob).mockImplementation(
            () =>
                new Promise((resolve) => {
                    finishRun = resolve;
                }),
        );
        const request = app.inject({
            method: 'POST',
            url: '/internal/jobs/reminders',
            headers: {authorization: 'Bearer test-reminder-token'},
        });
        await vi.waitFor(() => expect(runReminderJob).toHaveBeenCalledOnce());

        const response = await app.inject({
            method: 'POST',
            url: '/internal/jobs/reminders',
            headers: {authorization: 'Bearer test-reminder-token'},
        });

        expect(response.statusCode).toBe(409);
        finishRun(totals);
        await request;
    });
});
