<?php
// Case files (hosts only): one per organisation. Notes are in case_notes.php, the AI draft in case_ai.php.
// GET list · GET ?hosts=1 {hosts, me} · GET ?id= {case, notes, intakes} · POST {org, profile, intakeId?} · DELETE ?id=
// PATCH ?id= {org?, profile?, judgement?, walls?, draft?, keep?, owner?}  or  {action: publish|unpublish|extend|end|anonymise|delete|team|teamoff}
// Owner: who leads the case. Both hosts keep the same access to every case file; ownership is a label, not a lock.
// Team intake link (#team-<token>): every Signal Check made with it lands in this case file.
require __DIR__ . '/lib.php';
require_host();
$m = $_SERVER['REQUEST_METHOD']; $id = (int)($_GET['id'] ?? 0);
function get_case(int $id): array { $st = db()->prepare('SELECT * FROM case_files WHERE id = ?'); $st->execute([$id]); $c = $st->fetch(); if (!$c) fail('Case file not found', 404); return $c; }
function delete_case(int $id): void { db()->prepare('DELETE FROM case_files WHERE id = ?')->execute([$id]); } // intakes, notes and AI runs go with it

if ($m === 'GET' && isset($_GET['hosts'])) {
  $rows = db()->query('SELECT id, name FROM studio_users WHERE is_active = 1 ORDER BY name')->fetchAll();
  out(['hosts' => array_map(fn($r) => ['id' => (string)$r['id'], 'name' => $r['name']], $rows), 'me' => (string)host()['id']]);
}
if ($m === 'GET' && !$id) {
  $rows = db()->query('SELECT c.*, (SELECT COUNT(*) FROM intakes i WHERE i.case_id = c.id) AS n_intakes, (SELECT COUNT(*) FROM case_notes n WHERE n.case_id = c.id) AS n_notes FROM case_files c ORDER BY c.created_at DESC LIMIT 500')->fetchAll();
  out(['cases' => array_map(fn($c) => case_out($c) + ['intakes' => (int)$c['n_intakes'], 'notes' => (int)$c['n_notes']], $rows)]);
}
if ($m === 'GET') {
  $c = get_case($id);
  $st = db()->prepare('SELECT * FROM case_notes WHERE case_id = ? ORDER BY created_at, id'); $st->execute([$id]);
  $notes = array_map(fn($n) => ['id' => (string)$n['id'], 'kind' => $n['kind'], 'layer' => $n['layer'], 'cause' => $n['cause'], 'source' => $n['source'], 'text' => $n['text'], 'at' => iso($n['created_at']), 'by' => $n['author']], $st->fetchAll());
  $st = db()->prepare('SELECT i.*, NULL AS case_org FROM intakes i WHERE case_id = ? ORDER BY created_at'); $st->execute([$id]);
  out(['case' => case_out($c), 'notes' => $notes, 'intakes' => array_map('intake_out', $st->fetchAll())]);
}
if ($m === 'POST') {
  $b = body();
  db()->prepare("INSERT INTO case_files (token, org, profile_json, status, judgement_json, walls_json, created_by, owner_id, created_at) VALUES (?, ?, ?, 'open', '{}', '[]', ?, ?, ?)")
    ->execute([rid(24), str($b['org'] ?? '', 120), jenc(clean_profile($b['profile'] ?? [])), host()['id'], host()['id'], utc()]);
  $new = (int)db()->lastInsertId();
  if (!empty($b['intakeId'])) db()->prepare('UPDATE intakes SET case_id = ? WHERE id = ? AND case_id IS NULL')->execute([$new, (int)$b['intakeId']]);
  out(['id' => (string)$new]);
}
if ($m === 'DELETE') { get_case($id); delete_case($id); out(['ok' => true]); }
if ($m !== 'PATCH') fail('Method not allowed', 405);

