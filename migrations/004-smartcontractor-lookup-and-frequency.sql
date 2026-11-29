CREATE TABLE IF NOT EXISTS Landlord (
  landlord_id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100),
  contact_info VARCHAR(100),
  address VARCHAR(100)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS Location (
  location_id INT AUTO_INCREMENT PRIMARY KEY,
  street VARCHAR(100),
  street_2 VARCHAR(100),
  postal_code VARCHAR(20),
  city VARCHAR(50),
  county VARCHAR(50),
  country VARCHAR(50)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS Zoning (
  zoning_id INT AUTO_INCREMENT PRIMARY KEY,
  zoning_type VARCHAR(50)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS OwnershipRelation (
  ownership_relation_id INT AUTO_INCREMENT PRIMARY KEY,
  relation_type ENUM('Owner', 'Tenant', 'Other')
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS BuildingFunction (
  building_function_id INT AUTO_INCREMENT PRIMARY KEY,
  function_name VARCHAR(50)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS frequency (
  frequency_id INT PRIMARY KEY,
  frequency_name VARCHAR(50) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

INSERT INTO frequency (frequency_id, frequency_name) VALUES
(1, '2 x aastas'),
(2, '1 x aastas'),
(3, '1 x kvartalis'),
(4, '1 x kuus'),
(5, '2 x kuus'),
(6, '1 x nädalas'),
(7, '2 x nädalas'),
(8, '1 x päevas'),
(9, '3 x päevas'),
(10, '3 x aastas'),
(11, '1 x kahe aasta jooksul'),
(12, '1 x kuue kuu jooksul'),
(13, '1 x kolme aasta jooksul'),
(14, '1 x viie aasta jooksul'),
(15, 'Iga 8 tunni järel'),
(16, 'Iga 12 tunni järel'),
(17, 'Iga 24 tunni järel'),
(18, 'Iga 500 töötunni järel'),
(19, 'Tingimuslik hooldus');

CREATE TABLE IF NOT EXISTS device_parameters (
  parameter_id INT AUTO_INCREMENT PRIMARY KEY,
  parameter_name VARCHAR(255) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

INSERT INTO device_parameters (parameter_name) VALUES
('Seadme nimetus'),
('Seadme mudel'),
('Seadme asukoht'),
('Paigaldamise kuupäev'),
('Garantii kuupäev');

CREATE TABLE IF NOT EXISTS maintenance_activities (
  activity_id INT AUTO_INCREMENT PRIMARY KEY,
  activity_description TEXT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
