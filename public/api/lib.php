<?php
// Shared helpers for the Post-it Intel API.
declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: same-origin');

$CFG = require __DIR__ . '/config.php';
session_name('npi_studio');
session_set_cookie_params(['httponly' => true, 'secure' => !empty($_SERVER['HTTPS']), 'samesite' => 'Lax', 'path' => '/']);
session_start();

function db(): PDO {
  static $pdo = null; global $CFG;
  if (!$pdo) {
    $pdo = new PDO($CFG['db']['dsn'], $CFG['db']['user'], $CFG['db']['pass'], [
      PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC, PDO::ATTR_EMULATE_PREPARES => false]);
  }
  return $pdo;
}
function out($data, int $code = 200): void { http_response_code($code); echo json_encode($data, JSON_UNESCAPED_UNICODE); exit; }
function fail(string $msg, int $code = 400): void { out(['error' => $msg], $code); }
function body(): array { $j = json_decode(file_get_contents('php://input') ?: '[]', true); return is_array($j) ? $j : []; }
function host(): ?array { return $_SESSION['npi_user'] ?? null; }
function is_host(): bool { return host() !== null; }
function require_host(): void { if (!is_host()) fail('Host sign-in required', 401); }
function str($s, int $max): string { return mb_substr(trim((string)$s), 0, $max); }
function rid(int $len = 20): string { $a = 'abcdefghijkmnpqrstuvwxyz23456789'; $s = ''; for ($i = 0; $i < $len; $i++) $s .= $a[random_int(0, strlen($a) - 1)]; return $s; }

// Canvas settings the hosts may change, with their defaults.
function canvas_defaults(): array { return ['template' => 'blank', 'step' => 0, 'expiresAt' => null, 'open' => true, 'visibility' => 'private', 'moderate' => null, 'allowMove' => true, 'mode' => 'free', 'showTakeaways' => false,
  'layout' => new stdClass(), 'hidden' => [], 'themes' => null, 'summary' => null]; }

// Notes wait for a host on a checked wall. Not set: public walls are checked, private ones are not.
function moderated(array $c): bool { return isset($c['moderate']) && $c['moderate'] !== null ? (bool)$c['moderate'] : ($c['visibility'] ?? 'private') === 'public'; }
function load_canvas(string $id): ?array {
  $st = db()->prepare('SELECT id, code, question, label, settings_json, created_at FROM postit_canvases WHERE id = ?');
  $st->execute([$id]); $r = $st->fetch();
  if (!$r) return null;
  $s = json_decode($r['settings_json'], true) ?: [];
  return array_merge(canvas_defaults(), $s, ['id' => $r['id'], 'code' => $r['code'], 'question' => $r['question'], 'label' => $r['label'], 'createdAt' => $r['created_at']]);
}
function save_settings(string $id, array $c): void {
  $s = array_intersect_key($c, canvas_defaults());
  db()->prepare('UPDATE postit_canvases SET settings_json = ? WHERE id = ?')->execute([json_encode($s), $id]);
}
function new_code(): string {
  for ($i = 0; $i < 50; $i++) { $c = 'NPI-' . random_int(1000, 9999); $st = db()->prepare('SELECT 1 FROM postit_canvases WHERE code = ?'); $st->execute([$c]); if (!$st->fetch()) return $c; }
  return 'NPI-' . random_int(10000, 99999);
}
function norm_code(string $s): string { $d = preg_replace('/[^A-Z0-9]/', '', strtoupper($s)); $d = preg_replace('/^NPI/', '', $d); return $d === '' ? '' : 'NPI-' . $d; }
function zone_key($z): ?string { $z = (string)($z ?? ''); return preg_match('/^[A-Za-z0-9_-]{1,24}$/', $z) ? $z : null; }
// walls end after 30 days unless the host chose "no expiry" (expiresAt = null)
function wall_ended(array $c): bool { return !empty($c['expiresAt']) && strtotime($c['expiresAt']) < time(); }

