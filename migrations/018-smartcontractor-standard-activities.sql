-- Standardtegevused (EVS 807 katalog): globaalne mall, ei ole seotud konkreetse objektiga.
-- Hierarhia peegeldab objekti süsteeme: süsteem → seade → allsüsteem → tegevus + sagedus + väljad.
-- source_*_id hoiab jälgitavust Päevalille 19 koopiast.

CREATE TABLE IF NOT EXISTS standard_systems (
  standard_system_id INT AUTO_INCREMENT PRIMARY KEY,
  evs_code VARCHAR(50) DEFAULT NULL,
  category VARCHAR(255) DEFAULT NULL,
  is_on_land BOOLEAN DEFAULT NULL,
  is_in_building BOOLEAN DEFAULT NULL,
  source_system_id INT DEFAULT NULL,
  KEY idx_standard_systems_evs (evs_code),
  KEY idx_standard_systems_source (source_system_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS standard_device_types (
  standard_type_id INT AUTO_INCREMENT PRIMARY KEY,
  standard_system_id INT NOT NULL,
  device_type VARCHAR(255) NOT NULL,
  source_type_id INT DEFAULT NULL,
  CONSTRAINT fk_standard_device_types_system
    FOREIGN KEY (standard_system_id) REFERENCES standard_systems(standard_system_id) ON DELETE CASCADE,
  KEY idx_standard_device_types_source (source_type_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS standard_device_subtypes (
  standard_subtype_id INT AUTO_INCREMENT PRIMARY KEY,
  standard_type_id INT NOT NULL,
  subtype_name VARCHAR(255) NOT NULL,
  source_subtype_id INT DEFAULT NULL,
  CONSTRAINT fk_standard_device_subtypes_type
    FOREIGN KEY (standard_type_id) REFERENCES standard_device_types(standard_type_id) ON DELETE CASCADE,
  KEY idx_standard_device_subtypes_source (source_subtype_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS standard_device_parameter_values (
  standard_type_id INT NOT NULL,
  parameter_id INT NOT NULL,
  parameter_value VARCHAR(255) DEFAULT NULL,
  PRIMARY KEY (standard_type_id, parameter_id),
  CONSTRAINT fk_standard_dpv_type
    FOREIGN KEY (standard_type_id) REFERENCES standard_device_types(standard_type_id) ON DELETE CASCADE,
  CONSTRAINT fk_standard_dpv_parameter
    FOREIGN KEY (parameter_id) REFERENCES device_parameters(parameter_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS standard_maintenance (
  id INT AUTO_INCREMENT PRIMARY KEY,
  standard_type_id INT NOT NULL,
  standard_subtype_id INT DEFAULT NULL,
  activity_id INT NOT NULL,
  frequency_id INT NOT NULL,
  source_mf_id INT DEFAULT NULL,
  CONSTRAINT fk_standard_maintenance_type
    FOREIGN KEY (standard_type_id) REFERENCES standard_device_types(standard_type_id) ON DELETE CASCADE,
  CONSTRAINT fk_standard_maintenance_subtype
    FOREIGN KEY (standard_subtype_id) REFERENCES standard_device_subtypes(standard_subtype_id) ON DELETE CASCADE,
  CONSTRAINT fk_standard_maintenance_activity
    FOREIGN KEY (activity_id) REFERENCES maintenance_activities(activity_id) ON DELETE CASCADE,
  CONSTRAINT fk_standard_maintenance_frequency
    FOREIGN KEY (frequency_id) REFERENCES frequency(frequency_id) ON DELETE CASCADE,
  KEY idx_standard_maintenance_source (source_mf_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
