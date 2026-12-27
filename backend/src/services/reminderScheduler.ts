import {DateTime} from 'luxon';
import type {Agent} from 'node:https';

export type ReminderSubscription = {
    id: number;
    userId: number;
    endpoint: string;
    endpointHash: string;
    p256dh: string;
    auth: string;
    expiresAt: Date | null;
    updatedAt: Date;
    timeZone: string;
    playlistId: number;
    reminderMinutes: number;
    reminderDays: number;
    reminderResumeDate: Date | null;
};

type Question = {id: number; text: string};
type LocalDay = {
    year: number;
    month: number;
    day: number;
    date: string;
    midnight: number;
};
type AttemptStatus = 'sent' | 'failed' | 'skipped';

export interface ReminderRepository {
    listSubscriptions(afterId: number): Promise<ReminderSubscription[]>;
    findQuestion(
        month: number,
        day: number,
        playlistId: number,
    ): Promise<Question | null>;
    hasAnswer(
        userId: number,
        questionId: number,
        year: number,
    ): Promise<boolean>;
    claim(subscriptionId: number, date: string): Promise<boolean>;
    isCurrent(subscription: ReminderSubscription): Promise<boolean>;
    finish(
        subscriptionId: number,
        date: string,
        status: AttemptStatus,
    ): Promise<void>;
    removeExpired(subscription: ReminderSubscription): Promise<void>;
}

type Sender = (
    subscription: ReminderSubscription,
    payload: string,
    ttl: number,
    agent: Agent,
) => Promise<void>;

type Dependencies = {
    repository: ReminderRepository;
    createAgent: (endpoint: string) => Promise<Agent>;
    send: Sender;
    now: () => Date;
    report: (
        event: string,
        subscriptionId: number,
        statusCode?: number,
    ) => void;
};

function localDay(
    now: Date,
    subscription: ReminderSubscription,
): LocalDay | null {
    const {
        timeZone: zone,
        reminderMinutes,
        reminderDays,
        reminderResumeDate,
    } = subscription;
    const local = DateTime.fromJSDate(now, {zone: 'utc'}).setZone(zone);
    const minutes = local.hour * 60 + local.minute;
    if (
        !local.isValid ||
        minutes < reminderMinutes ||
        minutes >= reminderMinutes + 10 ||
        (reminderDays & (1 << (local.weekday - 1))) === 0
    )
        return null;
    const date = local.toISODate();
    if (!date) return null;
    if (
        reminderResumeDate &&
        date < reminderResumeDate.toISOString().slice(0, 10)
    )
        return null;
    return {
        year: local.year,
        month: local.month,
        day: local.day,
        date,
        midnight: local.plus({days: 1}).startOf('day').toMillis(),
    };
}

function statusCode(error: unknown): number | undefined {
    if (typeof error !== 'object' || error === null || !('statusCode' in error))
        return undefined;
    return typeof error.statusCode === 'number' ? error.statusCode : undefined;
}

export async function runReminderScheduler(dependencies: Dependencies) {
    const {repository, createAgent, send, now, report} = dependencies;
    const totals = {sent: 0, skipped: 0, failed: 0};
    let afterId = 0;

    async function process(subscription: ReminderSubscription): Promise<void> {
        const currentTime = now();
        if (subscription.expiresAt && subscription.expiresAt <= currentTime) {
            await repository.removeExpired(subscription);
            report('subscription_expired', subscription.id);
            totals.skipped++;
            return;
        }
        if (
            !DateTime.fromJSDate(currentTime, {zone: subscription.timeZone})
                .isValid
        ) {
            report('invalid_time_zone', subscription.id);
            totals.failed++;
            return;
        }
        const day = localDay(currentTime, subscription);
        if (!day) {
            report('outside_reminder_window', subscription.id);
            totals.skipped++;
            return;
        }
        const question = await repository.findQuestion(
            day.month,
            day.day,
            subscription.playlistId,
        );
        if (!question) {
            report('question_not_found', subscription.id);
            totals.failed++;
            return;
        }
        if (
            await repository.hasAnswer(
                subscription.userId,
                question.id,
                day.year,
            )
        ) {
            report('question_already_answered', subscription.id);
            totals.skipped++;
            return;
        }

        let agent: Agent;
        try {
            agent = await createAgent(subscription.endpoint);
        } catch {
            report('push_destination_failed', subscription.id);
            totals.failed++;
            return;
        }
        try {
            if (!(await repository.claim(subscription.id, day.date))) {
                report('reminder_already_claimed', subscription.id);
                totals.skipped++;
                return;
            }
            if (
                !(await repository.isCurrent(subscription)) ||
                (await repository.hasAnswer(
                    subscription.userId,
                    question.id,
                    day.year,
                ))
            ) {
                await repository.finish(subscription.id, day.date, 'skipped');
                report('subscription_changed_or_answered', subscription.id);
                totals.skipped++;
                return;
            }
            const sendTime = now();
            const sendDay = localDay(sendTime, subscription);
            if (!sendDay || sendDay.date !== day.date) {
                await repository.finish(subscription.id, day.date, 'skipped');
                report('reminder_window_closed', subscription.id);
                totals.skipped++;
                return;
            }
            const ttl = Math.max(
                0,
                Math.floor((sendDay.midnight - sendTime.getTime()) / 1000),
            );
            const payload = JSON.stringify({
                question: question.text,
                date: day.date,
            });
            try {
                await send(subscription, payload, ttl, agent);
            } catch (error) {
                const code = statusCode(error);
                report('push_send_failed', subscription.id, code);
                if (code === 404 || code === 410) {
                    await repository.removeExpired(subscription);
                } else {
                    await repository.finish(
                        subscription.id,
                        day.date,
                        'failed',
                    );
                }
                totals.failed++;
                return;
            }
            report('push_sent', subscription.id);
            await repository.finish(subscription.id, day.date, 'sent');
            totals.sent++;
        } finally {
            agent.destroy();
        }
    }

    while (true) {
        const subscriptions = await repository.listSubscriptions(afterId);
        if (subscriptions.length === 0) break;
        for (let index = 0; index < subscriptions.length; index += 10) {
            await Promise.all(
                subscriptions
                    .slice(index, index + 10)
                    .map(async (subscription) => {
                        try {
                            await process(subscription);
                        } catch {
                            report(
                                'reminder_processing_failed',
                                subscription.id,
                            );
                            totals.failed++;
                        }
                    }),
            );
        }
        afterId = subscriptions[subscriptions.length - 1].id;
    }
    return totals;
}
