-- SQL migration to create email_search_results table
CREATE TABLE IF NOT EXISTS email_search_results (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  email_id BIGINT NOT NULL,
  result_json JSON NOT NULL,
  type ENUM('SIMPLE', 'ASSISTANT') NOT NULL,
  status ENUM('success', 'error') NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (email_id) REFERENCES email_messages(id)
 );
