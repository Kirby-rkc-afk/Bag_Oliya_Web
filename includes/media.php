<?php
declare(strict_types=1);
function app_store_media(string $value, bool $private = false): string {
    if ($value === '') return '';
    if (preg_match('#^assets/images/[a-zA-Z0-9_-]+\.(png|jpe?g|webp)$#', $value) && is_file(__DIR__.'/../'.$value)) return $value;
    if (preg_match('#^api/media\.php\?file=([a-f0-9]{40}\.(?:jpg|png|webp|pdf))$#', $value, $match)) {
        $metadata = __DIR__.'/../storage/media/'.$match[1].'.json';
        if (!is_file($metadata)) app_fail('This uploaded file is no longer available.');
        $info = json_decode(file_get_contents($metadata), true);
        if (!empty($info['private']) && !app_id($info['owner'], $_SESSION['user_id'] ?? '')) {
            $actor = app_require_actor(app_load_state(app_db()));
            if ($actor['role'] !== 'Administrator') app_fail('You cannot use another account’s private file.', 403);
        }
        return $value;
    }
    if (!preg_match('#^data:(image/(?:jpeg|png|webp)|application/pdf);base64,([A-Za-z0-9+/=\r\n]+)$#', $value, $match)) app_fail('Choose a JPG, PNG, or WebP image, or a PDF proof.');
    $bytes = base64_decode($match[2], true);
    if ($bytes === false || strlen($bytes) > 2097152 || strlen($bytes) < 1) app_fail('Each uploaded file must be no larger than 2 MB.');
    $mime = (new finfo(FILEINFO_MIME_TYPE))->buffer($bytes);
    $types = ['image/jpeg'=>'jpg','image/png'=>'png','image/webp'=>'webp'];
    if ($private) $types['application/pdf'] = 'pdf';
    if ($mime !== $match[1] || !isset($types[$mime])) app_fail('The file contents do not match an allowed file type.');
    if ($mime !== 'application/pdf') {
        $image = @getimagesizefromstring($bytes);
        if (!$image || $image[0] > 8000 || $image[1] > 8000) app_fail('Choose an image no larger than 8000 pixels on either side.');
    }
    $directory = __DIR__.'/../storage/media';
    if (!is_dir($directory)) mkdir($directory, 0700, true);
    $name = bin2hex(random_bytes(20)).'.'.$types[$mime];
    file_put_contents($directory.'/'.$name, $bytes, LOCK_EX);
    file_put_contents($directory.'/'.$name.'.json', json_encode(['owner'=>$_SESSION['user_id'] ?? null,'private'=>$private,'mime'=>$mime]), LOCK_EX);
    return 'api/media.php?file='.$name;
}
