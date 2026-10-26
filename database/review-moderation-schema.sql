-- Additive review moderation records. Review text remains in reviews.
CREATE TABLE IF NOT EXISTS review_moderation (
  review_id VARCHAR(96) NOT NULL,
  hidden TINYINT(1) NOT NULL DEFAULT 0,
  reason VARCHAR(500) NOT NULL,
  updated_by BIGINT UNSIGNED NOT NULL,
  updated_at DATETIME NOT NULL,
  PRIMARY KEY (review_id),
  CONSTRAINT review_moderation_review_fk FOREIGN KEY (review_id) REFERENCES reviews(id) ON DELETE RESTRICT,
  CONSTRAINT review_moderation_actor_fk FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS review_moderation_history (
  id VARCHAR(96) NOT NULL,
  sequence BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  review_id VARCHAR(96) NOT NULL,
  hidden TINYINT(1) NOT NULL,
  reason VARCHAR(500) NOT NULL,
  moderated_by BIGINT UNSIGNED NOT NULL,
  created_at DATETIME NOT NULL,
  review_rating TINYINT UNSIGNED NOT NULL,
  review_comment VARCHAR(1000) NOT NULL,
  PRIMARY KEY (id), UNIQUE KEY review_moderation_history_sequence (sequence), KEY review_moderation_history_review (review_id, created_at),
  CONSTRAINT review_moderation_history_review_fk FOREIGN KEY (review_id) REFERENCES reviews(id) ON DELETE RESTRICT,
  CONSTRAINT review_moderation_history_actor_fk FOREIGN KEY (moderated_by) REFERENCES users(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
