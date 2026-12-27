export type TestUser = {
    id: number;
    email: string;
    password: string;
    name: string | null;
    is_admin?: boolean;
    time_zone?: string;
    reminder_minutes?: number;
    reminder_days?: number;
    reminder_resume_date?: Date | null;
    default_playlist_id: number;
    created_at: Date;
};

export type TestQuestion = {
    id: number;
    day: number;
    month: number;
    question_text: string;
    playlist_id: number;
};

export type TestAnswer = {
    id: number;
    user_id: number;
    question_id: number;
    answer_text: string;
    text_length: number;
    year: number;
    created_at: Date;
};

type TestDatabase = {
    users?: TestUser[];
    questions?: TestQuestion[];
    answers?: TestAnswer[];
};

type TestSubscription = {
    id: number;
    user_id: number;
    endpoint: string;
    endpoint_hash: string;
    p256dh: string;
    auth: string;
    expires_at: Date | null;
};

let users: TestUser[] = [];
let questions: TestQuestion[] = [];
let answers: TestAnswer[] = [];
let subscriptions: TestSubscription[] = [];

export function resetTestDatabase(database: TestDatabase = {}) {
    users = (database.users ?? []).map((user) => ({
        reminder_minutes: 1080,
        reminder_days: 127,
        reminder_resume_date: null,
        ...user,
        time_zone: user.time_zone ?? 'UTC',
    }));
    questions = database.questions ?? [];
    answers = database.answers ?? [];
    subscriptions = [];
}

class TestPrismaError extends Error {
    constructor(public code: string) {
        super(code);
    }
}

