import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CATALOG_MOVIES, GENRES } from '../src/data/catalog';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const OUT_DIR = path.join(ROOT_DIR, 'xampp-htdocs');

function sqlEscape(value: string | null | undefined): string {
  if (value === null || value === undefined) return 'NULL';
  const escaped = value
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/\r/g, '\\r')
    .replace(/\n/g, '\\n');
  return `'${escaped}'`;
}

function generateMySqlDump(): string {
  const lines: string[] = [
    '-- Watchlistd MySQL / MariaDB Archival Database Dump for XAMPP',
    `-- Generated automatically with ${GENRES.length} genres and ${CATALOG_MOVIES.length} curated films`,
    '',
    'SET NAMES utf8mb4;',
    'SET FOREIGN_KEY_CHECKS = 0;',
    '',
    'CREATE DATABASE IF NOT EXISTS `watchlistd`',
    '  CHARACTER SET utf8mb4',
    '  COLLATE utf8mb4_unicode_ci;',
    'USE `watchlistd`;',
    '',
    'DROP TABLE IF EXISTS `chat_messages`;',
    'DROP TABLE IF EXISTS `password_resets`;',
    'DROP TABLE IF EXISTS `login_attempts`;',
    'DROP TABLE IF EXISTS `sessions`;',
    'DROP TABLE IF EXISTS `ratings`;',
    'DROP TABLE IF EXISTS `movie_genres`;',
    'DROP TABLE IF EXISTS `movies`;',
    'DROP TABLE IF EXISTS `genres`;',
    'DROP TABLE IF EXISTS `users`;',
    '',
    'CREATE TABLE `users` (',
    '  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,',
    '  `firebase_uid` VARCHAR(190) NULL UNIQUE,',
    '  `auth_provider` VARCHAR(32) NOT NULL DEFAULT \'password\',',
    '  `email` VARCHAR(190) NOT NULL UNIQUE,',
    '  `password_hash` VARCHAR(255) NOT NULL DEFAULT \'\',',
    '  `display_name` VARCHAR(120) NOT NULL,',
    '  `role` VARCHAR(16) NOT NULL DEFAULT \'member\',',
    '  `email_verified` TINYINT(1) NOT NULL DEFAULT 0,',
    '  `is_16_plus` TINYINT(1) NOT NULL DEFAULT 1,',
    '  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,',
    '  PRIMARY KEY (`id`)',
    ') ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;',
    '',
    'CREATE TABLE `genres` (',
    '  `id` INT UNSIGNED NOT NULL,',
    '  `tmdb_id` INT NOT NULL UNIQUE,',
    '  `name` VARCHAR(120) NOT NULL,',
    '  PRIMARY KEY (`id`)',
    ') ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;',
    '',
    'CREATE TABLE `movies` (',
    '  `id` INT UNSIGNED NOT NULL,',
    '  `tmdb_id` INT NOT NULL UNIQUE,',
    '  `title` VARCHAR(255) NOT NULL,',
    '  `overview` TEXT NOT NULL,',
    '  `release_year` INT NOT NULL,',
    '  `director` VARCHAR(180) NOT NULL,',
    '  `runtime_min` INT NOT NULL,',
    '  `country` VARCHAR(120) NOT NULL,',
    '  `poster_path` VARCHAR(512) NULL,',
    '  `vote_avg` DOUBLE NOT NULL,',
    '  `vote_count` INT NOT NULL,',
    '  `popularity` DOUBLE NOT NULL,',
    '  `motif` VARCHAR(64) NOT NULL,',
    '  `palette_json` VARCHAR(255) NOT NULL,',
    '  `visual_note` TEXT NOT NULL,',
    '  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,',
    '  PRIMARY KEY (`id`),',
    '  INDEX `idx_movies_title` (`title`(190)),',
    '  INDEX `idx_movies_director` (`director`(180)),',
    '  INDEX `idx_movies_year` (`release_year`),',
    '  INDEX `idx_movies_popularity` (`popularity`)',
    ') ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;',
    '',
    'CREATE TABLE `movie_genres` (',
    '  `movie_id` INT UNSIGNED NOT NULL,',
    '  `genre_id` INT UNSIGNED NOT NULL,',
    '  PRIMARY KEY (`movie_id`, `genre_id`),',
    '  INDEX `idx_movie_genres_genre` (`genre_id`),',
    '  CONSTRAINT `fk_mg_movie` FOREIGN KEY (`movie_id`) REFERENCES `movies` (`id`) ON DELETE CASCADE,',
    '  CONSTRAINT `fk_mg_genre` FOREIGN KEY (`genre_id`) REFERENCES `genres` (`id`) ON DELETE CASCADE',
    ') ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;',
    '',
    'CREATE TABLE `ratings` (',
    '  `user_id` INT UNSIGNED NOT NULL,',
    '  `movie_id` INT UNSIGNED NOT NULL,',
    '  `rating` TINYINT UNSIGNED NOT NULL,',
    '  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,',
    '  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,',
    '  PRIMARY KEY (`user_id`, `movie_id`),',
    '  INDEX `idx_ratings_movie` (`movie_id`),',
    '  CONSTRAINT `fk_ratings_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,',
    '  CONSTRAINT `fk_ratings_movie` FOREIGN KEY (`movie_id`) REFERENCES `movies` (`id`) ON DELETE CASCADE',
    ') ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;',
    '',
    'CREATE TABLE `chat_messages` (',
    '  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,',
    '  `user_id` INT UNSIGNED NOT NULL,',
    '  `role` VARCHAR(16) NOT NULL,',
    '  `content` TEXT NOT NULL,',
    '  `sources_json` TEXT NOT NULL,',
    '  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,',
    '  PRIMARY KEY (`id`),',
    '  INDEX `idx_chat_messages_user` (`user_id`, `created_at`),',
    '  CONSTRAINT `fk_chat_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE',
    ') ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;',
    '',
    'CREATE TABLE `sessions` (',
    '  `token_hash` CHAR(64) NOT NULL,',
    '  `user_id` INT UNSIGNED NOT NULL,',
    '  `csrf_token` CHAR(64) NOT NULL,',
    '  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,',
    '  `expires_at` DATETIME NOT NULL,',
    '  PRIMARY KEY (`token_hash`),',
    '  INDEX `idx_sessions_user` (`user_id`),',
    '  CONSTRAINT `fk_sessions_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE',
    ') ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;',
    '',
    'CREATE TABLE `login_attempts` (',
    '  `ip` VARCHAR(45) NOT NULL,',
    '  `email` VARCHAR(145) NOT NULL,',
    '  `attempts` INT NOT NULL DEFAULT 0,',
    '  `locked_until` BIGINT NULL,',
    '  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,',
    '  PRIMARY KEY (`ip`, `email`)',
    ') ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;',
    '',
    'CREATE TABLE `password_resets` (',
    '  `token_hash` CHAR(64) NOT NULL,',
    '  `user_id` INT UNSIGNED NOT NULL,',
    '  `expires_at` BIGINT NOT NULL,',
    '  `used` TINYINT(1) NOT NULL DEFAULT 0,',
    '  PRIMARY KEY (`token_hash`),',
    '  CONSTRAINT `fk_resets_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE',
    ') ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;',
    '',
    '-- Seed Genres',
    'INSERT INTO `genres` (`id`, `tmdb_id`, `name`) VALUES',
  ];

  const genreValues = GENRES.map(
    (g) => `  (${g.id}, ${g.tmdb_id}, ${sqlEscape(g.name)})`
  );
  lines.push(`${genreValues.join(',\n')};`, '');

  lines.push(
    '-- Seed Curated Films',
    'INSERT INTO `movies` (`id`, `tmdb_id`, `title`, `overview`, `release_year`, `director`, `runtime_min`, `country`, `poster_path`, `vote_avg`, `vote_count`, `popularity`, `motif`, `palette_json`, `visual_note`) VALUES'
  );
  const movieValues = CATALOG_MOVIES.map((m) =>
    [
      '  (',
      `${m.id}, `,
      `${m.tmdb_id}, `,
      `${sqlEscape(m.title)}, `,
      `${sqlEscape(m.overview)}, `,
      `${m.release_year}, `,
      `${sqlEscape(m.director)}, `,
      `${m.runtime_min}, `,
      `${sqlEscape(m.country)}, `,
      `${sqlEscape(m.poster_path)}, `,
      `${m.vote_avg}, `,
      `${m.vote_count}, `,
      `${m.popularity}, `,
      `${sqlEscape(m.motif)}, `,
      `${sqlEscape(JSON.stringify(m.palette))}, `,
      `${sqlEscape(m.visual_note)}`,
      ')',
    ].join('')
  );
  lines.push(`${movieValues.join(',\n')};`, '');

  lines.push(
    '-- Seed Movie-Genre Relations',
    'INSERT INTO `movie_genres` (`movie_id`, `genre_id`) VALUES'
  );
  const mgValues: string[] = [];
  for (const m of CATALOG_MOVIES) {
    for (const g of m.genres) {
      mgValues.push(`  (${m.id}, ${g.id})`);
    }
  }
  lines.push(`${mgValues.join(',\n')};`, '');
  lines.push('SET FOREIGN_KEY_CHECKS = 1;', '');

  return lines.join('\n');
}

const HTACCESS_CONTENT = `# Watchlistd Apache Configuration for XAMPP htdocs
DirectoryIndex index.html

# Security Headers
<IfModule mod_headers.c>
  Header always set X-Content-Type-Options "nosniff"
  Header always set X-Frame-Options "SAMEORIGIN"
  Header always set Referrer-Policy "strict-origin-when-cross-origin"
</IfModule>

# Block direct HTTP access to configuration, database helpers, SQL dumps, and docs
<FilesMatch "^(config|config\\.example|db)\\.php$">
  Require all denied
</FilesMatch>
<FilesMatch "\\.(sql|env|bak|log)$">
  Require all denied
</FilesMatch>

<IfModule mod_rewrite.c>
  RewriteEngine On

  # Pass Authorization header to PHP for Bearer session tokens
  RewriteRule .* - [E=HTTP_AUTHORIZATION:%{HTTP:Authorization}]

  # Block direct access to SQL dump folder
  RewriteRule ^database/ - [F,L]

  # Route all /api/* requests to PHP REST router
  RewriteRule ^api/(.*)$ api/index.php?route=$1 [QSA,L]

  # Resolve relative Vite asset bundles cleanly even on deep SPA routes (e.g. /watchlistd/movie/42)
  RewriteCond %{REQUEST_FILENAME} !-f
  RewriteRule ^.+/(assets/.+)$ $1 [L]
  RewriteCond %{REQUEST_FILENAME} !-f
  RewriteRule ^.+/(src/assets/.+)$ $1 [L]
  RewriteCond %{REQUEST_FILENAME} !-f
  RewriteRule ^.+/(firebase-local\.js)$ $1 [L]

  # SPA fallback: serve index.html for client-side routes
  RewriteCond %{REQUEST_FILENAME} !-f
  RewriteCond %{REQUEST_FILENAME} !-d
  RewriteRule ^ index.html [L]
</IfModule>
`;

function buildConfigPhpContent(firebaseProjectId: string): string {
  const safeProjectId = firebaseProjectId.replace(/[^a-zA-Z0-9_-]/g, '');
  return `<?php
declare(strict_types=1);

/**
 * Watchlistd Local XAMPP Configuration.
 * Defaults match a standard local XAMPP MySQL installation (root with empty password).
 * Add a server-side GEMINI_API_KEY via Apache SetEnv or below to enable live Google Search
 * grounding inside the Cinema Concierge drawer.
 */
return [
    'db_host' => getenv('DB_HOST') ?: '127.0.0.1',
    'db_port' => (int) (getenv('DB_PORT') ?: 3306),
    'db_name' => getenv('DB_NAME') ?: 'watchlistd',
    'db_user' => getenv('DB_USER') ?: 'root',
    'db_pass' => getenv('DB_PASS') !== false ? (string) getenv('DB_PASS') : '',
    'firebase_project_id' => getenv('FIREBASE_PROJECT_ID') ?: '${safeProjectId}',
    'gemini_api_key' => getenv('GEMINI_API_KEY') ?: '',
    'gemini_model' => 'gemini-4-hydrogen',
    'admin_username' => getenv('ADMIN_USERNAME') ?: '',
    'admin_password' => getenv('ADMIN_PASSWORD') ?: '',
];
`;
}

