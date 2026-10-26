CREATE TABLE IF NOT EXISTS password_recovery_requests (
  id VARCHAR(96) NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'Pending',
  requested_at DATETIME NOT NULL,
  issued_at DATETIME NULL,
  expires_at DATETIME NULL,
  used_at DATETIME NULL,
  issued_by BIGINT UNSIGNED NULL,
  token_hash CHAR(64) NULL,
  PRIMARY KEY (id), UNIQUE KEY recovery_token_hash (token_hash),
  KEY recovery_user (user_id, status), KEY recovery_requested (requested_at),
  CONSTRAINT recovery_user_fk FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE RESTRICT,
  CONSTRAINT recovery_issuer_fk FOREIGN KEY (issued_by) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT recovery_status_check CHECK (status IN ('Pending', 'Issued', 'Completed', 'Superseded'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
