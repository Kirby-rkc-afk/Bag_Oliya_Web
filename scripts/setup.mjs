import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
const php = process.env.PHP_BINARY || (existsSync('C:/xampp/php/php.exe') ? 'C:/xampp/php/php.exe' : 'php');
const result = spawnSync(php, ['scripts/setup.php', ...process.argv.slice(2)], { stdio: 'inherit', windowsHide: true });
if (result.error) console.error(result.error.message);
process.exit(result.status ?? 1);
