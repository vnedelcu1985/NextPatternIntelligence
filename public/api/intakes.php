<?php
// Intakes: one person's answers. Every finished intake is saved, with a code (NPI-I-12345) and a private link.
// POST (anyone) {ver, profile, ans, block, person:{name,email}, keep, team, website, t}
//   -> {token, code, linkUntil, expiresAt, keep, hasEmail, emailed}
//   The link works for 5 days with an email, 1 day without. The answers are kept for 30 days (or while in an open case file).
//   With an email, the person gets a thank-you email; the hosts get an email for every finished intake (config 'notify').
//   A team intake link (#team-<token>) puts the intake straight into that case file.
// GET (hosts) list · PATCH ?id= {caseId} (hosts) · DELETE ?id= (hosts)
// Scores are never stored: the browser recomputes them from the answers, so the scoring can change without a migration.
require __DIR__ . '/lib.php';
$m = $_SERVER['REQUEST_METHOD'];
if ($m === 'POST') {
  $b = body();
  // quiet checks for robots: a hidden field people never fill, and an intake finished faster than a person could read it
  if (trim((string)($b['website'] ?? '')) !== '' || (int)($b['t'] ?? 0) < 15000) out(['token' => rid(24), 'code' => 'NPI-I-00000', 'linkUntil' => iso(utc(86400)), 'expiresAt' => iso(utc(DAYS30)), 'keep' => false, 'hasEmail' => false, 'emailed' => false]);
  if (!rate_ok('intake', 12, 60)) fail('Too many intakes from this connection. Try again later.', 429);
  $x = clean_intake($b);
  $health = 0; foreach (['S', 'T', 'O'] as $L) foreach (['C', 'D', 'L', 'X'] as $k) if (isset($x['ans'][$L . $k])) $health++;
  if ($health < 12) fail('Answer every layer question first (Don’t know counts).');
  $P = is_array($b['person'] ?? null) ? $b['person'] : [];
  $name = str(preg_replace('/[\r\n\t]+/', ' ', strip_tags((string)($P['name'] ?? ''))), 80);
  $email = str((string)($P['email'] ?? ''), 160); if (!valid_email($email)) $email = '';
  // we email any one address at most three times a day, so the intake can't be used to send our email to strangers
  $mailOk = true;
  if ($email !== '') { $st = db()->prepare('SELECT COUNT(*) FROM intakes WHERE email = ? AND created_at > ?'); $st->execute([$email, utc(-86400)]); $mailOk = (int)$st->fetchColumn() < 3; }
  $caseId = null; $team = 0;
  $tt = preg_replace('/[^a-z0-9]/', '', strtolower((string)($b['team'] ?? '')));
  if (strlen($tt) >= 12) { $st = db()->prepare("SELECT id FROM case_files WHERE team_token = ? AND status = 'open'"); $st->execute([$tt]); $r = $st->fetch(); if ($r) { $caseId = (int)$r['id']; $team = 1; } }
  $token = rid(24); $code = new_intake_code(); $exp = utc(DAYS30); $until = utc(($email !== '' ? 5 : 1) * 86400);
  db()->prepare('INSERT INTO intakes (token, code, case_id, team, version, profile_json, answers_json, block_json, person_name, email, keep_copy, ip_hash, created_at, expires_at, link_until) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    ->execute([$token, $code, $caseId, $team, $x['ver'], jenc($x['profile']), jenc($x['ans']), jenc($x['block']), $name, $email, !empty($b['keep']) ? 1 : 0, hash('sha256', $_SERVER['REMOTE_ADDR'] ?? ''), utc(), $exp, $until]);
  $emailed = $email !== '' && $mailOk ? mail_thanks($email, $name, $code, $token, $until) : false;
  // tell the hosts
  $notify = $CFG['notify'] ?? [$CFG['contact_to'] ?? 'hello@nextpatternintelligence.com'];
  $pr = $x['profile']; $lines = array_filter([
    "Intake code: $code" . ($team ? ' (team intake)' : ''),
    'Name: ' . ($name !== '' ? $name : 'not given'), 'Email: ' . ($email !== '' ? $email : 'not given'),
    'Organisation: ' . ($pr['name'] !== '' ? $pr['name'] : 'not given'),
    'Type, size and sector: ' . implode(', ', array_filter([['business' => 'Business', 'public' => 'Public sector', 'nonprofit' => 'Non-profit'][$pr['type']] ?? '', $pr['size'] ? $pr['size'] . ' people' : '', $pr['sector']])),
    'Where: ' . implode(', ', array_filter([$pr['city'], $pr['region']])), 'Role: ' . $pr['role'],
    'Version: ' . ($x['ver'] === 'full' ? 'Full' : 'Quick'),
    'Indicative headline: ' . str((string)($b['headline'] ?? ''), 200)]);
  send_mail((array)$notify, "New intake in Next Pattern Studio: $code" . ($pr['name'] !== '' ? ' · ' . $pr['name'] : ''),
    "A new intake has been completed.\n\n" . implode("\n", $lines) . "\n\nOpen it in Next Pattern Studio: " . site_url() . "#studio\n");
  out(['token' => $token, 'code' => $code, 'linkUntil' => iso($until), 'expiresAt' => iso($exp), 'keep' => !empty($b['keep']), 'hasEmail' => $email !== '', 'emailed' => $emailed]);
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
