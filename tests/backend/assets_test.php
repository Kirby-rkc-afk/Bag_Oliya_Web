<?php
declare(strict_types=1);
// Pure file/HTTP response checks: no sessions, database or server is opened.
require_once __DIR__.'/../../includes/assets.php';
function asset_same($actual, $expected, string $label): void {
    if ($actual !== $expected) throw new RuntimeException($label.' failed.');
}
$originalEnv = getenv('APP_ENV'); $originalSharing = getenv('APP_SHARE_MODE');
putenv('APP_ENV=testing'); putenv('APP_SHARE_MODE=0');
try {
    $identity = app_asset_response('assets/css/styles.css', ['REQUEST_METHOD'=>'GET']);
    asset_same($identity['status'], 200, 'Stylesheet exists');
    asset_same($identity['headers']['Cache-Control'], 'public, max-age=0, must-revalidate', 'Stable source revalidates');
    asset_same($identity['headers']['X-Content-Type-Options'], 'nosniff', 'Static security header');
    $gzip = app_asset_response('assets/css/styles.css', ['REQUEST_METHOD'=>'GET','HTTP_ACCEPT_ENCODING'=>'br, gzip']);
    asset_same($gzip['headers']['Content-Encoding'], 'gzip', 'Compression negotiated');
    asset_same($gzip['headers']['Vary'], 'Accept-Encoding', 'Encoding varies in caches');
    asset_same(gzdecode($gzip['body']), $identity['body'], 'Gzip preserves exact stylesheet bytes');
    asset_same(strlen($gzip['body']) < strlen($identity['body']), true, 'Payload shrinks');
    asset_same($gzip['headers']['ETag'] === $identity['headers']['ETag'], false, 'Representations use separate validators');
    $disabled = app_asset_response('assets/css/styles.css', ['REQUEST_METHOD'=>'GET','HTTP_ACCEPT_ENCODING'=>'gzip;q=0, *;q=1']);
    asset_same(isset($disabled['headers']['Content-Encoding']), false, 'Explicit gzip opt-out respected');
    $notModified = app_asset_response('assets/css/styles.css', ['REQUEST_METHOD'=>'GET','HTTP_IF_NONE_MATCH'=>'W/'.$identity['headers']['ETag']]);
    asset_same($notModified['status'], 304, 'Matching weak cache validator');
    asset_same($notModified['body'], '', '304 has no response body');
    $different = app_asset_response('assets/css/styles.css', ['REQUEST_METHOD'=>'GET','HTTP_IF_NONE_MATCH'=>'"old-release"','HTTP_IF_MODIFIED_SINCE'=>'Wed, 01 Jan 2099 00:00:00 GMT']);
    asset_same($different['status'], 200, 'Changed content ETag takes precedence over date');
    $head = app_asset_response('assets/css/styles.css', ['REQUEST_METHOD'=>'HEAD']);
    asset_same($head['body'], '', 'HEAD has no response body');
    asset_same($head['headers']['Content-Length'], $identity['headers']['Content-Length'], 'HEAD advertises representation size');
    asset_same(app_asset_response('assets/css/styles.css', ['REQUEST_METHOD'=>'POST'])['status'], 405, 'Asset writes rejected');
    asset_same(app_asset_response('assets/../config/example.php', [])['status'], 404, 'Traversal rejected');
    asset_same(app_asset_response('assets/css/../../README.md', [])['status'], 404, 'Non-asset files rejected');
    asset_same(app_asset_response('assets/js/payload.php', [])['status'], 404, 'Executable extension rejected');
    asset_same(app_asset_response('assets/images/not-found.webp', [])['headers']['Cache-Control'], 'no-store', 'Missing assets are not cached');
    $webp = app_asset_response('assets/images/hero-bags.webp', ['HTTP_ACCEPT_ENCODING'=>'gzip']);
    asset_same($webp['headers']['Content-Type'], 'image/webp', 'WebP MIME');
    asset_same(isset($webp['headers']['Content-Encoding']), false, 'Encoded image is not recompressed');
    asset_same(getimagesizefromstring($webp['body'])[0], 1536, 'Image width retained');
    asset_same(getimagesizefromstring($webp['body'])[1], 1024, 'Image height retained');
    putenv('APP_SHARE_MODE=1');
    asset_same(app_asset_response('assets/css/styles.css', [])['headers']['Cache-Control'], 'private, max-age=0, must-revalidate', 'Sharing source is browser-private');
    asset_same(app_asset_response('assets/images/hero-bags.webp', [])['headers']['Cache-Control'], 'private, max-age=604800, stale-while-revalidate=86400', 'Sharing images cannot enter shared caches');
    putenv('APP_SHARE_MODE=0'); putenv('APP_ENV=sharing');
    asset_same(app_asset_response('assets/js/image-assets.js', [])['headers']['Cache-Control'], 'private, max-age=0, must-revalidate', 'Dedicated sharing environment is private');
} finally {
    putenv($originalEnv === false ? 'APP_ENV' : 'APP_ENV='.$originalEnv);
    putenv($originalSharing === false ? 'APP_SHARE_MODE' : 'APP_SHARE_MODE='.$originalSharing);
}
echo "Static delivery checks passed.\n";
