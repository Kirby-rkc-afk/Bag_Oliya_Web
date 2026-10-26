<?php
declare(strict_types=1);

function app_recovery_message(): string {
    return 'If this address belongs to an active account, your recovery request is ready for an administrator. Contact the administrator to verify your identity and receive a secure reset link.';
}

/** Separate counters keep recovery traffic from consuming sign-in attempts. */
function app_recovery_throttle(string $purpose, string $identity): void {
    $directory = __DIR__.'/../storage/'.(getenv('APP_ENV') === 'testing' ? 'recovery-limits-testing' : 'recovery-limits');
    $client = app_client_ip($_SERVER, app_config()['trusted_proxy_ips']);
    try { app_login_rate($purpose.':'.$client, $identity, false, null, null, $directory); }
    catch (AppError $error) {
        if ($error->status === 429) app_fail('Too many recovery attempts. Try again in five minutes.', 429);
        app_fail('Password recovery is temporarily unavailable. Try again shortly.', 503);
    }
}

function app_recovery_request(PDO $db, array &$state, array $body): array {
    if (!$db->inTransaction()) throw new LogicException('Recovery requests require a transaction.');
    $email = strtolower(trim(app_request_text($body['email'] ?? '', 'Email address')));
    if (strlen($email) > 254 || !filter_var($email, FILTER_VALIDATE_EMAIL)) app_fail('Enter a valid email address.');
    app_recovery_throttle('request', $email);
    $user = null;
    foreach ($state['users'] as $candidate) if (strtolower($candidate['email']) === $email && $candidate['status'] === 'Active') $user = $candidate;
    if ($user) {
        $query = $db->prepare("SELECT id FROM password_recovery_requests WHERE user_id = ? AND status IN ('Pending', 'Issued') ORDER BY requested_at DESC LIMIT 1 FOR UPDATE");
        $query->execute([$user['id']]);
        if (!$query->fetchColumn()) {
            $query = $db->prepare('INSERT INTO password_recovery_requests (id, user_id, requested_at) VALUES (?, ?, ?)');
            $query->execute(['REC-'.bin2hex(random_bytes(16)), $user['id'], gmdate('Y-m-d H:i:s')]);
            app_log($state, ['id'=>null,'name'=>'Account recovery'], 'PASSWORD_RECOVERY_REQUESTED', 'A request was submitted for '.$user['name'].'. Account ownership has not yet been verified.');
        }
    }
    // Never reveal whether an email exists, its status, or a reset token.
    return ['message'=>app_recovery_message()];
}

function app_recovery_issue(PDO $db, array &$state, array $actor, array $body): array {
    if (!$db->inTransaction()) throw new LogicException('Issuing recovery links requires a transaction.');
    if (($actor['role'] ?? '') !== 'Administrator') app_fail('Only an administrator can issue reset links.', 403);
    $id = app_request_text($body['requestId'] ?? '', 'Recovery request');
    if (!preg_match('/^REC-[a-f0-9]{32}$/D', $id)) app_fail('Choose a valid recovery request.');
    $query = $db->prepare('SELECT * FROM password_recovery_requests WHERE id = ? FOR UPDATE');
    $query->execute([$id]); $request = $query->fetch(PDO::FETCH_ASSOC);
    if (!$request) app_fail('This recovery request could not be found.', 404);
    if (!in_array($request['status'], ['Pending','Issued'], true) || $request['used_at']) app_fail('This recovery request is closed. Ask the account holder to request a new link.', 409);
    $user = null;
    foreach ($state['users'] as $candidate) if (app_id($candidate['id'], $request['user_id']) && $candidate['status'] === 'Active') $user = $candidate;
    if (!$user) app_fail('This account is unavailable for recovery.', 409);
    $token = bin2hex(random_bytes(32));
    $expires = gmdate('Y-m-d H:i:s', time() + 1800);
    $query = $db->prepare("UPDATE password_recovery_requests SET status = 'Superseded', token_hash = NULL WHERE user_id = ? AND id <> ? AND status IN ('Pending','Issued')");
    $query->execute([$user['id'], $id]);
    $query = $db->prepare("UPDATE password_recovery_requests SET status = 'Issued', issued_at = ?, expires_at = ?, issued_by = ?, token_hash = ? WHERE id = ?");
    $query->execute([gmdate('Y-m-d H:i:s'), $expires, $actor['id'], hash('sha256', $token), $id]);
    app_log($state, $actor, 'PASSWORD_RECOVERY_ISSUED', 'Issued a 30-minute reset link for '.$user['name'].'.');
    return ['resetToken'=>$token, 'resetExpiresAt'=>app_repo_iso($expires), 'message'=>'Reset link created. Verify the account holder’s identity before sharing it privately.'];
}

