-- Next Pattern Intelligence · database changes for the 7 December 2026 update.
-- Run once in phpMyAdmin (SQL tab) on the live database, after the files are deployed or just before.
-- Safe to read: it only adds columns and tables; nothing is deleted.

-- 1. Intakes: a code (NPI-I-12345), the person's name and email, how long the link works, and team intakes
ALTER TABLE intakes
  ADD COLUMN code        VARCHAR(12)  NULL AFTER token,
  ADD COLUMN person_name VARCHAR(80)  NOT NULL DEFAULT '' AFTER block_json,
  ADD COLUMN email       VARCHAR(160) NOT NULL DEFAULT '' AFTER person_name,
  ADD COLUMN team        TINYINT(1)   NOT NULL DEFAULT 0 AFTER case_id,
  ADD COLUMN link_until  DATETIME     NULL AFTER expires_at;
-- intakes saved before today keep the link they were given
UPDATE intakes SET link_until = expires_at WHERE link_until IS NULL;
-- give older intakes a code too
UPDATE intakes SET code = CONCAT('NPI-I-', LPAD(10000 + id, 5, '0')) WHERE code IS NULL;
ALTER TABLE intakes ADD UNIQUE KEY uq_intake_code (code), ADD KEY ix_intake_email (email);

-- 2. Case files: an owner (who leads it) and a team intake link
ALTER TABLE case_files
  ADD COLUMN owner_id   INT UNSIGNED NULL AFTER created_by,
  ADD COLUMN team_token CHAR(24)     NULL UNIQUE AFTER token;
UPDATE case_files SET owner_id = created_by WHERE owner_id IS NULL;

-- 3. Markings on boards: pen, highlighter, text and arrows
CREATE TABLE IF NOT EXISTS postit_marks (
  id          VARCHAR(24)  NOT NULL,                       -- made in the browser
  canvas_id   VARCHAR(24)  NOT NULL,
  mark_json   JSON         NOT NULL,                       -- kind, colour, points / text / arrow ends
  device_hash CHAR(64)     NOT NULL,                       -- who drew it: people may change only their own
  created_at  DATETIME     NOT NULL,
  updated_at  DATETIME     NOT NULL,
  PRIMARY KEY (canvas_id, id),
  CONSTRAINT fk_marks_canvas FOREIGN KEY (canvas_id) REFERENCES postit_canvases(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Canvases made in the Studio's canvas editor
CREATE TABLE IF NOT EXISTS canvas_templates (
  id          VARCHAR(24)  NOT NULL PRIMARY KEY,
  def_json    JSON         NOT NULL,                       -- name, about, grid, fields, colour key, mode, public
  created_by  INT UNSIGNED NULL,
  created_at  DATETIME     NOT NULL,
  updated_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. How far people get through the intake: counts per day only
CREATE TABLE IF NOT EXISTS intake_stats (
  day  DATE        NOT NULL,
  ev   VARCHAR(8)  NOT NULL,                               -- start, reach, done
  ver  VARCHAR(5)  NOT NULL,                               -- quick, full
  x    TINYINT     NOT NULL DEFAULT 0,                     -- the section reached
  n    INT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (day, ev, ver, x)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
