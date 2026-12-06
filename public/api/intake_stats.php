<?php
// How far people get through the Signal Check, for the Studio. Only counts per day: no one is tracked, nothing about the person is kept.
// POST {ev: start|reach|done, ver: quick|full, x: section number}   (anyone)
// GET  -> {start:{quick,full}, reach:{2:n,3:n,...}, done:{quick,full}} for the last 30 days (hosts)
require __DIR__ . '/lib.php';
$m = $_SERVER['REQUEST_METHOD'];
if ($m === 'POST') {
  $b = body(); $ev = in_array($b['ev'] ?? '', ['start', 'reach', 'done'], true) ? $b['ev'] : null; if (!$ev) out(['ok' => true]);
  $ver = ($b['ver'] ?? '') === 'full' ? 'full' : 'quick'; $x = $ev === 'reach' ? max(2, min(9, (int)($b['x'] ?? 0))) : 0;
  if (!rate_ok('istat', 60, 60)) out(['ok' => true]);
  db()->prepare('INSERT INTO intake_stats (day, ev, ver, x, n) VALUES (?, ?, ?, ?, 1) ON DUPLICATE KEY UPDATE n = n + 1')->execute([gmdate('Y-m-d'), $ev, $ver, $x]);
  out(['ok' => true]);
}
if ($m !== 'GET') fail('Method not allowed', 405);
require_host();
$st = db()->prepare('SELECT ev, ver, x, SUM(n) AS n FROM intake_stats WHERE day >= ? GROUP BY ev, ver, x'); $st->execute([gmdate('Y-m-d', time() - 30 * 86400)]);
$o = ['start' => ['quick' => 0, 'full' => 0], 'reach' => new stdClass(), 'done' => ['quick' => 0, 'full' => 0]]; $reach = [];
foreach ($st as $r) { $n = (int)$r['n'];
  if ($r['ev'] === 'start') $o['start'][$r['ver']] += $n; elseif ($r['ev'] === 'done') $o['done'][$r['ver']] += $n; else $reach[(string)$r['x']] = ($reach[(string)$r['x']] ?? 0) + $n; }
if ($reach) $o['reach'] = $reach;
out($o);