function app_recovery_reset(PDO $db, array &$state, array $body): array {
    if (!$db->inTransaction()) throw new LogicException('Password recovery requires a transaction.');
    $token = app_request_text($body['token'] ?? '', 'Reset link');
    app_recovery_throttle('reset', hash('sha256', $token));
    $invalid = 'This reset link is invalid or has expired. Request a new link.';
    if (!preg_match('/^[a-f0-9]{64}$/D', $token)) app_fail($invalid);
    $query = $db->prepare('SELECT * FROM password_recovery_requests WHERE token_hash = ? FOR UPDATE');
    $query->execute([hash('sha256', $token)]); $request = $query->fetch(PDO::FETCH_ASSOC);
    if (!$request || $request['status'] !== 'Issued' || $request['used_at'] || !$request['expires_at'] || strtotime($request['expires_at'].' UTC') <= time()) app_fail($invalid);
    $userIndex = null;
    foreach ($state['users'] as $index => $user) if (app_id($user['id'], $request['user_id']) && $user['status'] === 'Active') $userIndex = $index;
    if ($userIndex === null) app_fail($invalid);
    $hash = app_password(app_request_text($body['password'] ?? '', 'New password'));
    $state['users'][$userIndex]['passwordHash'] = $hash;
    $state['users'][$userIndex]['passwordResetAt'] = app_now();
    $query = $db->prepare("UPDATE password_recovery_requests SET status = 'Superseded', token_hash = NULL WHERE user_id = ? AND id <> ? AND status IN ('Pending','Issued')");
    $query->execute([$request['user_id'], $request['id']]);
    $query = $db->prepare("UPDATE password_recovery_requests SET status = 'Completed', used_at = ?, token_hash = NULL WHERE id = ?");
    $query->execute([gmdate('Y-m-d H:i:s'), $request['id']]);
    app_log($state, $state['users'][$userIndex], 'PASSWORD_RECOVERED', 'Set a new password using a verified administrator-issued reset link.');
    return ['message'=>'Your password has been reset. Sign in with your new password.'];
}

function app_recovery_requests(PDO $db, ?array $actor): array {
    if (($actor['role'] ?? '') !== 'Administrator') return [];
    $rows = $db->query('SELECT r.id, r.user_id, r.status, r.requested_at, r.issued_at, r.expires_at, r.used_at, u.name, u.email FROM password_recovery_requests r JOIN users u ON u.id = r.user_id ORDER BY r.requested_at DESC, r.id DESC LIMIT 200')->fetchAll(PDO::FETCH_ASSOC);
    return array_map(static function(array $row): array {
        $status = $row['status'];
        if ($status === 'Issued' && $row['expires_at'] && strtotime($row['expires_at'].' UTC') <= time()) $status = 'Expired';
        return ['id'=>$row['id'], 'userId'=>(int)$row['user_id'], 'name'=>$row['name'], 'email'=>$row['email'], 'status'=>$status, 'requestedAt'=>app_repo_iso($row['requested_at']), 'issuedAt'=>app_repo_iso($row['issued_at']), 'expiresAt'=>app_repo_iso($row['expires_at']), 'usedAt'=>app_repo_iso($row['used_at'])];
    }, $rows);
}
