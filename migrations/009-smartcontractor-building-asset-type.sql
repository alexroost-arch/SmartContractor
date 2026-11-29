ALTER TABLE Building
  ADD COLUMN asset_type ENUM('building', 'structure') NOT NULL DEFAULT 'building' AFTER building_name;
