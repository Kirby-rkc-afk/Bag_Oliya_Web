<?php
declare(strict_types=1);
// Apache rewrites compressible public assets here; no session is opened.
require_once __DIR__.'/../includes/bootstrap.php';
require_once __DIR__.'/../includes/assets.php';
app_share_guard();
$file = $_GET['file'] ?? '';
app_serve_asset(is_string($file) ? 'assets/'.$file : '', $_SERVER);
