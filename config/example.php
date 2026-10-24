<?php
// Copy to local.php only if your XAMPP connection differs from these defaults.
return [
    'db_host'=>'127.0.0.1', 'db_port'=>3306, 'db_name'=>'bagoliya_db', 'db_user'=>'root', 'db_password'=>'',
    // Enable only when this local hop is your controlled cloudflared proxy and
    // the origin is not publicly reachable. APP_TRUSTED_PROXY_IPS overrides it.
    // No forwarded HTTPS/client headers are trusted by default.
    'trusted_proxy_ips'=>[], // e.g. ['127.0.0.1', '::1']
];