export const testPrisma = {
    $queryRaw: async (
        query: TemplateStringsArray,
        first: number | boolean,
        second: boolean | number,
        third: number,
        fourth?: number,
    ) => {
        if (query.join('?').includes('GROUP BY text_length')) {
            const totals = new Map<number, number>();
            for (const answer of answers) {
                const timestamp = answer.created_at.getTime() / 1000;
                if (
                    first === true ||
                    (timestamp >= Number(second) && timestamp < third)
                )
                    totals.set(
                        answer.text_length,
                        (totals.get(answer.text_length) ?? 0) + 1,
                    );
            }
            return [...totals]
                .sort(([a], [b]) => a - b)
                .map(([text_length, total]) => ({
                    text_length,
                    total: BigInt(total),
                }));
        }
        const daySeconds = Number(first);
        const all = second === true;
        const start = third;
        const end = fourth!;
        const byTime = query.join('?').includes('AS timed_answers');
        const totals = new Map<number, {total: number; sameDay: number}>();
        for (const answer of answers) {
            const timestamp = answer.created_at.getTime() / 1000;
            if (all || (timestamp >= start && timestamp < end)) {
                const question = questions.find(
                    (question) => question.id === answer.question_id,
                );
                if (!question) throw new Error('Answer question not found');
                const key = byTime
                    ? ((Math.floor(timestamp / 60) % 1440) + 1440) % 1440
                    : Math.floor(timestamp / daySeconds);
                const counts = totals.get(key) ?? {total: 0, sameDay: 0};
                counts.total++;
                if (
                    answer.created_at.getUTCFullYear() === answer.year &&
                    answer.created_at.getUTCMonth() + 1 === question.month &&
                    answer.created_at.getUTCDate() === question.day
                )
                    counts.sameDay++;
                totals.set(key, counts);
            }
        }
        return [...totals].map(([key, counts]) => ({
            ...(byTime ? {minute: BigInt(key)} : {day: BigInt(key)}),
            total: BigInt(counts.total),
            same_day: BigInt(counts.sameDay),
        }));
    },
    users: {
        findUnique: async ({where}: {where: {id?: number; email?: string}}) =>
            users.find((user) =>
                where.id !== undefined
                    ? user.id === where.id
                    : user.email === where.email,
            ) ?? null,
        create: async ({
            data,
        }: {
            data: {email: string; password: string; time_zone?: string};
        }) => {
            if (users.some((user) => user.email === data.email)) {
                throw new TestPrismaError('P2002');
            }

            const user: TestUser = {
                id: Math.max(0, ...users.map((existing) => existing.id)) + 1,
                email: data.email,
                password: data.password,
                name: null,
                is_admin: false,
                default_playlist_id: 1,
                created_at: new Date(),
                time_zone: data.time_zone ?? 'UTC',
                reminder_minutes: 1080,
                reminder_days: 127,
                reminder_resume_date: null,
            };
            users.push(user);
            return user;
        },
        update: async ({
            where,
            data,
        }: {
            where: {id: number; time_zone?: string};
            data: {
                time_zone?: string;
                reminder_minutes?: number;
                reminder_days?: number;
                reminder_resume_date?: Date | null;
            };
        }) => {
            const user = users.find(
                (item) =>
                    item.id === where.id &&
                    (where.time_zone === undefined ||
                        item.time_zone === where.time_zone),
            );
            if (!user) throw new TestPrismaError('P2025');
            Object.assign(user, data);
            return user;
        },
    },
    push_subscriptions: {
        findUnique: async ({where}: {where: {endpoint_hash: string}}) => {
            const subscription = subscriptions.find(
                (item) => item.endpoint_hash === where.endpoint_hash,
            );
            return subscription ? {...subscription} : null;
        },
        upsert: async ({
            where,
            create,
            update,
        }: {
            where: {endpoint_hash: string};
            create: Omit<TestSubscription, 'id'>;
            update: Omit<TestSubscription, 'id' | 'endpoint_hash'>;
        }) => {
            const existing = subscriptions.find(
                (item) => item.endpoint_hash === where.endpoint_hash,
            );
            if (existing) {
                Object.assign(existing, update);
                return existing;
            }
            const subscription = {
                id: Math.max(0, ...subscriptions.map((item) => item.id)) + 1,
                ...create,
            };
            subscriptions.push(subscription);
            return subscription;
        },
        deleteMany: async ({
            where,
        }: {
            where: {endpoint_hash: string; user_id: number};
        }) => {
            const count = subscriptions.length;
            subscriptions = subscriptions.filter(
                (item) =>
                    item.endpoint_hash !== where.endpoint_hash ||
                    item.user_id !== where.user_id,
            );
            return {count: count - subscriptions.length};
        },
    },
    push_delivery_attempts: {
        deleteMany: async (_args: {where: {subscription_id: number}}) => ({
            count: 0,
        }),
    },
    $transaction: async <T>(
        operation: (tx: {
            users: {
                update: (args: {
                    where: {id: number};
                    data: {time_zone: string};
                }) => Promise<TestUser>;
            };
            push_subscriptions: {
                findUnique: (args: {
                    where: {endpoint_hash: string};
                }) => Promise<TestSubscription | null>;
                upsert: (args: {
                    where: {endpoint_hash: string};
                    create: Omit<TestSubscription, 'id'>;
                    update: Omit<TestSubscription, 'id' | 'endpoint_hash'>;
                }) => Promise<TestSubscription>;
            };
            push_delivery_attempts: {
                deleteMany: (args: {
                    where: {subscription_id: number};
                }) => Promise<{count: number}>;
            };
        }) => Promise<T>,
    ): Promise<T> => operation(testPrisma),
    questions: {
        findUnique: async ({where}: {where: {id: number}}) =>
            questions.find((question) => question.id === where.id) ?? null,
        findFirst: async ({
            where,
        }: {
            where: {month: number; day: number; playlist_id: number};
        }) =>
            questions.find(
                (question) =>
                    question.month === where.month &&
                    question.day === where.day &&
                    question.playlist_id === where.playlist_id,
            ) ?? null,
        findMany: async ({where}: {where: {id: {in: number[]}}}) =>
            questions.filter((question) => where.id.in.includes(question.id)),
    },
    answers: {
        findMany: async ({
            where,
        }: {
            where: {user_id?: number; question_id?: number; year?: number};
        }) =>
            answers.filter(
                (answer) =>
                    (where.user_id === undefined ||
                        answer.user_id === where.user_id) &&
                    (where.question_id === undefined ||
                        answer.question_id === where.question_id) &&
                    (where.year === undefined || answer.year === where.year),
            ),
        upsert: async ({
            where,
            create,
            update,
        }: {
            where: {
                user_id_question_id_year: {
                    user_id: number;
                    question_id: number;
                    year: number;
                };
            };
            create: {
                user_id: number;
                question_id: number;
                answer_text: string;
                text_length: number;
                year: number;
            };
            update: {answer_text: string; text_length: number};
        }) => {
            const existing = answers.find(
                (answer) =>
                    answer.user_id === where.user_id_question_id_year.user_id &&
                    answer.question_id ===
                        where.user_id_question_id_year.question_id &&
                    answer.year === where.user_id_question_id_year.year,
            );
            if (existing) {
                Object.assign(existing, update);
                return existing;
            }
            const answer: TestAnswer = {
                id: Math.max(0, ...answers.map((existing) => existing.id)) + 1,
                ...create,
                created_at: new Date(),
            };
            answers.push(answer);
            return answer;
        },
        update: async ({
            where,
            data,
        }: {
            where: {
                user_id_question_id_year: {
                    user_id: number;
                    question_id: number;
                    year: number;
                };
            };
            data: {answer_text: string; text_length: number};
        }) => {
            const answer = answers.find(
                (existing) =>
                    existing.user_id ===
                        where.user_id_question_id_year.user_id &&
                    existing.question_id ===
                        where.user_id_question_id_year.question_id &&
                    existing.year === where.user_id_question_id_year.year,
            );
            if (!answer) throw new TestPrismaError('P2025');
            Object.assign(answer, data);
            return answer;
        },
        delete: async ({
            where,
        }: {
            where: {
                user_id_question_id_year: {
                    user_id: number;
                    question_id: number;
                    year: number;
                };
            };
        }) => {
            const index = answers.findIndex(
                (existing) =>
                    existing.user_id ===
                        where.user_id_question_id_year.user_id &&
                    existing.question_id ===
                        where.user_id_question_id_year.question_id &&
                    existing.year === where.user_id_question_id_year.year,
            );
            if (index === -1) throw new TestPrismaError('P2025');
            return answers.splice(index, 1)[0];
        },
        deleteMany: async ({
            where,
        }: {
            where: {user_id: number; question_id: number; year: number};
        }) => {
            const previousCount = answers.length;
            answers = answers.filter(
                (answer) =>
                    answer.user_id !== where.user_id ||
                    answer.question_id !== where.question_id ||
                    answer.year !== where.year,
            );
            return {count: previousCount - answers.length};
        },
    },
};
