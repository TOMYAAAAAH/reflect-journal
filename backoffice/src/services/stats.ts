import {getToken} from './auth';
import {
    cacheStats,
    clearStatsCache,
    getCacheGeneration,
    getCachedStats,
    getPendingStats,
    setPendingStats,
} from './stats-cache';

export type AnswerCount = {date: string; total: number; sameDay: number};
export type AnswerStats = {
    days: AnswerCount[];
    average: number | null;
};
export type DateRange = {start: string; end: string};
export type StatsPeriod = DateRange | {all: 'true'};
export type Grouping = 'day' | 'week' | 'month' | 'year';
export type TimeGrouping = '5' | '10' | '15' | '30' | '60';
export type TimeBucket = {time: string; total: number; sameDay: number};
export type LengthCount = {length: number; total: number};

export class SessionExpiredError extends Error {}

async function fetchStats<T>(
    endpoint: string,
    filter: StatsPeriod,
    signal: AbortSignal,
    decode: (data: unknown) => T,
): Promise<T> {
    if (signal.aborted) throw new DOMException('Aborted', 'AbortError');
    const token = getToken();
    if (!token) throw new SessionExpiredError();
    const key = JSON.stringify([
        token,
        endpoint,
        new URLSearchParams(filter).toString(),
    ]);
    const cached = getCachedStats(key);
    if (cached) return decode(cached.data);
    const pending = getPendingStats(key);
    if (pending) return decode(await pending);
    const generation = getCacheGeneration();
    // Keep requests alive across page navigation, but cancel them on session changes.
    const controller = new AbortController();
    const request = (async () => {
        const response = await fetch(
            `${import.meta.env.VITE_API_URL}/v1/admin/stats/${endpoint}?${new URLSearchParams(filter)}`,
            {
                headers: {Authorization: `Bearer ${token}`},
                signal: controller.signal,
            },
        );
        if (response.status === 401 || response.status === 403) {
            if (getCacheGeneration() === generation) clearStatsCache();
            throw new SessionExpiredError();
        }
        if (!response.ok) throw new Error('Failed to fetch answer statistics');

        const data: unknown = await response.json();
        decode(data);
        if (getToken() === token) cacheStats(key, data, generation);
        return data;
    })();
    setPendingStats(key, request, controller);
    return decode(await request);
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

export async function getAnswersByLength(
    filter: StatsPeriod,
    signal: AbortSignal,
): Promise<LengthCount[]> {
    return fetchStats('answers_by_length', filter, signal, (data) => {
        if (
            typeof data !== 'object' ||
            data === null ||
            !('lengths' in data) ||
            !Array.isArray(data.lengths) ||
            !data.lengths.every(
                (item: unknown, index: number, items: unknown[]) => {
                    if (
                        typeof item !== 'object' ||
                        item === null ||
                        !('length' in item) ||
                        !('total' in item) ||
                        typeof item.length !== 'number' ||
                        !Number.isSafeInteger(item.length) ||
                        item.length < 0 ||
                        typeof item.total !== 'number' ||
                        !Number.isSafeInteger(item.total) ||
                        item.total <= 0
                    )
                        return false;
                    const previous = items[index - 1] as
                        LengthCount | undefined;
                    return !previous || previous.length < item.length;
                },
            )
        )
            throw new Error('Invalid answer statistics response');
        return data.lengths;
    });
}

export async function getAnswersByDate(
    filter: StatsPeriod,
    signal: AbortSignal,
): Promise<AnswerStats> {
    return fetchStats('nb_answers_by_date', filter, signal, (data) => {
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
                    /^\d{4}-\d{2}-\d{2}$/.test(day.date) &&
                    !Number.isNaN(Date.parse(`${day.date}T00:00:00.000Z`)) &&
                    new Date(`${day.date}T00:00:00.000Z`)
                        .toISOString()
                        .slice(0, 10) === day.date,
            )
        ) {
            throw new Error('Invalid answer statistics response');
        }
        const days: AnswerCount[] = data.days;
        if (days.length === 0) return {days, average: null};

        const average =
            days.reduce((sum, day) => sum + day.total, 0) / days.length;
        return {days, average};
    });
}

export async function getAnswersByTime(
    filter: StatsPeriod,
    signal: AbortSignal,
): Promise<TimeBucket[]> {
    return fetchStats('nb_answers_by_time', filter, signal, (data) => {
        const interval = 5;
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
    });
}

export async function getAnswersByWeekday(
    filter: StatsPeriod,
    signal: AbortSignal,
): Promise<{days: AnswerCount[]}> {
    const {days} = await getAnswersByDate(filter, signal);
    const weekdays = [
        'Lundi',
        'Mardi',
        'Mercredi',
        'Jeudi',
        'Vendredi',
        'Samedi',
        'Dimanche',
    ].map((date) => ({date, total: 0, sameDay: 0}));
    for (const day of days) {
        const date = new Date(`${day.date}T00:00:00.000Z`);
        if (
            Number.isNaN(date.getTime()) ||
            date.toISOString().slice(0, 10) !== day.date
        )
            throw new Error('Invalid answer statistics response');
        const bucket = weekdays[(date.getUTCDay() + 6) % 7];
        bucket.total += day.total;
        bucket.sameDay += day.sameDay;
    }
    return {days: weekdays};
}

export function groupAnswersByDate(
    days: AnswerCount[],
    group: Grouping,
): AnswerStats {
    const buckets = new Map<string, AnswerCount>();
    for (const day of days) {
        const date = new Date(`${day.date}T00:00:00.000Z`);
        if (group === 'week')
            date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
        if (group === 'month') date.setUTCDate(1);
        if (group === 'year') date.setUTCMonth(0, 1);
        const key = date.toISOString().slice(0, 10);
        const bucket = buckets.get(key) ?? {date: key, total: 0, sameDay: 0};
        bucket.total += day.total;
        bucket.sameDay += day.sameDay;
        buckets.set(key, bucket);
    }
    const grouped = [...buckets.values()];
    return {
        days: grouped,
        average: grouped.length
            ? grouped.reduce((sum, day) => sum + day.total, 0) / grouped.length
            : null,
    };
}

export function groupAnswersByTime(
    days: AnswerCount[],
    group: TimeGrouping,
): {days: AnswerCount[]} {
    const size = Number(group) / 5;
    const grouped: AnswerCount[] = [];
    for (let index = 0; index < days.length; index += size) {
        const bucket = {date: days[index].date, total: 0, sameDay: 0};
        for (const day of days.slice(index, index + size)) {
            bucket.total += day.total;
            bucket.sameDay += day.sameDay;
        }
        grouped.push(bucket);
    }
    return {days: grouped};
}
