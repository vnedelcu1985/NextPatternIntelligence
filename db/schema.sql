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
  id            VARCHAR(24)  NOT NULL PRIMARY KEY,            -- long random id: private walls can't be guessed
  code          VARCHAR(12)  NOT NULL UNIQUE,                 -- short join code shown under the QR code, e.g. NPI-4821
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
  zone          VARCHAR(24)  NULL,                            -- template zone, e.g. 'ops' on the Next Pattern Canvas
  pending       TINYINT(1)   NOT NULL DEFAULT 0,               -- 1 = waiting for a host to approve it (checked walls)
  device_hash   CHAR(64)     NOT NULL,                        -- sha256 of the phone's random token: "my notes", people count, rate limit
  created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_canvas (canvas_id, id),
  KEY idx_device (device_hash, created_at),
  CONSTRAINT fk_notes_canvas FOREIGN KEY (canvas_id) REFERENCES postit_canvases(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Shared note positions: anyone may drag a note when the wall allows it (settings.allowMove).
CREATE TABLE IF NOT EXISTS postit_positions (
  canvas_id     VARCHAR(24)  NOT NULL,
  note_id       BIGINT UNSIGNED NOT NULL,
  x             DECIMAL(9,2) NOT NULL,                        -- board units across (a note is 184 x 128)
  y             DECIMAL(9,2) NOT NULL,                        -- board units down
  zone          VARCHAR(24)  NULL,                            -- template zone the note was dropped in
  size          DECIMAL(4,2) NULL,                            -- the note's size if someone resized it (1 = normal)
  moved_by      CHAR(64)     NOT NULL,                        -- device hash, for rate limiting
  updated_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (canvas_id, note_id),
  KEY idx_mover (moved_by, updated_at),
  CONSTRAINT fk_pos_canvas FOREIGN KEY (canvas_id) REFERENCES postit_canvases(id) ON DELETE CASCADE,
  CONSTRAINT fk_pos_note FOREIGN KEY (note_id) REFERENCES postit_notes(id) ON DELETE CASCADE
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

-- ===== Intake, case files and private links (added 5 December 2026) =====
-- Case files: one per organisation. Hosts only; the client sees the published readout through the private link.
CREATE TABLE IF NOT EXISTS case_files (
  id             INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  token          CHAR(24)     NULL UNIQUE,                      -- the client's private link (#r-<token>); NULL once closed
  team_token     CHAR(24)     NULL UNIQUE,                      -- team intake link (#team-<token>); intakes made with it join this case
  org            VARCHAR(120) NOT NULL DEFAULT '',              -- emptied when the case is anonymised
  profile_json   JSON         NOT NULL,                         -- type, sector, size, city, region
  status         ENUM('open','closed') NOT NULL DEFAULT 'open',
  keep_copy      TINYINT(1)   NOT NULL DEFAULT 0,               -- the client agreed we keep an anonymised copy
  judgement_json JSON         NULL,                             -- the host's own read: {S,T,O,V,R: 1 Low .. 4 Strong}
  walls_json     JSON         NULL,                             -- linked Post-it walls and canvases (ids)
  draft_json     JSON         NULL,                             -- the readout being written
  readout_json   JSON         NULL,                             -- the readout the client sees
  work_json      JSON         NULL,                             -- first conversation, diagnosis, recommendations, follow-up
  published_at   DATETIME     NULL,
  access_until   DATETIME     NULL,                             -- the client link works until then (UTC)
  created_by     INT UNSIGNED NULL,
  owner_id       INT UNSIGNED NULL,                             -- the host who leads it (a label: both hosts see everything)
  engagement_id  INT UNSIGNED NULL,                             -- the request it came from, if any
  created_at     DATETIME     NOT NULL,                         -- UTC
  updated_at     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_case_user FOREIGN KEY (created_by) REFERENCES studio_users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Intakes: one person's answers. Scores are not stored; the site recomputes them from the answers.
CREATE TABLE IF NOT EXISTS intakes (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  token         CHAR(24)     NULL UNIQUE,                       -- their private link; NULL once anonymised
  code          VARCHAR(12)  NULL UNIQUE,                       -- NPI-I-12345: a reference to quote, never a key
  case_id       INT UNSIGNED NULL,
  team          TINYINT(1)   NOT NULL DEFAULT 0,                -- came in through a case file's team intake link
  research      TINYINT(1)   NOT NULL DEFAULT 0,                -- contributed to research: no identifiers, kept up to two years
  version       ENUM('quick','full') NOT NULL,
  profile_json  JSON         NOT NULL,                          -- name, type, sector, size, city, region, role
  answers_json  JSON         NOT NULL,
  block_json    JSON         NOT NULL,                          -- what gets in the way, per layer
  person_name   VARCHAR(80)  NOT NULL DEFAULT '',               -- never sent to AI; emptied when anonymised
  email         VARCHAR(160) NOT NULL DEFAULT '',               -- for the thank-you email; emptied when anonymised
  keep_copy     TINYINT(1)   NOT NULL DEFAULT 0,                -- agreed to an anonymised copy after 30 days
  anonymised    TINYINT(1)   NOT NULL DEFAULT 0,
  ip_hash       CHAR(64)     NOT NULL,
  created_at    DATETIME     NOT NULL,                          -- UTC
  expires_at    DATETIME     NOT NULL,                          -- UTC; 30 days: outside a case, deleted or anonymised after this
  link_until    DATETIME     NULL,                              -- UTC; their private link works until then (5 days with an email, 1 without)
  KEY idx_case (case_id),
  KEY ix_intake_email (email),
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

-- ===== Let's talk form (added 6 December 2026) =====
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

-- Added 7 December 2026 (see migrate-2026-12-07.sql)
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

CREATE TABLE IF NOT EXISTS canvas_templates (
  id          VARCHAR(24)  NOT NULL PRIMARY KEY,
  def_json    JSON         NOT NULL,                       -- name, about, grid, fields, colour key, mode, public
  created_by  INT UNSIGNED NULL,
  created_at  DATETIME     NOT NULL,
  updated_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS intake_stats (
  day  DATE        NOT NULL,
  ev   VARCHAR(8)  NOT NULL,                               -- start, reach, done
  ver  VARCHAR(5)  NOT NULL,                               -- quick, full
  x    TINYINT     NOT NULL DEFAULT 0,                     -- the section reached
  n    INT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (day, ev, ver, x)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Added 8 December 2026 (see migrate-2026-12-08.sql)
CREATE TABLE IF NOT EXISTS engagements (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  status      VARCHAR(12)  NOT NULL DEFAULT 'new',          -- new, conversation, converted, closed
  kind        VARCHAR(12)  NOT NULL,                        -- results, work, session, other
  source      VARCHAR(8)   NOT NULL,                        -- intake, canvas, talk
  name        VARCHAR(80)  NOT NULL,
  email       VARCHAR(160) NOT NULL,
  org         VARCHAR(120) NOT NULL DEFAULT '',
  message     TEXT         NULL,
  intake_json JSON         NULL,                            -- only if they chose to include their answers
  canvas_json JSON         NULL,                            -- only if they chose to include their canvas notes
  ai_json     JSON         NULL,                            -- summary and questions for the first conversation
  prep        TEXT         NULL,                            -- the hosts' notes
  case_id     INT UNSIGNED NULL,
  created_at  DATETIME     NOT NULL,
  updated_at  DATETIME     NOT NULL,
  closed_at   DATETIME     NULL,                            -- closed engagements are deleted six months later
  KEY ix_eng_status (status, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
