<?php
// GET ?canvas=&device=   notes for a canvas
//   - names: shown on private canvases; never on public ones (hosts always see them)
//   - hidden notes: only hosts see them
// POST {canvas,device,text,name,colour}   add a note while posting is open
require __DIR__ . '/lib.php';
$m = $_SERVER['REQUEST_METHOD'];

if ($m === 'GET') {
  $cid = str($_GET['canvas'] ?? '', 24); $c = load_canvas($cid); if (!$c) fail('Canvas not found', 404);
  $host = is_host(); $names = $host || $c['visibility'] !== 'public';
  $dev = hash('sha256', (string)($_GET['device'] ?? ''));
  $st = db()->prepare('SELECT id, text, name, colour, device_hash, created_at FROM postit_notes WHERE canvas_id = ? ORDER BY id LIMIT 3000');
  $st->execute([$cid]); $hidden = array_flip($c['hidden'] ?? []); $outn = [];
  foreach ($st as $r) {
    $key = (string)$r['id'];
    if (!$host && isset($hidden[$key])) continue;
    $outn[] = ['key' => $key, 'text' => $r['text'], 'name' => $names ? $r['name'] : '', 'colour' => $r['colour'], 'at' => $r['created_at'],
      'mine' => hash_equals($r['device_hash'], $dev), 'by' => $host ? substr($r['device_hash'], 0, 10) : ''];
  }
  out(['notes' => $outn]);
}
if ($m === 'POST') {
  $b = body(); $cid = str($b['canvas'] ?? '', 24); $c = load_canvas($cid);
  if (!$c) fail('Canvas not found', 404);
  if (!$c['open']) fail('Posting is closed', 403);
  $text = str($b['text'] ?? '', 280); if ($text === '') fail('Write a note first');
  $colour = in_array($b['colour'] ?? '', ['c1','c2','c3','c4','c5'], true) ? $b['colour'] : 'c1';
  $dev = hash('sha256', (string)($b['device'] ?? ''));
  $st = db()->prepare('SELECT COUNT(*) FROM postit_notes WHERE device_hash = ? AND created_at > (NOW() - INTERVAL 1 MINUTE)');
  $st->execute([$dev]); if ((int)$st->fetchColumn() >= (int)$CFG['notes_per_minute']) fail('Slow down a little, then try again', 429);
  db()->prepare('INSERT INTO postit_notes (canvas_id, text, name, colour, device_hash) VALUES (?, ?, ?, ?, ?)')
    ->execute([$cid, $text, str($b['name'] ?? '', 60), $colour, $dev]);
  out(['ok' => true], 201);
}
fail('Method not allowed', 405);
