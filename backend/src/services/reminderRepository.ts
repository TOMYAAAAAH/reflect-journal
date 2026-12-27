import {prisma} from '../prisma/prisma';
import type {
    ReminderRepository,
    ReminderSubscription,
} from './reminderScheduler';

function dateOnly(date: string): Date {
    return new Date(`${date}T00:00:00.000Z`);
}

export const reminderRepository: ReminderRepository = {
    async listSubscriptions(afterId) {
        const subscriptions = await prisma.push_subscriptions.findMany({
            where: {id: {gt: afterId}},
            orderBy: {id: 'asc'},
            take: 100,
            select: {
                id: true,
                user_id: true,
                endpoint: true,
                endpoint_hash: true,
                p256dh: true,
                auth: true,
                expires_at: true,
                updated_at: true,
                users: {
                    select: {
                        time_zone: true,
                        default_playlist_id: true,
                        reminder_minutes: true,
                        reminder_days: true,
                        reminder_resume_date: true,
                    },
                },
            },
        });
        return subscriptions.map((item) => ({
            id: item.id,
            userId: item.user_id,
            endpoint: item.endpoint,
            endpointHash: item.endpoint_hash,
            p256dh: item.p256dh,
            auth: item.auth,
            expiresAt: item.expires_at,
            updatedAt: item.updated_at,
            timeZone: item.users.time_zone,
            playlistId: item.users.default_playlist_id,
            reminderMinutes: item.users.reminder_minutes,
            reminderDays: item.users.reminder_days,
            reminderResumeDate: item.users.reminder_resume_date,
        }));
    },
    async findQuestion(month, day, playlistId) {
        const question = await prisma.questions.findUnique({
            where: {
                day_month_playlist_id: {
                    day,
                    month,
                    playlist_id: playlistId,
                },
            },
            select: {id: true, question_text: true},
        });
        return question
            ? {id: question.id, text: question.question_text}
            : null;
    },
    async hasAnswer(userId, questionId, year) {
        const answer = await prisma.answers.findUnique({
            where: {
                user_id_question_id_year: {
                    user_id: userId,
                    question_id: questionId,
                    year,
                },
            },
            select: {id: true},
        });
        return answer !== null;
    },
    async claim(subscriptionId, date) {
        try {
            await prisma.push_delivery_attempts.create({
                data: {
                    subscription_id: subscriptionId,
                    local_date: dateOnly(date),
                    status: 'claimed',
                },
            });
            return true;
        } catch (error) {
            if (
                typeof error === 'object' &&
                error !== null &&
                'code' in error &&
                error.code === 'P2002'
            ) {
                return false;
            }
            throw error;
        }
    },
    async isCurrent(subscription) {
        const current = await prisma.push_subscriptions.findFirst({
            where: {
                id: subscription.id,
                user_id: subscription.userId,
                endpoint_hash: subscription.endpointHash,
                updated_at: subscription.updatedAt,
                users: {
                    time_zone: subscription.timeZone,
                    default_playlist_id: subscription.playlistId,
                    reminder_minutes: subscription.reminderMinutes,
                    reminder_days: subscription.reminderDays,
                    reminder_resume_date: subscription.reminderResumeDate,
                },
            },
            select: {id: true},
        });
        return current !== null;
    },
    async finish(subscriptionId, date, status) {
        await prisma.push_delivery_attempts.updateMany({
            where: {
                subscription_id: subscriptionId,
                local_date: dateOnly(date),
            },
            data: {status, sent_at: status === 'sent' ? new Date() : null},
        });
    },
    async removeExpired(subscription: ReminderSubscription) {
        await prisma.push_subscriptions.deleteMany({
            where: {
                id: subscription.id,
                user_id: subscription.userId,
                endpoint_hash: subscription.endpointHash,
                updated_at: subscription.updatedAt,
            },
        });
    },
};
