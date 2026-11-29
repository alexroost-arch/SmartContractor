-- Complete database structure migration
-- Generated 2025-10-02
-- Includes all tables, PK, UK, indexes, FKs, auto increments

START TRANSACTION;

-- Create roles table first (referenced by accounts)
CREATE TABLE IF NOT EXISTS `roles` (
  `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT,
  `name` varchar(50) NOT NULL,
  `is_admin` tinyint(1) NOT NULL DEFAULT 0,
  `created_at` datetime DEFAULT current_timestamp(),
  `updated_at` datetime DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `name` (`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- Create accounts table (references roles)
CREATE TABLE IF NOT EXISTS `accounts` (
  `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT,
  `email` varchar(255) NOT NULL,
  `username` varchar(50) NOT NULL,
  `name` varchar(255) DEFAULT '',
  `password` varchar(255) NOT NULL,
  `status` enum('active','inactive') NOT NULL DEFAULT 'active',
  `created_at` datetime DEFAULT current_timestamp(),
  `updated_at` datetime DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  `phone` varchar(50) DEFAULT NULL,
  `country_code` char(2) DEFAULT NULL,
  `role_id` bigint(20) UNSIGNED NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `username` (`username`),
  UNIQUE KEY `email` (`email`),
  KEY `role_id` (`role_id`),
  CONSTRAINT `accounts_ibfk_1` FOREIGN KEY (`role_id`) REFERENCES `roles` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- Account login logs table for tracking user login attempts with detailed information
CREATE TABLE IF NOT EXISTS `account_login_logs` (
  `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `account_id` bigint(20) UNSIGNED NOT NULL,
  `email` varchar(255) NOT NULL,
  `ip_address` varchar(45) NOT NULL,
  `user_agent` text DEFAULT NULL,
  `success` tinyint(1) NOT NULL DEFAULT 0,
  `failure_reason` varchar(255) DEFAULT NULL,
  `login_time` datetime NOT NULL DEFAULT current_timestamp(),
  `session_id` varchar(255) DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  INDEX `idx_account_id` (`account_id`),
  INDEX `idx_email` (`email`),
  INDEX `idx_ip_address` (`ip_address`),
  INDEX `idx_login_time` (`login_time`),
  INDEX `idx_success` (`success`),
  CONSTRAINT `account_login_logs_ibfk_1` FOREIGN KEY (`account_id`) REFERENCES `accounts` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- Audit logs table for tracking all user actions
CREATE TABLE IF NOT EXISTS `audit_logs` (
  `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` bigint(20) UNSIGNED NOT NULL,
  `action` varchar(100) NOT NULL,
  `entity_type` varchar(50) NOT NULL,
  `entity_id` varchar(100) DEFAULT NULL,
  `old_values` json DEFAULT NULL,
  `new_values` json DEFAULT NULL,
  `ip_address` varchar(45) DEFAULT NULL,
  `user_agent` text DEFAULT NULL,
  `request_method` varchar(10) DEFAULT NULL,
  `request_url` varchar(500) DEFAULT NULL,
  `created_at` datetime DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `user_id` (`user_id`),
  KEY `action` (`action`),
  KEY `entity_type` (`entity_type`),
  KEY `entity_id` (`entity_id`),
  KEY `created_at` (`created_at`),
  KEY `idx_audit_logs_user_action` (`user_id`, `action`),
  KEY `idx_audit_logs_entity` (`entity_type`, `entity_id`),
  KEY `idx_audit_logs_created_at` (`created_at`),
  CONSTRAINT `audit_logs_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `accounts` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- Dashboard widget types
CREATE TABLE IF NOT EXISTS `dashboard_widget_types` (
  `key` varchar(100) NOT NULL,
  `name` varchar(255) NOT NULL,
  `description` text DEFAULT NULL,
  `default_width` int(10) UNSIGNED NOT NULL DEFAULT 1,
  `default_height` int(10) UNSIGNED NOT NULL DEFAULT 1,
  `data_endpoint` varchar(255) NOT NULL,
  PRIMARY KEY (`key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- Permissions
CREATE TABLE IF NOT EXISTS `permissions` (
  `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT,
  `key` varchar(100) NOT NULL,
  `name` varchar(255) NOT NULL,
  `category` varchar(100) DEFAULT NULL,
  `created_at` datetime DEFAULT current_timestamp(),
  `updated_at` datetime DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `key` (`key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- Role permissions
CREATE TABLE IF NOT EXISTS `role_permissions` (
  `role_id` bigint(20) UNSIGNED NOT NULL,
  `permission_id` bigint(20) UNSIGNED NOT NULL,
  PRIMARY KEY (`role_id`,`permission_id`),
  KEY `permission_id` (`permission_id`),
  CONSTRAINT `role_permissions_ibfk_1` FOREIGN KEY (`role_id`) REFERENCES `roles` (`id`) ON DELETE CASCADE,
  CONSTRAINT `role_permissions_ibfk_2` FOREIGN KEY (`permission_id`) REFERENCES `permissions` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- Notification templates
CREATE TABLE IF NOT EXISTS `notification_templates` (
  `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT,
  `name` varchar(100) NOT NULL,
  `type` varchar(50) NOT NULL,
  `subject` varchar(255) NOT NULL,
  `body` text NOT NULL,
  `default_channels` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`default_channels`)),
  `default_recipients` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`default_recipients`)),
  `created_at` datetime DEFAULT current_timestamp(),
  `updated_at` datetime DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `name` (`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- Cron jobs
CREATE TABLE IF NOT EXISTS `cron_jobs` (
  `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT,
  `name` varchar(128) NOT NULL,
  `script` varchar(255) NOT NULL,
  `cron_rule` varchar(32) NOT NULL,
  `params` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`params`)),
  `is_active` tinyint(1) DEFAULT 1,
  `last_run` datetime DEFAULT NULL,
  `last_status` enum('success','error','pending','killed') NOT NULL DEFAULT 'success',
  `created_at` datetime DEFAULT current_timestamp(),
  `updated_at` datetime DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  `prevent_overlap` tinyint(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- Cron job logs
CREATE TABLE IF NOT EXISTS `cron_job_logs` (
  `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT,
  `cron_job_id` bigint(20) UNSIGNED NOT NULL,
  `pid` bigint(20) UNSIGNED DEFAULT NULL,
  `started_at` datetime NOT NULL,
  `finished_at` datetime DEFAULT NULL,
  `status` enum('success','error','pending','killed') NOT NULL DEFAULT 'pending',
  `output` longtext DEFAULT NULL,
  `error` text DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `cron_job_id` (`cron_job_id`),
  CONSTRAINT `cron_job_logs_ibfk_1` FOREIGN KEY (`cron_job_id`) REFERENCES `cron_jobs` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- Dashboard smart menu popularity
CREATE TABLE IF NOT EXISTS `dashboard_smart_menu_popularity` (
  `user_id` bigint(20) UNSIGNED NOT NULL,
  `page_key` varchar(100) NOT NULL,
  `count` int(10) UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (`user_id`,`page_key`),
  CONSTRAINT `dashboard_smart_menu_popularity_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `accounts` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- Dashboard user layout
CREATE TABLE IF NOT EXISTS `dashboard_user_layout` (
  `user_id` bigint(20) UNSIGNED NOT NULL,
  `widget_key` varchar(100) NOT NULL,
  `width` int(10) UNSIGNED NOT NULL,
  `order_index` int(10) UNSIGNED NOT NULL DEFAULT 0,
  `config` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`config`)),
  PRIMARY KEY (`user_id`,`widget_key`),
  KEY `widget_key` (`widget_key`),
  CONSTRAINT `dashboard_user_layout_ibfk_1` FOREIGN KEY (`widget_key`) REFERENCES `dashboard_widget_types` (`key`) ON DELETE CASCADE,
  CONSTRAINT `dashboard_user_layout_ibfk_2` FOREIGN KEY (`user_id`) REFERENCES `accounts` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- Invitations
CREATE TABLE IF NOT EXISTS `invitations` (
  `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT,
  `account_id` bigint(20) UNSIGNED NOT NULL,
  `token` varchar(255) NOT NULL,
  `expires_at` datetime NOT NULL,
  `used_at` datetime DEFAULT NULL,
  `created_at` datetime DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `token` (`token`),
  KEY `account_id` (`account_id`),
  CONSTRAINT `invitations_ibfk_1` FOREIGN KEY (`account_id`) REFERENCES `accounts` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- Login attempts
CREATE TABLE IF NOT EXISTS `login_attempts` (
  `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT,
  `username` varchar(255) NOT NULL,
  `ip` varchar(45) NOT NULL,
  `attempt_time` datetime NOT NULL DEFAULT current_timestamp(),
  `success` tinyint(1) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_login_attempts_username_time` (`username`,`attempt_time`),
  KEY `idx_login_attempts_ip_time` (`ip`,`attempt_time`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- Notification channels
CREATE TABLE IF NOT EXISTS `notification_channels` (
  `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT,
  `name` varchar(50) NOT NULL,
  `config` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL CHECK (json_valid(`config`)),
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` datetime DEFAULT current_timestamp(),
  `updated_at` datetime DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `name` (`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- Notification log
CREATE TABLE IF NOT EXISTS `notification_log` (
  `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT,
  `notification_template_id` bigint(20) UNSIGNED DEFAULT NULL,
  `recipients` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL CHECK (json_valid(`recipients`)),
  `channel` varchar(50) NOT NULL,
  `sent_at` datetime NOT NULL,
  `status` enum('success','failure') NOT NULL,
  `content` text NOT NULL,
  `error_message` text DEFAULT NULL,
  `created_at` datetime DEFAULT current_timestamp(),
  `updated_at` datetime DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `notification_template_id` (`notification_template_id`),
  CONSTRAINT `notification_log_ibfk_1` FOREIGN KEY (`notification_template_id`) REFERENCES `notification_templates` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- Notification recipients
CREATE TABLE IF NOT EXISTS `notification_recipients` (
  `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT,
  `notification_template_id` bigint(20) UNSIGNED NOT NULL,
  `account_id` bigint(20) UNSIGNED NOT NULL,
  PRIMARY KEY (`id`),
  KEY `notification_template_id` (`notification_template_id`),
  KEY `account_id` (`account_id`),
  CONSTRAINT `notification_recipients_ibfk_1` FOREIGN KEY (`notification_template_id`) REFERENCES `notification_templates` (`id`) ON DELETE CASCADE,
  CONSTRAINT `notification_recipients_ibfk_2` FOREIGN KEY (`account_id`) REFERENCES `accounts` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- Schema migrations
CREATE TABLE IF NOT EXISTS `schema_migrations` (
  `id` varchar(100) NOT NULL,
  `run_at` datetime DEFAULT current_timestamp(),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- Settings
CREATE TABLE IF NOT EXISTS `settings` (
  `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT,
  `key` varchar(128) NOT NULL,
  `scope` enum('SYSTEM','USER') NOT NULL DEFAULT 'SYSTEM',
  `user_id` bigint(20) UNSIGNED DEFAULT NULL,
  `value` mediumblob NOT NULL,
  `value_type` enum('string','json','file') NOT NULL DEFAULT 'string',
  `value_filename` varchar(255) DEFAULT NULL,
  `value_mimetype` varchar(255) DEFAULT NULL,
  `description` varchar(255) DEFAULT NULL,
  `created_at` datetime DEFAULT current_timestamp(),
  `updated_at` datetime DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  `system_key` varchar(128) GENERATED ALWAYS AS (case when `scope` = 'SYSTEM' then `key` else NULL end) VIRTUAL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `unique_setting` (`key`,`scope`,`user_id`),
  UNIQUE KEY `unique_system_setting` (`system_key`),
  KEY `user_id` (`user_id`),
  -- Settings optimization indexes
  KEY `idx_settings_key` (`key`),
  KEY `idx_settings_scope` (`scope`),
  KEY `idx_settings_scope_key` (`scope`, `key`),
  KEY `idx_settings_order` (`key`, `scope`, `user_id`),
  CONSTRAINT `settings_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `accounts` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- Add default Email notification channel
INSERT IGNORE INTO notification_channels (name, config, is_active)
VALUES (
  'Email',
  '{"type":"smtp","host":"mail.lumav.com","port":465,"secure":true,"auth":{"user":"test@lumav.net","pass":"sfrtSfh24j5a8vGN96Xq"},"from":"test@lumav.net"}',
  1
);

-- Create admin role
INSERT IGNORE INTO roles (name, is_admin) VALUES ('admin', 1);

-- Create all permissions based on the permissions registry
INSERT IGNORE INTO permissions (`key`, name, category) VALUES
-- Page view permissions
('emails.view', 'View Emails', 'Pages'),
('accounts.view', 'View Accounts', 'Pages'),
('notification-templates.view', 'View Notification Templates', 'Pages'),
('notification-channels.view', 'View Notification Channels', 'Pages'),
('notification-logs.view', 'View Notification Logs', 'Pages'),
('roles.view', 'View Roles', 'Pages'),
('cron-jobs.view', 'View Cron Jobs', 'Pages'),
('settings.view', 'View Settings', 'Pages'),
('my-settings.view', 'View My Settings', 'Pages'),
('my-mailboxes.view', 'View My Mailboxes', 'Pages'),

-- Account actions
('accounts.create', 'Create Account', 'Actions'),
('accounts.update', 'Edit Account', 'Actions'),
('accounts.delete', 'Delete Account', 'Actions'),

-- Notification template actions
('notification-templates.create', 'Create Template', 'Actions'),
('notification-templates.update', 'Edit Template', 'Actions'),
('notification-templates.delete', 'Delete Template', 'Actions'),

-- Notification channel actions
('notification-channels.create', 'Create Channel', 'Actions'),
('notification-channels.update', 'Edit Channel', 'Actions'),
('notification-channels.delete', 'Delete Channel', 'Actions'),

-- Role actions
('roles.create', 'Create Role', 'Actions'),
('roles.update', 'Edit Role', 'Actions'),
('roles.delete', 'Delete Role', 'Actions'),
('roles.permissions.update', 'Update Role Permissions', 'Actions'),

-- Cron job actions
('cron-jobs.create', 'Create Cron Job', 'Actions'),
('cron-jobs.update', 'Edit Cron Job', 'Actions'),
('cron-jobs.delete', 'Delete Cron Job', 'Actions'),
('cron-jobs.run', 'Run Cron Job', 'Actions'),

-- Settings actions
('settings.create', 'Create Setting', 'Actions'),
('settings.update', 'Edit Setting', 'Actions'),
('settings.delete', 'Delete Setting', 'Actions');

-- Assign all permissions to admin role
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
CROSS JOIN permissions p
WHERE r.name = 'admin';

-- Create initial admin account
-- Password is 'Lumav365!' (hashed with bcrypt)
-- You should change this password after first login
INSERT IGNORE INTO accounts (name, password, email, role_id, status)
SELECT
  'System Administrator',
  '$2b$10$F3yH0trNDEXQcVLj7Ts2h.kF8BZQ42Wg6mNQgevQNjsQomPUe4zFW', -- 'Lumav365!'
  'admin@lumav.com',
  r.id,
  'active'
FROM roles r
WHERE r.name = 'admin';

-- Add account invite and password reset notification templates
INSERT IGNORE INTO notification_templates
  (name, type, subject, body, default_channels, default_recipients)
VALUES
  (
    'Account Invite',
    'system',
    'Activate your account, {account_name}',
    'Hello {account_name},\n\nPlease activate your account by clicking the link below:\n{activation_link}\n\nThis link is valid for 24 hours.\n',
    '["Email"]',
    '["{account_email}"]'
  ),
  (
    'Password Reset',
    'system',
    'Reset your password, {account_name}',
    'Hello {account_name},\n\nYou can reset your password by clicking the link below:\n{password_reset_link}\n\nThis link is valid for 24 hours.\n',
    '["Email"]',
    '["{account_email}"]'
  );

-- Add smart_menu widget to dashboard_widget_types table
INSERT INTO dashboard_widget_types (`key`, name, description, default_width, default_height, data_endpoint)
VALUES ('smart_menu', 'Quick Menu', 'Smart navigation menu with frequently used pages', 1, 2, '/api/dashboard/widget/smart_menu')
ON DUPLICATE KEY UPDATE name=VALUES(name), description=VALUES(description);

-- Add default cron job for cronTest.js script
INSERT IGNORE INTO cron_jobs (name, script, cron_rule, params, is_active, prevent_overlap)
VALUES (
  'Cron Test Job',
  'node cronTest.js',
  '* * * * *',
  '[{"type":"flag","key":"","value":"90"}]',
  0,
  1
);

COMMIT;
