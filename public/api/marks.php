<?php
// Markings on a board: pen and highlighter strokes, text and arrows (assets/marks.js).
// GET ?canvas=&device=            every marking on the wall (anyone with the wall's link)
// POST {canvas, device, mark}     add or change a marking (its id comes from the browser)
// DELETE ?canvas=&id=&device=     erase a marking
// Hosts can always draw and change anything. Other people only on a private wall where the host turned marking on,
// and only their own markings. Public walls: hosts only.
require __DIR__ . '/lib.php';
$m = $_SERVER['REQUEST_METHOD'];
$cid = str($m === 'POST' ? (body()['canvas'] ?? '') : ($_GET['canvas'] ?? ''), 24);
$c = load_canvas($cid); if (!$c) fail('Canvas not found', 404);
$host = is_host(); $dev = hash('sha256', (string)($m === 'POST' ? (body()['device'] ?? '') : ($_GET['device'] ?? '')));
if ($m === 'GET') {
  $st = db()->prepare('SELECT id, mark_json, device_hash FROM postit_marks WHERE canvas_id = ? ORDER BY updated_at, id LIMIT 2000'); $st->execute([$cid]);
  $out = [];
  foreach ($st as $r) { $x = jdec($r['mark_json'], null); if (!is_array($x)) continue; $x['id'] = $r['id']; $x['mine'] = hash_equals($r['device_hash'], $dev); $x['by'] = $x['mine'] ? 'me' : 'other'; $out[] = $x; }
  out(['marks' => $out]);
}
$may = $host || (!empty($c['marking']) && ($c['visibility'] ?? 'private') !== 'public' && !wall_ended($c));
if (!$may) fail('Only hosts can mark up this board', 403);
if (!$host && !rate_ok('mark', 240, 5)) fail('Slow down a little, then try again', 429);
// a marking: only known fields, numbers rounded, text capped
function clean_mark($k): ?array {
  if (!is_array($k)) return null;
  $id = preg_replace('/[^a-z0-9]/i', '', (string)($k['id'] ?? '')); if ($id === '' || strlen($id) > 24) return null;
  $n = fn($v) => round((float)$v, 1); $c = in_array($k['c'] ?? '', ['ink', 'coral', 'teal'], true) ? $k['c'] : 'ink'; $kind = (string)($k['kind'] ?? '');
  if ($kind === 'pen' || $kind === 'hl') { $pts = [];
    foreach (array_slice(is_array($k['pts'] ?? null) ? $k['pts'] : [], 0, 1500) as $p) if (is_array($p) && count($p) >= 2) $pts[] = [$n($p[0]), $n($p[1])];
    return $pts ? ['id' => $id, 'kind' => $kind, 'c' => $c, 'pts' => $pts, 'w' => in_array($k['w'] ?? '', ['s', 'm', 'l'], true) ? $k['w'] : 'm'] : null; }
  if ($kind === 'text') { $t = mb_substr(str_replace("\r", '', (string)($k['t'] ?? '')), 0, 400); if (trim($t) === '') return null;
    return ['id' => $id, 'kind' => 'text', 'c' => $c, 'x' => $n($k['x'] ?? 0), 'y' => $n($k['y'] ?? 0), 't' => $t, 'b' => !empty($k['b']), 'sz' => in_array($k['sz'] ?? '', ['s', 'm', 'l'], true) ? $k['sz'] : 'm']; }
  if ($kind === 'arrow') { $e = fn($p) => ['x' => $n($p['x'] ?? 0), 'y' => $n($p['y'] ?? 0), 'k' => isset($p['k']) && $p['k'] !== null && $p['k'] !== '' ? mb_substr((string)$p['k'], 0, 40) : null];
    return ['id' => $id, 'kind' => 'arrow', 'c' => $c, 'a' => $e(is_array($k['a'] ?? null) ? $k['a'] : []), 'b' => $e(is_array($k['b'] ?? null) ? $k['b'] : []), 'bend' => max(-2000, min(2000, $n($k['bend'] ?? 0)))]; }
  return null;
}
if ($m === 'POST') {
  $k = clean_mark(body()['mark'] ?? null); if (!$k) fail('That marking could not be read');
  $st = db()->prepare('SELECT device_hash FROM postit_marks WHERE id = ? AND canvas_id = ?'); $st->execute([$k['id'], $cid]); $old = $st->fetch();
  if ($old && !$host && !hash_equals($old['device_hash'], $dev)) fail('You can only change your own markings', 403);
  if (!$old) { $st = db()->prepare('SELECT COUNT(*) FROM postit_marks WHERE canvas_id = ?'); $st->execute([$cid]); if ((int)$st->fetchColumn() >= 2000) fail('This board has as many markings as it can hold', 409); }
  $id = $k['id']; unset($k['id']);
  if ($old) db()->prepare('UPDATE postit_marks SET mark_json = ?, updated_at = ? WHERE id = ? AND canvas_id = ?')->execute([jenc($k), utc(), $id, $cid]);
  else db()->prepare('INSERT INTO postit_marks (id, canvas_id, mark_json, device_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)')->execute([$id, $cid, jenc($k), $dev, utc(), utc()]);
  out(['ok' => true]);
}
if ($m === 'DELETE') {
  $id = preg_replace('/[^a-z0-9]/i', '', (string)($_GET['id'] ?? ''));
  $st = db()->prepare('SELECT device_hash FROM postit_marks WHERE id = ? AND canvas_id = ?'); $st->execute([$id, $cid]); $old = $st->fetch();
  if (!$old) out(['ok' => true]);
  if (!$host && !hash_equals($old['device_hash'], $dev)) fail('You can only erase your own markings', 403);
  db()->prepare('DELETE FROM postit_marks WHERE id = ? AND canvas_id = ?')->execute([$id, $cid]);
  out(['ok' => true]);
}
fail('Method not allowed', 405);
