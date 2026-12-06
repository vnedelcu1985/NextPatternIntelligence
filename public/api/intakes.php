<?php
// Intakes. A finished intake stays in the person's browser. It is sent here only when:
//   - they chose to contribute it to research (kept up to two years, without anything that identifies them), or
//   - they came through a case file's team Signal Check link (#team-<token>): it goes straight into that case file.
// Never with a name, an email, an organisation name or a city. No email is sent: hosts hear only about requests to talk (engagements.php).
// POST (anyone) {ver, profile, ans, block, research, team, website, t} -> {saved, research, team}
// GET (hosts) list · PATCH ?id= {caseId} (hosts) · DELETE ?id= (hosts)
// Scores are never stored: the browser recomputes them from the answers, so the scoring can change without a migration.
require __DIR__ . '/lib.php';
$m = $_SERVER['REQUEST_METHOD'];
if ($m === 'POST') {
  $b = body();
  // quiet checks for robots: a hidden field people never fill, and a Signal Check finished faster than a person could read it
  if (trim((string)($b['website'] ?? '')) !== '' || (int)($b['t'] ?? 0) < 15000) out(['saved' => true, 'research' => false, 'team' => false]);
  if (!rate_ok('intake', 12, 60)) fail('Too many intakes from this connection. Try again later.', 429);
  $x = clean_intake($b);
  $health = 0; foreach (['S', 'T', 'O'] as $L) foreach (['C', 'D', 'L', 'X'] as $k) if (isset($x['ans'][$L . $k])) $health++;
  if ($health < 12) fail('Answer every layer question first (Don’t know counts).');
  $x['profile']['name'] = ''; $x['profile']['city'] = '';   // never kept, even if sent
  $caseId = null; $team = 0;
  $tt = preg_replace('/[^a-z0-9]/', '', strtolower((string)($b['team'] ?? '')));
  if (strlen($tt) >= 12) { $st = db()->prepare("SELECT id FROM case_files WHERE team_token = ? AND status = 'open'"); $st->execute([$tt]); $r = $st->fetch(); if ($r) { $caseId = (int)$r['id']; $team = 1; } }
  $research = !empty($b['research']) ? 1 : 0;
  if (!$team && !$research) out(['saved' => false, 'research' => false, 'team' => false]);
  db()->prepare('INSERT INTO intakes (token, code, case_id, team, research, version, profile_json, answers_json, block_json, person_name, email, keep_copy, ip_hash, created_at, expires_at, link_until) VALUES (NULL, NULL, ?, ?, ?, ?, ?, ?, ?, \'\', \'\', ?, \'\', ?, ?, NULL)')
    ->execute([$caseId, $team, $research, $x['ver'], jenc($x['profile']), jenc($x['ans']), jenc($x['block']), $research, utc(), utc(($research ? 730 : 30) * 86400)]);
  out(['saved' => true, 'research' => (bool)$research, 'team' => (bool)$team]);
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
