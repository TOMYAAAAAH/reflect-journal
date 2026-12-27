-- Apply once to an existing database after taking a backup.
-- Minutes are local time, in 15-minute increments.
-- Weekday bits: Monday 1, Tuesday 2, Wednesday 4, Thursday 8,
-- Friday 16, Saturday 32, Sunday 64.
-- Reminders may resume on reminder_resume_date.
ALTER TABLE `users`
    ADD COLUMN `reminder_minutes` SMALLINT UNSIGNED NOT NULL DEFAULT 1080,
    ADD COLUMN `reminder_days` TINYINT UNSIGNED NOT NULL DEFAULT 127,
    ADD COLUMN `reminder_resume_date` DATE NULL,
    ADD CONSTRAINT `users_reminder_minutes_check`
        CHECK (`reminder_minutes` <= 1425 AND MOD(`reminder_minutes`, 15) = 0),
    ADD CONSTRAINT `users_reminder_days_check`
        CHECK (`reminder_days` <= 127);