const DB_PHP_CONTENT = `<?php
declare(strict_types=1);

function watchlistd_config(): array
{
    static $config = null;
    if ($config !== null) {
        return $config;
    }
    $localFile = __DIR__ . '/config.php';
    $exampleFile = __DIR__ . '/config.example.php';
    $config = file_exists($localFile) ? require $localFile : require $exampleFile;
    return $config;
}

function watchlistd_split_sql(string $sql): array
{
    $statements = [];
    $buffer = '';
    $inSingle = false;
    $inDouble = false;
    $len = strlen($sql);

    for ($i = 0; $i < $len; $i++) {
        $ch = $sql[$i];
        $next = ($i + 1 < $len) ? $sql[$i + 1] : '';

        if (!$inSingle && !$inDouble && $ch === '-' && $next === '-') {
            while ($i < $len && $sql[$i] !== "\\n") {
                $i++;
            }
            continue;
        }

        if ($ch === "\\\\" && ($inSingle || $inDouble)) {
            $buffer .= $ch . $next;
            $i++;
            continue;
        }

        if ($ch === "'" && !$inDouble) {
            $inSingle = !$inSingle;
            $buffer .= $ch;
            continue;
        }
        if ($ch === '"' && !$inSingle) {
            $inDouble = !$inDouble;
            $buffer .= $ch;
            continue;
        }

        if ($ch === ';' && !$inSingle && !$inDouble) {
            $trimmed = trim($buffer);
            if ($trimmed !== '') {
                $statements[] = $trimmed;
            }
            $buffer = '';
            continue;
        }

        $buffer .= $ch;
    }

    $trimmed = trim($buffer);
    if ($trimmed !== '') {
        $statements[] = $trimmed;
    }
    return $statements;
}

function watchlistd_bootstrap_schema(array $cfg): void
{
    $sqlFile = dirname(__DIR__) . '/database/watchlistd_mysql.sql';
    if (!is_file($sqlFile)) {
        return;
    }

    $rootDsn = sprintf('mysql:host=%s;port=%d;charset=utf8mb4', $cfg['db_host'], $cfg['db_port']);
    $rootPdo = new PDO($rootDsn, $cfg['db_user'], $cfg['db_pass'], [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);

    $dbName = preg_replace('/[^a-zA-Z0-9_]/', '', (string) $cfg['db_name']) ?: 'watchlistd';
    $sql = file_get_contents($sqlFile);
    if ($sql === false) {
        return;
    }

    if ($dbName !== 'watchlistd') {
        $sql = str_replace('\`watchlistd\`', '\`' . $dbName . '\`', $sql);
    }

    foreach (watchlistd_split_sql($sql) as $stmt) {
        $rootPdo->exec($stmt);
    }
}

function watchlistd_pdo(): PDO
{
    static $pdo = null;
    if ($pdo instanceof PDO) {
        return $pdo;
    }

    $cfg = watchlistd_config();
    $dsn = sprintf(
        'mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4',
        $cfg['db_host'],
        $cfg['db_port'],
        $cfg['db_name']
    );

    $opts = [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ];

    try {
        $pdo = new PDO($dsn, $cfg['db_user'], $cfg['db_pass'], $opts);
    } catch (PDOException $e) {
        $msg = $e->getMessage();
        if (strpos($msg, '1049') !== false || stripos($msg, 'Unknown database') !== false) {
            watchlistd_bootstrap_schema($cfg);
            $pdo = new PDO($dsn, $cfg['db_user'], $cfg['db_pass'], $opts);
        } else {
            throw $e;
        }
    }

    // If database existed but tables were never imported yet, auto-seed them once.
    try {
        $pdo->query('SELECT 1 FROM movies LIMIT 1');
    } catch (PDOException $e) {
        $msg = $e->getMessage();
        if (strpos($msg, '1146') !== false || stripos($msg, "doesn't exist") !== false) {
            watchlistd_bootstrap_schema($cfg);
        } else {
            throw $e;
        }
    }

    return $pdo;
}
`;

