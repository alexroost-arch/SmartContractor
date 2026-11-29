CREATE TABLE IF NOT EXISTS tenders (
  tender_id INT AUTO_INCREMENT PRIMARY KEY,
  property_name VARCHAR(255) NOT NULL,
  title VARCHAR(255) NOT NULL,
  status ENUM('draft', 'active', 'closed') NOT NULL DEFAULT 'draft',
  created_by BIGINT UNSIGNED DEFAULT NULL,
  notes TEXT DEFAULT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_tenders_property (property_name),
  KEY idx_tenders_status (status),
  CONSTRAINT fk_tenders_property FOREIGN KEY (property_name) REFERENCES Property(property_name) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS tender_items (
  tender_item_id INT AUTO_INCREMENT PRIMARY KEY,
  tender_id INT NOT NULL,
  maintenance_frequency_id INT NOT NULL,
  system_id INT DEFAULT NULL,
  type_id INT DEFAULT NULL,
  subtype_id INT DEFAULT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uk_tender_items_tender_mf (tender_id, maintenance_frequency_id),
  KEY idx_tender_items_mf (maintenance_frequency_id),
  CONSTRAINT fk_tender_items_tender FOREIGN KEY (tender_id) REFERENCES tenders(tender_id) ON DELETE CASCADE,
  CONSTRAINT fk_tender_items_mf FOREIGN KEY (maintenance_frequency_id) REFERENCES maintenance_frequency(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
