import {FastifyInstance} from 'fastify';
import {requireAdmin} from '../helper/requireAdmin';
import {prisma} from '../prisma/prisma';
import type {Prisma} from '../prisma/generated/prisma/client';

const DAY_SECONDS = 24 * 60 * 60;
const DAYS = 30;
type Numeric = number | bigint | Prisma.Decimal;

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

function dateRange(query: {start?: unknown; end?: unknown; all?: unknown}) {
    if (query.all !== undefined) {
        return query.all === 'true' &&
            query.start === undefined &&
            query.end === undefined
            ? {all: true, start: 0, end: 0}
            : undefined;
    }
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
        : {all: false, start, end};
}

export default async function adminStatsRoutes(fastify: FastifyInstance) {
    fastify.get(
        '/admin/stats/answers_by_length',
        {preHandler: requireAdmin},
        async (request, reply) => {
            const query = request.query as {
                start?: unknown;
                end?: unknown;
                all?: unknown;
            };
            const range = dateRange(query);
            if (!range)
                return reply.status(400).send({error: 'Invalid date range'});
            const rows = await prisma.$queryRaw<
                {text_length: Numeric; total: Numeric}[]
            >`
                SELECT text_length, COUNT(*) AS total
                FROM answers
                WHERE ${range.all} OR (
                    UNIX_TIMESTAMP(created_at) >= ${range.start * DAY_SECONDS}
                    AND UNIX_TIMESTAMP(created_at) < ${(range.end + 1) * DAY_SECONDS}
                )
                GROUP BY text_length
                ORDER BY text_length
            `;
            return {
                lengths: rows.map((row) => ({
                    length: Number(row.text_length),
                    total: Number(row.total),
                })),
            };
        },
    );

    fastify.get(
        '/admin/stats/nb_answers_by_date',
        {preHandler: requireAdmin},
        async (request, reply) => {
            const query = request.query as {
                start?: unknown;
                end?: unknown;
                all?: unknown;
                group?: unknown;
            };
            if (query.group !== undefined)
                return reply
                    .status(400)
                    .send({error: 'Grouping is not supported'});
            const range = dateRange(query);
            if (!range) {
                return reply.status(400).send({error: 'Invalid date range'});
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
                WHERE ${range.all} OR (
                    UNIX_TIMESTAMP(a.created_at) >= ${range.start * DAY_SECONDS}
                    AND UNIX_TIMESTAMP(a.created_at) < ${(range.end + 1) * DAY_SECONDS}
                )
            ) AS dated_answers
            GROUP BY day
            ORDER BY day
        `;
            const totals = new Map<number, {total: number; sameDay: number}>();
            let first = Infinity;
            let last = -Infinity;
            for (const row of rows) {
                const day = Number(row.day);
                first = Math.min(first, day);
                last = Math.max(last, day);
                const counts = totals.get(day) ?? {total: 0, sameDay: 0};
                counts.total += Number(row.total);
                counts.sameDay += Number(row.same_day);
                totals.set(day, counts);
            }
            const days = [];
            const start = range.all ? first : range.start;
            const end = range.all ? last : range.end;
            for (let day = start; day <= end; day++) {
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
                all?: unknown;
                group?: unknown;
            };
            if (query.group !== undefined)
                return reply
                    .status(400)
                    .send({error: 'Grouping is not supported'});
            const range = dateRange(query);
            if (!range)
                return reply.status(400).send({error: 'Invalid date range'});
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
                    WHERE ${range.all} OR (
                        UNIX_TIMESTAMP(a.created_at) >= ${range.start * DAY_SECONDS}
                        AND UNIX_TIMESTAMP(a.created_at) < ${(range.end + 1) * DAY_SECONDS}
                    )
                ) AS timed_answers
                GROUP BY minute
                ORDER BY minute
            `;
            const interval = 5;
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
