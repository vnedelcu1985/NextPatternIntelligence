<?php
// Prepares a first conversation: a short summary and questions. POST {id, intake: scores from the browser} (hosts)
// The AI sees what they asked for, their message, their Signal Check scores and canvas notes. Never their name, email or organisation:
// those fields are simply not read here.
require __DIR__ . '/lib.php';
require_host();
if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail('Method not allowed', 405);
$b = body(); $id = (int)($b['id'] ?? 0);
$st = db()->prepare('SELECT id, kind, source, message, intake_json, canvas_json FROM engagements WHERE id = ?'); $st->execute([$id]); $e = $st->fetch(); if (!$e) fail('Not found', 404);
$rules = "You help two consultants at Next Pattern Intel prepare a first conversation with someone who asked to talk. Write in British English: plain, calm, no jargon.
The Signal Check is one person's self-reported answers: indicative, not a verdict. Never invent facts and never name anyone.
Return JSON only: {\"summary\":\"2 to 4 sentences: what they seem to be facing, and what they asked for\",\"questions\":[\"5 to 7 open questions for the first conversation\"]}
The questions should cover: where they feel it most; what sits behind their lowest and highest answers; what they have already tried; what a good outcome would look like; and one question that lets us explain how we look at organisations (three layers, the value they produce, and breathing room).";
$scores = is_array($b['intake'] ?? null) ? array_intersect_key($b['intake'], array_flip(['role', 'ver', 'S', 'T', 'O', 'room', 'delivered', 'realised', 'value', 'zone'])) : null;
$cv = jdec($e['canvas_json'], null); $cvTxt = '';
if (is_array($cv) && !empty($cv['notes'])) { $cvTxt = "Their canvas notes (" . str($cv['name'] ?? '', 80) . "):\n"; foreach (array_slice($cv['notes'], 0, 120) as $n) $cvTxt .= '- ' . (!empty($n['z']) ? '[' . str($n['z'], 40) . '] ' : '') . preg_replace('/\s+/', ' ', str($n['t'] ?? '', 280)) . "\n"; }
$input = "$rules\n\nThey asked for: " . (REQ_KINDS[$e['kind']] ?? $e['kind']) . " (from " . ['intake' => 'their Signal Check results', 'canvas' => 'a canvas page', 'talk' => 'the contact page'][$e['source']] . ").\nTheir message: "
  . (trim((string)$e['message']) !== '' ? preg_replace('/\s+/', ' ', $e['message']) : '(none)') . "\n" . ($scores ? 'Their Signal Check (indicative, out of 100): ' . jenc($scores) . "\n" : "No Signal Check attached.\n") . $cvTxt;
$raw = gemini_json($input);
$ai = ['summary' => mb_substr((string)($raw['summary'] ?? ''), 0, 1200), 'questions' => array_values(array_slice(array_filter(array_map(fn($q) => mb_substr((string)$q, 0, 300), is_array($raw['questions'] ?? null) ? $raw['questions'] : [])), 0, 8)), 'at' => iso(utc())];
db()->prepare('UPDATE engagements SET ai_json = ?, updated_at = ? WHERE id = ?')->execute([jenc($ai), utc(), $id]);
out(['ai' => $ai]);
