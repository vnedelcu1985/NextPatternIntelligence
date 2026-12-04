<?php
// GET            list canvases (hosts)
// GET ?id=       one canvas (anyone with the link; hidden-note list only for hosts)
// POST {question,label}            create (hosts)
// PATCH ?id= {settings to change}  update (hosts)
require __DIR__ . '/lib.php';
$m = $_SERVER['REQUEST_METHOD']; $id = isset($_GET['id']) ? str($_GET['id'], 24) : '';

if ($m === 'GET' && $id) { $c = load_canvas($id); if (!$c) fail('Canvas not found', 404); if (!is_host()) unset($c['hidden'], $c['layout']); out(['canvas' => $c]); }
if ($m === 'GET') {
  require_host();
  $rows = db()->query('SELECT id FROM postit_canvases ORDER BY created_at DESC LIMIT 300')->fetchAll();
  out(['canvases' => array_map(fn($r) => load_canvas($r['id']), $rows)]);
}
if ($m === 'POST') {
  require_host(); $b = body();
  $q = str($b['question'] ?? '', 200); if ($q === '') fail('Write the question first');
  $id = rid();
  db()->prepare('INSERT INTO postit_canvases (id, question, label, settings_json, created_by) VALUES (?, ?, ?, ?, ?)')
    ->execute([$id, $q, str($b['label'] ?? '', 80), json_encode(canvas_defaults()), host()['id']]);
  out(['id' => $id], 201);
}
if ($m === 'PATCH' && $id) {
  require_host(); $c = load_canvas($id); if (!$c) fail('Canvas not found', 404);
  foreach (body() as $k => $v) {
    switch ($k) {
      case 'open': case 'showTakeaways': $c[$k] = (bool)$v; break;
      case 'visibility': $c[$k] = $v === 'public' ? 'public' : 'private'; break;
      case 'mode': $c[$k] = $v === 'grouped' ? 'grouped' : 'free'; break;
      case 'hidden': $c[$k] = array_values(array_map('strval', (array)$v)); break;
      case 'layout': $c[$k] = is_array($v) ? $v : new stdClass(); break;
    }
  }
  save_settings($id, $c); out(['ok' => true]);
}
fail('Method not allowed', 405);
