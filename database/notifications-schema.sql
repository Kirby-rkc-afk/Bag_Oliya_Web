CREATE TABLE IF NOT EXISTS user_notifications (
  id VARCHAR(96) NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  order_id VARCHAR(96) NOT NULL,
  item_id VARCHAR(96) NOT NULL,
  status VARCHAR(24) NOT NULL,
  title VARCHAR(120) NOT NULL,
  message VARCHAR(500) NOT NULL,
  created_at DATETIME NOT NULL,
  read_at DATETIME NULL,
  PRIMARY KEY (id),
  UNIQUE KEY notifications_transition (order_id, item_id, status),
  KEY notifications_user_time (user_id, created_at),
  CONSTRAINT notifications_user_fk FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE RESTRICT,
  CONSTRAINT notifications_order_customer_fk FOREIGN KEY (order_id, user_id) REFERENCES orders(id, customer_id) ON DELETE RESTRICT,
  CONSTRAINT notifications_item_fk FOREIGN KEY (item_id) REFERENCES order_items(id) ON DELETE RESTRICT,
  CONSTRAINT notifications_status_check CHECK (status IN ('Packed','Shipped','Delivered','Cancelled'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
