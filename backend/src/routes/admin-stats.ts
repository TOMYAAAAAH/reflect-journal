import {FastifyInstance} from 'fastify';
import {requireAdmin} from '../helper/requireAdmin';
import {prisma} from '../prisma/prisma';
import type {Prisma} from '../prisma/generated/prisma/client';

const DAY_SECONDS = 24 * 60 * 60;
const DAYS = 30;
type Numeric = number | bigint | Prisma.Decimal;
type Grouping = 'day' | 'week' | 'month' | 'year';

function bucketStart(day: number, group: Grouping): number {
    if (group === 'day') return day;
    const date = new Date(day * DAY_SECONDS * 1000);
    if (group === 'week') return day - ((date.getUTCDay() + 6) % 7);
    if (group === 'month') date.setUTCDate(1);
    else date.setUTCMonth(0, 1);
    return date.getTime() / (DAY_SECONDS * 1000);
}

function nextBucket(day: number, group: Grouping): number {
    if (group === 'day') return day + 1;
    if (group === 'week') return day + 7;
    const date = new Date(day * DAY_SECONDS * 1000);
    if (group === 'month') date.setUTCMonth(date.getUTCMonth() + 1);
    else date.setUTCFullYear(date.getUTCFullYear() + 1);
    return date.getTime() / (DAY_SECONDS * 1000);
}

function parseDate(value: unknown): number | undefined {
    if (
        typeof value !== 'string' ||
        !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
        value.startsWith('0000-')
    )
        return undefined;
    const date = new Date(`${value}T00:00:00.000Z`);
    if (
        Number.isNaN(date.getTime()) ||
        date.toISOString().slice(0, 10) !== value
    ) {
        return undefined;
    }
    return date.getTime() / (DAY_SECONDS * 1000);
}

function dateRange(query: {start?: unknown; end?: unknown}) {
    const today = Math.floor(Date.now() / (DAY_SECONDS * 1000));
    const start =
        query.start === undefined && query.end === undefined
            ? today - DAYS + 1
            : parseDate(query.start);
    const end =
        query.start === undefined && query.end === undefined
            ? today
            : parseDate(query.end);
    return start === undefined || end === undefined || start > end
        ? undefined
        : {start, end};
}

export default async function adminStatsRoutes(fastify: FastifyInstance) {
    fastify.get(
        '/admin/stats/nb_answers_by_date',
        {preHandler: requireAdmin},
        async (request, reply) => {
            const query = request.query as {
                start?: unknown;
                end?: unknown;
                group?: unknown;
            };
            const range = dateRange(query);
            if (!range) {
                return reply.status(400).send({error: 'Invalid date range'});
            }
            const {start, end} = range;
            const group = query.group ?? 'day';
            if (
                group !== 'day' &&
                group !== 'week' &&
                group !== 'month' &&
                group !== 'year'
            ) {
                return reply.status(400).send({error: 'Invalid grouping'});
            }
            const rows = await prisma.$queryRaw<
                {day: Numeric; total: Numeric; same_day: Numeric}[]
            >`
            SELECT day, COUNT(*) AS total,
                SUM(
                    YEAR(DATE_ADD('1970-01-01', INTERVAL day DAY)) = answer_year
                    AND MONTH(DATE_ADD('1970-01-01', INTERVAL day DAY)) = question_month
                    AND DAYOFMONTH(DATE_ADD('1970-01-01', INTERVAL day DAY)) = question_day
                ) AS same_day
            FROM (
                SELECT FLOOR(UNIX_TIMESTAMP(a.created_at) / ${DAY_SECONDS}) AS day,
                    a.year AS answer_year, q.month AS question_month, q.day AS question_day
                FROM answers a
                JOIN questions q ON q.id = a.question_id
                WHERE UNIX_TIMESTAMP(a.created_at) >= ${start * DAY_SECONDS}
                  AND UNIX_TIMESTAMP(a.created_at) < ${(end + 1) * DAY_SECONDS}
            ) AS dated_answers
            GROUP BY day
            ORDER BY day
        `;
            const totals = new Map<number, {total: number; sameDay: number}>();
            for (const row of rows) {
                const day = bucketStart(Number(row.day), group);
                const counts = totals.get(day) ?? {total: 0, sameDay: 0};
                counts.total += Number(row.total);
                counts.sameDay += Number(row.same_day);
                totals.set(day, counts);
            }
            const days = [];
            for (
                let day = bucketStart(start, group);
                day <= end;
                day = nextBucket(day, group)
            ) {
                days.push({
                    date: new Date(day * DAY_SECONDS * 1000)
                        .toISOString()
                        .slice(0, 10),
                    total: totals.get(day)?.total ?? 0,
                    sameDay: totals.get(day)?.sameDay ?? 0,
                });
            }
            return {days};
        },
    );

    fastify.get(
        '/admin/stats/nb_answers_by_time',
        {preHandler: requireAdmin},
        async (request, reply) => {
            const query = request.query as {
                start?: unknown;
                end?: unknown;
                group?: unknown;
            };
            const range = dateRange(query);
            if (!range)
                return reply.status(400).send({error: 'Invalid date range'});
            const group = query.group ?? '60';
            if (
                group !== '5' &&
                group !== '10' &&
                group !== '15' &&
                group !== '30' &&
                group !== '60'
            )
                return reply.status(400).send({error: 'Invalid grouping'});

            const rows = await prisma.$queryRaw<
                {minute: Numeric; total: Numeric; same_day: Numeric}[]
            >`
                SELECT minute, COUNT(*) AS total,
                    SUM(
                        YEAR(DATE_ADD('1970-01-01', INTERVAL day DAY)) = answer_year
                        AND MONTH(DATE_ADD('1970-01-01', INTERVAL day DAY)) = question_month
                        AND DAYOFMONTH(DATE_ADD('1970-01-01', INTERVAL day DAY)) = question_day
                    ) AS same_day
                FROM (
                    SELECT FLOOR(UNIX_TIMESTAMP(a.created_at) / ${DAY_SECONDS}) AS day,
                        MOD(MOD(FLOOR(UNIX_TIMESTAMP(a.created_at) / 60), 1440) + 1440, 1440) AS minute,
                        a.year AS answer_year, q.month AS question_month, q.day AS question_day
                    FROM answers a
                    JOIN questions q ON q.id = a.question_id
                    WHERE UNIX_TIMESTAMP(a.created_at) >= ${range.start * DAY_SECONDS}
                      AND UNIX_TIMESTAMP(a.created_at) < ${(range.end + 1) * DAY_SECONDS}
                ) AS timed_answers
                GROUP BY minute
                ORDER BY minute
            `;
            const interval = Number(group);
            const buckets = Array.from(
                {length: 1440 / interval},
                (_, index) => {
                    const minute = index * interval;
                    return {
                        time: `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`,
                        total: 0,
                        sameDay: 0,
                    };
                },
            );
            for (const row of rows) {
                const bucket =
                    buckets[Math.floor(Number(row.minute) / interval)];
                bucket.total += Number(row.total);
                bucket.sameDay += Number(row.same_day);
            }
            return {buckets};
        },
    );
}
