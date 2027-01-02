import 'dotenv/config';

async function triggerReminders() {
    const url = process.env.REMINDER_JOB_URL;
    const token = process.env.REMINDER_JOB_TOKEN;
    if (!url) throw new Error('REMINDER_JOB_URL is required');
    if (!token) throw new Error('REMINDER_JOB_TOKEN is required');

    const response = await fetch(url, {
        method: 'POST',
        headers: {authorization: `Bearer ${token}`},
        signal: AbortSignal.timeout(240_000),
    });
    const body = await response.text();
    if (body) console.log(body);
    if (!response.ok) {
        throw new Error(
            `Reminder job request failed with HTTP ${response.status}`,
        );
    }
}

triggerReminders().catch((error: unknown) => {
    console.error(
        error instanceof Error ? error.message : 'Reminder job request failed',
    );
    process.exitCode = 1;
});
