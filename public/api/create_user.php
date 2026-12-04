<?php
// Create or reset a host account. Run on the server from the command line only:
//   php api/create_user.php username email@example.com "Display name"
// It asks for the password without showing it.
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
$CFG = require __DIR__ . '/config.php';
[$_, $username, $email, $name] = array_pad($argv, 4, '');
$username = mb_strtolower($username);
if (!preg_match('/^[a-z0-9._-]{3,40}$/', $username) || !filter_var($email, FILTER_VALIDATE_EMAIL) || $name === '') { fwrite(STDERR, "Usage: php api/create_user.php username email \"Name\"   (username: 3 to 40 letters, digits, . _ -)\n"); exit(1); }
fwrite(STDOUT, 'Password (at least 12 characters): '); system('stty -echo'); $pw = trim((string)fgets(STDIN)); system('stty echo'); fwrite(STDOUT, "\n");
if (strlen($pw) < 12) { fwrite(STDERR, "Password too short.\n"); exit(1); }
$pdo = new PDO($CFG['db']['dsn'], $CFG['db']['user'], $CFG['db']['pass'], [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
$pdo->prepare('INSERT INTO studio_users (username, email, name, password_hash) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE email = VALUES(email), name = VALUES(name), password_hash = VALUES(password_hash), is_active = 1')
    ->execute([$username, mb_strtolower($email), $name, password_hash($pw, PASSWORD_DEFAULT)]);
fwrite(STDOUT, "Saved host account $username ($email)\n");
