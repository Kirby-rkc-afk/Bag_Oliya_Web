<?php
// Router for the PHP development server. Apache uses .htaccess instead.
require_once __DIR__.'/includes/pages.php';
require_once __DIR__.'/includes/assets.php';
header('Cache-Control: no-store');
app_share_guard();
$path=rawurldecode(parse_url($_SERVER['REQUEST_URI'],PHP_URL_PATH));
if(str_contains($path,'..') || str_contains($path,'\\') || preg_match('#(?:^|/)\.[^/]*#',$path)) { http_response_code(404); return true; }
if($path==='/') { require __DIR__.'/index.php'; return true; }
if(preg_match('#^/([a-z-]+)\.html$#',$path,$match) && array_key_exists($match[1].'.php',app_pages())) { require __DIR__.'/legacy.php'; return true; }
if(array_key_exists(ltrim($path,'/'),app_pages()) && $path==='/'.basename($path)) { require __DIR__.$path; return true; }
if(in_array($path,['/api/index.php','/api/media.php','/api/assets.php'],true)) { require __DIR__.$path; return true; }
if(str_starts_with($path,'/assets/')) { app_serve_asset(ltrim($path,'/'), $_SERVER); return true; }
http_response_code(404); return true;
