CREATE TABLE IF NOT EXISTS import_table (
  id INT NOT NULL,
  evs_code INT NOT NULL,
  category VARCHAR(255) NOT NULL,
  device_type VARCHAR(255) NOT NULL,
  subtype VARCHAR(255) DEFAULT NULL,
  maintenance_activity TEXT NOT NULL,
  frequency VARCHAR(50) NOT NULL,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS PropertyImport (
  landlord_name VARCHAR(100),
  landlord_contact_info VARCHAR(100),
  landlord_address VARCHAR(100),
  property_name VARCHAR(100),
  property_value DECIMAL(15, 2),
  acquisition_year INT,
  property_group_name VARCHAR(50)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS LandImport (
  property_name VARCHAR(100),
  location_street VARCHAR(100),
  location_street_2 VARCHAR(100),
  location_postal_code VARCHAR(20),
  location_city VARCHAR(50),
  location_county VARCHAR(50),
  location_country VARCHAR(50),
  land_registry_number VARCHAR(50),
  land_street VARCHAR(100),
  land_street_2 VARCHAR(100),
  land_postal_code VARCHAR(10),
  land_city VARCHAR(50),
  land_county VARCHAR(50),
  land_country VARCHAR(50),
  ownership_relation_type ENUM('Owner', 'Tenant', 'Other'),
  zoning_type VARCHAR(50),
  planning_status VARCHAR(50),
  immovable_size DECIMAL(10, 2),
  parking_spaces INT,
  primary_immovable BOOLEAN
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS BuildingImport (
  property_name VARCHAR(100),
  building_name VARCHAR(100),
  gross_area DECIMAL(10, 2),
  net_space DECIMAL(10, 2),
  number_of_floors INT,
  parking_spaces INT,
  construction_year INT,
  renovation_year INT,
  accounting_code VARCHAR(50)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS system_import_table (
  system_name VARCHAR(255),
  property_name VARCHAR(255),
  is_on_land BOOLEAN,
  is_in_building BOOLEAN,
  device_type_name VARCHAR(255),
  parameter_name VARCHAR(255),
  parameter_value VARCHAR(255)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
