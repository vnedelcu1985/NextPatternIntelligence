<?php
// Canvases made in the Studio's canvas editor (assets/editor.js). Built into full canvases by assets/templates.js.
// GET                     every canvas (anyone: walls and canvas pages need them to draw the board)
// POST {template}         create (hosts) -> {id}
// PATCH ?id= {template}   change (hosts)
// DELETE ?id=             delete (hosts). Walls already using it fall back to a blank wall.
require __DIR__ . '/lib.php';
$m = $_SERVER['REQUEST_METHOD'];
function clean_template($d): array {
  if (!is_array($d)) fail('That canvas could not be read');
  $cols = max(6, min(24, (int)($d['cols'] ?? 12))); $rows = max(4, min(16, (int)($d['rows'] ?? 8)));
  $fields = []; $keys = [];
  foreach (array_slice(is_array($d['fields'] ?? null) ? $d['fields'] : [], 0, 40) as $f) {
    if (!is_array($f)) continue; $k = preg_replace('/[^a-z0-9]/', '', strtolower((string)($f['k'] ?? ''))); if ($k === '' || strlen($k) > 12 || isset($keys[$k])) continue;
    $c = (int)($f['c'] ?? 0); $r = (int)($f['r'] ?? 0); $cs = (int)($f['cs'] ?? 2); $rs = (int)($f['rs'] ?? 2);
    if ($c < 0 || $r < 0 || $cs < 2 || $rs < 2 || $c + $cs > $cols || $r + $rs > $rows) continue;
    $keys[$k] = 1;
    $fields[] = ['k' => $k, 'n' => str($f['n'] ?? 'Field', 40), 'q' => str($f['q'] ?? '', 160), 'c' => $c, 'r' => $r, 'cs' => $cs, 'rs' => $rs, 'tone' => in_array((string)($f['tone'] ?? ''), ['t1', 't2', 't3', 't4'], true) ? (string)$f['tone'] : ''];
  }
  if (!$fields) fail('Add at least one field');
  $legend = [];
  foreach ((array)($d['legend'] ?? []) as $k => $v) if (in_array($k, ['c1', 'c2', 'c3', 'c4', 'c5'], true) && trim((string)$v) !== '') $legend[$k] = str($v, 24);
  $steps = array_values(array_filter(array_map('strval', (array)($d['steps'] ?? [])), fn($k) => isset($keys[$k])));
  $name = str($d['name'] ?? '', 80); if ($name === '') fail('Give the canvas a name');
  return ['name' => $name, 'about' => str($d['about'] ?? '', 200), 'cols' => $cols, 'rows' => $rows, 'mode' => ($d['mode'] ?? '') === 'steps' ? 'steps' : 'all', 'public' => !empty($d['public']),
    'legend' => $legend ?: new stdClass(), 'steps' => $steps, 'fields' => $fields];
}
if ($m === 'GET') {
  $rows = db()->query('SELECT id, def_json FROM canvas_templates ORDER BY created_at LIMIT 200')->fetchAll();
  out(['templates' => array_map(fn($r) => array_merge(jdec($r['def_json'], []), ['id' => $r['id']]), $rows)]);
}
require_host();
$id = preg_replace('/[^a-z0-9]/', '', strtolower((string)($_GET['id'] ?? '')));
if ($m === 'POST') { $t = clean_template(body()['template'] ?? null); $id = 'c' . rid(11);
  db()->prepare('INSERT INTO canvas_templates (id, def_json, created_by, created_at) VALUES (?, ?, ?, ?)')->execute([$id, jenc($t), host()['id'], utc()]); out(['id' => $id], 201); }
if ($m === 'PATCH' && $id) { $t = clean_template(body()['template'] ?? null);
  $st = db()->prepare('UPDATE canvas_templates SET def_json = ? WHERE id = ?'); $st->execute([jenc($t), $id]); out(['id' => $id]); }
if ($m === 'DELETE' && $id) { db()->prepare('DELETE FROM canvas_templates WHERE id = ?')->execute([$id]); out(['ok' => true]); }
fail('Method not allowed', 405);
