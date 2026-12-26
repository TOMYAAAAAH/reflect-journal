import {FastifyInstance} from 'fastify';
import {requireAdmin} from '../helper/requireAdmin';
import {prisma} from '../prisma/prisma';
import type {Prisma} from '../prisma/generated/prisma/client';

const DAY_SECONDS = 24 * 60 * 60;
const DAYS = 30;
type Numeric = number | bigint | Prisma.Decimal;

export default async function adminStatsRoutes(fastify: FastifyInstance) {
    fastify.get(
        '/admin/stats/nb_answers_by_date',
        {preHandler: requireAdmin},
        async () => {
            const today = Math.floor(Date.now() / (DAY_SECONDS * 1000));
            const start = today - DAYS + 1;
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
                  AND UNIX_TIMESTAMP(a.created_at) < ${(today + 1) * DAY_SECONDS}
            ) AS dated_answers
            GROUP BY day
            ORDER BY day
        `;
            const totals = new Map(
                rows.map((row) => [
                    Number(row.day),
                    {
                        total: Number(row.total),
                        sameDay: Number(row.same_day),
                    },
                ]),
            );
            return {
                days: Array.from({length: DAYS}, (_, index) => {
                    const day = start + index;
                    return {
                        date: new Date(day * DAY_SECONDS * 1000)
                            .toISOString()
                            .slice(0, 10),
                        total: totals.get(day)?.total ?? 0,
                        sameDay: totals.get(day)?.sameDay ?? 0,
                    };
                }),
            };
        },
    );
}
