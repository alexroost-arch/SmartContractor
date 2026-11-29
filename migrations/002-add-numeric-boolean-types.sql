-- Migration: Add numeric and boolean value types to settings table
-- Generated: 2025-01-07
-- Description: Extend value_type enum to support numeric and boolean data types

START TRANSACTION;

-- Modify the value_type enum to include new types
ALTER TABLE `settings` 
MODIFY COLUMN `value_type` enum('string','json','file','numeric','boolean') NOT NULL DEFAULT 'string';

COMMIT;