$c = get_case($id); $b = body(); $a = $b['action'] ?? null;
if ($c['status'] === 'closed' && $a !== 'delete') fail('This case is closed', 409);
if ($a) {
  if ($a === 'publish') {
    if (!$c['draft_json']) fail('Write the readout first');
    $until = max((string)$c['access_until'], utc(DAYS30));
    db()->prepare('UPDATE case_files SET readout_json = draft_json, published_at = ?, access_until = ? WHERE id = ?')->execute([utc(), $until, $id]);
  } elseif ($a === 'unpublish') db()->prepare('UPDATE case_files SET readout_json = NULL, published_at = NULL WHERE id = ?')->execute([$id]);
  elseif ($a === 'extend') db()->prepare('UPDATE case_files SET access_until = ? WHERE id = ?')->execute([gmdate('Y-m-d H:i:s', max(time(), $c['access_until'] ? strtotime($c['access_until'] . ' UTC') : 0) + DAYS30), $id]);
  elseif ($a === 'end') { // ends every link for this case, including the links people got when they saved their Signal Check
    db()->prepare('UPDATE case_files SET access_until = ? WHERE id = ?')->execute([utc(-1), $id]);
    db()->prepare('UPDATE intakes SET expires_at = LEAST(expires_at, ?) WHERE case_id = ?')->execute([utc(-1), $id]); }
  elseif ($a === 'anonymise') {
    if (!$c['keep_copy']) fail('Only with the client’s agreement', 409);
    $P = jdec($c['profile_json'], []); $P['city'] = '';
    db()->prepare("UPDATE case_files SET org = '', profile_json = ?, token = NULL, team_token = NULL, access_until = NULL, status = 'closed' WHERE id = ?")->execute([jenc($P), $id]);
    db()->prepare("UPDATE intakes SET profile_json = JSON_SET(profile_json, '$.name', '', '$.city', ''), person_name = '', email = '', token = NULL, anonymised = 1 WHERE case_id = ?")->execute([$id]);
  } elseif ($a === 'delete') delete_case($id);
  elseif ($a === 'team') { if (!$c['team_token']) db()->prepare('UPDATE case_files SET team_token = ? WHERE id = ?')->execute([rid(24), $id]); }
  elseif ($a === 'teamoff') db()->prepare('UPDATE case_files SET team_token = NULL WHERE id = ?')->execute([$id]);
  else fail('Unknown action');
  out(['ok' => true]);
}
$set = []; $val = [];
if (array_key_exists('org', $b)) { $set[] = 'org = ?'; $val[] = str($b['org'], 120); }
if (array_key_exists('profile', $b)) { $set[] = 'profile_json = ?'; $val[] = jenc(clean_profile($b['profile'])); }
if (array_key_exists('keep', $b)) { $set[] = 'keep_copy = ?'; $val[] = !empty($b['keep']) ? 1 : 0; }
if (array_key_exists('work', $b)) { $set[] = 'work_json = ?'; $val[] = jenc(clean_work($b['work'])); }
if (array_key_exists('owner', $b)) { $o = (int)$b['owner']; $st = db()->prepare('SELECT 1 FROM studio_users WHERE id = ? AND is_active = 1'); $st->execute([$o]);
  if (!$st->fetch()) fail('That host was not found'); $set[] = 'owner_id = ?'; $val[] = $o; }
if (array_key_exists('judgement', $b)) { $j = [];
  foreach ((array)$b['judgement'] as $k => $v) if (in_array($k, ['S', 'T', 'O', 'V', 'R'], true) && is_int($v) && $v >= 1 && $v <= 4) $j[$k] = $v;
  $set[] = 'judgement_json = ?'; $val[] = jenc($j ?: new stdClass()); }
if (array_key_exists('walls', $b)) { $w = [];
  foreach (array_slice((array)$b['walls'], 0, 50) as $x) { $x = str($x, 24); if ($x !== '' && load_canvas($x)) $w[] = $x; }
  $set[] = 'walls_json = ?'; $val[] = jenc(array_values(array_unique($w))); }
if (array_key_exists('draft', $b)) { $set[] = 'draft_json = ?'; $val[] = $b['draft'] === null ? null : jenc(clean_readout($b['draft'])); }
if (!$set) fail('Nothing to change');
$val[] = $id;
db()->prepare('UPDATE case_files SET ' . implode(', ', $set) . ' WHERE id = ?')->execute($val);
out(['ok' => true]);
