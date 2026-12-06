<?php
// A client's private link (#r-<token>). No sign-in: the long random token is the key, and it stops working after its date.
// GET ?t=  -> {until, keep, org, intakes[], readout, publishedAt, judgement, walls[]}
// PATCH ?t= {keep}   the client changes their consent while the link works
// PATCH ?t= {email}  adds an email to a Signal Check: the link then works for 5 days from the Signal Check, and a copy is emailed
// A Signal Check's own link works until link_until (5 days with an email, 1 without); a case file's link until access_until.
require __DIR__ . '/lib.php';
if (!rate_ok('client', 120, 10)) fail('Too many requests. Try again in a few minutes.', 429);
$t = preg_replace('/[^a-z0-9]/', '', strtolower((string)($_GET['t'] ?? '')));
if (strlen($t) < 12) fail('This link was not found. It may have ended.', 404);
$st = db()->prepare('SELECT * FROM intakes WHERE token = ?'); $st->execute([$t]); $i = $st->fetch() ?: null;
$c = null;
if ($i && $i['case_id']) { $st = db()->prepare('SELECT * FROM case_files WHERE id = ?'); $st->execute([$i['case_id']]); $c = $st->fetch() ?: null; }
if (!$i) { $st = db()->prepare('SELECT * FROM case_files WHERE token = ?'); $st->execute([$t]); $c = $st->fetch() ?: null; }
if (!$i && !$c) fail('This link was not found. It may have ended.', 404);
$until = max($i ? ($i['link_until'] ?? $i['expires_at']) : '', $c['access_until'] ?? '');
if ($until === '' || $until < utc()) fail('This link has ended.', 410);
$m = $_SERVER['REQUEST_METHOD'];
if ($m === 'PATCH' && array_key_exists('email', body())) {
  if (!$i) fail('Only a Signal Check link can take an email', 400);
  $email = str((string)body()['email'], 160); if (!valid_email($email)) fail('Check your email address.');
  if (!rate_ok('addmail', 5, 60)) fail('Too many tries. Try again later.', 429);
  $five = gmdate('Y-m-d H:i:s', strtotime($i['created_at'] . ' UTC') + 5 * 86400); $newUntil = max((string)$i['link_until'], $five);
  db()->prepare('UPDATE intakes SET email = ?, link_until = ? WHERE id = ?')->execute([$email, $newUntil, $i['id']]);
  $st = db()->prepare('SELECT COUNT(*) FROM intakes WHERE email = ? AND created_at > ?'); $st->execute([$email, utc(-86400)]);
  $sent = (int)$st->fetchColumn() <= 3 ? mail_thanks($email, (string)$i['person_name'], (string)$i['code'], $t, $newUntil) : false;
  out(['ok' => true, 'linkUntil' => iso($newUntil), 'emailed' => $sent]);
}
if ($m === 'PATCH') {
  $keep = !empty(body()['keep']) ? 1 : 0;
  if ($i) db()->prepare('UPDATE intakes SET keep_copy = ? WHERE id = ?')->execute([$keep, $i['id']]);
  else db()->prepare('UPDATE case_files SET keep_copy = ? WHERE id = ?')->execute([$keep, $c['id']]);
  out(['ok' => true]);
}
if ($m !== 'GET') fail('Method not allowed', 405);
$open = $c && $c['access_until'] && $c['access_until'] >= utc();
if ($i) $list = [$i]; else { $st = db()->prepare('SELECT * FROM intakes WHERE case_id = ? ORDER BY created_at'); $st->execute([$c['id']]); $list = $st->fetchAll(); }
$walls = [];
if ($open) foreach (jdec($c['walls_json'], []) as $wid) { $w = load_canvas((string)$wid); if ($w) $walls[] = ['id' => $w['id'], 'code' => $w['code'], 'question' => $w['question']]; }
out(['until' => iso($until), 'keep' => (bool)($i ? $i['keep_copy'] : $c['keep_copy']), 'org' => $c ? $c['org'] : (jdec($i['profile_json'], [])['name'] ?? ''),
  'intakes' => array_map(fn($r) => intake_out($r, false), $list),
  'readout' => $open ? jdec($c['readout_json']) : null, 'publishedAt' => $open ? iso($c['published_at']) : null,
  'judgement' => $open && $c['readout_json'] ? jdec($c['judgement_json'], new stdClass()) : null, 'walls' => $walls]);
