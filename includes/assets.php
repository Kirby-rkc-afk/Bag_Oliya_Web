<?php
declare(strict_types=1);

/** Static delivery has no database or session dependency. */
function app_asset_accepts_gzip(string $header): bool {
    $wildcard = false;
    foreach (explode(',', strtolower($header)) as $entry) {
        $parts = array_map('trim', explode(';', $entry));
        $quality = 1.0;
        foreach (array_slice($parts, 1) as $part) {
            if (preg_match('/^q=([0-9.]+)$/D', $part, $match)) $quality = (float)$match[1];
        }
        if ($parts[0] === 'gzip') return $quality > 0 && $quality <= 1;
        if ($parts[0] === '*') $wildcard = $quality > 0 && $quality <= 1;
    }
    return $wildcard;
}

function app_asset_not_modified(string $etag, int $modified, array $server): bool {
    if (isset($server['HTTP_IF_NONE_MATCH'])) {
        foreach (explode(',', (string)$server['HTTP_IF_NONE_MATCH']) as $candidate) {
            $candidate = trim($candidate);
            if ($candidate === '*' || preg_replace('/^W\//', '', $candidate) === $etag) return true;
        }
        return false;
    }
    $since = isset($server['HTTP_IF_MODIFIED_SINCE']) ? strtotime((string)$server['HTTP_IF_MODIFIED_SINCE']) : false;
    return $since !== false && $modified <= $since;
}

/** Returns a response so path/cache/compression rules can be checked without HTTP. */
function app_asset_response(string $relative, array $server, ?string $root = null): array {
    $headers = [
        'Cache-Control'=>'no-store', 'X-Content-Type-Options'=>'nosniff',
        'X-Frame-Options'=>'SAMEORIGIN', 'Referrer-Policy'=>'strict-origin-when-cross-origin',
        'Permissions-Policy'=>'geolocation=(), camera=(), microphone=(), payment=()',
    ];
    $error = static function (int $status) use ($headers): array { return ['status'=>$status,'headers'=>$headers,'body'=>'']; };
    $method = strtoupper((string)($server['REQUEST_METHOD'] ?? 'GET'));
    if (!in_array($method, ['GET', 'HEAD'], true)) {
        $response = $error(405); $response['headers']['Allow'] = 'GET, HEAD'; return $response;
    }
    $types = ['css'=>'text/css; charset=utf-8','js'=>'text/javascript; charset=utf-8','svg'=>'image/svg+xml','png'=>'image/png','jpg'=>'image/jpeg','jpeg'=>'image/jpeg','webp'=>'image/webp','ico'=>'image/x-icon','ttf'=>'font/ttf','woff'=>'font/woff','woff2'=>'font/woff2'];
    if (str_contains($relative, '..') || !preg_match('#^assets/(?:[a-zA-Z0-9_-]+/)*[a-zA-Z0-9_.-]+\.([a-zA-Z0-9]+)$#D', $relative, $match)) return $error(404);
    $extension = strtolower($match[1]);
    if (!isset($types[$extension])) return $error(404);
    $root ??= dirname(__DIR__);
    $assets = realpath($root.'/assets'); $path = realpath($root.'/'.$relative);
    if ($assets === false || $path === false || !is_file($path)) return $error(404);
    $prefix = str_replace('\\', '/', $assets).'/'; $resolved = str_replace('\\', '/', $path);
    if (DIRECTORY_SEPARATOR === '\\') { $prefix = strtolower($prefix); $resolved = strtolower($resolved); }
    if (!str_starts_with($resolved, $prefix)) return $error(404);
    $body = file_get_contents($path);
    if ($body === false) return $error(404);
    $modified = (int)filemtime($path);
    $headers['Content-Type'] = $types[$extension];
    // Stable JS/CSS URLs revalidate on every visit, including imported modules.
    // The sharing gate must never be bypassed by a shared/edge asset cache.
    $sharing = function_exists('app_sharing_enabled') ? app_sharing_enabled() : (getenv('APP_ENV') === 'sharing' || getenv('APP_SHARE_MODE') === '1');
    $visibility = $sharing ? 'private' : 'public';
    $headers['Cache-Control'] = in_array($extension, ['css','js'], true)
        ? $visibility.', max-age=0, must-revalidate'
        : $visibility.', max-age=604800, stale-while-revalidate=86400';
    if (in_array($extension, ['css','js','svg','ttf'], true)) {
        $headers['Vary'] = 'Accept-Encoding';
        if (strlen($body) >= 256 && function_exists('gzencode') && app_asset_accepts_gzip((string)($server['HTTP_ACCEPT_ENCODING'] ?? ''))) {
            $compressed = gzencode($body, 6);
            if ($compressed !== false && strlen($compressed) < strlen($body)) {
                $body = $compressed; $headers['Content-Encoding'] = 'gzip';
            }
        }
    }
    $headers['ETag'] = '"'.hash('sha256', $body).'"';
    $headers['Last-Modified'] = gmdate('D, d M Y H:i:s', $modified).' GMT';
    if (app_asset_not_modified($headers['ETag'], $modified, $server)) return ['status'=>304,'headers'=>$headers,'body'=>''];
    $headers['Content-Length'] = (string)strlen($body);
    return ['status'=>200,'headers'=>$headers,'body'=>$method === 'HEAD' ? '' : $body];
}

function app_serve_asset(string $relative, array $server): void {
    $response = app_asset_response($relative, $server);
    http_response_code($response['status']);
    foreach ($response['headers'] as $name => $value) header($name.': '.$value);
    if ($response['body'] !== '') echo $response['body'];
}
