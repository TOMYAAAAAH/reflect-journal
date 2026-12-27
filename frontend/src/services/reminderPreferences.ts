import {api} from '../api/client.ts';

export const weekdays = [
    {id: 'monday', label: 'Lundi'},
    {id: 'tuesday', label: 'Mardi'},
    {id: 'wednesday', label: 'Mercredi'},
    {id: 'thursday', label: 'Jeudi'},
    {id: 'friday', label: 'Vendredi'},
    {id: 'saturday', label: 'Samedi'},
    {id: 'sunday', label: 'Dimanche'},
] as const;

export type Weekday = (typeof weekdays)[number]['id'];
export type ReminderPreferences = {
    reminderMinutes: number;
    weekdays: Weekday[];
    timeZone: string;
    resumeDate: string | null;
};
export type ReminderChanges = Partial<
    Pick<ReminderPreferences, 'reminderMinutes' | 'weekdays' | 'timeZone'>
>;

export function getReminderPreferences(): Promise<ReminderPreferences> {
    return api('/reminder-preferences');
}

export function updateReminderPreferences(
    changes: ReminderChanges,
): Promise<ReminderPreferences> {
    return api('/reminder-preferences', {
        method: 'PATCH',
        body: JSON.stringify(changes),
    });
}

export function setReminderPause(days: number): Promise<{resumeDate: string}> {
    return api('/reminder-preferences/snooze', {
        method: 'POST',
        body: JSON.stringify({days}),
    });
}

export function stopReminderPause(): Promise<{resumeDate: null}> {
    return api('/reminder-preferences/snooze', {method: 'DELETE'});
}

export function remainingPauseDays(
    resumeDate: string | null,
    timeZone: string,
): number {
    if (!resumeDate) return 0;
    const parts = new Intl.DateTimeFormat('en-US', {
        timeZone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
    }).formatToParts(new Date());
    const part = (type: string) =>
        Number(parts.find((item) => item.type === type)?.value);
    const today = Date.UTC(part('year'), part('month') - 1, part('day'));
    return Math.max(
        0,
        Math.round((Date.parse(`${resumeDate}T00:00:00Z`) - today) / 86400000),
    );
}

export function timeZones(current: string): string[] {
    return [
        ...new Set([current, 'UTC', ...Intl.supportedValuesOf('timeZone')]),
    ].sort();
}

export function formatReminderTime(minutes: number): string {
    return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}
