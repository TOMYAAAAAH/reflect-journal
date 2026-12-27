import {beforeEach, describe, expect, it, vi} from 'vitest';

const db = vi.hoisted(() => ({
    push_delivery_attempts: {create: vi.fn(), updateMany: vi.fn()},
    questions: {findUnique: vi.fn()},
}));

vi.mock('../src/prisma/prisma', () => ({prisma: db}));

import {reminderRepository} from '../src/services/reminderRepository';

beforeEach(() => vi.resetAllMocks());

describe('reminder repository', () => {
    it('uses the same default playlist as the app', async () => {
        db.questions.findUnique.mockResolvedValue({
            id: 42,
            question_text: 'Question',
        });
        await expect(reminderRepository.findQuestion(3, 10)).resolves.toEqual({
            id: 42,
            text: 'Question',
        });
        expect(db.questions.findUnique).toHaveBeenCalledWith(
            expect.objectContaining({
                where: {
                    day_month_playlist_id: {day: 10, month: 3, playlist_id: 1},
                },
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
