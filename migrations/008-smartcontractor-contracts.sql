CREATE TABLE IF NOT EXISTS contracts (
  contract_id INT AUTO_INCREMENT PRIMARY KEY,
  contract_number VARCHAR(255) NOT NULL,
  service_buyer_id INT NOT NULL,
  service_provider_id INT NOT NULL,
  signing_date DATE NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  status ENUM('Active', 'Pending', 'Terminated', 'Completed') NOT NULL,
  terms_and_conditions TEXT DEFAULT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uk_contracts_contract_number (contract_number),
  CONSTRAINT fk_contracts_buyer FOREIGN KEY (service_buyer_id) REFERENCES Persons(person_id),
  CONSTRAINT fk_contracts_provider FOREIGN KEY (service_provider_id) REFERENCES Persons(person_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS Contract_Service (
  contract_service_id INT AUTO_INCREMENT PRIMARY KEY,
  contract_id INT NOT NULL,
  maintenance_frequency_id INT NOT NULL,
  building_systems_id INT DEFAULT NULL,
  land_systems_id INT DEFAULT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  CONSTRAINT fk_contract_service_contract FOREIGN KEY (contract_id) REFERENCES contracts(contract_id) ON DELETE CASCADE,
  CONSTRAINT fk_contract_service_maintenance_frequency FOREIGN KEY (maintenance_frequency_id) REFERENCES maintenance_frequency(id) ON DELETE CASCADE,
  CONSTRAINT fk_contract_service_building_system FOREIGN KEY (building_systems_id) REFERENCES building_systems(building_systems_id) ON DELETE CASCADE,
  CONSTRAINT fk_contract_service_land_system FOREIGN KEY (land_systems_id) REFERENCES land_systems(land_systems_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
