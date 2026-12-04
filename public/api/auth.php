<?php
// GET: who is signed in.  POST {email (username or email),password}: sign in.  DELETE: sign out.
require __DIR__ . '/lib.php';
$m = $_SERVER['REQUEST_METHOD'];
if ($m === 'GET') { $h = host(); out(['host' => (bool)$h, 'name' => $h['name'] ?? '']); }
if ($m === 'POST') {
  $ip = hash('sha256', $_SERVER['REMOTE_ADDR'] ?? '');
  $st = db()->prepare('SELECT COUNT(*) FROM studio_login_attempts WHERE ip_hash = ? AND created_at > (NOW() - INTERVAL 15 MINUTE)');
  $st->execute([$ip]); if ((int)$st->fetchColumn() >= (int)$CFG['login_attempts']) fail('Too many attempts. Wait 15 minutes and try again.', 429);
  $b = body(); $login = mb_strtolower(str($b['email'] ?? ($b['username'] ?? ''), 190)); $pw = (string)($b['password'] ?? '');
  $st = db()->prepare('SELECT id, name, password_hash FROM studio_users WHERE (username = ? OR email = ?) AND is_active = 1');
  $st->execute([$login, $login]); $u = $st->fetch();
  usleep(300000);
  if (!$u || !password_verify($pw, $u['password_hash'])) {
    db()->prepare('INSERT INTO studio_login_attempts (ip_hash) VALUES (?)')->execute([$ip]);
    fail('Username or password is not right', 401);
  }
  if (password_needs_rehash($u['password_hash'], PASSWORD_DEFAULT)) db()->prepare('UPDATE studio_users SET password_hash = ? WHERE id = ?')->execute([password_hash($pw, PASSWORD_DEFAULT), $u['id']]);
  db()->prepare('UPDATE studio_users SET last_login_at = NOW() WHERE id = ?')->execute([$u['id']]);
  session_regenerate_id(true); $_SESSION['npi_user'] = ['id' => (int)$u['id'], 'name' => $u['name']];
  out(['host' => true, 'name' => $u['name']]);
}
if ($m === 'DELETE') { $_SESSION = []; session_destroy(); out(['host' => false]); }
fail('Method not allowed', 405);
