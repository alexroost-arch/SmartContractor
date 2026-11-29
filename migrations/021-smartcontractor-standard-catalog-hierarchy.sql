-- Standardtegevused (EVS 807 etalonkataloog): oige hierarhia.
-- Susteem -> Allsusteem -> Seade. Tegevus voib ripuda seadme, allsusteemi voi susteemi kyljes.
-- Vana Paevalille koopia / vale struktuur eemaldatakse.

SET FOREIGN_KEY_CHECKS = 0;

DROP TABLE IF EXISTS standard_maintenance;
DROP TABLE IF EXISTS standard_device_parameter_values;
DROP TABLE IF EXISTS standard_device_subtypes;
DROP TABLE IF EXISTS standard_device_types;
DROP TABLE IF EXISTS standard_devices;
DROP TABLE IF EXISTS standard_subsystems;
DROP TABLE IF EXISTS standard_systems;
DROP TABLE IF EXISTS standard_activities;

SET FOREIGN_KEY_CHECKS = 1;

CREATE TABLE standard_systems (
  standard_system_id INT AUTO_INCREMENT PRIMARY KEY,
  evs_code VARCHAR(50) DEFAULT NULL,
  name VARCHAR(255) NOT NULL,
  is_on_land TINYINT(1) DEFAULT 0,
  is_in_building TINYINT(1) DEFAULT 0,
  sort_order INT NOT NULL DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_standard_systems_evs (evs_code),
  KEY idx_standard_systems_sort (sort_order, standard_system_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE standard_subsystems (
  standard_subsystem_id INT AUTO_INCREMENT PRIMARY KEY,
  standard_system_id INT NOT NULL,
  name VARCHAR(255) NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_standard_subsystems_system
    FOREIGN KEY (standard_system_id) REFERENCES standard_systems(standard_system_id) ON DELETE CASCADE,
  KEY idx_standard_subsystems_system (standard_system_id),
  KEY idx_standard_subsystems_sort (standard_system_id, sort_order, standard_subsystem_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE standard_devices (
  standard_device_id INT AUTO_INCREMENT PRIMARY KEY,
  standard_subsystem_id INT NOT NULL,
  name VARCHAR(255) NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_standard_devices_subsystem
    FOREIGN KEY (standard_subsystem_id) REFERENCES standard_subsystems(standard_subsystem_id) ON DELETE CASCADE,
  KEY idx_standard_devices_subsystem (standard_subsystem_id),
  KEY idx_standard_devices_sort (standard_subsystem_id, sort_order, standard_device_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE standard_device_parameter_values (
  standard_device_id INT NOT NULL,
  parameter_id INT NOT NULL,
  parameter_value VARCHAR(255) DEFAULT NULL,
  PRIMARY KEY (standard_device_id, parameter_id),
  CONSTRAINT fk_standard_dpv_device
    FOREIGN KEY (standard_device_id) REFERENCES standard_devices(standard_device_id) ON DELETE CASCADE,
  CONSTRAINT fk_standard_dpv_parameter
    FOREIGN KEY (parameter_id) REFERENCES device_parameters(parameter_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- Tegevus kuulub tapselt uhele omanikule: seade VOI allsusteem VOI susteem.
CREATE TABLE standard_activities (
  standard_activity_id INT AUTO_INCREMENT PRIMARY KEY,
  standard_system_id INT DEFAULT NULL,
  standard_subsystem_id INT DEFAULT NULL,
  standard_device_id INT DEFAULT NULL,
  activity_id INT NOT NULL,
  frequency_id INT DEFAULT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_standard_activities_system
    FOREIGN KEY (standard_system_id) REFERENCES standard_systems(standard_system_id) ON DELETE CASCADE,
  CONSTRAINT fk_standard_activities_subsystem
    FOREIGN KEY (standard_subsystem_id) REFERENCES standard_subsystems(standard_subsystem_id) ON DELETE CASCADE,
  CONSTRAINT fk_standard_activities_device
    FOREIGN KEY (standard_device_id) REFERENCES standard_devices(standard_device_id) ON DELETE CASCADE,
  CONSTRAINT fk_standard_activities_activity
    FOREIGN KEY (activity_id) REFERENCES maintenance_activities(activity_id) ON DELETE CASCADE,
  CONSTRAINT fk_standard_activities_frequency
    FOREIGN KEY (frequency_id) REFERENCES frequency(frequency_id) ON DELETE SET NULL,
  CONSTRAINT chk_standard_activities_owner CHECK (
    (
      (CASE WHEN standard_system_id IS NOT NULL THEN 1 ELSE 0 END)
      + (CASE WHEN standard_subsystem_id IS NOT NULL THEN 1 ELSE 0 END)
      + (CASE WHEN standard_device_id IS NOT NULL THEN 1 ELSE 0 END)
    ) = 1
  ),
  KEY idx_standard_activities_system (standard_system_id),
  KEY idx_standard_activities_subsystem (standard_subsystem_id),
  KEY idx_standard_activities_device (standard_device_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
