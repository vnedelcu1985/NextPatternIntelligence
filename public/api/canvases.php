<?php
// GET            list canvases (hosts)
// GET ?id=       one canvas (anyone with the link; hidden-note list only for hosts)
// GET ?code=     find a wall by its short code -> {id}
// GET ?public=1  public walls (anyone)
// POST {question,label}            create (hosts)
// PATCH ?id= {settings to change}  update (hosts); {clear:true} removes every note, position, marking and AI result
// DELETE ?id=                      delete the wall and everything on it, and take it out of case files (hosts)
require __DIR__ . '/lib.php';
$m = $_SERVER['REQUEST_METHOD']; $id = isset($_GET['id']) ? str($_GET['id'], 24) : '';

if ($m === 'GET' && isset($_GET['code'])) {
  $st = db()->prepare('SELECT id FROM postit_canvases WHERE code = ?'); $st->execute([norm_code((string)$_GET['code'])]); $r = $st->fetch();
  if (!$r) fail('No wall with that code', 404); out(['id' => $r['id']]);
}
if ($m === 'GET' && isset($_GET['public'])) {
  $rows = db()->query("SELECT id FROM postit_canvases WHERE JSON_UNQUOTE(JSON_EXTRACT(settings_json, '$.visibility')) = 'public' ORDER BY created_at DESC LIMIT 50")->fetchAll();
  out(['canvases' => array_values(array_filter(array_map(function ($r) { $c = load_canvas($r['id']); unset($c['hidden'], $c['layout']); return $c; }, $rows), fn($c) => !wall_ended($c)))]);
}
if ($m === 'GET' && $id) { $c = load_canvas($id); if (!$c) fail('Canvas not found', 404); if (!is_host()) unset($c['hidden'], $c['layout']); out(['canvas' => $c]); }
if ($m === 'GET') {
  require_host(); cleanup_walls();
  $rows = db()->query('SELECT id FROM postit_canvases ORDER BY created_at DESC LIMIT 300')->fetchAll();
  out(['canvases' => array_map(fn($r) => load_canvas($r['id']), $rows)]);
}
if ($m === 'POST') {
  require_host(); $b = body();
  $q = str($b['question'] ?? '', 200); if ($q === '') fail('Write the question first');
  $id = rid();
  db()->prepare('INSERT INTO postit_canvases (id, code, question, label, settings_json, created_by) VALUES (?, ?, ?, ?, ?, ?)')
    ->execute([$id, new_code(), $q, str($b['label'] ?? '', 80), json_encode(array_merge(canvas_defaults(), ['template' => preg_match('/^[a-z0-9-]{1,24}$/', (string)($b['template'] ?? '')) ? $b['template'] : 'blank', 'expiresAt' => empty($b['keep']) ? gmdate('Y-m-d\\TH:i:s\\Z', time() + 30 * 86400) : null])), host()['id']]);
  out(['id' => $id], 201);
}
if ($m === 'PATCH' && $id) {
  require_host(); $c = load_canvas($id); if (!$c) fail('Canvas not found', 404);
  if (array_key_exists('code', body()) && empty($c['code'])) db()->prepare('UPDATE postit_canvases SET code = ? WHERE id = ?')->execute([new_code(), $id]);   // walls from before short codes
  if (!empty(body()['clear'])) {
    wipe_wall($id, false);
    $c = array_merge($c, ['themes' => null, 'summary' => null, 'hidden' => [], 'layout' => new stdClass(), 'mode' => 'free', 'showTakeaways' => false, 'step' => 0]);
    save_settings($id, $c); out(['ok' => true]);
  }
  foreach (body() as $k => $v) {
    switch ($k) {
      case 'open': case 'showTakeaways': case 'allowMove': case 'marking': $c[$k] = (bool)$v; break;
      case 'moderate': $c[$k] = $v === null ? null : (bool)$v; break;
      case 'expiresAt': $c[$k] = $v === null ? null : gmdate('Y-m-d\\TH:i:s\\Z', max(time(), min(time() + 400 * 86400, (int)strtotime((string)$v)))); break;
      case 'step': $c[$k] = max(0, min(50, (int)$v)); break;
      case 'visibility': $c[$k] = $v === 'public' ? 'public' : 'private'; if ($c[$k] === 'public') $c['marking'] = false; break;
      case 'mode': $c[$k] = $v === 'grouped' ? 'grouped' : 'free'; break;
      case 'hidden': $c[$k] = array_values(array_map('strval', (array)$v)); break;
      case 'layout': $c[$k] = is_array($v) ? $v : new stdClass(); break;
    }
  }
  save_settings($id, $c); out(['ok' => true]);
}
if ($m === 'DELETE' && $id) {
  require_host(); if (!load_canvas($id)) fail('Canvas not found', 404);
  wipe_wall($id, true); out(['ok' => true]);
}
fail('Method not allowed', 405);
