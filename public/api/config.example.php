<?php
// Copy to config.php on the server and fill in. Never commit config.php.
return [
  'db' => [
    'dsn'  => 'mysql:host=localhost;dbname=YOUR_DB;charset=utf8mb4',
    'user' => 'YOUR_DB_USER',
    'pass' => 'YOUR_DB_PASSWORD',
  ],
  // AI (Google Gemini). The key stays on the server and is never sent to browsers.
  'gemini_api_key' => '',
  'gemini_model'   => 'gemini-2.5-flash',
  // Spam limit: notes per phone per minute.
  'notes_per_minute' => 8,
  // Host sign-in: failed attempts allowed per IP address in 15 minutes.
  'login_attempts' => 10,
];
