<?php
// Engagements: someone asked to talk. The only thing that emails the hosts.
// POST (anyone) {kind, source, name, email, org, message, intake?, canvas?, website, t}   from the results, a canvas page (or contact.php)
// GET (hosts) list · GET ?id= one · PATCH ?id= {status?, prep?} · PATCH ?id= {action:'convert'} -> {caseId} · DELETE ?id=
// Statuses: new, conversation, converted, closed. Closed engagements are deleted six months later (cleanup_intakes()).
require_once __DIR__ . '/lib.php';
$m = $_SERVER['REQUEST_METHOD'];
// a request: who to reply to, what they asked, and only what they chose to send with it
function clean_request(array $b): array {
  $name = str(preg_replace('/[\r\n\t]+/', ' ', strip_tags((string)($b['name'] ?? ''))), 80);
  $email = str((string)($b['email'] ?? ''), 160);
  $intake = null;
  if (is_array($b['intake'] ?? null)) { $x = clean_intake($b['intake']); $x['profile']['name'] = ''; $x['profile']['city'] = ''; if ($x['ans']) $intake = $x; }
  $canvas = null;
  if (is_array($b['canvas'] ?? null)) { $notes = [];
    foreach (array_slice(is_array($b['canvas']['notes'] ?? null) ? $b['canvas']['notes'] : [], 0, 120) as $n) if (is_array($n) && trim((string)($n['t'] ?? '')) !== '') $notes[] = ['t' => str($n['t'], 280), 'z' => str($n['z'] ?? '', 40)];
    $canvas = ['name' => str($b['canvas']['name'] ?? '', 80), 'template' => str($b['canvas']['template'] ?? '', 24), 'notes' => $notes]; }
  return ['kind' => isset(REQ_KINDS[$b['kind'] ?? '']) ? $b['kind'] : 'other', 'source' => in_array($b['source'] ?? '', ['intake', 'canvas', 'talk'], true) ? $b['source'] : 'talk',
    'name' => $name, 'email' => $email, 'org' => str($b['org'] ?? '', 120), 'message' => mb_substr(trim(str_replace("\r", '', (string)($b['message'] ?? ''))), 0, 2000), 'intake' => $intake, 'canvas' => $canvas];
}
// create one (also used by contact.php); returns the new id
function create_engagement(array $x, bool $notify = true): int {
  global $CFG;
  db()->prepare('INSERT INTO engagements (status, kind, source, name, email, org, message, intake_json, canvas_json, prep, created_at, updated_at) VALUES (\'new\', ?, ?, ?, ?, ?, ?, ?, ?, \'\', ?, ?)')
    ->execute([$x['kind'], $x['source'], $x['name'], $x['email'], $x['org'], $x['message'], $x['intake'] ? jenc($x['intake']) : null, $x['canvas'] ? jenc($x['canvas']) : null, utc(), utc()]);
  $id = (int)db()->lastInsertId();
  if ($notify) {
    $from = ['intake' => 'their Signal Check results', 'canvas' => 'a canvas page' . ($x['canvas'] && $x['canvas']['name'] !== '' ? ' (' . $x['canvas']['name'] . ')' : ''), 'talk' => 'Let’s talk'][$x['source']];
    send_mail((array)($CFG['notify'] ?? [$CFG['contact_to'] ?? 'hello@nextpatternintelligence.com']), 'New request in Next Pattern Studio: ' . $x['name'] . ($x['org'] !== '' ? ' · ' . $x['org'] : ''),
      "Someone asked to talk.\n\nThey asked for: " . REQ_KINDS[$x['kind']] . "\nFrom: $from\nName: {$x['name']}\nEmail: {$x['email']}\nOrganisation: " . ($x['org'] !== '' ? $x['org'] : 'not given')
      . ($x['intake'] ? "\nTheir intake answers are attached." : '') . ($x['canvas'] && $x['canvas']['notes'] ? "\nTheir canvas notes are attached (" . count($x['canvas']['notes']) . ')' : '')
      . ($x['message'] !== '' ? "\n\nTheir message:\n{$x['message']}" : '') . "\n\nOpen it in Next Pattern Studio → Engagements: " . site_url() . "#studio\n", $x['email']);
  }
  return $id;
}
if (basename($_SERVER['SCRIPT_FILENAME'] ?? '') !== 'engagements.php') return;   // included by contact.php: functions only
if ($m === 'POST') {
  $b = body();
  if (trim((string)($b['website'] ?? '')) !== '' || (int)($b['t'] ?? 0) < 3000) out(['ok' => true]);
  if (!rate_ok('request', 5, 60)) fail('Too many requests from this connection. Try again later, or write to hello@nextpatternintelligence.com.', 429);
  $x = clean_request($b);
  if ($x['name'] === '') fail('Add your name.');
  if (!valid_email($x['email'])) fail('Check your email address.');
  create_engagement($x);
  out(['ok' => true]);
}
require_host();
$id = (int)($_GET['id'] ?? 0);
if ($m === 'GET' && !$id) { cleanup_intakes(); out(['engagements' => array_map('engagement_out', db()->query('SELECT * FROM engagements ORDER BY created_at DESC LIMIT 500')->fetchAll())]); }
$st = db()->prepare('SELECT * FROM engagements WHERE id = ?'); $st->execute([$id]); $e = $st->fetch(); if (!$e) fail('Not found', 404);
if ($m === 'GET') out(['engagement' => engagement_out($e, true)]);
if ($m === 'PATCH') {
  $b = body();
  if (($b['action'] ?? '') === 'convert') {
    if ($e['case_id']) out(['caseId' => (string)$e['case_id']]);
    $in = jdec($e['intake_json'], null); $P = is_array($in) ? ($in['profile'] ?? []) : [];
    db()->prepare("INSERT INTO case_files (token, org, profile_json, status, judgement_json, walls_json, work_json, created_by, owner_id, engagement_id, created_at) VALUES (?, ?, ?, 'open', '{}', '[]', ?, ?, ?, ?, ?)")
      ->execute([rid(24), $e['org'], jenc(clean_profile($P)), jenc(clean_work(['first' => $e['prep']])), host()['id'], host()['id'], $id, utc()]);
    $cid = (int)db()->lastInsertId();
    if (is_array($in)) { $x = clean_intake($in);
      db()->prepare("INSERT INTO intakes (token, code, case_id, team, research, version, profile_json, answers_json, block_json, person_name, email, keep_copy, ip_hash, created_at, expires_at) VALUES (NULL, NULL, ?, 0, 0, ?, ?, ?, ?, '', '', 0, '', ?, ?)")
        ->execute([$cid, $x['ver'], jenc($x['profile']), jenc($x['ans']), jenc($x['block']), $e['created_at'], utc(DAYS30)]); }
    db()->prepare("UPDATE engagements SET case_id = ?, status = 'converted', updated_at = ? WHERE id = ?")->execute([$cid, utc(), $id]);
    out(['caseId' => (string)$cid]);
  }
  $set = ['updated_at = ?']; $val = [utc()];
  if (isset($b['status']) && in_array($b['status'], ['new', 'conversation', 'closed'], true) && $e['status'] !== 'converted') { $set[] = 'status = ?'; $val[] = $b['status']; $set[] = 'closed_at = ?'; $val[] = $b['status'] === 'closed' ? utc() : null; }
  if (array_key_exists('prep', $b)) { $set[] = 'prep = ?'; $val[] = mb_substr((string)$b['prep'], 0, 3000); }
  $val[] = $id; db()->prepare('UPDATE engagements SET ' . implode(', ', $set) . ' WHERE id = ?')->execute($val);
  out(['ok' => true]);
}
if ($m === 'DELETE') { db()->prepare('DELETE FROM engagements WHERE id = ?')->execute([$id]); out(['ok' => true]); }
fail('Method not allowed', 405);
