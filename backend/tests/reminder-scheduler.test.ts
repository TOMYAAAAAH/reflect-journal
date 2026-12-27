import {Agent} from 'node:https';
import {describe, expect, it, vi} from 'vitest';
import {
    runReminderScheduler,
    type ReminderRepository,
    type ReminderSubscription,
} from '../src/services/reminderScheduler';

const device = (
    id: number,
    timeZone = 'Europe/Paris',
): ReminderSubscription => ({
    id,
    userId: 1,
    endpoint: `https://fcm.googleapis.com/fcm/send/${id}`,
    endpointHash: `${id}`,
    p256dh: 'public',
    auth: 'secret',
    expiresAt: null,
    updatedAt: new Date('2026-01-01T00:00:00Z'),
    timeZone,
    playlistId: 1,
    reminderMinutes: 1080,
    reminderDays: 127,
    reminderResumeDate: null,
});

function setup(subscriptions: ReminderSubscription[], date: string) {
    const attempts = new Map<string, string>();
    let active = [...subscriptions];
    let answered = false;
    let current = true;
    const repository: ReminderRepository = {
        listSubscriptions: async (afterId) =>
            active.filter((item) => item.id > afterId),
        findQuestion: async () => ({id: 42, text: 'Question du jour ?'}),
        hasAnswer: async () => {
            return answered;
        },
        claim: async (id, localDate) => {
            const key = `${id}:${localDate}`;
            if (attempts.has(key)) return false;
            attempts.set(key, 'claimed');
            return true;
        },
        isCurrent: async () => current,
        finish: async (id, localDate, status) => {
            attempts.set(`${id}:${localDate}`, status);
        },
        removeExpired: async (subscription) => {
            active = active.filter((item) => item.id !== subscription.id);
        },
    };
    const send = vi.fn(
        async (
            _subscription: ReminderSubscription,
            _payload: string,
            _ttl: number,
            _agent: Agent,
        ) => {},
    );
    const createAgent = vi.fn(async (_endpoint: string) => new Agent());
    const report = vi.fn();
    const now = () => new Date(date);
    return {
        repository,
        send,
        createAgent,
        report,
        attempts,
        now,
        run: () =>
            runReminderScheduler({repository, send, createAgent, report, now}),
        answer: () => {
            answered = true;
        },
        invalidate: () => {
            current = false;
        },
        remaining: () => active,
    };
}

