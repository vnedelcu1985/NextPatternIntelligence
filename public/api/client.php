<?php
// A client's private link (#r-<token>). No sign-in: the long random token is the key, and it stops working after its date.
// GET ?t=  -> {until, keep, org, intakes[], readout, publishedAt, judgement, walls[]}
// PATCH ?t= {keep}  the client changes their consent while the link works
require __DIR__ . '/lib.php';
if (!rate_ok('client', 120, 10)) fail('Too many requests. Try again in a few minutes.', 429);
$t = preg_replace('/[^a-z0-9]/', '', strtolower((string)($_GET['t'] ?? '')));
if (strlen($t) < 12) fail('This link was not found. It may have ended.', 404);
$st = db()->prepare('SELECT * FROM intakes WHERE token = ?'); $st->execute([$t]); $i = $st->fetch() ?: null;
$c = null;
if ($i && $i['case_id']) { $st = db()->prepare('SELECT * FROM case_files WHERE id = ?'); $st->execute([$i['case_id']]); $c = $st->fetch() ?: null; }
if (!$i) { $st = db()->prepare('SELECT * FROM case_files WHERE token = ?'); $st->execute([$t]); $c = $st->fetch() ?: null; }
if (!$i && !$c) fail('This link was not found. It may have ended.', 404);
$until = max($i['expires_at'] ?? '', $c['access_until'] ?? '');
if ($until === '' || $until < utc()) fail('This link has ended.', 410);
$m = $_SERVER['REQUEST_METHOD'];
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
