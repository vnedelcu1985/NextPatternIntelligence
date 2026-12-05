-- Run once on a database created from an earlier schema.sql (before 5 December 2026).
-- Adds short codes, shared positions, template zones. New installs: just run schema.sql.
ALTER TABLE postit_canvases ADD COLUMN IF NOT EXISTS code VARCHAR(12) NULL UNIQUE AFTER id;
ALTER TABLE postit_notes    ADD COLUMN IF NOT EXISTS zone VARCHAR(24) NULL AFTER colour;
CREATE TABLE IF NOT EXISTS postit_positions (
  canvas_id VARCHAR(24) NOT NULL, note_id BIGINT UNSIGNED NOT NULL,
  x DECIMAL(9,2) NOT NULL, y DECIMAL(9,2) NOT NULL, zone VARCHAR(24) NULL,
  moved_by CHAR(64) NOT NULL, updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (canvas_id, note_id), KEY idx_mover (moved_by, updated_at),
  CONSTRAINT fk_pos_canvas FOREIGN KEY (canvas_id) REFERENCES postit_canvases(id) ON DELETE CASCADE,
  CONSTRAINT fk_pos_note FOREIGN KEY (note_id) REFERENCES postit_notes(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
ALTER TABLE postit_positions MODIFY x DECIMAL(9,2) NOT NULL, MODIFY y DECIMAL(9,2) NOT NULL;
ALTER TABLE postit_positions ADD COLUMN IF NOT EXISTS zone VARCHAR(24) NULL AFTER y;
-- Walls made before this date have no code; Studio gives each one a code the first time it is opened.
