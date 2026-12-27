-- Apply once to an existing database after taking a backup.
ALTER TABLE `users` ADD COLUMN `time_zone` VARCHAR(64) NULL;

CREATE TABLE `push_subscriptions` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NOT NULL,
    `endpoint` TEXT NOT NULL,
    `endpoint_hash` CHAR(64) NOT NULL,
    `p256dh` VARCHAR(255) NOT NULL,
    `auth` VARCHAR(255) NOT NULL,
    `expires_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    UNIQUE INDEX `push_subscriptions_endpoint_hash_key` (`endpoint_hash`),
    INDEX `push_subscriptions_user_id_idx` (`user_id`),
    PRIMARY KEY (`id`),
    CONSTRAINT `push_subscriptions_user_id_fkey` FOREIGN KEY (`user_id`)
        REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE NO ACTION
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `push_delivery_attempts` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `subscription_id` INTEGER NOT NULL,
    `local_date` DATE NOT NULL,
    `status` VARCHAR(20) NOT NULL,
    `claimed_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `sent_at` DATETIME(3) NULL,
    UNIQUE INDEX `push_delivery_attempts_subscription_date_key` (`subscription_id`, `local_date`),
    PRIMARY KEY (`id`),
    CONSTRAINT `push_delivery_attempts_subscription_id_fkey` FOREIGN KEY (`subscription_id`)
        REFERENCES `push_subscriptions` (`id`) ON DELETE CASCADE ON UPDATE NO ACTION
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
