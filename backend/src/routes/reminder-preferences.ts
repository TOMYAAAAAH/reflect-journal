import type {FastifyInstance} from 'fastify';
import {DateTime} from 'luxon';
import {captureServerError} from '../helper/captureServerError';
import {getUserIdFromToken} from '../helper/getUserIdFromToken';
import {prisma} from '../prisma/prisma';
import {isValidTimeZone} from '../helper/validateTimeZone';

const weekdays = [
    'monday',
    'tuesday',
    'wednesday',
    'thursday',
    'friday',
    'saturday',
    'sunday',
] as const;

const selection = {
    time_zone: true,
    reminder_minutes: true,
    reminder_days: true,
    reminder_resume_date: true,
} as const;

type Preferences = {
    time_zone: string;
    reminder_minutes: number;
    reminder_days: number;
    reminder_resume_date: Date | null;
};

function toResponse(preferences: Preferences) {
    return {
        reminderMinutes: preferences.reminder_minutes,
        weekdays: weekdays.filter(
            (_, index) => (preferences.reminder_days & (1 << index)) !== 0,
        ),
        resumeDate:
            preferences.reminder_resume_date?.toISOString().slice(0, 10) ??
            null,
        timeZone: preferences.time_zone,
    };
}

async function updatePreferences(
    id: number,
    data: {
        reminder_minutes?: number;
        reminder_days?: number;
        reminder_resume_date?: Date | null;
        time_zone?: string;
    },
    timeZone?: string,
): Promise<Preferences | null> {
    try {
        return await prisma.users.update({
            where: {
                id,
                ...(timeZone === undefined ? {} : {time_zone: timeZone}),
            },
            data,
            select: selection,
        });
    } catch (error) {
        if (
            typeof error === 'object' &&
            error !== null &&
            'code' in error &&
            error.code === 'P2025'
        )
            return null;
        throw error;
    }
}

export default async function reminderPreferenceRoutes(
    fastify: FastifyInstance,
) {
    fastify.setErrorHandler((error, request, reply) => {
        const statusCode =
            typeof error === 'object' && error !== null && 'statusCode' in error
                ? error.statusCode
                : undefined;
        const status =
            typeof statusCode === 'number' &&
            statusCode >= 400 &&
            statusCode < 500
                ? statusCode
                : 500;
        if (status === 500) {
            request.log.error(
                {event: 'reminder_preferences_request_failed'},
                'Reminder preferences request failed',
            );
            captureServerError(
                new Error('Reminder preferences request failed'),
                request,
            );
        }
        return reply.status(status).send({
            error:
                status === 500
                    ? 'Reminder preferences request failed'
                    : 'Invalid request',
        });
    });
    fastify.addHook('preHandler', async (request, reply) => {
        try {
            await getUserIdFromToken(request);
        } catch {
            return reply.status(401).send({error: 'Not authenticated'});
        }
    });

    fastify.get('/reminder-preferences', async (request, reply) => {
        const id = await getUserIdFromToken(request);
        const preferences = await prisma.users.findUnique({
            where: {id},
            select: selection,
        });
        if (!preferences)
            return reply.status(404).send({error: 'User not found'});
        return toResponse(preferences);
    });

    fastify.route({
        method: ['PUT', 'PATCH'],
        url: '/reminder-preferences',
        handler: async (request, reply) => {
            const body = request.body as {
                reminderMinutes?: unknown;
                weekdays?: unknown;
                timeZone?: unknown;
            } | null;
            const minutes = body?.reminderMinutes;
            const days = body?.weekdays;
            const timeZone = body?.timeZone;
            const isPut = request.method === 'PUT';
            if (
                (minutes === undefined &&
                    days === undefined &&
                    timeZone === undefined) ||
                ((isPut || minutes !== undefined) &&
                    (typeof minutes !== 'number' ||
                        !Number.isInteger(minutes) ||
                        minutes < 0 ||
                        minutes > 1425 ||
                        minutes % 15 !== 0)) ||
                ((isPut || days !== undefined) &&
                    (!Array.isArray(days) ||
                        days.some(
                            (day) =>
                                typeof day !== 'string' ||
                                !weekdays.some((weekday) => weekday === day),
                        ) ||
                        new Set(days).size !== days.length)) ||
                (timeZone !== undefined && !isValidTimeZone(timeZone))
            ) {
                return reply
                    .status(400)
                    .send({error: 'Invalid reminder preferences'});
            }
            const id = await getUserIdFromToken(request);
            const preferences = await updatePreferences(id, {
                ...(typeof minutes === 'number'
                    ? {reminder_minutes: minutes}
                    : {}),
                ...(Array.isArray(days)
                    ? {
                          reminder_days: weekdays.reduce(
                              (mask, day, index) =>
                                  days.includes(day)
                                      ? mask | (1 << index)
                                      : mask,
                              0,
                          ),
                      }
                    : {}),
                ...(typeof timeZone === 'string' ? {time_zone: timeZone} : {}),
            });
            if (!preferences)
                return reply.status(404).send({error: 'User not found'});
            return toResponse(preferences);
        },
    });

    fastify.post('/reminder-preferences/snooze', async (request, reply) => {
        const days = (request.body as {days?: unknown} | null)?.days;
        if (
            typeof days !== 'number' ||
            !Number.isInteger(days) ||
            days < 1 ||
            days > 30
        ) {
            return reply.status(400).send({error: 'Invalid snooze duration'});
        }
        const id = await getUserIdFromToken(request);
        const user = await prisma.users.findUnique({
            where: {id},
            select: {time_zone: true},
        });
        if (!user) return reply.status(404).send({error: 'User not found'});
        const resumeDate = DateTime.now()
            .setZone(user.time_zone)
            .startOf('day')
            .plus({days})
            .toISODate();
        if (!resumeDate) throw new Error('Unable to calculate resume date');
        const preferences = await updatePreferences(
            id,
            {reminder_resume_date: new Date(`${resumeDate}T00:00:00Z`)},
            user.time_zone,
        );
        if (!preferences)
            return reply
                .status(409)
                .send({error: 'User or time zone changed; retry'});
        return {resumeDate};
    });

    fastify.delete('/reminder-preferences/snooze', async (request, reply) => {
        const id = await getUserIdFromToken(request);
        const preferences = await updatePreferences(id, {
            reminder_resume_date: null,
        });
        if (!preferences)
            return reply.status(404).send({error: 'User not found'});
        return {resumeDate: null};
    });
}