const API_INDEX_PHP = `<?php
declare(strict_types=1);

require_once __DIR__ . '/db.php';

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');

const SESSION_COOKIE_NAME = 'watchlistd_session';
const SESSION_TTL_SECONDS = 1209600; // 14 days
const LOGIN_LOCK_THRESHOLD = 5;
const LOGIN_LOCK_SECONDS = 900; // 15 minutes

function send_json(int $status, array $payload): void
{
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function read_json_body(): array
{
    $raw = file_get_contents('php://input');
    if ($raw === false || trim($raw) === '') {
        return [];
    }
    $decoded = json_decode($raw, true);
    return is_array($decoded) ? $decoded : [];
}

function safe_strlen(string $value): int
{
    return function_exists('mb_strlen') ? mb_strlen($value, 'UTF-8') : strlen($value);
}

function configure_curl_ssl($ch): void
{
    $caInfo = trim((string) ini_get('curl.cainfo'));
    if ($caInfo === '') {
        $caInfo = trim((string) ini_get('openssl.cafile'));
    }
    if ($caInfo === '' || !is_file($caInfo)) {
        $candidates = [
            'C:\\\\xampp\\\\apache\\\\bin\\\\curl-ca-bundle.crt',
            'C:\\\\xampp\\\\php\\\\extras\\\\ssl\\\\cacert.pem',
            'C:\\\\xampp\\\\perl\\\\vendor\\\\lib\\\\Mozilla\\\\CA\\\\cacert.pem',
            '/Applications/XAMPP/xamppfiles/share/curl/curl-ca-bundle.crt',
            '/opt/lampp/share/curl/curl-ca-bundle.crt',
            '/etc/ssl/certs/ca-certificates.crt',
            '/etc/pki/tls/certs/ca-bundle.crt',
        ];
        foreach ($candidates as $path) {
            if (is_file($path)) {
                $caInfo = $path;
                break;
            }
        }
    }
    if ($caInfo !== '' && is_file($caInfo)) {
        curl_setopt($ch, CURLOPT_CAINFO, $caInfo);
    }
}

function get_client_ip(): string
{
    return substr((string) ($_SERVER['REMOTE_ADDR'] ?? '127.0.0.1'), 0, 45);
}

function get_bearer_token(): ?string
{
    $header = $_SERVER['HTTP_AUTHORIZATION']
        ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION']
        ?? '';
    if ($header === '' && function_exists('apache_request_headers')) {
        $headers = apache_request_headers();
        if (is_array($headers)) {
            foreach ($headers as $k => $v) {
                if (strtolower((string) $k) === 'authorization') {
                    $header = (string) $v;
                    break;
                }
            }
        }
    }
    if (preg_match('/^Bearer\\s+(.+)$/i', trim((string) $header), $matches)) {
        return trim($matches[1]);
    }
    return null;
}

function base64url_decode(string $data): string
{
    $remainder = strlen($data) % 4;
    if ($remainder > 0) {
        $data .= str_repeat('=', 4 - $remainder);
    }
    $decoded = base64_decode(strtr($data, '-_', '+/'), true);
    return $decoded === false ? '' : $decoded;
}

function fetch_firebase_public_certs(): array
{
    $cacheFile = rtrim(sys_get_temp_dir(), '/\\\\') . DIRECTORY_SEPARATOR . 'watchlistd_firebase_certs.json';
    if (is_file($cacheFile) && (time() - (int) filemtime($cacheFile)) < 3600) {
        $cached = json_decode((string) file_get_contents($cacheFile), true);
        if (is_array($cached) && count($cached) > 0) {
            return $cached;
        }
    }

    if (!function_exists('curl_init')) {
        return [];
    }

    $ch = curl_init('https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com');
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => 10,
    ]);
    configure_curl_ssl($ch);
    $body = curl_exec($ch);
    $httpCode = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);

    if ($body === false || $httpCode !== 200) {
        return [];
    }
    $certs = json_decode($body, true);
    if (!is_array($certs) || count($certs) === 0) {
        return [];
    }
    @file_put_contents($cacheFile, $body);
    return $certs;
}

function verify_firebase_id_token(string $jwt, string $projectId): ?array
{
    if ($projectId === '' || !function_exists('openssl_verify')) {
        return null;
    }
    $parts = explode('.', $jwt);
    if (count($parts) !== 3) {
        return null;
    }
    [$h64, $p64, $s64] = $parts;
    $header = json_decode(base64url_decode($h64), true);
    $payload = json_decode(base64url_decode($p64), true);
    $signature = base64url_decode($s64);

    if (!is_array($header) || !is_array($payload) || $signature === '') {
        return null;
    }
    if (($header['alg'] ?? '') !== 'RS256' || empty($header['kid'])) {
        return null;
    }

    $now = time();
    $aud = (string) ($payload['aud'] ?? '');
    $iss = (string) ($payload['iss'] ?? '');
    $sub = (string) ($payload['sub'] ?? '');
    $exp = (int) ($payload['exp'] ?? 0);
    $iat = (int) ($payload['iat'] ?? 0);

    if ($aud !== $projectId || $iss !== 'https://securetoken.google.com/' . $projectId) {
        return null;
    }
    if ($sub === '' || $exp <= $now || $iat > $now + 300) {
        return null;
    }

    $certs = fetch_firebase_public_certs();
    $kid = (string) $header['kid'];
    if (!isset($certs[$kid])) {
        return null;
    }

    $pubKey = openssl_pkey_get_public($certs[$kid]);
    if ($pubKey === false) {
        return null;
    }
    $valid = openssl_verify($h64 . '.' . $p64, $signature, $pubKey, OPENSSL_ALGO_SHA256);
    if ($valid !== 1) {
        return null;
    }

    return [
        'uid' => $sub,
        'email' => strtolower(trim((string) ($payload['email'] ?? ($sub . '@firebase.local')))),
        'name' => trim((string) ($payload['name'] ?? '')),
    ];
}

function format_user_row(PDO $pdo, array $row): array
{
    $id = (int) $row['id'];
    $rCountStmt = $pdo->prepare('SELECT COUNT(*) FROM ratings WHERE user_id = ?');
    $rCountStmt->execute([$id]);
    $ratingsCount = (int) $rCountStmt->fetchColumn();
    $verified = (int) ($row['email_verified'] ?? 0) === 1;

    return [
        'id' => $id,
        'email' => $row['email'],
        'display_name' => $row['display_name'],
        'role' => ($row['role'] ?? 'member') === 'admin' ? 'admin' : 'member',
        'email_verified' => $verified ? 1 : 0,
        'email_verified_at' => $verified ? ($row['created_at'] ?? gmdate('c')) : null,
        'is_16_plus' => (int) ($row['is_16_plus'] ?? 1),
        'auth_provider' => ($row['auth_provider'] ?? '') ?: 'password',
        'ratings_count' => $ratingsCount,
        'created_at' => $row['created_at'] ?? gmdate('c'),
    ];
}

function get_or_create_firebase_user(PDO $pdo, array $claims): array
{
    $uid = $claims['uid'];
    $email = $claims['email'];
    $displayName = $claims['name'] !== '' ? $claims['name'] : explode('@', $email)[0];

    $stmt = $pdo->prepare(
        'SELECT id, email, display_name, role, email_verified, is_16_plus, auth_provider, created_at
         FROM users WHERE firebase_uid = ? OR email = ? LIMIT 1'
    );
    $stmt->execute([$uid, $email]);
    $row = $stmt->fetch();

    if ($row) {
        $pdo->prepare("UPDATE users SET firebase_uid = ?, auth_provider = 'google', email_verified = 1 WHERE id = ?")
            ->execute([$uid, (int) $row['id']]);
        $row['auth_provider'] = 'google';
        $row['email_verified'] = 1;
        return format_user_row($pdo, $row);
    }

    $ins = $pdo->prepare(
        "INSERT INTO users (firebase_uid, auth_provider, email, password_hash, display_name, role, email_verified, is_16_plus)
         VALUES (?, 'google', ?, '', ?, 'member', 1, 1)"
    );
    $ins->execute([$uid, $email, substr($displayName, 0, 80)]);
    $newId = (int) $pdo->lastInsertId();

    $uStmt = $pdo->prepare(
        'SELECT id, email, display_name, role, email_verified, is_16_plus, auth_provider, created_at
         FROM users WHERE id = ? LIMIT 1'
    );
    $uStmt->execute([$newId]);
    return format_user_row($pdo, $uStmt->fetch());
}

function set_session_cookie(string $token, int $maxAgeSeconds): void
{
    $secure = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off');
    setcookie(SESSION_COOKIE_NAME, $token, [
        'expires' => $maxAgeSeconds > 0 ? time() + $maxAgeSeconds : time() - 3600,
        'path' => '/',
        'secure' => $secure,
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
}

function create_user_session(PDO $pdo, int $userId): array
{
    $rawToken = bin2hex(random_bytes(32));
    $tokenHash = hash('sha256', $rawToken);
    $csrfToken = bin2hex(random_bytes(32));
    $expiresAt = gmdate('Y-m-d H:i:s', time() + SESSION_TTL_SECONDS);

    $stmt = $pdo->prepare(
        'INSERT INTO sessions (token_hash, user_id, csrf_token, expires_at) VALUES (?, ?, ?, ?)'
    );
    $stmt->execute([$tokenHash, $userId, $csrfToken, $expiresAt]);
    set_session_cookie($rawToken, SESSION_TTL_SECONDS);

    return [
        'sessionToken' => $rawToken,
        'csrfToken' => $csrfToken,
    ];
}

function resolve_auth(PDO $pdo): ?array
{
    $bearerToken = get_bearer_token();
    $rawToken = $bearerToken;
    $viaBearer = $bearerToken !== null;

    if ($rawToken !== null && substr_count($rawToken, '.') === 2) {
        $cfg = watchlistd_config();
        $projectId = trim((string) ($cfg['firebase_project_id'] ?? ''));
        $claims = verify_firebase_id_token($rawToken, $projectId);
        if ($claims !== null) {
            $user = get_or_create_firebase_user($pdo, $claims);
            return [
                'tokenHash' => '',
                'csrfToken' => '',
                'viaBearer' => true,
                'viaFirebase' => true,
                'user' => $user,
            ];
        }
        return null;
    }

    if ($rawToken === null && !empty($_COOKIE[SESSION_COOKIE_NAME])) {
        $rawToken = (string) $_COOKIE[SESSION_COOKIE_NAME];
    }
    if ($rawToken === null || $rawToken === '') {
        return null;
    }

    $tokenHash = hash('sha256', $rawToken);
    $stmt = $pdo->prepare(
        'SELECT s.token_hash, s.csrf_token, s.expires_at,
                u.id, u.email, u.display_name, u.role, u.email_verified, u.is_16_plus, u.auth_provider, u.created_at
         FROM sessions s
         INNER JOIN users u ON u.id = s.user_id
         WHERE s.token_hash = ?
         LIMIT 1'
    );
    $stmt->execute([$tokenHash]);
    $row = $stmt->fetch();
    if (!$row) {
        return null;
    }

    if (strtotime($row['expires_at'] . ' UTC') < time()) {
        $del = $pdo->prepare('DELETE FROM sessions WHERE token_hash = ?');
        $del->execute([$tokenHash]);
        return null;
    }

    return [
        'tokenHash' => $row['token_hash'],
        'csrfToken' => $row['csrf_token'],
        'viaBearer' => $viaBearer,
        'viaFirebase' => false,
        'user' => format_user_row($pdo, $row),
    ];
}

function require_admin_auth(PDO $pdo, bool $checkCsrf = false): array
{
    $auth = require_auth($pdo, $checkCsrf);
    if (($auth['user']['role'] ?? 'member') !== 'admin') {
        send_json(403, ['error' => 'Access denied. This console is restricted to archive administrators.']);
    }
    return $auth;
}

function require_auth(PDO $pdo, bool $checkCsrf = false): array
{
    $auth = resolve_auth($pdo);
    if ($auth === null) {
        send_json(401, ['error' => 'Authentication required. Please sign in first.']);
    }
    if ($checkCsrf && empty($auth['viaBearer'])) {
        $csrfHeader = (string) ($_SERVER['HTTP_X_CSRF_TOKEN'] ?? '');
        $xRequestedWith = (string) ($_SERVER['HTTP_X_REQUESTED_WITH'] ?? '');
        $csrfValid = $csrfHeader !== '' && hash_equals($auth['csrfToken'], $csrfHeader);
        if (!$csrfValid && $xRequestedWith !== 'watchlistd') {
            send_json(403, ['error' => 'Invalid or missing CSRF token. Refresh and retry.']);
        }
    }
    return $auth;
}

function hydrate_movies(PDO $pdo, array $rows, ?int $userId = null): array
{
    if (count($rows) === 0) {
        return [];
    }

    $movieIds = array_map(static fn($r) => (int) $r['id'], $rows);
    $placeholders = implode(',', array_fill(0, count($movieIds), '?'));

    $genreStmt = $pdo->prepare(
        "SELECT mg.movie_id, g.id, g.tmdb_id, g.name
         FROM movie_genres mg
         INNER JOIN genres g ON g.id = mg.genre_id
         WHERE mg.movie_id IN ($placeholders)
         ORDER BY g.name ASC"
    );
    $genreStmt->execute($movieIds);
    $genresByMovie = [];
    foreach ($genreStmt->fetchAll() as $g) {
        $mid = (int) $g['movie_id'];
        $genresByMovie[$mid][] = [
            'id' => (int) $g['id'],
            'tmdb_id' => (int) $g['tmdb_id'],
            'name' => $g['name'],
        ];
    }

    $ratingsByMovie = [];
    if ($userId !== null) {
        $rStmt = $pdo->prepare(
            "SELECT movie_id, rating FROM ratings WHERE user_id = ? AND movie_id IN ($placeholders)"
        );
        $rStmt->execute(array_merge([$userId], $movieIds));
        foreach ($rStmt->fetchAll() as $r) {
            $ratingsByMovie[(int) $r['movie_id']] = (int) $r['rating'];
        }
    }

    $result = [];
    foreach ($rows as $row) {
        $id = (int) $row['id'];
        $palette = json_decode((string) $row['palette_json'], true);
        if (!is_array($palette) || count($palette) !== 3) {
            $palette = ['#102B54', '#1D4178', '#E6C690'];
        }
        $movieGenres = $genresByMovie[$id] ?? [];
        $result[] = [
            'id' => $id,
            'tmdb_id' => (int) $row['tmdb_id'],
            'title' => $row['title'],
            'overview' => $row['overview'],
            'release_year' => (int) $row['release_year'],
            'director' => $row['director'],
            'runtime_min' => (int) $row['runtime_min'],
            'country' => $row['country'],
            'poster_path' => $row['poster_path'],
            'vote_avg' => (float) $row['vote_avg'],
            'vote_count' => (int) $row['vote_count'],
            'popularity' => (float) $row['popularity'],
            'motif' => $row['motif'],
            'palette' => $palette,
            'visual_note' => $row['visual_note'],
            'genres' => $movieGenres,
            'genreIds' => array_map(static fn($g) => (int) $g['id'], $movieGenres),
            'user_rating' => $ratingsByMovie[$id] ?? null,
        ];
    }

    return $result;
}

function sanitize_grounding_uri(?string $raw): ?string
{
    if ($raw === null || trim($raw) === '') {
        return null;
    }
    $trimmed = trim($raw);
    if (!filter_var($trimmed, FILTER_VALIDATE_URL)) {
        return null;
    }
    $scheme = strtolower((string) parse_url($trimmed, PHP_URL_SCHEME));
    if ($scheme !== 'http' && $scheme !== 'https') {
        return null;
    }
    return $trimmed;
}

function call_gemini_grounded_chat(string $message, array $history, ?array $pageContext): array
{
    $cfg = watchlistd_config();
    $apiKey = trim((string) ($cfg['gemini_api_key'] ?? ''));
    if ($apiKey === '') {
        send_json(503, [
            'error' => 'Cinema Concierge is not configured on this XAMPP server yet. Add your GEMINI_API_KEY in api/config.php to enable live Google Search-grounded replies.',
        ]);
    }
    if (!function_exists('curl_init')) {
        send_json(503, [
            'error' => 'PHP cURL extension is disabled in XAMPP. Enable extension=curl in php.ini and restart Apache.',
        ]);
    }

    $systemInstruction = "You are the Watchlistd Cinema Archivist, a knowledgeable and composed film historian integrated into Watchlistd's archival catalogue of 216 world cinema works. Answer user questions about film history, directors, movements, box office, restorations, awards, festivals, and curated recommendations concisely with scholarly editorial clarity. Use Google Search grounding whenever a question involves recent releases, awards, restorations, streaming availability, box office, or verifiable film facts. Never fabricate citations or invent film credits.";

    $contents = [];
    foreach (array_slice($history, -10) as $turn) {
        if (!is_array($turn)) {
            continue;
        }
        $role = ($turn['role'] ?? '') === 'model' ? 'model' : 'user';
        $text = trim((string) ($turn['content'] ?? ''));
        if ($text !== '') {
            $contents[] = [
                'role' => $role,
                'parts' => [['text' => substr($text, 0, 1600)]],
            ];
        }
    }

    $prompt = $message;
    $ctxTitle = is_array($pageContext) ? ($pageContext['movieTitle'] ?? $pageContext['title'] ?? '') : '';
    if (is_string($ctxTitle) && trim($ctxTitle) !== '') {
        $ctxYear = $pageContext['releaseYear'] ?? $pageContext['release_year'] ?? null;
        $year = is_numeric($ctxYear) ? " ({$ctxYear})" : '';
        $ctxDirector = is_string($pageContext['director'] ?? null) ? trim($pageContext['director']) : '';
        $director = $ctxDirector !== '' ? " directed by {$ctxDirector}" : '';
        $prompt = "[Reader is currently viewing the Watchlistd accession entry for \\"{$ctxTitle}\\"{$year}{$director}.]\\n\\n{$message}";
    }

    $contents[] = [
        'role' => 'user',
        'parts' => [['text' => $prompt]],
    ];

    $primaryModel = trim((string) ($cfg['gemini_model'] ?? '')) ?: 'gemini-4-hydrogen';
    $modelsToTry = array_values(array_unique([$primaryModel, 'gemini-3.5-flash-lite']));

    $payload = [
        'system_instruction' => [
            'parts' => [['text' => $systemInstruction]],
        ],
        'contents' => $contents,
        'tools' => [
            ['google_search' => new stdClass()],
        ],
        'generationConfig' => [
            'temperature' => 0.4,
        ],
    ];

    $decoded = null;
    $lastError = 'Cinema Concierge could not complete this inquiry.';

    foreach ($modelsToTry as $idx => $model) {
        $endpoint = sprintf(
            'https://generativelanguage.googleapis.com/v1beta/models/%s:generateContent',
            rawurlencode($model)
        );

        $ch = curl_init($endpoint);
        curl_setopt_array($ch, [
            CURLOPT_POST => true,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => 30,
            CURLOPT_HTTPHEADER => [
                'Content-Type: application/json',
                'x-goog-api-key: ' . $apiKey,
                'User-Agent: aistudio-build',
            ],
            CURLOPT_POSTFIELDS => json_encode($payload, JSON_UNESCAPED_UNICODE),
        ]);
        configure_curl_ssl($ch);

        $responseBody = curl_exec($ch);
        $httpCode = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $curlErr = curl_error($ch);
        curl_close($ch);

        if ($responseBody === false || $curlErr !== '') {
            send_json(502, [
                'error' => 'Unable to reach the Gemini API from XAMPP (' . $curlErr . '). Check outbound internet access or set curl.cainfo in php.ini.',
            ]);
        }

        $parsed = json_decode($responseBody, true);
        if ($httpCode >= 200 && $httpCode < 300 && is_array($parsed)) {
            $decoded = $parsed;
            break;
        }

        $lastError = is_array($parsed) && isset($parsed['error']['message'])
            ? (string) $parsed['error']['message']
            : ('Gemini API returned HTTP ' . $httpCode);

        $canFallback = ($idx < count($modelsToTry) - 1) && in_array($httpCode, [404, 429, 503], true);
        if (!$canFallback) {
            send_json($httpCode === 429 ? 429 : 502, ['error' => $lastError]);
        }
    }

    if (!is_array($decoded)) {
        send_json(502, ['error' => $lastError]);
    }

    $parts = $decoded['candidates'][0]['content']['parts'] ?? [];
    $replyParts = [];
    foreach ($parts as $p) {
        if (isset($p['text']) && is_string($p['text'])) {
            $replyParts[] = $p['text'];
        }
    }
    $reply = trim(implode("\\n", $replyParts));
    if ($reply === '') {
        $reply = 'No archival response could be composed for that inquiry. Please rephrase and try again.';
    }

    $chunks = $decoded['candidates'][0]['groundingMetadata']['groundingChunks'] ?? [];
    $sources = [];
    $seen = [];
    foreach ($chunks as $chunk) {
        $uri = sanitize_grounding_uri($chunk['web']['uri'] ?? null);
        if ($uri === null || isset($seen[$uri])) {
            continue;
        }
        $seen[$uri] = true;
        $title = trim((string) ($chunk['web']['title'] ?? ''));
        if ($title === '') {
            $title = (string) (parse_url($uri, PHP_URL_HOST) ?: 'Reference');
        }
        $sources[] = ['title' => $title, 'uri' => $uri];
    }

    return ['reply' => $reply, 'sources' => $sources];
}

// Route resolution
$method = strtoupper((string) ($_SERVER['REQUEST_METHOD'] ?? 'GET'));
$route = trim((string) ($_GET['route'] ?? ''), '/');
if ($route === '') {
    $uriPath = (string) parse_url((string) ($_SERVER['REQUEST_URI'] ?? ''), PHP_URL_PATH);
    if (preg_match('#/api/(.*)$#', $uriPath, $m)) {
        $route = trim($m[1], '/');
    }
}

if (strpos($route, 'admin') === 0) {
    header('Cache-Control: no-store, no-cache, must-revalidate, private');
    header('Pragma: no-cache');
}

try {
    $pdo = watchlistd_pdo();
} catch (Throwable $e) {
    $msg = $e->getMessage();
    $hint = 'Ensure MySQL is running in XAMPP and database/watchlistd_mysql.sql has been imported via phpMyAdmin.';
    if (strpos($msg, '1049') !== false || stripos($msg, 'Unknown database') !== false) {
        $hint = 'Database "watchlistd" does not exist yet. Open http://localhost/phpmyadmin/, click Import, and run database/watchlistd_mysql.sql.';
    } elseif (strpos($msg, '1045') !== false || stripos($msg, 'Access denied') !== false) {
        $hint = 'MySQL rejected the credentials in api/config.php. Update db_user and db_pass in api/config.php to match your XAMPP MySQL login.';
    } elseif (strpos($msg, '2002') !== false || stripos($msg, 'refused') !== false) {
        $hint = 'Could not reach MySQL on the configured port. Start MySQL in XAMPP Control Panel, or update db_port in api/config.php (for example, 3307).';
    }
    send_json(503, [
        'error' => 'Unable to connect to local MySQL database. ' . $hint,
    ]);
}

try {
    // GET /api/health
    if ($method === 'GET' && $route === 'health') {
        $cfg = watchlistd_config();
        $count = (int) $pdo->query('SELECT COUNT(*) FROM movies')->fetchColumn();
        $adminCount = (int) $pdo->query("SELECT COUNT(*) FROM users WHERE role = 'admin'")->fetchColumn();
        send_json(200, [
            'status' => 'ok',
            'database' => 'mysql-xampp',
            'movies' => $count,
            'admin_initialized' => $adminCount > 0 || trim((string) ($cfg['admin_password'] ?? '')) !== '',
            'gemini_configured' => trim((string) ($cfg['gemini_api_key'] ?? '')) !== '',
            'firebase_auth_ready' => trim((string) ($cfg['firebase_project_id'] ?? '')) !== '' && function_exists('openssl_verify') && function_exists('curl_init'),
            'curl_enabled' => function_exists('curl_init'),
            'openssl_enabled' => function_exists('openssl_verify'),
        ]);
    }

    // GET /api/auth/me
    if ($method === 'GET' && $route === 'auth/me') {
        $auth = resolve_auth($pdo);
        if ($auth === null) {
            send_json(200, ['user' => null, 'csrfToken' => null]);
        }
        send_json(200, ['user' => $auth['user'], 'csrfToken' => $auth['csrfToken']]);
    }

    // POST /api/auth/register
    if ($method === 'POST' && $route === 'auth/register') {
        $body = read_json_body();
        $email = strtolower(trim((string) ($body['email'] ?? '')));
        $displayName = trim((string) ($body['displayName'] ?? ''));
        $password = (string) ($body['password'] ?? '');
        $ageConfirmed = (bool) ($body['ageConfirmed'] ?? false);

        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            send_json(400, ['error' => 'Please enter a valid email address.']);
        }
        if (safe_strlen($displayName) < 2 || safe_strlen($displayName) > 60) {
            send_json(400, ['error' => 'Display name must be between 2 and 60 characters.']);
        }
        if (strlen($password) < 8 || strlen($password) > 128) {
            send_json(400, ['error' => 'Password must be between 8 and 128 characters.']);
        }
        if (!$ageConfirmed) {
            send_json(400, [
                'error' => 'Under India\\'s DPDP Act, 2023, you must confirm you are 18+ or have verifiable parental/guardian consent.',
            ]);
        }

        $existsStmt = $pdo->prepare('SELECT id FROM users WHERE email = ? LIMIT 1');
        $existsStmt->execute([$email]);
        if ($existsStmt->fetch()) {
            send_json(409, ['error' => 'An account with this email already exists.']);
        }

        $passwordHash = password_hash($password, PASSWORD_DEFAULT);
        $ins = $pdo->prepare(
            "INSERT INTO users (email, password_hash, display_name, role, email_verified, is_16_plus, auth_provider)
             VALUES (?, ?, ?, 'member', 0, 1, 'password')"
        );
        $ins->execute([$email, $passwordHash, $displayName]);
        $userId = (int) $pdo->lastInsertId();

        $session = create_user_session($pdo, $userId);
        $uStmt = $pdo->prepare(
            'SELECT id, email, display_name, role, email_verified, is_16_plus, auth_provider, created_at FROM users WHERE id = ?'
        );
        $uStmt->execute([$userId]);
        $user = format_user_row($pdo, $uStmt->fetch());

        send_json(201, [
            'user' => $user,
            'csrfToken' => $session['csrfToken'],
            'sessionToken' => $session['sessionToken'],
        ]);
    }

    // POST /api/auth/login
    if ($method === 'POST' && $route === 'auth/login') {
        $body = read_json_body();
        $email = strtolower(trim((string) ($body['email'] ?? '')));
        $password = (string) ($body['password'] ?? '');
        $ip = get_client_ip();

        $attemptEmail = substr($email, 0, 145);
        $attStmt = $pdo->prepare('SELECT attempts, locked_until FROM login_attempts WHERE ip = ? AND email = ?');
        $attStmt->execute([$ip, $attemptEmail]);
        $attemptRow = $attStmt->fetch();
        $nowMs = (int) round(microtime(true) * 1000);
        if ($attemptRow && $attemptRow['locked_until'] !== null && (int) $attemptRow['locked_until'] > $nowMs) {
            $minutes = max(1, (int) ceil(((int) $attemptRow['locked_until'] - $nowMs) / 60000));
            send_json(429, ['error' => "Too many failed sign-in attempts. Please wait {$minutes} minute(s) and try again."]);
        }

        $uStmt = $pdo->prepare(
            'SELECT id, email, password_hash, display_name, role, email_verified, is_16_plus, auth_provider, created_at
             FROM users WHERE email = ? LIMIT 1'
        );
        $uStmt->execute([$email]);
        $userRow = $uStmt->fetch();

        if (!$userRow || $userRow['password_hash'] === '' || !password_verify($password, $userRow['password_hash'])) {
            $nextAttempts = ($attemptRow ? (int) $attemptRow['attempts'] : 0) + 1;
            $lockedUntil = $nextAttempts >= LOGIN_LOCK_THRESHOLD ? $nowMs + (LOGIN_LOCK_SECONDS * 1000) : null;
            $up = $pdo->prepare(
                'INSERT INTO login_attempts (ip, email, attempts, locked_until, updated_at)
                 VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)
                 ON DUPLICATE KEY UPDATE attempts = VALUES(attempts), locked_until = VALUES(locked_until), updated_at = CURRENT_TIMESTAMP'
            );
            $up->execute([$ip, $attemptEmail, $nextAttempts, $lockedUntil]);
            send_json(401, ['error' => 'Invalid email or password.']);
        }

        $clear = $pdo->prepare('DELETE FROM login_attempts WHERE ip = ? AND email = ?');
        $clear->execute([$ip, $attemptEmail]);

        $session = create_user_session($pdo, (int) $userRow['id']);
        $user = format_user_row($pdo, $userRow);

        send_json(200, [
            'user' => $user,
            'csrfToken' => $session['csrfToken'],
            'sessionToken' => $session['sessionToken'],
        ]);
    }

    // POST /api/auth/logout
    if ($method === 'POST' && $route === 'auth/logout') {
        $auth = resolve_auth($pdo);
        if ($auth !== null && !empty($auth['tokenHash'])) {
            $del = $pdo->prepare('DELETE FROM sessions WHERE token_hash = ?');
            $del->execute([$auth['tokenHash']]);
        }
        set_session_cookie('', 0);
        send_json(200, ['ok' => true]);
    }

    // POST /api/auth/verify-email
    if ($method === 'POST' && $route === 'auth/verify-email') {
        $auth = require_auth($pdo, true);
        $upd = $pdo->prepare('UPDATE users SET email_verified = 1 WHERE id = ?');
        $upd->execute([$auth['user']['id']]);
        $auth['user']['email_verified'] = 1;
        $auth['user']['email_verified_at'] = gmdate('c');
        send_json(200, ['user' => $auth['user']]);
    }

    // POST /api/auth/forgot-password
    if ($method === 'POST' && $route === 'auth/forgot-password') {
        $body = read_json_body();
        $email = strtolower(trim((string) ($body['email'] ?? '')));
        $uStmt = $pdo->prepare('SELECT id FROM users WHERE email = ? LIMIT 1');
        $uStmt->execute([$email]);
        $user = $uStmt->fetch();
        $previewToken = null;
        if ($user) {
            $rawToken = bin2hex(random_bytes(24));
            $tokenHash = hash('sha256', $rawToken);
            $expiresAt = (int) round((microtime(true) + 1800) * 1000);
            $ins = $pdo->prepare(
                'INSERT INTO password_resets (token_hash, user_id, expires_at, used) VALUES (?, ?, ?, 0)'
            );
            $ins->execute([$tokenHash, (int) $user['id'], $expiresAt]);
            $previewToken = $rawToken;
        }
        $resp = [
            'message' => 'If an account matches that email, a single-use password reset token has been generated (valid for 30 minutes).',
        ];
        if ($previewToken !== null) {
            $resp['previewResetToken'] = $previewToken;
        }
        send_json(200, $resp);
    }

    // POST /api/auth/reset-password
    if ($method === 'POST' && $route === 'auth/reset-password') {
        $body = read_json_body();
        $token = trim((string) ($body['token'] ?? ''));
        $newPassword = (string) ($body['newPassword'] ?? '');
        if ($token === '' || strlen($newPassword) < 8) {
            send_json(400, ['error' => 'A valid reset token and a new password of at least 8 characters are required.']);
        }
        $tokenHash = hash('sha256', $token);
        $stmt = $pdo->prepare('SELECT user_id, expires_at, used FROM password_resets WHERE token_hash = ? LIMIT 1');
        $stmt->execute([$tokenHash]);
        $row = $stmt->fetch();
        $nowMs = (int) round(microtime(true) * 1000);
        if (!$row || (int) $row['used'] === 1 || (int) $row['expires_at'] < $nowMs) {
            send_json(400, ['error' => 'This reset token is invalid or has expired.']);
        }
        $pdo->prepare('UPDATE users SET password_hash = ? WHERE id = ?')
            ->execute([password_hash($newPassword, PASSWORD_DEFAULT), (int) $row['user_id']]);
        $pdo->prepare('UPDATE password_resets SET used = 1 WHERE token_hash = ?')->execute([$tokenHash]);
        $pdo->prepare('DELETE FROM sessions WHERE user_id = ?')->execute([(int) $row['user_id']]);
        send_json(200, ['message' => 'Your password has been updated. Please sign in with your new credentials.']);
    }

    // GET /api/movies
    if ($method === 'GET' && $route === 'movies') {
        $auth = resolve_auth($pdo);
        $userId = $auth ? $auth['user']['id'] : null;

        $q = trim((string) ($_GET['q'] ?? ''));
        $director = trim((string) ($_GET['director'] ?? ''));
        $genre = isset($_GET['genre']) && $_GET['genre'] !== '' ? (int) $_GET['genre'] : null;
        $year = isset($_GET['year']) && $_GET['year'] !== '' ? (int) $_GET['year'] : null;
        $decade = isset($_GET['decade']) && $_GET['decade'] !== '' ? (int) $_GET['decade'] : null;
        $sort = (string) ($_GET['sort'] ?? 'popularity');
        $page = max(1, (int) ($_GET['page'] ?? 1));
        $pageSize = 24;

        $where = [];
        $params = [];

        if ($q !== '') {
            $where[] = '(m.title LIKE ? OR m.director LIKE ? OR m.overview LIKE ? OR m.country LIKE ?)';
            $like = '%' . $q . '%';
            array_push($params, $like, $like, $like, $like);
        }
        if ($director !== '') {
            $where[] = 'LOWER(m.director) = LOWER(?)';
            $params[] = $director;
        }
        if ($genre !== null && $genre > 0) {
            $where[] = 'EXISTS (SELECT 1 FROM movie_genres mg WHERE mg.movie_id = m.id AND mg.genre_id = ?)';
            $params[] = $genre;
        }
        if ($year !== null && $year > 1880) {
            $where[] = 'm.release_year = ?';
            $params[] = $year;
        }
        if ($decade !== null && $decade >= 1920) {
            if ($decade === 1920) {
                $where[] = 'm.release_year BETWEEN 1920 AND 1939';
            } else {
                $where[] = 'm.release_year BETWEEN ? AND ?';
                $params[] = $decade;
                $params[] = $decade + 9;
            }
        }

        $whereSql = count($where) > 0 ? 'WHERE ' . implode(' AND ', $where) : '';

        switch ($sort) {
            case 'rating':
                $orderSql = 'ORDER BY m.vote_avg DESC, m.vote_count DESC, m.id ASC';
                break;
            case 'year_desc':
                $orderSql = 'ORDER BY m.release_year DESC, m.popularity DESC, m.id ASC';
                break;
            case 'year_asc':
                $orderSql = 'ORDER BY m.release_year ASC, m.popularity DESC, m.id ASC';
                break;
            case 'title':
                $orderSql = 'ORDER BY m.title ASC, m.id ASC';
                break;
            default:
                $orderSql = 'ORDER BY m.popularity DESC, m.vote_avg DESC, m.id ASC';
                break;
        }

        $countStmt = $pdo->prepare("SELECT COUNT(*) FROM movies m $whereSql");
        $countStmt->execute($params);
        $total = (int) $countStmt->fetchColumn();
        $totalPages = max(1, (int) ceil($total / $pageSize));
        $safePage = min($page, $totalPages);
        $offset = ($safePage - 1) * $pageSize;

        $moviesStmt = $pdo->prepare(
            "SELECT m.* FROM movies m $whereSql $orderSql LIMIT $pageSize OFFSET $offset"
        );
        $moviesStmt->execute($params);
        $movies = hydrate_movies($pdo, $moviesStmt->fetchAll(), $userId);

        $genres = array_map(static fn($g) => [
            'id' => (int) $g['id'],
            'tmdb_id' => (int) $g['tmdb_id'],
            'name' => $g['name'],
        ], $pdo->query('SELECT id, tmdb_id, name FROM genres ORDER BY name ASC')->fetchAll());

        $directors = array_map(static fn($d) => [
            'name' => $d['name'],
            'count' => (int) $d['count'],
        ], $pdo->query(
            'SELECT director AS name, COUNT(*) AS count FROM movies GROUP BY director ORDER BY director ASC'
        )->fetchAll());

        send_json(200, [
            'movies' => $movies,
            'total' => $total,
            'page' => $safePage,
            'pageSize' => $pageSize,
            'totalPages' => $totalPages,
            'genres' => $genres,
            'directors' => $directors,
        ]);
    }

    // GET /api/movie/:id or GET /api/movie?id=:id
    if ($method === 'GET' && ($route === 'movie' || preg_match('#^movie/(\\d+)$#', $route, $m))) {
        $movieId = isset($m[1]) ? (int) $m[1] : (int) ($_GET['id'] ?? 0);
        if ($movieId <= 0) {
            send_json(400, ['error' => 'Invalid film identifier.']);
        }
        $auth = resolve_auth($pdo);
        $userId = $auth ? $auth['user']['id'] : null;

        $stmt = $pdo->prepare('SELECT * FROM movies WHERE id = ? LIMIT 1');
        $stmt->execute([$movieId]);
        $row = $stmt->fetch();
        if (!$row) {
            send_json(404, ['error' => 'Film accession record not found.']);
        }
        $hydrated = hydrate_movies($pdo, [$row], $userId);
        $movie = $hydrated[0];

        $genreIds = array_map(static fn($g) => (int) $g['id'], $movie['genres']);
        $related = [];
        if (count($genreIds) > 0) {
            $ph = implode(',', array_fill(0, count($genreIds), '?'));
            $relStmt = $pdo->prepare(
                "SELECT m.*, COUNT(mg.genre_id) AS overlap
                 FROM movies m
                 INNER JOIN movie_genres mg ON mg.movie_id = m.id
                 WHERE mg.genre_id IN ($ph) AND m.id != ?
                 GROUP BY m.id
                 ORDER BY overlap DESC, m.vote_avg DESC, m.popularity DESC
                 LIMIT 6"
            );
            $relStmt->execute(array_merge($genreIds, [$movieId]));
            $related = hydrate_movies($pdo, $relStmt->fetchAll(), $userId);
        }

        $movie['related'] = $related;
        send_json(200, $movie);
    }

    // POST /api/rate
    if ($method === 'POST' && $route === 'rate') {
        $auth = require_auth($pdo, true);
        $body = read_json_body();
        $movieId = (int) ($body['movieId'] ?? 0);
        $rating = (int) ($body['rating'] ?? 0);
        if ($movieId <= 0 || $rating < 1 || $rating > 5) {
            send_json(400, ['error' => 'A valid movieId and integer rating between 1 and 5 are required.']);
        }

        $exists = $pdo->prepare('SELECT id FROM movies WHERE id = ? LIMIT 1');
        $exists->execute([$movieId]);
        if (!$exists->fetch()) {
            send_json(404, ['error' => 'Film not found in catalogue.']);
        }

        $up = $pdo->prepare(
            'INSERT INTO ratings (user_id, movie_id, rating, created_at, updated_at)
             VALUES (?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
             ON DUPLICATE KEY UPDATE rating = VALUES(rating), updated_at = CURRENT_TIMESTAMP'
        );
        $up->execute([$auth['user']['id'], $movieId, $rating]);

        $cStmt = $pdo->prepare('SELECT COUNT(*) FROM ratings WHERE user_id = ?');
        $cStmt->execute([$auth['user']['id']]);
        send_json(200, [
            'ok' => true,
            'movieId' => $movieId,
            'rating' => $rating,
            'ratingsCount' => (int) $cStmt->fetchColumn(),
        ]);
    }

    // POST /api/rate_delete
    if ($method === 'POST' && $route === 'rate_delete') {
        $auth = require_auth($pdo, true);
        $body = read_json_body();
        $movieId = (int) ($body['movieId'] ?? 0);
        if ($movieId <= 0) {
            send_json(400, ['error' => 'A valid movieId is required.']);
        }
        $pdo->prepare('DELETE FROM ratings WHERE user_id = ? AND movie_id = ?')
            ->execute([$auth['user']['id'], $movieId]);
        $cStmt = $pdo->prepare('SELECT COUNT(*) FROM ratings WHERE user_id = ?');
        $cStmt->execute([$auth['user']['id']]);
        send_json(200, [
            'ok' => true,
            'movieId' => $movieId,
            'ratingsCount' => (int) $cStmt->fetchColumn(),
        ]);
    }

    // GET /api/my_ratings
    if ($method === 'GET' && $route === 'my_ratings') {
        $auth = require_auth($pdo, false);
        $stmt = $pdo->prepare(
            'SELECT r.rating, r.created_at, r.updated_at, m.*
             FROM ratings r
             INNER JOIN movies m ON m.id = r.movie_id
             WHERE r.user_id = ?
             ORDER BY r.updated_at DESC'
        );
        $stmt->execute([$auth['user']['id']]);
        $rows = $stmt->fetchAll();
        $hydrated = hydrate_movies($pdo, $rows, $auth['user']['id']);
        $byId = [];
        foreach ($hydrated as $m) {
            $byId[$m['id']] = $m;
        }
        $records = [];
        foreach ($rows as $r) {
            $mid = (int) $r['id'];
            $records[] = [
                'movie' => $byId[$mid],
                'rating' => (int) $r['rating'],
                'created_at' => $r['created_at'],
                'updated_at' => $r['updated_at'],
            ];
        }
        send_json(200, ['ratings' => $records]);
    }

    // GET /api/recommendations
    if ($method === 'GET' && $route === 'recommendations') {
        $auth = resolve_auth($pdo);
        $userId = $auth ? $auth['user']['id'] : null;

        if ($userId === null) {
            $rows = $pdo->query('SELECT * FROM movies ORDER BY vote_avg DESC, popularity DESC LIMIT 12')->fetchAll();
            send_json(200, [
                'mode' => 'guest',
                'ratingsCount' => 0,
                'topGenres' => [],
                'items' => array_map(static fn($m) => [
                    'movie' => $m,
                    'score' => round($m['vote_avg'] * 10, 1),
                    'matchedGenres' => array_map(static fn($g) => $g['name'], $m['genres']),
                    'explanation' => 'Canon Highlight · Rated ' . number_format($m['vote_avg'], 1) . ' across ' . number_format($m['vote_count']) . ' votes.',
                ], hydrate_movies($pdo, $rows, null)),
            ]);
        }

        $rStmt = $pdo->prepare('SELECT movie_id, rating FROM ratings WHERE user_id = ?');
        $rStmt->execute([$userId]);
        $userRatings = $rStmt->fetchAll();
        $ratingsCount = count($userRatings);

        if ($ratingsCount < 5) {
            $ratedIds = array_map(static fn($r) => (int) $r['movie_id'], $userRatings);
            $excludeSql = count($ratedIds) > 0
                ? 'WHERE id NOT IN (' . implode(',', array_fill(0, count($ratedIds), '?')) . ')'
                : '';
            $qStmt = $pdo->prepare("SELECT * FROM movies $excludeSql ORDER BY popularity DESC, vote_avg DESC LIMIT 12");
            $qStmt->execute($ratedIds);
            $items = hydrate_movies($pdo, $qStmt->fetchAll(), $userId);
            send_json(200, [
                'mode' => 'cold_start',
                'ratingsCount' => $ratingsCount,
                'topGenres' => [],
                'items' => array_map(static fn($m) => [
                    'movie' => $m,
                    'score' => round($m['vote_avg'] * 10, 1),
                    'matchedGenres' => array_map(static fn($g) => $g['name'], $m['genres']),
                    'explanation' => 'Rate ' . max(1, 5 - $ratingsCount) . ' more work(s) to unlock personalized genre-affinity curation.',
                ], $items),
            ]);
        }

        // Personalized genre-affinity scoring
        $genreAffinity = [];
        $ratedSet = [];
        $allGenreRows = $pdo->query('SELECT id, name FROM genres')->fetchAll();
        $genreNames = [];
        foreach ($allGenreRows as $gr) {
            $genreNames[(int) $gr['id']] = $gr['name'];
        }

        $mgRows = $pdo->query('SELECT movie_id, genre_id FROM movie_genres')->fetchAll();
        $movieGenresMap = [];
        foreach ($mgRows as $mg) {
            $movieGenresMap[(int) $mg['movie_id']][] = (int) $mg['genre_id'];
        }

        foreach ($userRatings as $ur) {
            $mid = (int) $ur['movie_id'];
            $ratedSet[$mid] = true;
            $weight = ((int) $ur['rating']) - 3;
            foreach ($movieGenresMap[$mid] ?? [] as $gid) {
                $genreAffinity[$gid] = ($genreAffinity[$gid] ?? 0) + $weight;
            }
        }

        arsort($genreAffinity);
        $topGenres = [];
        foreach ($genreAffinity as $gid => $w) {
            if ($w > 0 && count($topGenres) < 4) {
                $topGenres[] = ['id' => (int) $gid, 'name' => $genreNames[$gid] ?? 'Cinema', 'weight' => (int) $w];
            }
        }

        $allMovies = hydrate_movies($pdo, $pdo->query('SELECT * FROM movies')->fetchAll(), $userId);
        $scored = [];
        foreach ($allMovies as $m) {
            if (isset($ratedSet[$m['id']])) {
                continue;
            }
            $affinitySum = 0;
            $matched = [];
            foreach ($m['genres'] as $g) {
                $w = $genreAffinity[$g['id']] ?? 0;
                $affinitySum += $w;
                if ($w > 0) {
                    $matched[] = $g['name'];
                }
            }
            $score = ($affinitySum * 12) + ($m['vote_avg'] * 5) + min($m['popularity'] / 20, 5);
            $explanation = count($matched) > 0
                ? 'Aligned with your affinity for ' . implode(' & ', array_slice($matched, 0, 2)) . ' · ' . number_format($m['vote_avg'], 1) . ' archive score.'
                : 'Acclaimed world cinema selection · ' . number_format($m['vote_avg'], 1) . ' archive score.';
            $scored[] = [
                'movie' => $m,
                'score' => round($score, 2),
                'matchedGenres' => $matched,
                'explanation' => $explanation,
            ];
        }
        usort($scored, static fn($a, $b) => $b['score'] <=> $a['score']);

        send_json(200, [
            'mode' => 'personalized',
            'ratingsCount' => $ratingsCount,
            'topGenres' => $topGenres,
            'items' => array_slice($scored, 0, 12),
        ]);
    }

    // GET /api/chat/history
    if ($method === 'GET' && $route === 'chat/history') {
        $auth = resolve_auth($pdo);
        if ($auth === null) {
            send_json(200, ['messages' => [], 'persisted' => false]);
        }
        $stmt = $pdo->prepare(
            'SELECT id, role, content, sources_json, created_at
             FROM chat_messages
             WHERE user_id = ?
             ORDER BY created_at ASC, id ASC
             LIMIT 40'
        );
        $stmt->execute([$auth['user']['id']]);
        $messages = array_map(static function ($row) {
            $sources = json_decode((string) $row['sources_json'], true);
            return [
                'id' => (int) $row['id'],
                'role' => $row['role'] === 'model' ? 'model' : 'user',
                'content' => $row['content'],
                'sources' => is_array($sources) ? $sources : [],
                'created_at' => $row['created_at'],
            ];
        }, $stmt->fetchAll());
        send_json(200, ['messages' => $messages, 'persisted' => true]);
    }

    // DELETE /api/chat/history
    if ($method === 'DELETE' && $route === 'chat/history') {
        $auth = require_auth($pdo, true);
        $pdo->prepare('DELETE FROM chat_messages WHERE user_id = ?')->execute([$auth['user']['id']]);
        send_json(200, ['ok' => true]);
    }

    // POST /api/chat
    if ($method === 'POST' && $route === 'chat') {
        $body = read_json_body();
        $message = trim((string) ($body['message'] ?? ''));
        if ($message === '' || safe_strlen($message) > 1500) {
            send_json(400, ['error' => 'Please enter a film inquiry between 1 and 1,500 characters.']);
        }
        $history = is_array($body['history'] ?? null) ? $body['history'] : [];
        $pageContext = is_array($body['pageContext'] ?? null) ? $body['pageContext'] : null;

        $auth = resolve_auth($pdo);
        $result = call_gemini_grounded_chat($message, $history, $pageContext);
        $persisted = false;

        if ($auth !== null) {
            $ins = $pdo->prepare(
                'INSERT INTO chat_messages (user_id, role, content, sources_json) VALUES (?, ?, ?, ?)'
            );
            $ins->execute([$auth['user']['id'], 'user', $message, '[]']);
            $ins->execute([
                $auth['user']['id'],
                'model',
                $result['reply'],
                json_encode($result['sources'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
            ]);
            $persisted = true;
        }

        send_json(200, [
            'reply' => $result['reply'],
            'sources' => $result['sources'],
            'persisted' => $persisted,
        ]);
    }

    // GET /api/export
    if ($method === 'GET' && $route === 'export') {
        $auth = require_auth($pdo, false);
        $rStmt = $pdo->prepare(
            'SELECT m.id, m.title, m.release_year, m.director, r.rating, r.created_at, r.updated_at
             FROM ratings r
             INNER JOIN movies m ON m.id = r.movie_id
             WHERE r.user_id = ?
             ORDER BY r.updated_at DESC'
        );
        $rStmt->execute([$auth['user']['id']]);
        header('Content-Disposition: attachment; filename="watchlistd-personal-data.json"');
        send_json(200, [
            'exported_at' => gmdate('c'),
            'account' => $auth['user'],
            'ratings' => $rStmt->fetchAll(),
        ]);
    }

    // POST /api/account_delete
    if ($method === 'POST' && $route === 'account_delete') {
        $auth = require_auth($pdo, true);
        $body = read_json_body();
        if (trim((string) ($body['confirmation'] ?? '')) !== 'DELETE') {
            send_json(400, ['error' => 'Please type DELETE to confirm permanent account erasure.']);
        }
        $pdo->prepare('DELETE FROM users WHERE id = ?')->execute([$auth['user']['id']]);
        set_session_cookie('', 0);
        send_json(200, ['ok' => true, 'message' => 'Your account and all associated records have been permanently deleted.']);
    }

    // GET /api/admin/status
    if ($method === 'GET' && $route === 'admin/status') {
        $cfg = watchlistd_config();
        $hasEnvAdmin = trim((string) ($cfg['admin_password'] ?? '')) !== '';
        $dbAdminCount = (int) $pdo->query("SELECT COUNT(*) FROM users WHERE role = 'admin'")->fetchColumn();
        $auth = resolve_auth($pdo);
        $isAdmin = $auth !== null && ($auth['user']['role'] ?? 'member') === 'admin';
        send_json(200, [
            'initialized' => $hasEnvAdmin || $dbAdminCount > 0,
            'isAdmin' => $isAdmin,
            'username' => $isAdmin ? $auth['user']['email'] : null,
        ]);
    }

    // POST /api/admin/bootstrap
    if ($method === 'POST' && $route === 'admin/bootstrap') {
        $cfg = watchlistd_config();
        if (trim((string) ($cfg['admin_password'] ?? '')) !== '') {
            send_json(409, ['error' => 'Administrator credentials are already managed via server configuration.']);
        }
        $existing = (int) $pdo->query("SELECT COUNT(*) FROM users WHERE role = 'admin'")->fetchColumn();
        if ($existing > 0) {
            send_json(409, ['error' => 'Administrator credentials have already been claimed.']);
        }
        $body = read_json_body();
        $username = strtolower(trim((string) ($body['username'] ?? '')));
        $password = (string) ($body['password'] ?? '');
        if (!preg_match('/^[a-z0-9._%+-]+@[a-z0-9.-]+$/i', $username)) {
            send_json(400, ['error' => 'Enter a valid administrator username.']);
        }
        if (strlen($password) < 8 || strlen($password) > 128) {
            send_json(400, ['error' => 'Administrator password must be between 8 and 128 characters.']);
        }
        $hash = password_hash($password, PASSWORD_DEFAULT);
        $ins = $pdo->prepare(
            "INSERT INTO users (email, password_hash, display_name, role, email_verified, is_16_plus, auth_provider)
             VALUES (?, ?, 'Archive Administrator', 'admin', 1, 1, 'password')
             ON DUPLICATE KEY UPDATE role = 'admin', password_hash = VALUES(password_hash), email_verified = 1"
        );
        $ins->execute([$username, $hash]);
        $uStmt = $pdo->prepare('SELECT id, email, display_name, role, email_verified, is_16_plus, auth_provider, created_at FROM users WHERE email = ? LIMIT 1');
        $uStmt->execute([$username]);
        $user = format_user_row($pdo, $uStmt->fetch());
        $session = create_user_session($pdo, $user['id']);
        send_json(201, ['user' => $user, 'csrfToken' => $session['csrfToken'], 'sessionToken' => $session['sessionToken']]);
    }

    // POST /api/admin/login
    if ($method === 'POST' && $route === 'admin/login') {
        $body = read_json_body();
        $username = strtolower(trim((string) ($body['username'] ?? '')));
        $password = (string) ($body['password'] ?? '');
        $ip = get_client_ip();

        if (!preg_match('/^[a-z0-9._%+-]+@[a-z0-9.-]+$/i', $username) || $password === '') {
            send_json(400, ['error' => 'Enter your administrator username and password.']);
        }

        $attemptKey = substr('admin:' . $username, 0, 145);
        $attStmt = $pdo->prepare('SELECT attempts, locked_until FROM login_attempts WHERE ip = ? AND email = ?');
        $attStmt->execute([$ip, $attemptKey]);
        $attemptRow = $attStmt->fetch();
        $nowMs = (int) round(microtime(true) * 1000);
        if ($attemptRow && $attemptRow['locked_until'] !== null && (int) $attemptRow['locked_until'] > $nowMs) {
            send_json(429, ['error' => 'Too many failed administrator attempts. Please wait 15 minutes.']);
        }

        $cfg = watchlistd_config();
        $envPass = trim((string) ($cfg['admin_password'] ?? ''));
        $envUser = strtolower(trim((string) ($cfg['admin_username'] ?: 'admin@adtu')));
        $adminUser = null;

        $uStmt = $pdo->prepare("SELECT id, email, password_hash, display_name, role, email_verified, is_16_plus, auth_provider, created_at FROM users WHERE email = ? AND role = 'admin' LIMIT 1");
        $uStmt->execute([$username]);
        $row = $uStmt->fetch();
        if ($row && $row['password_hash'] !== '') {
            if (password_verify($password, $row['password_hash'])) {
                $adminUser = format_user_row($pdo, $row);
            }
        } elseif ($envPass !== '') {
            if (hash_equals(hash('sha256', $username), hash('sha256', $envUser)) &&
                hash_equals(hash('sha256', $password), hash('sha256', $envPass))) {
                $pdo->prepare(
                    "INSERT INTO users (email, password_hash, display_name, role, email_verified, is_16_plus, auth_provider)
                     VALUES (?, '', 'Archive Administrator', 'admin', 1, 1, 'password')
                     ON DUPLICATE KEY UPDATE role = 'admin', email_verified = 1"
                )->execute([$envUser]);
                $uStmt2 = $pdo->prepare('SELECT id, email, display_name, role, email_verified, is_16_plus, auth_provider, created_at FROM users WHERE email = ? LIMIT 1');
                $uStmt2->execute([$envUser]);
                $envRow = $uStmt2->fetch();
                if ($envRow) {
                    $adminUser = format_user_row($pdo, $envRow);
                }
            }
        }

        if ($adminUser === null) {
            $nextAttempts = ($attemptRow ? (int) $attemptRow['attempts'] : 0) + 1;
            $lockedUntil = $nextAttempts >= LOGIN_LOCK_THRESHOLD ? $nowMs + (LOGIN_LOCK_SECONDS * 1000) : null;
            $pdo->prepare(
                'INSERT INTO login_attempts (ip, email, attempts, locked_until, updated_at)
                 VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)
                 ON DUPLICATE KEY UPDATE attempts = VALUES(attempts), locked_until = VALUES(locked_until), updated_at = CURRENT_TIMESTAMP'
            )->execute([$ip, $attemptKey, $nextAttempts, $lockedUntil]);
            send_json(401, ['error' => 'Invalid administrator username or password.']);
        }

        $pdo->prepare('DELETE FROM login_attempts WHERE ip = ? AND email = ?')->execute([$ip, $attemptKey]);
        $session = create_user_session($pdo, $adminUser['id']);
        send_json(200, ['user' => $adminUser, 'csrfToken' => $session['csrfToken'], 'sessionToken' => $session['sessionToken']]);
    }

    // POST /api/admin/logout
    if ($method === 'POST' && $route === 'admin/logout') {
        $auth = resolve_auth($pdo);
        if ($auth !== null && !empty($auth['tokenHash'])) {
            $pdo->prepare('DELETE FROM sessions WHERE token_hash = ?')->execute([$auth['tokenHash']]);
        }
        set_session_cookie('', 0);
        send_json(200, ['ok' => true]);
    }

    // POST /api/admin/change-password
    if ($method === 'POST' && $route === 'admin/change-password') {
        $auth = require_admin_auth($pdo, true);
        $cfg = watchlistd_config();
        if (trim((string) ($cfg['admin_password'] ?? '')) !== '') {
            send_json(400, ['error' => 'Administrator password is managed via server configuration.']);
        }
        $body = read_json_body();
        $currentPassword = (string) ($body['currentPassword'] ?? '');
        $newPassword = (string) ($body['newPassword'] ?? '');
        if ($currentPassword === '' || strlen($newPassword) < 8 || strlen($newPassword) > 128) {
            send_json(400, ['error' => 'Provide your current password and a new password between 8 and 128 characters.']);
        }
        $uStmt = $pdo->prepare("SELECT password_hash FROM users WHERE id = ? AND role = 'admin' LIMIT 1");
        $uStmt->execute([$auth['user']['id']]);
        $row = $uStmt->fetch();
        if (!$row || !password_verify($currentPassword, (string) $row['password_hash'])) {
            send_json(401, ['error' => 'Current password is incorrect.']);
        }
        $pdo->prepare("UPDATE users SET password_hash = ? WHERE id = ? AND role = 'admin'")
            ->execute([password_hash($newPassword, PASSWORD_DEFAULT), $auth['user']['id']]);
        $pdo->prepare('DELETE FROM sessions WHERE user_id = ?')->execute([$auth['user']['id']]);
        $session = create_user_session($pdo, $auth['user']['id']);
        send_json(200, [
            'ok' => true,
            'message' => 'Administrator password updated and prior sessions revoked.',
            'csrfToken' => $session['csrfToken'],
            'sessionToken' => $session['sessionToken'],
        ]);
    }

    // GET /api/admin/overview
    if ($method === 'GET' && $route === 'admin/overview') {
        require_admin_auth($pdo, false);
        $moviesCount = (int) $pdo->query('SELECT COUNT(*) FROM movies')->fetchColumn();
        $directorsCount = (int) $pdo->query('SELECT COUNT(DISTINCT director) FROM movies')->fetchColumn();
        $genresCount = (int) $pdo->query('SELECT COUNT(*) FROM genres')->fetchColumn();
        $usersCount = (int) $pdo->query('SELECT COUNT(*) FROM users')->fetchColumn();
        $ratingsCount = (int) $pdo->query('SELECT COUNT(*) FROM ratings')->fetchColumn();
        $chatCount = (int) $pdo->query('SELECT COUNT(*) FROM chat_messages')->fetchColumn();
        $avgRating = $pdo->query('SELECT ROUND(AVG(rating), 2) FROM ratings')->fetchColumn();

        $genres = array_map(static fn($g) => [
            'id' => (int) $g['id'],
            'tmdb_id' => (int) $g['tmdb_id'],
            'name' => $g['name'],
        ], $pdo->query('SELECT id, tmdb_id, name FROM genres ORDER BY name ASC')->fetchAll());

        $breakdown = array_map(static fn($g) => [
            'id' => (int) $g['id'],
            'name' => $g['name'],
            'count' => (int) $g['total'],
        ], $pdo->query(
            'SELECT g.id, g.name, COUNT(mg.movie_id) AS total
             FROM genres g
             LEFT JOIN movie_genres mg ON mg.genre_id = g.id
             GROUP BY g.id, g.name
             ORDER BY total DESC, g.name ASC'
        )->fetchAll());

        $recent = array_map(static fn($r) => [
            'user_id' => (int) $r['user_id'],
            'user_email' => $r['user_email'],
            'user_display_name' => $r['user_display_name'],
            'movie_id' => (int) $r['movie_id'],
            'movie_title' => $r['movie_title'],
            'movie_year' => (int) $r['movie_year'],
            'rating' => (int) $r['rating'],
            'rated_at' => $r['rated_at'],
        ], $pdo->query(
            'SELECT r.user_id, u.email AS user_email, u.display_name AS user_display_name,
                    r.movie_id, m.title AS movie_title, m.release_year AS movie_year,
                    r.rating, r.updated_at AS rated_at
             FROM ratings r
             INNER JOIN users u ON u.id = r.user_id
             INNER JOIN movies m ON m.id = r.movie_id
             ORDER BY r.updated_at DESC
             LIMIT 20'
        )->fetchAll());

        send_json(200, [
            'metrics' => [
                'moviesCount' => $moviesCount,
                'directorsCount' => $directorsCount,
                'genresCount' => $genresCount,
                'usersCount' => $usersCount,
                'ratingsCount' => $ratingsCount,
                'chatMessagesCount' => $chatCount,
                'averageRating' => $avgRating !== null ? (float) $avgRating : null,
            ],
            'genreBreakdown' => $breakdown,
            'recentRatings' => $recent,
            'genres' => $genres,
        ]);
    }

    // GET /api/admin/users
    if ($method === 'GET' && $route === 'admin/users') {
        require_admin_auth($pdo, false);
        $rows = $pdo->query(
            'SELECT u.id, u.email, u.display_name, u.role, u.auth_provider, u.email_verified, u.created_at,
                    COUNT(r.movie_id) AS ratings_count
             FROM users u
             LEFT JOIN ratings r ON r.user_id = u.id
             GROUP BY u.id
             ORDER BY u.created_at DESC'
        )->fetchAll();
        $usersOut = array_map(static fn($u) => [
            'id' => (int) $u['id'],
            'email' => $u['email'],
            'display_name' => $u['display_name'],
            'role' => $u['role'] === 'admin' ? 'admin' : 'member',
            'auth_provider' => $u['auth_provider'] ?: 'password',
            'email_verified' => (bool) $u['email_verified'],
            'ratings_count' => (int) $u['ratings_count'],
            'created_at' => $u['created_at'],
        ], $rows);
        send_json(200, ['users' => $usersOut]);
    }

    // DELETE /api/admin/users/:id
    if ($method === 'DELETE' && preg_match('#^admin/users/(\\d+)$#', $route, $m)) {
        $auth = require_admin_auth($pdo, true);
        $targetId = (int) $m[1];
        if ($targetId === $auth['user']['id']) {
            send_json(400, ['error' => 'The active administrator account cannot be removed.']);
        }
        $chk = $pdo->prepare('SELECT role FROM users WHERE id = ? LIMIT 1');
        $chk->execute([$targetId]);
        $row = $chk->fetch();
        if (!$row) {
            send_json(404, ['error' => 'Member account not found.']);
        }
        if ($row['role'] === 'admin') {
            send_json(400, ['error' => 'Administrator accounts cannot be removed from this panel.']);
        }
        $pdo->prepare('DELETE FROM users WHERE id = ?')->execute([$targetId]);
        send_json(200, ['ok' => true, 'id' => $targetId]);
    }

    // GET /api/admin/ratings
    if ($method === 'GET' && $route === 'admin/ratings') {
        require_admin_auth($pdo, false);
        $rows = $pdo->query(
            'SELECT r.user_id, u.email AS user_email, u.display_name AS user_display_name,
                    r.movie_id, m.title AS movie_title, m.release_year AS movie_year,
                    r.rating, r.updated_at AS rated_at
             FROM ratings r
             INNER JOIN users u ON u.id = r.user_id
             INNER JOIN movies m ON m.id = r.movie_id
             ORDER BY r.updated_at DESC
             LIMIT 100'
        )->fetchAll();
        send_json(200, ['ratings' => array_map(static fn($r) => [
            'user_id' => (int) $r['user_id'],
            'user_email' => $r['user_email'],
            'user_display_name' => $r['user_display_name'],
            'movie_id' => (int) $r['movie_id'],
            'movie_title' => $r['movie_title'],
            'movie_year' => (int) $r['movie_year'],
            'rating' => (int) $r['rating'],
            'rated_at' => $r['rated_at'],
        ], $rows)]);
    }

    // DELETE /api/admin/ratings
    if ($method === 'DELETE' && $route === 'admin/ratings') {
        require_admin_auth($pdo, true);
        $body = read_json_body();
        $uid = (int) ($body['userId'] ?? 0);
        $mid = (int) ($body['movieId'] ?? 0);
        if ($uid <= 0 || $mid <= 0) {
            send_json(400, ['error' => 'Valid userId and movieId are required.']);
        }
        $pdo->prepare('DELETE FROM ratings WHERE user_id = ? AND movie_id = ?')->execute([$uid, $mid]);
        send_json(200, ['ok' => true]);
    }

    // POST /api/admin/movies
    if ($method === 'POST' && $route === 'admin/movies') {
        require_admin_auth($pdo, true);
        $body = read_json_body();
        $title = trim((string) ($body['title'] ?? ''));
        $director = trim((string) ($body['director'] ?? ''));
        $year = (int) ($body['release_year'] ?? 0);
        $runtime = (int) ($body['runtime_min'] ?? 0);
        $country = trim((string) ($body['country'] ?? ''));
        $overview = trim((string) ($body['overview'] ?? ''));
        $visualNote = trim((string) ($body['visual_note'] ?? '')) ?: 'Curated archival entry added via the Watchlistd Control Desk.';
        $motif = trim((string) ($body['motif'] ?? 'monolith')) ?: 'monolith';
        $voteAvg = is_numeric($body['vote_avg'] ?? null) ? (float) $body['vote_avg'] : 8.0;
        $posterRaw = trim((string) ($body['poster_path'] ?? ''));
        $posterPath = null;
        if ($posterRaw !== '') {
            if (strpos($posterRaw, '/src/assets/') === 0 && strpos($posterRaw, '..') === false) {
                $posterPath = $posterRaw;
            } else {
                $safe = sanitize_grounding_uri($posterRaw);
                if ($safe === null) {
                    send_json(400, ['error' => 'Poster URL must use https://, http://, or /src/assets/.']);
                }
                $posterPath = $safe;
            }
        }
        $genreIds = array_values(array_unique(array_filter(array_map('intval', is_array($body['genreIds'] ?? null) ? $body['genreIds'] : []), static fn($id) => $id > 0)));
        if ($title === '' || $director === '' || $year < 1888 || $year > 2030 || $runtime < 1 || $country === '' || strlen($overview) < 10 || count($genreIds) === 0) {
            send_json(400, ['error' => 'Please complete all required film accession fields and select at least one genre.']);
        }

        $nextId = ((int) $pdo->query('SELECT COALESCE(MAX(id), 0) FROM movies')->fetchColumn()) + 1;
        $nextTmdb = max(900000, (int) $pdo->query('SELECT COALESCE(MAX(tmdb_id), 900000) FROM movies')->fetchColumn()) + 1;
        $ins = $pdo->prepare(
            'INSERT INTO movies (id, tmdb_id, title, overview, release_year, director, runtime_min, country, poster_path, vote_avg, vote_count, popularity, motif, palette_json, visual_note)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 72.0, ?, ?, ?)'
        );
        $ins->execute([$nextId, $nextTmdb, $title, $overview, $year, $director, $runtime, $country, $posterPath, $voteAvg, $motif, '["#102B54","#1E4680","#E6C690"]', $visualNote]);
        $mgIns = $pdo->prepare('INSERT IGNORE INTO movie_genres (movie_id, genre_id) VALUES (?, ?)');
        foreach ($genreIds as $gid) {
            $mgIns->execute([$nextId, $gid]);
        }
        $mStmt = $pdo->prepare('SELECT * FROM movies WHERE id = ? LIMIT 1');
        $mStmt->execute([$nextId]);
        $hydrated = hydrate_movies($pdo, [$mStmt->fetch()], null);
        send_json(201, ['movie' => $hydrated[0]]);
    }

    // PUT /api/admin/movies/:id
    if ($method === 'PUT' && preg_match('#^admin/movies/(\\d+)$#', $route, $m)) {
        require_admin_auth($pdo, true);
        $movieId = (int) $m[1];
        $body = read_json_body();
        $title = trim((string) ($body['title'] ?? ''));
        $director = trim((string) ($body['director'] ?? ''));
        $year = (int) ($body['release_year'] ?? 0);
        $runtime = (int) ($body['runtime_min'] ?? 0);
        $country = trim((string) ($body['country'] ?? ''));
        $overview = trim((string) ($body['overview'] ?? ''));
        $visualNote = trim((string) ($body['visual_note'] ?? '')) ?: 'Curated archival entry.';
        $motif = trim((string) ($body['motif'] ?? 'monolith')) ?: 'monolith';
        $voteAvg = is_numeric($body['vote_avg'] ?? null) ? (float) $body['vote_avg'] : 8.0;
        $posterRaw = trim((string) ($body['poster_path'] ?? ''));
        $posterPath = null;
        if ($posterRaw !== '') {
            if (strpos($posterRaw, '/src/assets/') === 0 && strpos($posterRaw, '..') === false) {
                $posterPath = $posterRaw;
            } else {
                $safe = sanitize_grounding_uri($posterRaw);
                if ($safe === null) {
                    send_json(400, ['error' => 'Poster URL must use https://, http://, or /src/assets/.']);
                }
                $posterPath = $safe;
            }
        }
        $genreIds = array_values(array_unique(array_filter(array_map('intval', is_array($body['genreIds'] ?? null) ? $body['genreIds'] : []), static fn($id) => $id > 0)));
        if ($title === '' || $director === '' || $year < 1888 || $year > 2030 || $runtime < 1 || $country === '' || strlen($overview) < 10 || count($genreIds) === 0) {
            send_json(400, ['error' => 'Please complete all required film accession fields and select at least one genre.']);
        }
        $upd = $pdo->prepare(
            'UPDATE movies SET title = ?, overview = ?, release_year = ?, director = ?, runtime_min = ?, country = ?, poster_path = ?, vote_avg = ?, motif = ?, visual_note = ? WHERE id = ?'
        );
        $upd->execute([$title, $overview, $year, $director, $runtime, $country, $posterPath, $voteAvg, $motif, $visualNote, $movieId]);
        $pdo->prepare('DELETE FROM movie_genres WHERE movie_id = ?')->execute([$movieId]);
        $mgIns = $pdo->prepare('INSERT IGNORE INTO movie_genres (movie_id, genre_id) VALUES (?, ?)');
        foreach ($genreIds as $gid) {
            $mgIns->execute([$movieId, $gid]);
        }
        $mStmt = $pdo->prepare('SELECT * FROM movies WHERE id = ? LIMIT 1');
        $mStmt->execute([$movieId]);
        $row = $mStmt->fetch();
        if (!$row) {
            send_json(404, ['error' => 'Film accession not found.']);
        }
        $hydrated = hydrate_movies($pdo, [$row], null);
        send_json(200, ['movie' => $hydrated[0]]);
    }

    // DELETE /api/admin/movies/:id
    if ($method === 'DELETE' && preg_match('#^admin/movies/(\\d+)$#', $route, $m)) {
        require_admin_auth($pdo, true);
        $movieId = (int) $m[1];
        $del = $pdo->prepare('DELETE FROM movies WHERE id = ?');
        $del->execute([$movieId]);
        if ($del->rowCount() === 0) {
            send_json(404, ['error' => 'Film accession not found.']);
        }
        send_json(200, ['ok' => true, 'id' => $movieId]);
    }

    send_json(404, ['error' => 'Endpoint not found.']);
} catch (Throwable $e) {
    send_json(500, ['error' => 'An unexpected server error occurred.']);
}
`;

