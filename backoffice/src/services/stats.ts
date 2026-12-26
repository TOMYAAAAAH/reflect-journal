import {getToken} from './auth';

export type AnswerCount = {date: string; total: number; sameDay: number};
export type AnswerStats = {
    days: AnswerCount[];
    average: number | null;
};
export type DateRange = {start: string; end: string};
export type Grouping = 'day' | 'week' | 'month' | 'year';
export type StatsFilter = DateRange & {group: Grouping};
export type TimeGrouping = '5' | '10' | '15' | '30' | '60';
export type TimeStatsFilter = DateRange & {group: TimeGrouping};
export type TimeBucket = {time: string; total: number; sameDay: number};

export class SessionExpiredError extends Error {}

async function fetchStats(
    endpoint: string,
    filter: StatsFilter | TimeStatsFilter,
    signal: AbortSignal,
): Promise<unknown> {
    const token = getToken();
    if (!token) throw new SessionExpiredError();
    const response = await fetch(
        `${import.meta.env.VITE_API_URL}/v1/admin/stats/${endpoint}?${new URLSearchParams(filter)}`,
        {
            headers: {Authorization: `Bearer ${token}`},
            signal,
        },
    );
    if (response.status === 401 || response.status === 403)
        throw new SessionExpiredError();
    if (!response.ok) throw new Error('Failed to fetch answer statistics');

    return response.json();
}

function validCounts(
    value: unknown,
): value is {total: number; sameDay: number} {
    return (
        typeof value === 'object' &&
        value !== null &&
        'total' in value &&
        'sameDay' in value &&
        typeof value.total === 'number' &&
        Number.isSafeInteger(value.total) &&
        value.total >= 0 &&
        typeof value.sameDay === 'number' &&
        Number.isSafeInteger(value.sameDay) &&
        value.sameDay >= 0 &&
        value.sameDay <= value.total
    );
}

export async function getAnswersByDate(
    filter: StatsFilter,
    signal: AbortSignal,
): Promise<AnswerStats> {
    const data = await fetchStats('nb_answers_by_date', filter, signal);
    if (
        typeof data !== 'object' ||
        data === null ||
        !('days' in data) ||
        !Array.isArray(data.days) ||
        !data.days.every(
            (day: unknown): day is AnswerCount =>
                validCounts(day) &&
                'date' in day &&
                typeof day.date === 'string' &&
                /^\d{4}-\d{2}-\d{2}$/.test(day.date),
        )
    ) {
        throw new Error('Invalid answer statistics response');
    }
    const days: AnswerCount[] = data.days;
    if (days.length === 0) return {days, average: null};

    const average = days.reduce((sum, day) => sum + day.total, 0) / days.length;
    return {days, average};
}

export async function getAnswersByTime(
    filter: TimeStatsFilter,
    signal: AbortSignal,
): Promise<TimeBucket[]> {
    const data = await fetchStats('nb_answers_by_time', filter, signal);
    const interval = Number(filter.group);
    if (
        typeof data !== 'object' ||
        data === null ||
        !('buckets' in data) ||
        !Array.isArray(data.buckets) ||
        data.buckets.length !== 1440 / interval ||
        !data.buckets.every(
            (bucket: unknown, index: number): bucket is TimeBucket => {
                const minute = index * interval;
                const time = `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;
                return (
                    validCounts(bucket) &&
                    'time' in bucket &&
                    bucket.time === time
                );
            },
        )
    )
        throw new Error('Invalid answer statistics response');
    return data.buckets;
}
