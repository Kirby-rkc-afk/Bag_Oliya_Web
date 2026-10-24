<?php
declare(strict_types=1);
require_once __DIR__.'/includes/pages.php';
$path=parse_url($_SERVER['REQUEST_URI'] ?? '',PHP_URL_PATH);
$name=basename(is_string($path) ? $path : '');
if(!preg_match('/\A([a-z-]+)\.html\z/',$name,$match)) { http_response_code(404); exit; }
$page=$match[1].'.php';
if(!array_key_exists($page,app_pages())) { http_response_code(404); exit; }
$query=$_SERVER['QUERY_STRING'] ?? '';
header('Location: '.$page.($query!=='' ? '?'.$query : ''),true,308);
exit;
