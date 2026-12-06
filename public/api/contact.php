<?php
// Let's talk: the contact form. POST {name, email, org?, role?, phone?, reason, message, intake? (their answers, if they chose), website (must stay empty), t (ms on the page)}
// Each message also becomes an engagement in Next Pattern Studio (no second email: this file sends its own).
// Each message is kept in contact_messages and emailed to hello@nextpatternintelligence.com (config 'contact_to').
// Sending: SMTP when config 'smtp' has a host, user and password (a real mailbox); otherwise PHP mail(), which works on SiteGround.
require __DIR__ . '/lib.php';
require __DIR__ . '/lib/smtp.php';
if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail('Method not allowed', 405);
$b = body();
const REASONS = ['Talk through my Signal Check results', 'Run a canvas or sticky wall with my team', 'Use the tools in my organisation', 'Something else'];
// quiet checks for robots: a hidden field that people never fill, and a form sent faster than a person could write it
if (trim((string)($b['website'] ?? '')) !== '' || (int)($b['t'] ?? 0) < 3000) out(['ok' => true]);
if (!rate_ok('contact', 5, 60)) fail('Too many messages from this connection. Try again later, or email us directly.', 429);
$one = fn($v, $m) => str(preg_replace('/[\r\n\t]+/', ' ', strip_tags((string)$v)), $m);
$name = $one($b['name'] ?? '', 80); $email = $one($b['email'] ?? '', 160); $org = $one($b['org'] ?? '', 120); $role = $one($b['role'] ?? '', 80); $phone = $one($b['phone'] ?? '', 40);
$reason = in_array($b['reason'] ?? '', REASONS, true) ? $b['reason'] : '';
$msg = str(strip_tags(str_replace("\r", '', (string)($b['message'] ?? ''))), 3000);
$code = preg_match('/^NPI-I-\d{5,6}$/', (string)($b['code'] ?? '')) ? (string)$b['code'] : '';
$link = preg_match('~^https?://[^\s"<>]{1,200}#r-[a-z0-9]{12,40}$~', (string)($b['link'] ?? '')) ? (string)$b['link'] : '';
$err = [];
if ($name === '') $err['name'] = 'Tell us your name.';
if (!filter_var($email, FILTER_VALIDATE_EMAIL)) $err['email'] = 'Check your email address.';
if ($reason === '') $err['reason'] = 'Choose what brings you here.';
if (mb_strlen($msg) < 10) $err['message'] = 'Tell us a little more (at least a sentence).';
if ($err) out(['error' => 'Please check the form.', 'fields' => $err], 400);
db()->prepare('INSERT INTO contact_messages (name, email, org, role, phone, reason, message, intake_link, ip_hash, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
  ->execute([$name, $email, $org, $role, $phone, $reason, $code !== '' ? "Signal Check code: $code\n\n$msg" : $msg, $link, hash('sha256', $_SERVER['REMOTE_ADDR'] ?? ''), utc()]);
require_once __DIR__ . '/engagements.php';
$eng = clean_request(['kind' => 'other', 'source' => 'talk', 'name' => $name, 'email' => $email, 'org' => $org, 'intake' => $b['intake'] ?? null,
  'message' => "$reason. $msg" . ($role !== '' ? "\nRole: $role" : '') . ($phone !== '' ? "\nPhone: $phone" : '')]);
create_engagement($eng, false);
$to = $CFG['contact_to'] ?? 'hello@nextpatternintelligence.com';
$text = "New message from the Next Pattern Intelligence site\n\n"
  . "Name: $name\nEmail: $email\n" . ($org !== '' ? "Organisation: $org\n" : '') . ($role !== '' ? "Role: $role\n" : '') . ($phone !== '' ? "Phone: $phone\n" : '')
  . "What brings them here: $reason\n" . (!empty($eng['intake']) ? "Their Signal Check answers came with it: see Next Pattern Studio → Engagements.\n" : '') . ($code !== '' ? "Signal Check code: $code (search for it in Next Pattern Studio → Signal checks)\n" : '') . ($link !== '' ? "Their Signal Check (private link): $link\n" : '') . "\n$msg\n";
$subject = 'Let’s talk: ' . $reason . ' (' . $name . ')';
$sent = false;
try {
  $smtp = $CFG['smtp'] ?? null;
  if (is_array($smtp) && !empty($smtp['host']) && !empty($smtp['user']) && !empty($smtp['pass'])) {
    npi_send_via_smtp($smtp, ['from' => 'Next Pattern Intelligence <' . $smtp['user'] . '>', 'to' => [$to], 'replyTo' => "$name <$email>", 'subject' => $subject, 'text' => $text]);
    $sent = true;
  } else {
    $headers = "From: Next Pattern Intelligence <$to>\r\nReply-To: " . npi_encode_header_utf8($name) . " <$email>\r\nContent-Type: text/plain; charset=UTF-8\r\nMIME-Version: 1.0";
    $sent = @mail($to, npi_encode_header_utf8($subject), $text, $headers);
  }
} catch (Throwable $e) { error_log('contact mail failed: ' . $e->getMessage()); }
if (!$sent) error_log('contact mail not sent; message ' . db()->lastInsertId() . ' is in contact_messages');
out(['ok' => true]);
