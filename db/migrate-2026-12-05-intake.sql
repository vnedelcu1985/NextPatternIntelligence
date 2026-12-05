-- Next Pattern Intelligence · intake, case files and private links (5 December 2026)
-- Run once in phpMyAdmin (SiteGround: Site Tools > Site > MySQL > phpMyAdmin), after migrate-2026-12-05.sql.
-- Safe to run twice: every table is created only if it is missing.

-- Case files: one per organisation. Hosts only; the client sees the published readout through the private link.
CREATE TABLE IF NOT EXISTS case_files (
  id             INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  token          CHAR(24)     NULL UNIQUE,                      -- the client's private link (#r-<token>); NULL once closed
  org            VARCHAR(120) NOT NULL DEFAULT '',              -- emptied when the case is anonymised
  profile_json   JSON         NOT NULL,                         -- type, sector, size, city, region
  status         ENUM('open','closed') NOT NULL DEFAULT 'open',
  keep_copy      TINYINT(1)   NOT NULL DEFAULT 0,               -- the client agreed we keep an anonymised copy
  judgement_json JSON         NULL,                             -- the host's own read: {S,T,O,V,R: 1 Low .. 4 Strong}
  walls_json     JSON         NULL,                             -- linked Post-it walls and canvases (ids)
  draft_json     JSON         NULL,                             -- the readout being written
  readout_json   JSON         NULL,                             -- the readout the client sees
  published_at   DATETIME     NULL,
  access_until   DATETIME     NULL,                             -- the client link works until then (UTC)
  created_by     INT UNSIGNED NULL,
  created_at     DATETIME     NOT NULL,                         -- UTC
  updated_at     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_case_user FOREIGN KEY (created_by) REFERENCES studio_users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Intakes: one person's answers. Scores are not stored; the site recomputes them from the answers.
CREATE TABLE IF NOT EXISTS intakes (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  token         CHAR(24)     NULL UNIQUE,                       -- their private link; NULL once anonymised
  case_id       INT UNSIGNED NULL,
  version       ENUM('quick','full') NOT NULL,
  profile_json  JSON         NOT NULL,                          -- name, type, sector, size, city, region, role
  answers_json  JSON         NOT NULL,
  block_json    JSON         NOT NULL,                          -- what gets in the way, per layer
  keep_copy     TINYINT(1)   NOT NULL DEFAULT 0,                -- agreed to an anonymised copy after 30 days
  anonymised    TINYINT(1)   NOT NULL DEFAULT 0,
  ip_hash       CHAR(64)     NOT NULL,
  created_at    DATETIME     NOT NULL,                          -- UTC
  expires_at    DATETIME     NOT NULL,                          -- UTC; outside a case: deleted or anonymised after this
  KEY idx_case (case_id),
  KEY idx_expiry (case_id, expires_at),
  CONSTRAINT fk_intake_case FOREIGN KEY (case_id) REFERENCES case_files(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- The host's notes: interviews, observations, where it hurts, what's working, data. Roles, not names.
CREATE TABLE IF NOT EXISTS case_notes (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  case_id     INT UNSIGNED NOT NULL,
  kind        VARCHAR(16)  NOT NULL,                            -- interview, observation, pain, working, data, other
  layer       CHAR(1)      NOT NULL,                            -- S, T, O, V or W (whole organisation)
  cause       VARCHAR(16)  NULL,                                -- people, capacity, process, systems, rules, money, direction
  source      VARCHAR(60)  NOT NULL DEFAULT '',                 -- a role, e.g. "Manager, intake team"
  text        TEXT         NOT NULL,
  author      VARCHAR(80)  NOT NULL DEFAULT '',
  created_by  INT UNSIGNED NULL,
  created_at  DATETIME     NOT NULL,                            -- UTC
  updated_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_case (case_id, created_at),
  CONSTRAINT fk_note_case FOREIGN KEY (case_id) REFERENCES case_files(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Every AI draft is kept, so drafts can be compared.
CREATE TABLE IF NOT EXISTS case_ai_runs (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  case_id     INT UNSIGNED NOT NULL,
  note_count  INT UNSIGNED NOT NULL,
  model       VARCHAR(80)  NOT NULL,
  result_json JSON         NOT NULL,
  run_by      INT UNSIGNED NULL,
  created_at  DATETIME     NOT NULL,
  KEY idx_case (case_id, id),
  CONSTRAINT fk_airun_case FOREIGN KEY (case_id) REFERENCES case_files(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Rate limits for public endpoints (saving an intake, opening a private link). Rows older than a day are removed.
CREATE TABLE IF NOT EXISTS rate_events (
  id         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  ip_hash    CHAR(64)  NOT NULL,
  created_at DATETIME  NOT NULL,
  KEY idx_ip (ip_hash, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
