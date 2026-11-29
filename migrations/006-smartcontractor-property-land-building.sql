CREATE TABLE IF NOT EXISTS Property (
  property_name VARCHAR(100) PRIMARY KEY,
  landlord_id INT DEFAULT NULL,
  value DECIMAL(15, 2) DEFAULT NULL,
  acquisition_year INT DEFAULT NULL,
  group_name VARCHAR(50) DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_property_landlord FOREIGN KEY (landlord_id) REFERENCES Landlord(landlord_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS PropertyPersons (
  id INT AUTO_INCREMENT PRIMARY KEY,
  person_role_id INT NOT NULL,
  person_id INT NOT NULL,
  property_name VARCHAR(100) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_property_persons_property FOREIGN KEY (property_name) REFERENCES Property(property_name) ON DELETE CASCADE,
  CONSTRAINT fk_property_persons_role FOREIGN KEY (person_role_id) REFERENCES PersonRoles(id) ON DELETE CASCADE,
  CONSTRAINT fk_property_persons_person FOREIGN KEY (person_id) REFERENCES Persons(person_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS Land (
  land_id INT AUTO_INCREMENT PRIMARY KEY,
  property_name VARCHAR(100) NOT NULL,
  location_id INT DEFAULT NULL,
  registry_number VARCHAR(50) DEFAULT NULL,
  street VARCHAR(100) DEFAULT NULL,
  street_2 VARCHAR(100) DEFAULT NULL,
  postal_code VARCHAR(10) DEFAULT NULL,
  city VARCHAR(50) DEFAULT NULL,
  county VARCHAR(50) DEFAULT NULL,
  country VARCHAR(50) DEFAULT NULL,
  ownership_relation_id INT DEFAULT NULL,
  zoning_id INT DEFAULT NULL,
  planning_status VARCHAR(50) DEFAULT NULL,
  immovable_size DECIMAL(10, 2) DEFAULT NULL,
  parking_spaces INT DEFAULT NULL,
  primary_immovable BOOLEAN DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_land_property FOREIGN KEY (property_name) REFERENCES Property(property_name) ON DELETE CASCADE,
  CONSTRAINT fk_land_location FOREIGN KEY (location_id) REFERENCES Location(location_id),
  CONSTRAINT fk_land_ownership FOREIGN KEY (ownership_relation_id) REFERENCES OwnershipRelation(ownership_relation_id),
  CONSTRAINT fk_land_zoning FOREIGN KEY (zoning_id) REFERENCES Zoning(zoning_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS Building (
  building_id INT AUTO_INCREMENT PRIMARY KEY,
  property_name VARCHAR(100) NOT NULL,
  building_name VARCHAR(100) DEFAULT NULL,
  gross_area DECIMAL(10, 2) DEFAULT NULL,
  net_space DECIMAL(10, 2) DEFAULT NULL,
  number_of_floors INT DEFAULT NULL,
  parking_spaces INT DEFAULT NULL,
  construction_year INT DEFAULT NULL,
  renovation_year INT DEFAULT NULL,
  accounting_code VARCHAR(50) DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_building_property FOREIGN KEY (property_name) REFERENCES Property(property_name) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS BuildingFunctionAssignment (
  building_id INT NOT NULL,
  building_function_id INT NOT NULL,
  PRIMARY KEY (building_id, building_function_id),
  CONSTRAINT fk_bfa_building FOREIGN KEY (building_id) REFERENCES Building(building_id) ON DELETE CASCADE,
  CONSTRAINT fk_bfa_function FOREIGN KEY (building_function_id) REFERENCES BuildingFunction(building_function_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
