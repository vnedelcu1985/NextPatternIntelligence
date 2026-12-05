-- Next Pattern Intelligence · moderated walls and the Let's talk form (6 December 2026)
-- Run ONCE in phpMyAdmin on the live database (Import, or paste into the SQL tab), after this update is deployed.
-- Not needed on a database created from the current db/schema.sql (it already has both changes).

-- Notes on a checked wall wait for a host: pending = 1 until a host approves them.
ALTER TABLE postit_notes ADD COLUMN pending TINYINT(1) NOT NULL DEFAULT 0 AFTER zone;

-- Messages from the Let's talk form (also emailed to hello@nextpatternintelligence.com).
CREATE TABLE IF NOT EXISTS contact_messages (
  id           INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name         VARCHAR(80)  NOT NULL,
  email        VARCHAR(160) NOT NULL,
  org          VARCHAR(120) NOT NULL DEFAULT '',
  role         VARCHAR(80)  NOT NULL DEFAULT '',
  phone        VARCHAR(40)  NOT NULL DEFAULT '',
  reason       VARCHAR(80)  NOT NULL,
  message      TEXT         NOT NULL,
  intake_link  VARCHAR(260) NOT NULL DEFAULT '',
  ip_hash      CHAR(64)     NOT NULL,
  created_at   DATETIME     NOT NULL,                         -- UTC
  KEY idx_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
