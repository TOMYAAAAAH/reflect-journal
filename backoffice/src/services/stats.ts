import {getToken} from './auth';

export type DailyAnswerCount = {date: string; total: number; sameDay: number};

export class SessionExpiredError extends Error {}

export async function getAnswersByDate(
    signal: AbortSignal,
): Promise<DailyAnswerCount[]> {
    const token = getToken();
    if (!token) throw new SessionExpiredError();
    const response = await fetch(
        `${import.meta.env.VITE_API_URL}/v1/admin/stats/nb_answers_by_date`,
        {
            headers: {Authorization: `Bearer ${token}`},
            signal,
        },
    );
    if (response.status === 401 || response.status === 403)
        throw new SessionExpiredError();
    if (!response.ok) throw new Error('Failed to fetch answer statistics');

    const data: unknown = await response.json();
    if (
        typeof data !== 'object' ||
        data === null ||
        !('days' in data) ||
        !Array.isArray(data.days) ||
        !data.days.every(
            (day: unknown) =>
                typeof day === 'object' &&
                day !== null &&
                'date' in day &&
                'total' in day &&
                'sameDay' in day &&
                typeof day.date === 'string' &&
                /^\d{4}-\d{2}-\d{2}$/.test(day.date) &&
                typeof day.total === 'number' &&
                Number.isSafeInteger(day.total) &&
                day.total >= 0 &&
                typeof day.sameDay === 'number' &&
                Number.isSafeInteger(day.sameDay) &&
                day.sameDay >= 0 &&
                day.sameDay <= day.total,
        )
    ) {
        throw new Error('Invalid answer statistics response');
    }
    return data.days;
}
