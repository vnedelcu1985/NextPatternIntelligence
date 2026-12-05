<?php
// GET ?canvas=&format=csv|json   download a canvas's notes and AI runs (hosts only).
require __DIR__ . '/lib.php';
require_host();
$cid = str($_GET['canvas'] ?? '', 24); $c = load_canvas($cid); if (!$c) fail('Canvas not found', 404);
$st = db()->prepare('SELECT id, text, name, colour, pending, created_at FROM postit_notes WHERE canvas_id = ? ORDER BY id');
$st->execute([$cid]); $notes = $st->fetchAll(); $hidden = array_flip($c['hidden'] ?? []);
if (($_GET['format'] ?? 'json') === 'csv') {
  header('Content-Type: text/csv; charset=utf-8'); header('Content-Disposition: attachment; filename="postit-' . $cid . '.csv"');
  $f = fopen('php://output', 'w'); fputcsv($f, ['question', 'text', 'name', 'hidden', 'created_at']);
  foreach ($notes as $n) fputcsv($f, [$c['question'], $n['text'], $n['name'], isset($hidden[(string)$n['id']]) ? 'yes' : 'no', $n['created_at']]);
  exit;
}
$ai = db()->prepare('SELECT kind, note_count, model, result_json, created_at FROM postit_ai_runs WHERE canvas_id = ? ORDER BY id');
$ai->execute([$cid]); $runs = array_map(function ($r) { $r['result'] = json_decode($r['result_json'], true); unset($r['result_json']); return $r; }, $ai->fetchAll());
header('Content-Disposition: attachment; filename="postit-' . $cid . '.json"');
out(['canvas' => $c, 'notes' => $notes, 'aiRuns' => $runs]);
