import {afterEach, describe, expect, it, vi} from 'vitest';
import {
    formatReminderTime,
    remainingPauseDays,
    timeZones,
} from './reminderPreferences.ts';

afterEach(() => vi.useRealTimers());

describe('reminder preferences', () => {
    it('calculates remaining calendar days in the selected time zone across DST', () => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date('2026-03-08T07:30:00Z'));
        expect(remainingPauseDays('2026-03-10', 'America/Los_Angeles')).toBe(3);
        expect(remainingPauseDays('2026-03-10', 'UTC')).toBe(2);
        expect(remainingPauseDays('2026-03-01', 'UTC')).toBe(0);
        expect(remainingPauseDays(null, 'UTC')).toBe(0);
    });

    it('includes the stored time zone and formats quarter hours', () => {
        expect(timeZones('UTC')).toContain('UTC');
        expect(formatReminderTime(1425)).toBe('23:45');
    });
});