const XAMPP_SETUP_MD = `# Watchlistd — Local XAMPP Hosting Guide

This folder (\`xampp-htdocs/\`) is a complete, self-contained **Apache + PHP (7.4 / 8.x) + MySQL** deployment bundle for running **Watchlistd** locally via XAMPP.

## Prerequisites
- **XAMPP** (Apache + MySQL/MariaDB + PHP 7.4 or 8.x with \`pdo_mysql\` and \`curl\` enabled)

## Setup Steps

1. **Copy into \`htdocs\`**
   Copy the contents of \`xampp-htdocs/\` into a folder inside your XAMPP web root:
   - Windows: \`C:\\xampp\\htdocs\\watchlistd\\\`
   - macOS: \`/Applications/XAMPP/xamppfiles/htdocs/watchlistd/\`
   - Linux: \`/opt/lampp/htdocs/watchlistd/\`
   *(If you extracted the entire repository into \`htdocs/watchlistd/\`, visiting \`http://localhost/watchlistd/\` will automatically redirect to \`/watchlistd/xampp-htdocs/\` via the root \`index.php\`.)*

2. **Start Apache & MySQL and Import the Database**
   - Open the **XAMPP Control Panel** and start **Apache** and **MySQL**.
   - Visit \`http://localhost/phpmyadmin/\`.
   - Click **Import**, choose \`database/watchlistd_mysql.sql\`, and click **Go**.
   - This creates the \`watchlistd\` database and seeds all **14 genres** and **216 curated films**.

3. **Verify the API & Configure MySQL (if needed)**
   - Visit \`http://localhost/watchlistd/api/health\` (or \`http://localhost/watchlistd/xampp-htdocs/api/health\`).
   - You should see \`{"status":"ok","database":"mysql-xampp","movies":216}\`.
   - If your XAMPP MySQL uses a non-default port (such as \`3307\`) or a root password, update \`api/config.php\`.

4. **Open Watchlistd**
   - Navigate to \`http://localhost/watchlistd/\` in your browser (use \`localhost\`, not \`127.0.0.1\`).
   - To establish your local administrator account on a fresh MySQL database, visit \`/admin\` and claim \`admin@adtu\` with your chosen password.

5. **Google Sign-In (\`auth/unauthorized-domain\`) in XAMPP**
   - Email & Password registration/sign-in works immediately with local MySQL without Firebase.
   - If clicking **Continue with Google** shows \`auth/unauthorized-domain\`:
     1. Ensure you are visiting \`http://localhost/...\` (not \`127.0.0.1\`).
     2. In **Firebase Console → Authentication → Settings → Authorized domains**, add \`localhost\` (and \`127.0.0.1\` if needed), **or** paste your own Firebase Web App config into \`firebase-local.js\` and set matching \`firebase_project_id\` in \`api/config.php\`.
     3. To hide the Google button on XAMPP and use MySQL email/password auth only, set \`window.__WATCHLISTD_DISABLE_GOOGLE_AUTH__ = true;\` in \`firebase-local.js\`.
`;

