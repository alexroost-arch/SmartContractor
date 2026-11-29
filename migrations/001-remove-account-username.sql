-- Migration: Remove obsolete username field from accounts table
-- Generated: 2025-01-27
-- Description: Username field is no longer used and should be removed from schema

START TRANSACTION;

-- Drop the unique key index on username first
ALTER TABLE `accounts` DROP INDEX `username`;

-- Drop the username column from accounts table
ALTER TABLE `accounts` DROP COLUMN `username`;

-- Update the login_attempts table to reference email instead of username
-- First rename the column to email for consistency
ALTER TABLE `login_attempts` CHANGE COLUMN `username` `email` varchar(255) NOT NULL;

-- Update the index name to reflect the change
ALTER TABLE `login_attempts` DROP INDEX `idx_login_attempts_username_time`;
ALTER TABLE `login_attempts` ADD INDEX `idx_login_attempts_email_time` (`email`, `attempt_time`);

COMMIT;
