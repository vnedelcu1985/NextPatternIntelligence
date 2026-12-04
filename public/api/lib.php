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
function canvas_defaults(): array { return ['open' => true, 'visibility' => 'private', 'mode' => 'free', 'showTakeaways' => false,
  'layout' => new stdClass(), 'hidden' => [], 'themes' => null, 'summary' => null]; }

function load_canvas(string $id): ?array {
  $st = db()->prepare('SELECT id, question, label, settings_json, created_at FROM postit_canvases WHERE id = ?');
  $st->execute([$id]); $r = $st->fetch();
  if (!$r) return null;
  $s = json_decode($r['settings_json'], true) ?: [];
  return array_merge(canvas_defaults(), $s, ['id' => $r['id'], 'question' => $r['question'], 'label' => $r['label'], 'createdAt' => $r['created_at']]);
}
function save_settings(string $id, array $c): void {
  $s = array_intersect_key($c, canvas_defaults());
  db()->prepare('UPDATE postit_canvases SET settings_json = ? WHERE id = ?')->execute([json_encode($s), $id]);
}
