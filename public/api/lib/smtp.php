<?php
declare(strict_types=1);

/**
 * Minimal, zero-dependency SMTP client over SSL/TLS (port 465) or STARTTLS (port 587).
 * Built for SiteGround PHP 8.x hosting.
 */

function npi_has_control_chars(string $str): bool {
    return preg_match('/[\x00-\x1F\x7F]/', $str) === 1;
}

function npi_encode_header_utf8(string $str): string {
    $clean = trim(preg_replace('/[\r\n\0]+/', ' ', $str) ?? '');
    if ($clean === '' || preg_match('/^[\x20-\x7E]*$/', $clean) === 1) {
        return $clean;
    }
    return '=?UTF-8?B?' . base64_encode($clean) . '?=';
}

function npi_extract_address(string $addr): string {
    $s = trim($addr);
    if (preg_match('/<([^<>]+)>/', $s, $m) === 1) {
        return trim($m[1]);
    }
    return $s;
}

function npi_random_uuid(): string {
    $data = random_bytes(16);
    $data[6] = chr((ord($data[6]) & 0x0f) | 0x40);
    $data[8] = chr((ord($data[8]) & 0x3f) | 0x80);
    return vsprintf('%s%s-%s-%s-%s-%s%s%s', str_split(bin2hex($data), 4));
}

function npi_build_mime_message(array $message): string {
    $cleanFrom = trim((string)($message['from'] ?? ''));
    $rawTo = $message['to'] ?? [];
    if (!is_array($rawTo)) {
        $rawTo = [$rawTo];
    }
    $toList = [];
    foreach ($rawTo as $item) {
        $t = trim((string)$item);
        if ($t !== '') {
            $toList[] = $t;
        }
    }
    $cleanReply = trim((string)($message['replyTo'] ?? ''));
    $cleanSubject = trim((string)($message['subject'] ?? ''));

    if (npi_has_control_chars($cleanFrom) || npi_has_control_chars($cleanReply) || npi_has_control_chars($cleanSubject)) {
        throw new RuntimeException('Invalid control characters in email header');
    }
    foreach ($toList as $toAddr) {
        if (npi_has_control_chars($toAddr)) {
            throw new RuntimeException('Invalid control characters in recipient header');
        }
    }
    if ($cleanFrom === '' || count($toList) === 0) {
        throw new RuntimeException('Missing From or To email address');
    }

    $fromAddr = npi_extract_address($cleanFrom);
    $parts = explode('@', $fromAddr);
    $domain = preg_replace('/[^a-zA-Z0-9.-]/', '', $parts[1] ?? 'nextpatternintel.com') ?: 'nextpatternintel.com';
    $msgId = '<' . npi_random_uuid() . '@' . $domain . '>';

    $text = str_replace(["\r\n", "\r"], "\n", (string)($message['text'] ?? ''));
    $text = str_replace("\n", "\r\n", $text);
    $html = (string)($message['html'] ?? '');

    $headers = [
        'Date: ' . gmdate('D, d M Y H:i:s') . ' +0000',
        'From: ' . $cleanFrom,
        'To: ' . implode(', ', $toList),
    ];
    if ($cleanReply !== '') {
        $headers[] = 'Reply-To: ' . $cleanReply;
    }
    $headers[] = 'Subject: ' . npi_encode_header_utf8($cleanSubject);
    $headers[] = 'Message-ID: ' . $msgId;
    $headers[] = 'MIME-Version: 1.0';

    if ($html !== '') {
        $htmlNorm = str_replace(["\r\n", "\r"], "\n", $html);
        $htmlNorm = str_replace("\n", "\r\n", $htmlNorm);
        $boundary = 'npi_alt_' . bin2hex(random_bytes(12));
        $headers[] = 'Content-Type: multipart/alternative; boundary="' . $boundary . '"';

        $b64Text = rtrim(chunk_split(base64_encode($text), 76, "\r\n"), "\r\n");
        $b64Html = rtrim(chunk_split(base64_encode($htmlNorm), 76, "\r\n"), "\r\n");

        $body = implode("\r\n", [
            '--' . $boundary,
            'Content-Type: text/plain; charset=UTF-8',
            'Content-Transfer-Encoding: base64',
            '',
            $b64Text,
            '--' . $boundary,
            'Content-Type: text/html; charset=UTF-8',
            'Content-Transfer-Encoding: base64',
            '',
            $b64Html,
            '--' . $boundary . '--',
        ]);
    } else {
        $headers[] = 'Content-Type: text/plain; charset=UTF-8';
        $headers[] = 'Content-Transfer-Encoding: base64';
        $body = rtrim(chunk_split(base64_encode($text), 76, "\r\n"), "\r\n");
    }

    // RFC 5321 dot-stuffing safety (base64 never starts with '.', but kept for protocol compliance)
    $data = implode("\r\n", $headers) . "\r\n\r\n" . $body;
    $data = preg_replace('/(^|\r\n)\./', '$1..', $data) ?? $data;
    return $data . "\r\n.\r\n";
}