/* ---------- intake and case files (added 2026-12-05) ---------- */
// All times are stored in UTC.
function utc(int $plus = 0): string { return gmdate('Y-m-d H:i:s', time() + $plus); }
function iso(?string $dt): ?string { return $dt ? str_replace(' ', 'T', $dt) . 'Z' : null; }
function jdec(?string $s, $default = null) { if ($s === null || $s === '') return $default; $v = json_decode($s, true); return $v === null ? $default : $v; }
function jenc($v): string { return json_encode($v, JSON_UNESCAPED_UNICODE); }
const DAYS30 = 30 * 86400;
const CAUSES = ['people' => 'People and skills', 'capacity' => 'Capacity', 'process' => 'Process and handoffs', 'systems' => 'Systems and data', 'rules' => 'Rules and approvals', 'money' => 'Money', 'direction' => 'Unclear direction'];
const WHERE = ['S' => 'Strategic', 'T' => 'Tactical', 'O' => 'Operational', 'V' => 'Value', 'W' => 'Whole organisation'];
const KINDS = ['interview' => 'Interview', 'observation' => 'Observation', 'pain' => 'Where it hurts', 'working' => 'What’s working', 'data' => 'Data', 'other' => 'Other'];
const ZONE_NAMES = ['flow' => 'Sustainable Flow', 'stuck' => 'Stuck', 'breaking' => 'Breaking Point', 'incubating' => 'Incubating'];

// Simple rate limit: at most $max events per $mins minutes for this IP and bucket.
function rate_ok(string $bucket, int $max, int $mins): bool {
  $ip = hash('sha256', ($_SERVER['REMOTE_ADDR'] ?? '') . '|' . $bucket);
  $st = db()->prepare('SELECT COUNT(*) FROM rate_events WHERE ip_hash = ? AND created_at > ?');
  $st->execute([$ip, utc(-60 * $mins)]);
  if ((int)$st->fetchColumn() >= $max) return false;
  db()->prepare('INSERT INTO rate_events (ip_hash, created_at) VALUES (?, ?)')->execute([$ip, utc()]);
  return true;
}

// Intake answers: only known keys and values are kept. Mirrors cleanIntake() in assets/cases.js.
function clean_intake(array $b): array {
  $P = is_array($b['profile'] ?? null) ? $b['profile'] : [];
  $okDir = ['fell', 'same', 'grew', 'shrank', 'held', 'over', 'on', 'under', 'rose', 'dk'];
  $ans = [];
  foreach ((array)($b['ans'] ?? []) as $k => $v) {
    if (!preg_match('/^[A-Za-z0-9]{1,4}$/', (string)$k)) continue;
    if (is_int($v) && $v >= 1 && $v <= 5) $ans[$k] = $v; elseif (is_string($v) && in_array($v, $okDir, true)) $ans[$k] = $v;
    if (count($ans) > 60) break;
  }
  $block = [];
  foreach ((array)($b['block'] ?? []) as $k => $l) if (in_array($k, ['S', 'T', 'O', 'V'], true) && is_array($l)) $block[$k] = array_values(array_slice(array_filter($l, fn($c) => is_string($c) && isset(CAUSES[$c])), 0, 2));
  return ['ver' => ($b['ver'] ?? '') === 'full' ? 'full' : 'quick', 'ans' => $ans, 'block' => $block ?: new stdClass(),
    'profile' => ['name' => str($P['name'] ?? '', 120), 'type' => in_array($P['type'] ?? '', ['business', 'public', 'nonprofit'], true) ? $P['type'] : 'business',
      'sector' => str($P['sector'] ?? '', 60), 'size' => str($P['size'] ?? '', 30), 'city' => str($P['city'] ?? '', 60), 'region' => str($P['region'] ?? '', 80), 'role' => str($P['role'] ?? '', 40)]];
}
function intake_out(array $r, bool $host = true): array {
  $o = ['ver' => $r['version'], 'profile' => jdec($r['profile_json'], []), 'ans' => jdec($r['answers_json'], new stdClass()), 'block' => jdec($r['block_json'], new stdClass()), 'createdAt' => iso($r['created_at'])];
  if ($host) $o += ['id' => (string)$r['id'], 'token' => $r['token'], 'keep' => (bool)$r['keep_copy'], 'anon' => (bool)$r['anonymised'], 'expiresAt' => iso($r['expires_at']),
    'caseId' => $r['case_id'] !== null ? (string)$r['case_id'] : null, 'caseOrg' => $r['case_org'] ?? ''];
  return $o;
}
function case_out(array $c): array {
  return ['id' => (string)$c['id'], 'token' => $c['token'], 'org' => $c['org'], 'profile' => jdec($c['profile_json'], []), 'status' => $c['status'], 'keep' => (bool)$c['keep_copy'],
    'judgement' => jdec($c['judgement_json'], new stdClass()), 'walls' => jdec($c['walls_json'], []), 'draft' => jdec($c['draft_json']), 'readout' => jdec($c['readout_json']),
    'publishedAt' => iso($c['published_at']), 'accessUntil' => iso($c['access_until']), 'createdAt' => iso($c['created_at'])];
}
function clean_profile($P): array { $P = is_array($P) ? $P : [];
  return ['type' => in_array($P['type'] ?? '', ['business', 'public', 'nonprofit'], true) ? $P['type'] : 'business', 'sector' => str($P['sector'] ?? '', 60), 'size' => str($P['size'] ?? '', 30), 'city' => str($P['city'] ?? '', 60), 'region' => str($P['region'] ?? '', 80)]; }
