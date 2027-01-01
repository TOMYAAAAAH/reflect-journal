import {describe, expect, it, vi} from 'vitest';
import * as Sentry from '@sentry/node';
import {runReminderScheduler} from '../src/services/reminderScheduler';

vi.mock('../src/instrument', () => ({}));
vi.mock('@sentry/node', () => ({
    logger: {info: vi.fn(), error: vi.fn()},
    flush: vi.fn().mockResolvedValue(true),
}));
vi.mock('../src/services/pushDelivery', () => ({
    configurePushDelivery: vi.fn(),
    sendPush: vi.fn(),
}));
vi.mock('../src/services/reminderScheduler', () => ({
    runReminderScheduler: vi.fn(async ({report}) => {
        report('push_sent', 7);
        report('push_send_failed', 8, 410);
        return {sent: 1, skipped: 0, failed: 1};
    }),
}));

describe('reminder logging', () => {
    it('sends job and delivery outcomes to Sentry and flushes before exit', async () => {
        const previousExitCode = process.exitCode;
        const consoleError = vi
            .spyOn(console, 'error')
            .mockImplementation(() => {});
        const consoleLog = vi
            .spyOn(console, 'log')
            .mockImplementation(() => {});
        try {
            await import('../src/jobs/run-reminders');
            await vi.waitFor(() =>
                expect(Sentry.flush).toHaveBeenCalledWith(2000),
            );
            expect(runReminderScheduler).toHaveBeenCalledOnce();
            expect(Sentry.logger.info).toHaveBeenCalledWith(
                'reminder_job_started',
            );
            expect(Sentry.logger.info).toHaveBeenCalledWith('push_sent', {
                subscriptionId: 7,
            });
            expect(Sentry.logger.error).toHaveBeenCalledWith(
                'push_send_failed',
                {
                    subscriptionId: 8,
                    statusCode: 410,
                },
            );
            expect(Sentry.logger.info).toHaveBeenCalledWith(
                'reminder_job_complete',
                {
                    sent: 1,
                    skipped: 0,
                    failed: 1,
                },
            );
            expect(consoleLog).toHaveBeenCalledOnce();
            expect(JSON.parse(consoleLog.mock.calls[0][0])).toMatchObject({
                timestamp: expect.stringMatching(
                    /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/,
                ),
                event: 'reminder_job_complete',
                sent: 1,
                skipped: 0,
                failed: 1,
            });
            const errorLogs = consoleError.mock.calls.map(([line]) =>
                JSON.parse(line),
            );
            expect(errorLogs).toEqual(
                expect.arrayContaining([
                    expect.objectContaining({
                        timestamp: expect.stringMatching(
                            /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/,
                        ),
                        event: 'push_send_failed',
                    }),
                ]),
            );
            expect(
                errorLogs.every((log) =>
                    /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(
                        log.timestamp,
                    ),
                ),
            ).toBe(true);
        } finally {
            process.exitCode = previousExitCode;
            consoleError.mockRestore();
            consoleLog.mockRestore();
        }
    });
});