function npi_smtp_read_reply($socket): array {
    $lines = [];
    while (true) {
        $line = fgets($socket, 2048);
        if ($line === false) {
            throw new RuntimeException('SMTP connection closed unexpectedly');
        }
        $line = rtrim($line, "\r\n");
        $lines[] = $line;
        if (preg_match('/^(\d{3}) /', $line, $m) === 1) {
            return [
                'code' => (int)$m[1],
                'text' => implode("\n", $lines),
            ];
        }
    }
}

function npi_smtp_command($socket, string $cmd, array $expectedCodes): array {
    $written = fwrite($socket, $cmd . "\r\n");
    if ($written === false) {
        throw new RuntimeException('Failed to write SMTP command');
    }
    $res = npi_smtp_read_reply($socket);
    if (!in_array($res['code'], $expectedCodes, true)) {
        throw new RuntimeException('SMTP error (' . $res['code'] . '): ' . $res['text']);
    }
    return $res;
}

function npi_send_via_smtp(array $config, array $message): void {
    $host = trim((string)($config['host'] ?? 'mail.nextpatternintel.com'));
    $port = (int)($config['port'] ?? 465);
    $user = trim((string)($config['user'] ?? ''));
    $pass = (string)($config['pass'] ?? '');
    $secure = isset($config['secure']) ? (bool)$config['secure'] : ($port === 465);
    $timeoutSec = (int)($config['timeoutSec'] ?? 12);

    if ($user === '' || $pass === '') {
        $err = new RuntimeException('SMTP credentials not configured');
        throw $err;
    }

    $fromAddr = npi_extract_address((string)($message['from'] ?? ''));
    $rawTo = is_array($message['to'] ?? null) ? $message['to'] : [$message['to'] ?? ''];
    $rcptAddrs = [];
    foreach ($rawTo as $r) {
        $addr = npi_extract_address((string)$r);
        if ($addr !== '') {
            $rcptAddrs[] = $addr;
        }
    }

    if (npi_has_control_chars($fromAddr) || count($rcptAddrs) === 0) {
        throw new RuntimeException('Invalid envelope address');
    }
    foreach ($rcptAddrs as $addr) {
        if (npi_has_control_chars($addr)) {
            throw new RuntimeException('Invalid recipient envelope address');
        }
    }

    $payload = npi_build_mime_message($message);
    $transport = $secure ? 'ssl://' : 'tcp://';
    $ctx = stream_context_create([
        'ssl' => [
            'verify_peer' => true,
            'verify_peer_name' => true,
            'peer_name' => $host,
            'allow_self_signed' => false,
        ],
    ]);

    $errno = 0;
    $errstr = '';
    $socket = @stream_socket_client(
        $transport . $host . ':' . $port,
        $errno,
        $errstr,
        $timeoutSec,
        STREAM_CLIENT_CONNECT,
        $ctx
    );

    if (!$socket) {
        throw new RuntimeException("SMTP connect failed ($errno): $errstr");
    }

    stream_set_timeout($socket, $timeoutSec);

    try {
        $greeting = npi_smtp_read_reply($socket);
        if ($greeting['code'] !== 220) {
            throw new RuntimeException('SMTP greeting rejected (' . $greeting['code'] . ')');
        }

        $parts = explode('@', $fromAddr);
        $ehloHost = preg_replace('/[^a-zA-Z0-9.-]/', '', $parts[1] ?? 'nextpatternintel.com') ?: 'nextpatternintel.com';
        npi_smtp_command($socket, 'EHLO ' . $ehloHost, [250]);

        if (!$secure) {
            npi_smtp_command($socket, 'STARTTLS', [220]);
            $cryptoOk = @stream_socket_enable_crypto($socket, true, STREAM_CRYPTO_METHOD_TLSv1_2_CLIENT | STREAM_CRYPTO_METHOD_TLSv1_3_CLIENT);
            if ($cryptoOk !== true) {
                throw new RuntimeException('SMTP STARTTLS handshake failed');
            }
            npi_smtp_command($socket, 'EHLO ' . $ehloHost, [250]);
        }

        npi_smtp_command($socket, 'AUTH LOGIN', [334]);
        npi_smtp_command($socket, base64_encode($user), [334]);
        npi_smtp_command($socket, base64_encode($pass), [235]);

        npi_smtp_command($socket, 'MAIL FROM:<' . $fromAddr . '>', [250]);
        foreach ($rcptAddrs as $rcpt) {
            npi_smtp_command($socket, 'RCPT TO:<' . $rcpt . '>', [250, 251]);
        }
        npi_smtp_command($socket, 'DATA', [354]);

        $total = strlen($payload);
        $offset = 0;
        while ($offset < $total) {
            $written = fwrite($socket, substr($payload, $offset));
            if ($written === false || $written === 0) {
                throw new RuntimeException('Failed while transmitting email body');
            }
            $offset += $written;
        }

        $dataRes = npi_smtp_read_reply($socket);
        if ($dataRes['code'] !== 250) {
            throw new RuntimeException('SMTP DATA rejected (' . $dataRes['code'] . '): ' . $dataRes['text']);
        }

        try {
            npi_smtp_command($socket, 'QUIT', [221]);
        } catch (Throwable $ignore) {
            // Ignore quit errors after message acceptance
        }
    } finally {
        @fclose($socket);
    }
}