// A readout (draft or published): text only, in a fixed shape. Mirrors cleanDraft() in assets/cases.js.
function clean_readout($d, ?array $noteIds = null): ?array {
  if (!is_array($d)) return null;
  $list = fn($x, $k, $m = 300) => array_values(array_filter(array_map(fn($v) => mb_substr(trim((string)$v), 0, $m), array_slice(is_array($x) ? $x : [], 0, $k)), 'strlen'));
  $layers = [];
  foreach (['S', 'T', 'O', 'V'] as $k) { $L = is_array($d['layers'][$k] ?? null) ? $d['layers'][$k] : [];
    $ev = array_values(array_map('strval', array_slice(is_array($L['evidence'] ?? null) ? $L['evidence'] : [], 0, 8)));
    if ($noteIds !== null) $ev = array_values(array_filter($ev, fn($i) => isset($noteIds[$i])));
    $layers[$k] = ['read' => mb_substr(trim((string)($L['read'] ?? '')), 0, 600), 'evidence' => $ev, 'confidence' => in_array($L['confidence'] ?? '', ['low', 'medium', 'high'], true) ? $L['confidence'] : 'low']; }
  return ['summary' => mb_substr(trim((string)($d['summary'] ?? '')), 0, 1200), 'layers' => $layers, 'working' => $list($d['working'] ?? [], 8), 'pains' => $list($d['pains'] ?? [], 8),
    'gaps' => $list($d['gaps'] ?? [], 8), 'focus' => $list($d['focus'] ?? [], 8), 'questions' => $list($d['questions'] ?? [], 8),
    'at' => is_string($d['at'] ?? null) ? mb_substr($d['at'], 0, 30) : gmdate('c'), 'by' => ($d['by'] ?? '') === 'ai' ? 'ai' : 'host', 'edited' => !empty($d['edited'])];
}
// Intakes outside a case file: after 30 days, anonymise (if the person agreed) or delete. Also runs from cleanup.php.
function cleanup_intakes(): void {
  $now = utc();
  db()->prepare("UPDATE intakes SET profile_json = JSON_SET(profile_json, '$.name', '', '$.city', ''), token = NULL, anonymised = 1 WHERE case_id IS NULL AND keep_copy = 1 AND anonymised = 0 AND expires_at < ?")->execute([$now]);
  db()->prepare('DELETE FROM intakes WHERE case_id IS NULL AND keep_copy = 0 AND expires_at < ?')->execute([$now]);
  db()->prepare('DELETE FROM rate_events WHERE created_at < ?')->execute([utc(-86400)]);
}
// Gemini, JSON in and out. The key stays on the server.
function gemini_json(string $input) {
  global $CFG;
  if (empty($CFG['gemini_api_key'])) fail('AI is not configured on the server', 503);
  $ch = curl_init(($CFG['gemini_base'] ?? 'https://generativelanguage.googleapis.com/v1beta') . '/models/' . rawurlencode($CFG['gemini_model']) . ':generateContent');
  curl_setopt_array($ch, [CURLOPT_POST => true, CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 120,
    CURLOPT_HTTPHEADER => ['Content-Type: application/json', 'x-goog-api-key: ' . $CFG['gemini_api_key']],
    CURLOPT_POSTFIELDS => json_encode(['contents' => [['role' => 'user', 'parts' => [['text' => $input]]]], 'generationConfig' => ['responseMimeType' => 'application/json', 'temperature' => 0.3]])]);
  $res = curl_exec($ch); $code = curl_getinfo($ch, CURLINFO_HTTP_CODE); curl_close($ch);
  if ($res === false || $code >= 300) fail('The AI service did not answer. Try again.', 502);
  $raw = json_decode(json_decode($res, true)['candidates'][0]['content']['parts'][0]['text'] ?? '', true);
  if (!is_array($raw)) fail('The AI returned an unreadable answer. Try again.', 502);
  return $raw;
}
