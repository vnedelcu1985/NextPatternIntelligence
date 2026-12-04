-- Post-it Intel · MySQL schema (MySQL 5.7+ / MariaDB 10.3+, utf8mb4)
-- One canvas = one question. Tables are prefixed so other Next Pattern Intelligence tools can share the database.

-- Hosts (Valentin, Oksana). Shared by every toolkit tool later; create accounts with api/create_user.php.
CREATE TABLE IF NOT EXISTS studio_users (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  username      VARCHAR(40)  NOT NULL UNIQUE,                 -- what hosts type to sign in
  email         VARCHAR(190) NOT NULL UNIQUE,
  name          VARCHAR(80)  NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  is_active     TINYINT(1)   NOT NULL DEFAULT 1,
  last_login_at DATETIME     NULL,
  created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Failed sign-ins, to slow down password guessing.
CREATE TABLE IF NOT EXISTS studio_login_attempts (
  id         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  ip_hash    CHAR(64)     NOT NULL,
  created_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_ip (ip_hash, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS postit_canvases (
  id            VARCHAR(24)  NOT NULL PRIMARY KEY,            -- long random id: private canvases can't be guessed
  question      VARCHAR(200) NOT NULL,
  label         VARCHAR(80)  NOT NULL DEFAULT '',             -- optional session name
  settings_json JSON         NOT NULL,                        -- open, visibility, mode, showTakeaways, layout, hidden, themes, summary
  created_by    INT UNSIGNED NULL,
  created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_canvas_user FOREIGN KEY (created_by) REFERENCES studio_users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS postit_notes (
  id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  canvas_id     VARCHAR(24)  NOT NULL,
  text          VARCHAR(280) NOT NULL,
  name          VARCHAR(60)  NOT NULL DEFAULT '',             -- empty = anonymous. Shown only on private canvases; never on public ones
  colour        VARCHAR(4)   NOT NULL DEFAULT 'c1',
  device_hash   CHAR(64)     NOT NULL,                        -- sha256 of the phone's random token: "my notes", people count, rate limit
  created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_canvas (canvas_id, id),
  KEY idx_device (device_hash, created_at),
  CONSTRAINT fk_notes_canvas FOREIGN KEY (canvas_id) REFERENCES postit_canvases(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Every AI run is kept (themes or summary), so runs can be compared.
CREATE TABLE IF NOT EXISTS postit_ai_runs (
  id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  canvas_id     VARCHAR(24)  NOT NULL,
  kind          ENUM('themes','summary') NOT NULL,
  note_count    INT UNSIGNED NOT NULL,
  model         VARCHAR(80)  NOT NULL,
  result_json   JSON         NOT NULL,
  run_by        INT UNSIGNED NULL,
  created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_canvas (canvas_id, kind, id),
  CONSTRAINT fk_ai_canvas FOREIGN KEY (canvas_id) REFERENCES postit_canvases(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