describe('reminder scheduler', () => {
    it.each([
        ['UTC', '2026-01-15T18:00:00Z'],
        ['Europe/Paris', '2026-01-15T17:00:00Z'],
        ['Europe/Paris', '2026-07-15T16:00:00Z'],
        ['America/New_York', '2026-07-15T22:00:00Z'],
    ])(
        'sends at 18:00 in %s, including daylight-saving changes',
        async (zone, time) => {
            const fixture = setup([device(1, zone)], time);
            expect(await fixture.run()).toEqual({
                sent: 1,
                skipped: 0,
                failed: 0,
            });
            expect(fixture.send).toHaveBeenCalledOnce();
            const [, payload, ttl] = fixture.send.mock.calls[0];
            expect(JSON.parse(payload)).toEqual({
                question: 'Question du jour ?',
                date: time.slice(0, 10),
            });
            expect(ttl).toBe(6 * 60 * 60);
        },
    );

    it('sends only within the agreed ten-minute window', async () => {
        for (const time of ['2026-01-15T16:59:59Z', '2026-01-15T17:10:00Z']) {
            const fixture = setup([device(1)], time);
            expect((await fixture.run()).sent).toBe(0);
            expect(fixture.send).not.toHaveBeenCalled();
        }
        const fixture = setup([device(1)], '2026-01-15T17:09:59Z');
        expect((await fixture.run()).sent).toBe(1);
        expect(fixture.send.mock.calls[0][2]).toBe(21001);
    });

    it('uses the selected local time and weekday', async () => {
        const subscription = {
            ...device(1),
            reminderMinutes: 8 * 60 + 15,
            reminderDays: 1 | 4 | 16,
        };
        const monday = setup([subscription], '2026-01-19T07:15:00Z');
        expect((await monday.run()).sent).toBe(1);
        const tuesday = setup([subscription], '2026-01-20T07:15:00Z');
        expect((await tuesday.run()).sent).toBe(0);
        const wrongTime = setup([subscription], '2026-01-19T17:00:00Z');
        expect((await wrongTime.run()).sent).toBe(0);
        const disabled = setup(
            [{...subscription, reminderDays: 0}],
            '2026-01-19T07:15:00Z',
        );
        expect((await disabled.run()).sent).toBe(0);
    });

    it('handles the final reminder time of the local day', async () => {
        const subscription = {...device(1), reminderMinutes: 23 * 60 + 45};
        const within = setup([subscription], '2026-01-19T22:54:59Z');
        expect((await within.run()).sent).toBe(1);
        expect(within.send.mock.calls[0][2]).toBe(301);
        const outside = setup([subscription], '2026-01-19T22:55:00Z');
        expect((await outside.run()).sent).toBe(0);
    });

    it('resumes on the stored local date and only on a selected weekday', async () => {
        const subscription = {
            ...device(1, 'America/Los_Angeles'),
            reminderMinutes: 0,
            reminderDays: 1 | 4,
            reminderResumeDate: new Date('2026-01-20T00:00:00Z'),
        };
        const snoozed = setup([subscription], '2026-01-19T08:00:00Z');
        expect((await snoozed.run()).sent).toBe(0);
        const unselected = setup([subscription], '2026-01-20T08:00:00Z');
        expect((await unselected.run()).sent).toBe(0);
        const resumed = setup([subscription], '2026-01-21T08:00:00Z');
        expect((await resumed.run()).sent).toBe(1);
        const onResumeDate = setup(
            [{...subscription, reminderDays: 127}],
            '2026-01-20T08:00:00Z',
        );
        expect((await onResumeDate.run()).sent).toBe(1);
    });

    it('sends only once during a repeated daylight-saving hour', async () => {
        const fixture = setup(
            [{...device(1), reminderMinutes: 2 * 60 + 15}],
            '2026-10-25T00:15:00Z',
        );
        await fixture.run();
        await runReminderScheduler({
            ...fixture,
            now: () => new Date('2026-10-25T01:15:00Z'),
        });
        expect(fixture.send).toHaveBeenCalledOnce();
    });

    it('uses the local date and year rather than UTC', async () => {
        const fixture = setup(
            [device(1, 'Etc/GMT+12')],
            '2027-01-01T06:00:00Z',
        );
        const findQuestion = vi.spyOn(fixture.repository, 'findQuestion');
        const hasAnswer = vi.spyOn(fixture.repository, 'hasAnswer');
        await fixture.run();
        expect(findQuestion).toHaveBeenCalledWith(12, 31, 1);
        expect(hasAnswer).toHaveBeenCalledWith(1, 42, 2026);
        expect(JSON.parse(fixture.send.mock.calls[0][1]).date).toBe(
            '2026-12-31',
        );
    });

    it('uses each user playlist and checks the corresponding answer', async () => {
        const fixture = setup(
            [device(1), {...device(2), userId: 2, playlistId: 2}],
            '2026-01-15T17:00:00Z',
        );
        fixture.repository.findQuestion = async (_month, _day, playlistId) => ({
            id: playlistId * 100,
            text: `Question ${playlistId}`,
        });
        const hasAnswer = vi.fn(
            async (userId: number, questionId: number) =>
                userId === 1 && questionId === 100,
        );
        fixture.repository.hasAnswer = hasAnswer;
        expect((await fixture.run()).sent).toBe(1);
        expect(hasAnswer).toHaveBeenCalledWith(1, 100, 2026);
        expect(hasAnswer).toHaveBeenCalledWith(2, 200, 2026);
        expect(fixture.send.mock.calls[0][0].userId).toBe(2);
        expect(JSON.parse(fixture.send.mock.calls[0][1]).question).toBe(
            'Question 2',
        );
    });

    it('sends to each device but not when the question is answered', async () => {
        const fixture = setup([device(1), device(2)], '2026-01-15T17:00:00Z');
        expect((await fixture.run()).sent).toBe(2);
        const answered = setup([device(1), device(2)], '2026-01-15T17:00:00Z');
        answered.answer();
        expect((await answered.run()).sent).toBe(0);
        expect(answered.send).not.toHaveBeenCalled();
    });

    it('claims only once across overlapping and repeated runs', async () => {
        const fixture = setup([device(1)], '2026-01-15T17:00:00Z');
        await Promise.all([fixture.run(), fixture.run()]);
        await fixture.run();
        expect(fixture.send).toHaveBeenCalledOnce();
        expect(fixture.attempts.get('1:2026-01-15')).toBe('sent');
    });

    it('reports an accepted push even if recording its status fails', async () => {
        const fixture = setup([device(1)], '2026-01-15T17:00:00Z');
        fixture.repository.finish = async () => {
            throw new Error('Database unavailable');
        };
        expect((await fixture.run()).failed).toBe(1);
        expect(fixture.report.mock.calls).toEqual([
            ['push_sent', 1],
            ['reminder_processing_failed', 1],
        ]);
    });

    it('reports why reminders are skipped or fail', async () => {
        const outside = setup([device(1)], '2026-01-15T16:00:00Z');
        await outside.run();
        expect(outside.report).toHaveBeenCalledWith(
            'outside_reminder_window',
            1,
        );

        const answered = setup([device(2)], '2026-01-15T17:00:00Z');
        answered.answer();
        await answered.run();
        expect(answered.report).toHaveBeenCalledWith(
            'question_already_answered',
            2,
        );

        const failed = setup([device(3)], '2026-01-15T17:00:00Z');
        failed.send.mockRejectedValueOnce({statusCode: 410});
        await failed.run();
        expect(failed.report).toHaveBeenCalledWith('push_send_failed', 3, 410);
    });

    it('does not retry after an uncertain send failure', async () => {
        const fixture = setup([device(1)], '2026-01-15T17:00:00Z');
        fixture.send.mockRejectedValueOnce(new Error('Connection lost'));
        expect((await fixture.run()).failed).toBe(1);
        await fixture.run();
        expect(fixture.send).toHaveBeenCalledOnce();
        expect(fixture.attempts.get('1:2026-01-15')).toBe('failed');
    });

    it('rechecks the answer and subscription before sending', async () => {
        const fixture = setup([device(1)], '2026-01-15T17:00:00Z');
        let checks = 0;
        fixture.repository.hasAnswer = async () => ++checks === 2;
        await fixture.run();
        expect(fixture.send).not.toHaveBeenCalled();
        expect(fixture.attempts.get('1:2026-01-15')).toBe('skipped');

        const removed = setup([device(1)], '2026-01-15T17:00:00Z');
        removed.invalidate();
        await removed.run();
        expect(removed.send).not.toHaveBeenCalled();
    });

    it('does not send if the window closes during the final checks', async () => {
        const fixture = setup([device(1)], '2026-01-15T17:09:59Z');
        let calls = 0;
        const now = () =>
            new Date(
                ++calls === 1 ? '2026-01-15T17:09:59Z' : '2026-01-15T17:10:00Z',
            );
        await runReminderScheduler({...fixture, now});
        expect(fixture.send).not.toHaveBeenCalled();
        expect(fixture.attempts.get('1:2026-01-15')).toBe('skipped');
    });

    it('can retry a failure before any push request was started', async () => {
        const fixture = setup([device(1)], '2026-01-15T17:00:00Z');
        fixture.createAgent.mockRejectedValueOnce(new Error('DNS unavailable'));
        expect((await fixture.run()).failed).toBe(1);
        expect(fixture.attempts.size).toBe(0);
        expect((await fixture.run()).sent).toBe(1);
    });

    it('removes expired subscriptions and subscriptions rejected as gone', async () => {
        const expired = {
            ...device(1),
            expiresAt: new Date('2026-01-15T16:00:00Z'),
        };
        const fixture = setup([expired], '2026-01-15T16:01:00Z');
        await fixture.run();
        expect(fixture.remaining()).toEqual([]);
        const gone = setup([device(2)], '2026-01-15T17:00:00Z');
        gone.send.mockRejectedValueOnce({statusCode: 410});
        await gone.run();
        expect(gone.remaining()).toEqual([]);
    });

    it('reports an invalid stored time zone', async () => {
        const fixture = setup(
            [device(1, 'Invalid/Zone')],
            '2026-01-15T17:00:00Z',
        );
        expect((await fixture.run()).failed).toBe(1);
        expect(fixture.report).toHaveBeenCalledWith('invalid_time_zone', 1);
    });

    it('reports a missing question without attempting delivery', async () => {
        const fixture = setup([device(1)], '2026-01-15T17:00:00Z');
        fixture.repository.findQuestion = async () => null;
        expect((await fixture.run()).failed).toBe(1);
        expect(fixture.report).toHaveBeenCalledWith('question_not_found', 1);
        expect(fixture.send).not.toHaveBeenCalled();
    });
});
