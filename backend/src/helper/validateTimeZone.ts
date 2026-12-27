export function isValidTimeZone(value: unknown): value is string {
    if (
        typeof value !== 'string' ||
        value.length === 0 ||
        value.length > 64 ||
        /^[+-]/.test(value)
    ) {
        return false;
    }
    try {
        new Intl.DateTimeFormat('en', {timeZone: value});
        return true;
    } catch (error) {
        if (error instanceof RangeError) return false;
        throw error;
    }
}
