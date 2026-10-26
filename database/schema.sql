-- BAG'Oliya relational storage. Run scripts/setup.php against the configured DB.
-- Ordered product snapshots remain linked to their original products and shops.
CREATE TABLE IF NOT EXISTS users (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(254) NOT NULL,
  phone VARCHAR(32) NOT NULL DEFAULT '',
  password_hash VARCHAR(255) NOT NULL,
  role VARCHAR(32) NOT NULL DEFAULT 'Customer',
  status VARCHAR(24) NOT NULL DEFAULT 'Active',
  payload LONGTEXT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id), UNIQUE KEY users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS categories (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(100) NOT NULL,
  description TEXT NOT NULL,
  payload LONGTEXT NOT NULL,
  PRIMARY KEY (id), UNIQUE KEY categories_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS creators (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NOT NULL,
  seller_id VARCHAR(64) NOT NULL,
  name VARCHAR(120) NOT NULL,
  shop_name VARCHAR(120) NOT NULL,
  active TINYINT(1) NOT NULL DEFAULT 1,
  hidden TINYINT(1) NOT NULL DEFAULT 0,
  payload LONGTEXT NOT NULL,
  PRIMARY KEY (id), UNIQUE KEY creators_user (user_id),
  UNIQUE KEY creators_seller (seller_id), UNIQUE KEY creators_identity (id, seller_id),
  CONSTRAINT creators_user_fk FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS products (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  creator_id BIGINT UNSIGNED NOT NULL,
  seller_id VARCHAR(64) NOT NULL,
  category_id BIGINT UNSIGNED NOT NULL,
  name VARCHAR(120) NOT NULL,
  price DECIMAL(12,2) NOT NULL,
  sale_price DECIMAL(12,2) NULL,
  stock INT UNSIGNED NOT NULL DEFAULT 0,
  active TINYINT(1) NOT NULL DEFAULT 1,
  hidden TINYINT(1) NOT NULL DEFAULT 0,
  removed TINYINT(1) NOT NULL DEFAULT 0,
  featured TINYINT(1) NOT NULL DEFAULT 0,
  payload LONGTEXT NOT NULL,
  PRIMARY KEY (id), UNIQUE KEY products_identity (id, seller_id),
  KEY products_category (category_id),
  CONSTRAINT products_creator_fk FOREIGN KEY (creator_id, seller_id) REFERENCES creators(id, seller_id) ON DELETE RESTRICT,
  CONSTRAINT products_category_fk FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE RESTRICT,
  CONSTRAINT products_price_check CHECK (price > 0),
  CONSTRAINT products_sale_check CHECK (sale_price IS NULL OR (sale_price > 0 AND sale_price < price))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS applications (
  id VARCHAR(96) NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'Pending',
  shop_name VARCHAR(120) NOT NULL,
  submitted_at DATETIME NULL,
  payload LONGTEXT NOT NULL,
  PRIMARY KEY (id), KEY applications_user (user_id), KEY applications_status (status),
  CONSTRAINT applications_user_fk FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS orders (
  id VARCHAR(96) NOT NULL,
  customer_id BIGINT UNSIGNED NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'Pending',
  order_date DATE NOT NULL,
  created_at DATETIME NULL,
  payment VARCHAR(80) NOT NULL,
  total DECIMAL(12,2) NOT NULL,
  payload LONGTEXT NOT NULL,
  PRIMARY KEY (id), UNIQUE KEY orders_customer_identity (id, customer_id),
  KEY orders_customer (customer_id), KEY orders_date (order_date), KEY orders_status (status),
  CONSTRAINT orders_customer_fk FOREIGN KEY (customer_id) REFERENCES users(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS order_items (
  id VARCHAR(96) NOT NULL,
  order_id VARCHAR(96) NOT NULL,
  product_id BIGINT UNSIGNED NOT NULL,
  seller_id VARCHAR(64) NOT NULL,
  name VARCHAR(120) NOT NULL,
  quantity INT UNSIGNED NOT NULL,
  unit_price DECIMAL(12,2) NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'Pending',
  position INT UNSIGNED NOT NULL DEFAULT 0,
  payload LONGTEXT NOT NULL,
  PRIMARY KEY (id), UNIQUE KEY order_items_identity (id, order_id, seller_id),
  KEY order_items_order (order_id), KEY order_items_seller_status (seller_id, status),
  CONSTRAINT order_items_order_fk FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE RESTRICT,
  CONSTRAINT order_items_product_fk FOREIGN KEY (product_id, seller_id) REFERENCES products(id, seller_id) ON DELETE RESTRICT,
  CONSTRAINT order_items_quantity_check CHECK (quantity > 0),
  CONSTRAINT order_items_price_check CHECK (unit_price >= 0),
  CONSTRAINT order_items_status_check CHECK (status IN ('Pending','Packed','Shipped','Delivered','Cancelled'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS issues (
  id VARCHAR(96) NOT NULL,
  order_id VARCHAR(96) NOT NULL,
  item_id VARCHAR(96) NOT NULL,
  customer_id BIGINT UNSIGNED NOT NULL,
  seller_id VARCHAR(64) NOT NULL,
  type VARCHAR(80) NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'Open',
  description VARCHAR(500) NOT NULL,
  reporter_role VARCHAR(32) NOT NULL DEFAULT 'Customer',
  reported_by BIGINT UNSIGNED NULL,
  created_at DATETIME NULL,
  resolution_action VARCHAR(32) NOT NULL DEFAULT '',
  resolution_note VARCHAR(500) NOT NULL DEFAULT '',
  resolved_by BIGINT UNSIGNED NULL,
  resolved_at DATETIME NULL,
  payload LONGTEXT NOT NULL,
  PRIMARY KEY (id), KEY issues_status (status), KEY issues_seller (seller_id),
  CONSTRAINT issues_item_fk FOREIGN KEY (item_id, order_id, seller_id) REFERENCES order_items(id, order_id, seller_id) ON DELETE RESTRICT,
  CONSTRAINT issues_customer_fk FOREIGN KEY (order_id, customer_id) REFERENCES orders(id, customer_id) ON DELETE RESTRICT,
  CONSTRAINT issues_reporter_fk FOREIGN KEY (reported_by) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT issues_resolver_fk FOREIGN KEY (resolved_by) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT issues_status_check CHECK (status IN ('Open','Resolved'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS issue_replies (
  id VARCHAR(96) NOT NULL,
  issue_id VARCHAR(96) NOT NULL,
  seller_id VARCHAR(64) NULL,
  author_role VARCHAR(32) NOT NULL,
  author_name VARCHAR(120) NOT NULL,
  message VARCHAR(500) NOT NULL,
  created_at DATETIME NULL,
  position INT UNSIGNED NOT NULL DEFAULT 0,
  payload LONGTEXT NOT NULL,
  PRIMARY KEY (id), KEY issue_replies_issue (issue_id),
  CONSTRAINT issue_replies_issue_fk FOREIGN KEY (issue_id) REFERENCES issues(id) ON DELETE RESTRICT,
  CONSTRAINT issue_replies_seller_fk FOREIGN KEY (seller_id) REFERENCES creators(seller_id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS activity_logs (
  id VARCHAR(96) NOT NULL,
  actor_user_id BIGINT UNSIGNED NULL,
  actor_name VARCHAR(120) NOT NULL,
  action VARCHAR(96) NOT NULL,
  details TEXT NOT NULL,
  logged_at DATETIME NULL,
  position INT UNSIGNED NOT NULL DEFAULT 0,
  payload LONGTEXT NOT NULL,
  PRIMARY KEY (id), KEY activity_logs_actor (actor_user_id), KEY activity_logs_time (logged_at),
  CONSTRAINT activity_logs_actor_fk FOREIGN KEY (actor_user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS cart_items (
  user_id BIGINT UNSIGNED NOT NULL,
  product_id BIGINT UNSIGNED NOT NULL,
  quantity INT UNSIGNED NOT NULL,
  position INT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, product_id),
  CONSTRAINT cart_items_user_fk FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT cart_items_product_fk FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
  CONSTRAINT cart_items_quantity_check CHECK (quantity > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS wishlist_items (
  user_id BIGINT UNSIGNED NOT NULL,
  product_id BIGINT UNSIGNED NOT NULL,
  position INT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, product_id),
  CONSTRAINT wishlist_items_user_fk FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT wishlist_items_product_fk FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS reviews (
  id VARCHAR(96) NOT NULL,
  product_id BIGINT UNSIGNED NOT NULL,
  customer_id BIGINT UNSIGNED NOT NULL,
  author_name VARCHAR(120) NOT NULL,
  rating TINYINT UNSIGNED NOT NULL,
  comment VARCHAR(1000) NOT NULL,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL,
  PRIMARY KEY (id), UNIQUE KEY reviews_customer_product (customer_id, product_id),
  KEY reviews_product (product_id),
  CONSTRAINT reviews_customer_fk FOREIGN KEY (customer_id) REFERENCES users(id) ON DELETE RESTRICT,
  CONSTRAINT reviews_product_fk FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE RESTRICT,
  CONSTRAINT reviews_rating_check CHECK (rating BETWEEN 1 AND 5)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS app_revision (
  id TINYINT UNSIGNED NOT NULL,
  revision BIGINT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (id), CONSTRAINT app_revision_singleton CHECK (id = 1)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
INSERT IGNORE INTO app_revision (id, revision) VALUES (1, 0);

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

