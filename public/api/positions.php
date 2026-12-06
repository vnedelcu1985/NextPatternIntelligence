<?php
// GET ?canvas=                       shared note positions -> {pos:{noteId:{x,y,z,sz}}} (board units; z = zone; sz = size if resized)
// POST {canvas,device,key,x,y,zone,size}  move or resize a note (anyone, when the wall allows moving; hosts always)
// The size column comes with db/migrate-2026-12-09.sql; until it has run, moving works and sizes are not kept.
require __DIR__ . '/lib.php';
$m = $_SERVER['REQUEST_METHOD'];
function has_size(): bool { static $h = null; if ($h === null) { try { $h = (bool)db()->query("SHOW COLUMNS FROM postit_positions LIKE 'size'")->fetch(); } catch (Throwable $e) { $h = false; } } return $h; }
if ($m === 'GET') {
  $cid = str($_GET['canvas'] ?? '', 24); if (!load_canvas($cid)) fail('Wall not found', 404);
  $st = db()->prepare('SELECT note_id, x, y, zone' . (has_size() ? ', size' : '') . ' FROM postit_positions WHERE canvas_id = ?'); $st->execute([$cid]);
  $pos = new stdClass(); foreach ($st as $r) $pos->{(string)$r['note_id']} = ['x' => (float)$r['x'], 'y' => (float)$r['y'], 'z' => $r['zone'], 'sz' => isset($r['size']) ? (float)$r['size'] : null];
  out(['pos' => $pos]);
}
if ($m === 'POST') {
  $b = body(); $cid = str($b['canvas'] ?? '', 24); $c = load_canvas($cid); if (!$c) fail('Wall not found', 404);
  if (!is_host() && ($c['allowMove'] === false || $c['mode'] === 'grouped')) fail('Moving notes is switched off for this wall', 403);
  $note = (int)($b['key'] ?? 0); $x = max(0, min(20000, (float)($b['x'] ?? 0))); $y = max(0, min(20000, (float)($b['y'] ?? 0))); $z = zone_key($b['zone'] ?? null);
  $chk = db()->prepare('SELECT 1 FROM postit_notes WHERE id = ? AND canvas_id = ?'); $chk->execute([$note, $cid]); if (!$chk->fetch()) fail('Note not found', 404);
  $dev = hash('sha256', (string)($b['device'] ?? ''));
  $st = db()->prepare('SELECT COUNT(*) FROM postit_positions WHERE moved_by = ? AND updated_at > (NOW() - INTERVAL 10 SECOND)'); $st->execute([$dev]);
  if (!is_host() && (int)$st->fetchColumn() > 20) fail('Slow down a little', 429);
  $sz = isset($b['size']) && $b['size'] !== null ? round(max(0.5, min(3, (float)$b['size'])), 2) : null;
  if (has_size()) db()->prepare('INSERT INTO postit_positions (canvas_id, note_id, x, y, zone, size, moved_by) VALUES (?, ?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE x = VALUES(x), y = VALUES(y), zone = VALUES(zone), size = VALUES(size), moved_by = VALUES(moved_by)')
    ->execute([$cid, $note, $x, $y, $z, $sz, $dev]);
  else db()->prepare('INSERT INTO postit_positions (canvas_id, note_id, x, y, zone, moved_by) VALUES (?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE x = VALUES(x), y = VALUES(y), zone = VALUES(zone), moved_by = VALUES(moved_by)')
    ->execute([$cid, $note, $x, $y, $z, $dev]);
  out(['ok' => true]);
}
fail('Method not allowed', 405);
