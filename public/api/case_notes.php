<?php
// Case notes (hosts only). Roles, not names: notes are sent to the AI when a host asks for a draft.
// POST {caseId, kind, layer, cause?, source?, text} · PATCH ?id= {kind?, layer?, cause?, source?, text?} · DELETE ?id=
require __DIR__ . '/lib.php';
require_host();
$m = $_SERVER['REQUEST_METHOD']; $b = body();
function open_case(int $cid): void { $st = db()->prepare("SELECT status FROM case_files WHERE id = ?"); $st->execute([$cid]); $s = $st->fetchColumn(); if ($s === false) fail('Case file not found', 404); if ($s !== 'open') fail('This case is closed', 409); }
function fields(array $b, bool $all): array {
  $f = [];
  if ($all || array_key_exists('kind', $b)) $f['kind'] = isset(KINDS[$b['kind'] ?? '']) ? $b['kind'] : 'other';
  if ($all || array_key_exists('layer', $b)) $f['layer'] = isset(WHERE[$b['layer'] ?? '']) ? $b['layer'] : 'W';
  if ($all || array_key_exists('cause', $b)) $f['cause'] = isset(CAUSES[$b['cause'] ?? '']) ? $b['cause'] : null;
  if ($all || array_key_exists('source', $b)) $f['source'] = str($b['source'] ?? '', 60);
  if ($all || array_key_exists('text', $b)) { $f['text'] = str($b['text'] ?? '', 2000); if ($f['text'] === '') fail('Write the note first'); }
  return $f;
}
if ($m === 'POST') {
  $cid = (int)($b['caseId'] ?? 0); open_case($cid); $f = fields($b, true);
  db()->prepare('INSERT INTO case_notes (case_id, kind, layer, cause, source, text, author, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
    ->execute([$cid, $f['kind'], $f['layer'], $f['cause'], $f['source'], $f['text'], host()['name'], host()['id'], utc()]);
  out(['id' => (string)db()->lastInsertId()]);
}
$id = (int)($_GET['id'] ?? 0);
$st = db()->prepare('SELECT case_id FROM case_notes WHERE id = ?'); $st->execute([$id]); $cid = $st->fetchColumn();
if ($cid === false) fail('Note not found', 404);
open_case((int)$cid);
if ($m === 'PATCH') { $f = fields($b, false); if (!$f) fail('Nothing to change');
  db()->prepare('UPDATE case_notes SET ' . implode(', ', array_map(fn($k) => "$k = ?", array_keys($f))) . ' WHERE id = ?')->execute([...array_values($f), $id]); out(['ok' => true]); }
if ($m === 'DELETE') { db()->prepare('DELETE FROM case_notes WHERE id = ?')->execute([$id]); out(['ok' => true]); }
fail('Method not allowed', 405);
