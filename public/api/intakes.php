<?php
// Intakes: one person's answers, saved with a private link for 30 days.
// POST (anyone) {ver, profile, ans, block, keep}  -> {token, expiresAt, keep}
// GET (hosts) list · PATCH ?id= {caseId} (hosts) · DELETE ?id= (hosts)
// Scores are never stored: the browser recomputes them from the answers, so the scoring can change without a migration.
require __DIR__ . '/lib.php';
$m = $_SERVER['REQUEST_METHOD'];
if ($m === 'POST') {
  if (!rate_ok('intake', 20, 60)) fail('Too many saves from this connection. Try again later.', 429);
  $b = body(); $x = clean_intake($b);
  $health = 0; foreach (['S', 'T', 'O'] as $L) foreach (['C', 'D', 'L', 'X'] as $k) if (is_int($x['ans'][$L . $k] ?? null)) $health++;
  if ($health < 8) fail('Answer at least 8 of the 12 layer questions first.');
  $token = rid(24); $exp = utc(DAYS30);
  db()->prepare('INSERT INTO intakes (token, version, profile_json, answers_json, block_json, keep_copy, ip_hash, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
    ->execute([$token, $x['ver'], jenc($x['profile']), jenc($x['ans']), jenc($x['block']), !empty($b['keep']) ? 1 : 0, hash('sha256', $_SERVER['REMOTE_ADDR'] ?? ''), utc(), $exp]);
  out(['token' => $token, 'expiresAt' => iso($exp), 'keep' => !empty($b['keep'])]);
}
require_host();
$id = (int)($_GET['id'] ?? 0);
if ($m === 'GET') {
  cleanup_intakes();
  $rows = db()->query('SELECT i.*, c.org AS case_org FROM intakes i LEFT JOIN case_files c ON c.id = i.case_id ORDER BY i.created_at DESC LIMIT 500')->fetchAll();
  out(['intakes' => array_map('intake_out', $rows)]);
}
if ($m === 'PATCH') {
  $cid = body()['caseId'] ?? null;
  if ($cid !== null) { $st = db()->prepare("SELECT 1 FROM case_files WHERE id = ? AND status = 'open'"); $st->execute([(int)$cid]); if (!$st->fetch()) fail('Case file not found', 404); }
  // taken out of a case: the usual 30 days start again from today
  if ($cid === null) db()->prepare('UPDATE intakes SET case_id = NULL, expires_at = GREATEST(expires_at, ?) WHERE id = ?')->execute([utc(DAYS30), $id]);
  else db()->prepare('UPDATE intakes SET case_id = ? WHERE id = ?')->execute([(int)$cid, $id]);
  out(['ok' => true]);
}
if ($m === 'DELETE') { db()->prepare('DELETE FROM intakes WHERE id = ?')->execute([$id]); out(['ok' => true]); }
fail('Method not allowed', 405);
