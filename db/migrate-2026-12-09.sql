-- Next Pattern Intelligence · database change for resizing sticky notes (9 December 2026).
-- Before running: export a backup in phpMyAdmin (Export → Quick → SQL → Go).
-- Until this has run, notes can still be moved; a new size just isn't kept.

ALTER TABLE postit_positions ADD COLUMN size DECIMAL(4,2) NULL AFTER zone;