const FIREBASE_LOCAL_JS = `/**
 * Optional local XAMPP Firebase override for Watchlistd.
 *
 * Option A — Use your own Firebase project (where "localhost" is authorized):
 *   1. Uncomment window.__WATCHLISTD_FIREBASE_CONFIG__ below and paste your
 *      Firebase Web App config from Firebase Console -> Project Settings.
 *   2. Update 'firebase_project_id' in api/config.php to the same projectId.
 *
 * Option B — Use local XAMPP MySQL Email/Password auth only:
 *   Set window.__WATCHLISTD_DISABLE_GOOGLE_AUTH__ = true;
 */

// window.__WATCHLISTD_DISABLE_GOOGLE_AUTH__ = false;

/*
window.__WATCHLISTD_FIREBASE_CONFIG__ = {
  apiKey: "YOUR_FIREBASE_WEB_API_KEY",
  authDomain: "YOUR_PROJECT.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
  appId: "YOUR_APP_ID"
};
*/
`;

function main(): void {
  console.log('Building Watchlistd frontend for XAMPP relative paths...');
  execSync('npx vite build', {
    cwd: ROOT_DIR,
    stdio: 'inherit',
    env: { ...process.env, XAMPP_BUILD: '1' },
  });

  if (fs.existsSync(OUT_DIR)) {
    fs.rmSync(OUT_DIR, { recursive: true, force: true });
  }
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.cpSync(DIST_DIR, OUT_DIR, { recursive: true });

  const xamppIndexPath = path.join(OUT_DIR, 'index.html');
  if (fs.existsSync(xamppIndexPath)) {
    const html = fs.readFileSync(xamppIndexPath, 'utf8');
    if (!html.includes('./firebase-local.js')) {
      const injected = html.replace(
        '<script type="module"',
        '<script src="./firebase-local.js"></script>\n    <script type="module"'
      );
      fs.writeFileSync(xamppIndexPath, injected, 'utf8');
    }
  }

  const apiDir = path.join(OUT_DIR, 'api');
  const dbDir = path.join(OUT_DIR, 'database');
  fs.mkdirSync(apiDir, { recursive: true });
  fs.mkdirSync(dbDir, { recursive: true });

  let firebaseProjectId = '';
  const fbConfigPath = path.join(ROOT_DIR, 'firebase-applet-config.json');
  if (fs.existsSync(fbConfigPath)) {
    try {
      const fbJson = JSON.parse(fs.readFileSync(fbConfigPath, 'utf8'));
      if (typeof fbJson.projectId === 'string' && fbJson.projectId !== 'remixed-project-id') {
        firebaseProjectId = fbJson.projectId;
      }
    } catch {
      // Ignore malformed optional Firebase config
    }
  }
  const configPhpContent = buildConfigPhpContent(firebaseProjectId);

  fs.writeFileSync(path.join(OUT_DIR, '.htaccess'), HTACCESS_CONTENT, 'utf8');
  fs.writeFileSync(path.join(OUT_DIR, 'firebase-local.js'), FIREBASE_LOCAL_JS, 'utf8');
  fs.writeFileSync(path.join(apiDir, 'config.example.php'), configPhpContent, 'utf8');
  fs.writeFileSync(path.join(apiDir, 'config.php'), configPhpContent, 'utf8');
  fs.writeFileSync(path.join(apiDir, 'db.php'), DB_PHP_CONTENT, 'utf8');
  fs.writeFileSync(path.join(apiDir, 'index.php'), API_INDEX_PHP, 'utf8');
  fs.writeFileSync(
    path.join(dbDir, 'watchlistd_mysql.sql'),
    generateMySqlDump(),
    'utf8'
  );
  fs.writeFileSync(path.join(OUT_DIR, 'XAMPP_SETUP.md'), XAMPP_SETUP_MD, 'utf8');

  console.log(
    `Watchlistd XAMPP bundle generated in ${OUT_DIR} (${CATALOG_MOVIES.length} films, ${GENRES.length} genres).`
  );
}

main();
