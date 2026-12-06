-- Next Pattern Intelligence · database changes for the engagements update (8 December 2026).
-- Before running: export a backup in phpMyAdmin (Export → Quick → SQL → Go).
-- Then run PART 1 once. PART 2 is optional: it clears test data for a clean start.

-- ===================== PART 1: required =====================

-- 1. Engagements: someone asked to talk (from their results, a canvas page or Let's talk)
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

-- 2. Intakes: research permission (kept up to two years, without anything that identifies anyone)
ALTER TABLE intakes ADD COLUMN research TINYINT(1) NOT NULL DEFAULT 0 AFTER team;

-- 3. Case files: the work (first conversation, diagnosis, recommendations, follow-up) and where it came from
ALTER TABLE case_files
  ADD COLUMN work_json     JSON         NULL AFTER readout_json,
  ADD COLUMN engagement_id INT UNSIGNED NULL AFTER owner_id;

-- 4. We no longer keep names, emails, organisation names or cities with intakes: clear the ones already stored
UPDATE intakes SET person_name = '', email = '', ip_hash = '', profile_json = JSON_SET(profile_json, '$.name', '', '$.city', '');


-- ===================== PART 2: optional, a clean start =====================
-- Deletes every intake, case file (with its notes), contact message and the intake counts.
-- Walls, canvases, sticky notes, markings and your Studio sign-ins are NOT touched.
-- Only run this if everything in there so far is testing.

-- DELETE FROM case_notes;
-- DELETE FROM intakes;
-- DELETE FROM case_files;
-- DELETE FROM contact_messages;
-- DELETE FROM intake_stats;
