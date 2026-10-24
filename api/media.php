<?php
declare(strict_types=1);
require_once __DIR__.'/../includes/bootstrap.php';
require_once __DIR__.'/../includes/repository.php';
app_share_guard();
header('Cache-Control: private, no-store');
if (!in_array($_SERVER['REQUEST_METHOD'] ?? 'GET', ['GET','HEAD'], true)) { header('Allow: GET, HEAD'); http_response_code(405); exit; }
$name = $_GET['file'] ?? '';
if (!is_string($name) || !preg_match('/^[a-f0-9]{40}\.(jpg|png|webp|pdf)$/', $name)) { http_response_code(404); exit; }
$path = __DIR__.'/../storage/media/'.$name;
if (!is_file($path) || !is_file($path.'.json')) { http_response_code(404); exit; }
$info = json_decode(file_get_contents($path.'.json'), true);
$types = ['jpg'=>'image/jpeg','png'=>'image/png','webp'=>'image/webp','pdf'=>'application/pdf'];
$extension = pathinfo($name, PATHINFO_EXTENSION);
if (!is_array($info) || !is_bool($info['private'] ?? null) || ($info['mime'] ?? '') !== ($types[$extension] ?? null)) { http_response_code(404); exit; }
if ($info['private']) {
    app_session();
    try { $actor = app_require_actor(app_load_state(app_db())); if (!app_id($actor['id'], $info['owner']) && $actor['role'] !== 'Administrator') app_fail('Access denied.',403); }
    catch (Throwable $error) { http_response_code(403); exit; }
}
header('X-Content-Type-Options: nosniff');
header('Content-Type: '.$info['mime']);
header('Content-Disposition: inline; filename="'.$name.'"');
header('Content-Length: '.filesize($path));
if (session_status() === PHP_SESSION_ACTIVE) session_write_close();
if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'HEAD') readfile($path);
