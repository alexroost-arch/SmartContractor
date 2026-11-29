CREATE TABLE IF NOT EXISTS systems (
  system_id INT AUTO_INCREMENT PRIMARY KEY,
  evs_code VARCHAR(50) DEFAULT NULL,
  category VARCHAR(255) DEFAULT NULL,
  property_name VARCHAR(100) NOT NULL,
  is_on_land BOOLEAN DEFAULT NULL,
  is_in_building BOOLEAN DEFAULT NULL,
  CONSTRAINT fk_systems_property FOREIGN KEY (property_name) REFERENCES Property(property_name) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS device_types (
  type_id INT AUTO_INCREMENT PRIMARY KEY,
  system_id INT NOT NULL,
  device_type VARCHAR(255) NOT NULL,
  CONSTRAINT fk_device_types_system FOREIGN KEY (system_id) REFERENCES systems(system_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS device_subtypes (
  subtype_id INT AUTO_INCREMENT PRIMARY KEY,
  type_id INT NOT NULL,
  subtype_name VARCHAR(255) NOT NULL,
  CONSTRAINT fk_device_subtypes_type FOREIGN KEY (type_id) REFERENCES device_types(type_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS device_parameter_values (
  type_id INT NOT NULL,
  parameter_id INT NOT NULL,
  parameter_value VARCHAR(255) DEFAULT NULL,
  PRIMARY KEY (type_id, parameter_id),
  CONSTRAINT fk_device_parameter_values_type FOREIGN KEY (type_id) REFERENCES device_types(type_id) ON DELETE CASCADE,
  CONSTRAINT fk_device_parameter_values_parameter FOREIGN KEY (parameter_id) REFERENCES device_parameters(parameter_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS maintenance_frequency (
  id INT AUTO_INCREMENT PRIMARY KEY,
  type_id INT NOT NULL,
  subtype_id INT DEFAULT NULL,
  activity_id INT NOT NULL,
  frequency_id INT NOT NULL,
  CONSTRAINT fk_maintenance_frequency_type FOREIGN KEY (type_id) REFERENCES device_types(type_id) ON DELETE CASCADE,
  CONSTRAINT fk_maintenance_frequency_subtype FOREIGN KEY (subtype_id) REFERENCES device_subtypes(subtype_id) ON DELETE CASCADE,
  CONSTRAINT fk_maintenance_frequency_activity FOREIGN KEY (activity_id) REFERENCES maintenance_activities(activity_id) ON DELETE CASCADE,
  CONSTRAINT fk_maintenance_frequency_frequency FOREIGN KEY (frequency_id) REFERENCES frequency(frequency_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS building_systems (
  building_systems_id INT AUTO_INCREMENT PRIMARY KEY,
  building_id INT NOT NULL,
  system_id INT NOT NULL,
  CONSTRAINT fk_building_systems_building FOREIGN KEY (building_id) REFERENCES Building(building_id) ON DELETE CASCADE,
  CONSTRAINT fk_building_systems_system FOREIGN KEY (system_id) REFERENCES systems(system_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS land_systems (
  land_systems_id INT AUTO_INCREMENT PRIMARY KEY,
  land_id INT NOT NULL,
  system_id INT NOT NULL,
  CONSTRAINT fk_land_systems_land FOREIGN KEY (land_id) REFERENCES Land(land_id) ON DELETE CASCADE,
  CONSTRAINT fk_land_systems_system FOREIGN KEY (system_id) REFERENCES systems(system_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
