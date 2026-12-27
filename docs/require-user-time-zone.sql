-- Apply once to an existing database after taking a backup.
UPDATE `users` SET `time_zone` = 'UTC' WHERE `time_zone` IS NULL;

ALTER TABLE `users`
    MODIFY COLUMN `time_zone` VARCHAR(64) NOT NULL DEFAULT 'UTC';
