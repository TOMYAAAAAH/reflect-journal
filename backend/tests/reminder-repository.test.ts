import {beforeEach, describe, expect, it, vi} from 'vitest';

const db = vi.hoisted(() => ({
    push_delivery_attempts: {create: vi.fn(), updateMany: vi.fn()},
    questions: {findUnique: vi.fn()},
    push_subscriptions: {findMany: vi.fn(), findFirst: vi.fn()},
}));

vi.mock('../src/prisma/prisma', () => ({prisma: db}));

import {reminderRepository} from '../src/services/reminderRepository';

beforeEach(() => vi.resetAllMocks());

describe('reminder repository', () => {
    it('looks up the requested playlist', async () => {
        db.questions.findUnique.mockResolvedValue({
            id: 42,
            question_text: 'Question',
        });
        await expect(
            reminderRepository.findQuestion(3, 10, 2),
        ).resolves.toEqual({
            id: 42,
            text: 'Question',
        });
        expect(db.questions.findUnique).toHaveBeenCalledWith(
            expect.objectContaining({
                where: {
                    day_month_playlist_id: {day: 10, month: 3, playlist_id: 2},
                },
            }),
        );
    });

    it('loads the user playlist and checks it is still current', async () => {
        const updatedAt = new Date();
        db.push_subscriptions.findMany.mockResolvedValue([
            {
                id: 1,
                user_id: 2,
                endpoint: 'endpoint',
                endpoint_hash: 'hash',
                p256dh: 'public',
                auth: 'secret',
                expires_at: null,
                updated_at: updatedAt,
                users: {
                    time_zone: 'Europe/Paris',
                    default_playlist_id: 2,
                    reminder_minutes: 495,
                    reminder_days: 21,
                    reminder_resume_date: new Date('2026-03-10T00:00:00Z'),
                },
            },
        ]);
        const [subscription] = await reminderRepository.listSubscriptions(0);
        expect(subscription.playlistId).toBe(2);
        expect(subscription.reminderMinutes).toBe(495);
        expect(subscription.reminderDays).toBe(21);
        expect(subscription.reminderResumeDate).toEqual(
            new Date('2026-03-10T00:00:00Z'),
        );
        db.push_subscriptions.findFirst.mockResolvedValue(null);
        expect(await reminderRepository.isCurrent(subscription)).toBe(false);
        expect(db.push_subscriptions.findFirst).toHaveBeenCalledWith(
            expect.objectContaining({
                where: expect.objectContaining({
                    users: {
                        time_zone: 'Europe/Paris',
                        default_playlist_id: 2,
                        reminder_minutes: 495,
                        reminder_days: 21,
                        reminder_resume_date: new Date('2026-03-10T00:00:00Z'),
                    },
                }),
            }),
        );
    });

    it('treats a unique-constraint conflict as an existing daily claim', async () => {
        db.push_delivery_attempts.create.mockRejectedValue({code: 'P2002'});
        await expect(reminderRepository.claim(1, '2026-03-10')).resolves.toBe(
            false,
        );
    });

    it('surfaces other database errors when claiming', async () => {
        db.push_delivery_attempts.create.mockRejectedValue(
            new Error('Database unavailable'),
        );
        await expect(reminderRepository.claim(1, '2026-03-10')).rejects.toThrow(
            'Database unavailable',
        );
    });
});
