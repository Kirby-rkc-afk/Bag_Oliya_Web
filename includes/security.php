<?php
declare(strict_types=1);

function app_sharing_enabled(): bool {
    return getenv('APP_ENV') === 'sharing' || getenv('APP_SHARE_MODE') === '1';
}
function app_share_auth_status(array $server, string $user, string $password): int {
    if ($user === '' || $password === '') return 503;
    $givenUser = $server['PHP_AUTH_USER'] ?? '';
    $givenPassword = $server['PHP_AUTH_PW'] ?? '';
    if (!isset($server['PHP_AUTH_USER']) && isset($server['HTTP_AUTHORIZATION'])) {
        $authorization = (string)$server['HTTP_AUTHORIZATION'];
        if (strlen($authorization) <= 4096 && preg_match('/^Basic ([A-Za-z0-9+\/=]+)$/i', $authorization, $match)) {
            $decoded = base64_decode($match[1], true);
            if ($decoded !== false && str_contains($decoded, ':')) [$givenUser, $givenPassword] = explode(':', $decoded, 2);
        }
    }
    $userMatches = hash_equals($user, (string)$givenUser);
    $passwordMatches = hash_equals($password, (string)$givenPassword);
    return $userMatches && $passwordMatches ? 200 : 401;
}
function app_share_guard(): void {
    if (!app_sharing_enabled()) return;
    header('Cache-Control: private, no-store');
    $status = app_share_auth_status($_SERVER, (string)getenv('APP_SHARE_USER'), (string)getenv('APP_SHARE_PASSWORD'));
    if ($status === 200) return;
    http_response_code($status);
    header('Content-Type: text/plain; charset=utf-8');
    if ($status === 401) header('WWW-Authenticate: Basic realm="BAG Oliya private preview", charset="UTF-8"');
    echo $status === 503 ? 'Sharing is unavailable. Launch credentials are required.' : 'Private preview. Enter the sharing credentials to continue.';
    exit;
}
function app_login_password_valid(string $password, ?string $hash): bool {
    // Valid bcrypt cost-10 work also runs for an unknown email. A matching dummy
    // password must never authenticate a nonexistent account.
    $verified = password_verify($password, $hash ?? '$2y$10$zJDuf0vAVImWxMFwhIXFWu/OLT0cWYpX6evr1hDhFPLbvjVdufu.O');
    return $hash !== null && $verified;
}

// Forwarded headers are trustworthy only at an explicitly configured local hop.
function app_trusted_proxy(array $server, array $trusted): bool {
    $remote = (string)($server['REMOTE_ADDR'] ?? '');
    return in_array($remote, ['127.0.0.1', '::1'], true) && in_array($remote, $trusted, true);
}
function app_request_https(array $server, array $trusted = []): bool {
    if (!empty($server['HTTPS']) && strtolower((string)$server['HTTPS']) !== 'off') return true;
    return app_trusted_proxy($server, $trusted) && strtolower(trim((string)($server['HTTP_X_FORWARDED_PROTO'] ?? ''))) === 'https';
}
function app_client_ip(array $server, array $trusted = []): string {
    $remote = (string)($server['REMOTE_ADDR'] ?? '');
    $forwarded = (string)($server['HTTP_CF_CONNECTING_IP'] ?? '');
    $value = app_trusted_proxy($server, $trusted) && filter_var($forwarded, FILTER_VALIDATE_IP) ? $forwarded : $remote;
    $packed = @inet_pton($value);
    return $packed === false ? 'unknown' : bin2hex($packed);
}
function app_session_expired(array $session, int $now): bool {
    if (empty($session['user_id'])) return false;
    return (isset($session['last_seen_at']) && $now - (int)$session['last_seen_at'] >= 1800)
        || (isset($session['auth_started_at']) && $now - (int)$session['auth_started_at'] >= 28800);
}
function app_reset_session(?int $userId = null): void {
    $_SESSION = [];
    session_regenerate_id(true);
    $_SESSION['csrf'] = bin2hex(random_bytes(32));
    if ($userId !== null) {
        $_SESSION['user_id'] = $userId;
        $_SESSION['auth_started_at'] = $_SESSION['last_seen_at'] = time();
    }
}
function app_json_body(string $raw, string $contentType): array {
    if (strtolower(trim(explode(';', $contentType)[0])) !== 'application/json') app_fail('Send this request as application/json.', 415);
    if (strlen($raw) > 24000000) app_fail('The submitted files are too large.', 413);
    $body = json_decode($raw, true, 512, JSON_THROW_ON_ERROR);
    if (!is_array($body) || !str_starts_with(ltrim($raw), '{')) app_fail('Send a JSON object.', 400);
    return $body;
}

// One bounded file per client, shared across sessions and protected by a lock.
// Entries store hashed identities only. Successful authentication releases its
// reservation, so ordinary sign-in/rehearsal traffic does not consume the limit.
function app_login_rate(string $client, string $email, bool $success = false, ?array $ticket = null, ?int $now = null, ?string $directory = null): array {
    $now ??= time();
    $directory ??= __DIR__.'/../storage/'.(getenv('APP_ENV') === 'testing' ? 'rate-limits-testing' : 'rate-limits');
    if (!is_dir($directory) && !@mkdir($directory, 0700, true) && !is_dir($directory)) app_fail('Sign-in is temporarily unavailable.', 503);
    $file = @fopen($directory.'/'.hash('sha256', $client).'.json', 'c+');
    if ($file === false) app_fail('Sign-in is temporarily unavailable.', 503);
    try {
        if (!flock($file, LOCK_EX | LOCK_NB)) app_fail('Sign-in is busy. Try again shortly.', 503);
        $raw = stream_get_contents($file, 65537);
        $rows = $raw === '' ? [] : json_decode($raw, true);
        if (!is_array($rows) || strlen($raw) > 65536) app_fail('Sign-in is temporarily unavailable.', 503);
        foreach ($rows as $key => $row) if (!is_array($row) || $now - (int)($row['start'] ?? 0) >= 300) unset($rows[$key]);
        $keys = ['client' => 60, hash('sha256', strtolower(trim($email))) => 10];
        $starts = [];
        foreach ($keys as $key => $limit) {
            $row = $rows[$key] ?? ['start' => $now, 'count' => 0];
            if ($success) {
                if (($ticket[$key] ?? null) === $row['start']) $row['count'] = max(0, (int)$row['count'] - 1);
            } else {
                if ((int)$row['count'] >= $limit) {
                    header('Retry-After: '.max(1, 300 - ($now - (int)$row['start'])));
                    app_fail('Too many sign-in attempts. Try again in five minutes.', 429);
                }
                $row['count']++;
            }
            $starts[$key] = $row['start'];
            if ($row['count'] === 0) unset($rows[$key]); else $rows[$key] = $row;
        }
        $encoded = json_encode($rows, JSON_THROW_ON_ERROR);
        rewind($file);
        if (!ftruncate($file, 0) || fwrite($file, $encoded) !== strlen($encoded) || !fflush($file)) app_fail('Sign-in is temporarily unavailable.', 503);
        return $starts;
    } finally { fclose($file); }
}
