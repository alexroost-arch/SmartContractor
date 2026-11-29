-- Sidumine: standardtegevus <-> sihtmärk (täpselt üks).
-- Sihtmärgid v1: seade, allsüsteem, süsteem, objekt (property), kinnistu (land),
-- hoone või rajatis (Building, eristatakse asset_type abil).

CREATE TABLE IF NOT EXISTS standard_activity_links (
  link_id INT AUTO_INCREMENT PRIMARY KEY,
  catalog_activity_id INT NOT NULL,

  -- Tehniline etalon (standardsüsteemide puu)
  standard_system_id INT DEFAULT NULL,
  standard_subsystem_id INT DEFAULT NULL,
  standard_device_id INT DEFAULT NULL,

  -- Objekti / asukoha sihtmärgid
  property_name VARCHAR(100) DEFAULT NULL,
  land_id INT DEFAULT NULL,
  building_id INT DEFAULT NULL,

  notes VARCHAR(500) DEFAULT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  CONSTRAINT fk_std_act_link_activity
    FOREIGN KEY (catalog_activity_id) REFERENCES standard_catalog_activities(catalog_activity_id) ON DELETE CASCADE,
  CONSTRAINT fk_std_act_link_system
    FOREIGN KEY (standard_system_id) REFERENCES standard_systems(standard_system_id) ON DELETE CASCADE,
  CONSTRAINT fk_std_act_link_subsystem
    FOREIGN KEY (standard_subsystem_id) REFERENCES standard_subsystems(standard_subsystem_id) ON DELETE CASCADE,
  CONSTRAINT fk_std_act_link_device
    FOREIGN KEY (standard_device_id) REFERENCES standard_devices(standard_device_id) ON DELETE CASCADE,
  CONSTRAINT fk_std_act_link_property
    FOREIGN KEY (property_name) REFERENCES Property(property_name) ON DELETE CASCADE,
  CONSTRAINT fk_std_act_link_land
    FOREIGN KEY (land_id) REFERENCES Land(land_id) ON DELETE CASCADE,
  CONSTRAINT fk_std_act_link_building
    FOREIGN KEY (building_id) REFERENCES Building(building_id) ON DELETE CASCADE,

  KEY idx_std_act_link_activity (catalog_activity_id),
  KEY idx_std_act_link_system (standard_system_id),
  KEY idx_std_act_link_subsystem (standard_subsystem_id),
  KEY idx_std_act_link_device (standard_device_id),
  KEY idx_std_act_link_property (property_name),
  KEY idx_std_act_link_land (land_id),
  KEY idx_std_act_link_building (building_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
