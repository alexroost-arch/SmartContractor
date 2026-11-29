-- Standardtegevuste kataloog (Excel / EVS paketid) — eraldi tehnilisest standard_* puust.
-- Hierarhia: grupp → teema → tegevus (+ paketisagedused min1/min2/base).

CREATE TABLE IF NOT EXISTS standard_activity_groups (
  group_id INT AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(50) DEFAULT NULL,
  name VARCHAR(255) NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_std_act_groups_code (code),
  KEY idx_std_act_groups_sort (sort_order, group_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS standard_activity_topics (
  topic_id INT AUTO_INCREMENT PRIMARY KEY,
  group_id INT NOT NULL,
  code VARCHAR(50) DEFAULT NULL,
  name VARCHAR(255) NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_std_act_topics_group
    FOREIGN KEY (group_id) REFERENCES standard_activity_groups(group_id) ON DELETE CASCADE,
  KEY idx_std_act_topics_group (group_id),
  KEY idx_std_act_topics_code (code),
  KEY idx_std_act_topics_sort (group_id, sort_order, topic_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS standard_catalog_activities (
  catalog_activity_id INT AUTO_INCREMENT PRIMARY KEY,
  group_id INT DEFAULT NULL,
  topic_id INT DEFAULT NULL,
  description TEXT NOT NULL,
  source_excel_row INT DEFAULT NULL,
  split_index INT DEFAULT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_std_cat_act_group
    FOREIGN KEY (group_id) REFERENCES standard_activity_groups(group_id) ON DELETE CASCADE,
  CONSTRAINT fk_std_cat_act_topic
    FOREIGN KEY (topic_id) REFERENCES standard_activity_topics(topic_id) ON DELETE CASCADE,
  KEY idx_std_cat_act_group (group_id),
  KEY idx_std_cat_act_topic (topic_id),
  KEY idx_std_cat_act_source (source_excel_row)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS standard_catalog_activity_packages (
  catalog_activity_id INT NOT NULL,
  package_key ENUM('min1', 'min2', 'base') NOT NULL,
  frequency_text VARCHAR(500) DEFAULT NULL,
  PRIMARY KEY (catalog_activity_id, package_key),
  CONSTRAINT fk_std_cat_act_pkg
    FOREIGN KEY (catalog_activity_id) REFERENCES standard_catalog_activities(catalog_activity_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
