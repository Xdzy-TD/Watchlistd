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
    '  `firebase_uid` VARCHAR(191) NULL UNIQUE,',
    '  `auth_provider` VARCHAR(32) NOT NULL DEFAULT \'password\',',
    '  `email` VARCHAR(255) NOT NULL UNIQUE,',
    '  `password_hash` VARCHAR(255) NOT NULL DEFAULT \'\',',
    '  `display_name` VARCHAR(120) NOT NULL,',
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
    '  INDEX `idx_movies_title` (`title`),',
    '  INDEX `idx_movies_director` (`director`),',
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
    '  `ip` VARCHAR(64) NOT NULL,',
    '  `email` VARCHAR(255) NOT NULL,',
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
Options -Indexes -MultiViews
RewriteEngine On

# Pass Authorization header to PHP for Bearer session tokens
RewriteRule .* - [E=HTTP_AUTHORIZATION:%{HTTP:Authorization}]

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
RewriteRule ^database/ - [F,L]

# Route all /api/* requests to PHP REST router
RewriteRule ^api/(.*)$ api/index.php?route=$1 [QSA,L]

# Resolve relative Vite asset bundles cleanly even on deep SPA routes (e.g. /watchlistd/movie/42)
RewriteCond %{REQUEST_FILENAME} !-f
RewriteRule ^.+/(assets/.+)$ $1 [L]
RewriteCond %{REQUEST_FILENAME} !-f
RewriteRule ^.+/(src/assets/.+)$ $1 [L]

# SPA fallback: serve index.html for client-side routes
RewriteCond %{REQUEST_FILENAME} !-f
RewriteCond %{REQUEST_FILENAME} !-d
RewriteRule ^ index.html [L]
`;

const CONFIG_PHP_CONTENT = `<?php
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
    'gemini_api_key' => getenv('GEMINI_API_KEY') ?: '',
    'gemini_model' => 'gemini-4-hydrogen',
];
`;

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

    $pdo = new PDO($dsn, $cfg['db_user'], $cfg['db_pass'], [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);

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

function send_json(int $status, array $payload): never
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

function get_client_ip(): string
{
    return substr((string) ($_SERVER['REMOTE_ADDR'] ?? '127.0.0.1'), 0, 64);
}

function get_bearer_token(): ?string
{
    $header = $_SERVER['HTTP_AUTHORIZATION']
        ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION']
        ?? '';
    if (preg_match('/^Bearer\\s+(.+)$/i', trim((string) $header), $matches)) {
        return trim($matches[1]);
    }
    return null;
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
    $rawToken = get_bearer_token();
    if ($rawToken === null && !empty($_COOKIE[SESSION_COOKIE_NAME])) {
        $rawToken = (string) $_COOKIE[SESSION_COOKIE_NAME];
    }
    if ($rawToken === null || $rawToken === '') {
        return null;
    }

    $tokenHash = hash('sha256', $rawToken);
    $stmt = $pdo->prepare(
        'SELECT s.token_hash, s.csrf_token, s.expires_at,
                u.id, u.email, u.display_name, u.email_verified, u.is_16_plus, u.auth_provider, u.created_at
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
        'user' => [
            'id' => (int) $row['id'],
            'email' => $row['email'],
            'display_name' => $row['display_name'],
            'email_verified' => (int) $row['email_verified'],
            'is_16_plus' => (int) $row['is_16_plus'],
            'auth_provider' => $row['auth_provider'] ?: 'password',
            'created_at' => $row['created_at'],
        ],
    ];
}

function require_auth(PDO $pdo, bool $checkCsrf = false): array
{
    $auth = resolve_auth($pdo);
    if ($auth === null) {
        send_json(401, ['error' => 'Authentication required. Please sign in first.']);
    }
    if ($checkCsrf) {
        $csrfHeader = (string) ($_SERVER['HTTP_X_CSRF_TOKEN'] ?? '');
        if ($csrfHeader === '' || !hash_equals($auth['csrfToken'], $csrfHeader)) {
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
            'genres' => $genresByMovie[$id] ?? [],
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

    $model = $cfg['gemini_model'] ?: 'gemini-4-hydrogen';
    $endpoint = sprintf(
        'https://generativelanguage.googleapis.com/v1beta/models/%s:generateContent',
        rawurlencode($model)
    );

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

    $responseBody = curl_exec($ch);
    $httpCode = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $curlErr = curl_error($ch);
    curl_close($ch);

    if ($responseBody === false || $curlErr !== '') {
        send_json(502, ['error' => 'Unable to reach the Gemini API from XAMPP. Check outbound internet access and PHP SSL certificates.']);
    }

    $decoded = json_decode($responseBody, true);
    if ($httpCode < 200 || $httpCode >= 300 || !is_array($decoded)) {
        $errMsg = $decoded['error']['message'] ?? 'Cinema Concierge could not complete this inquiry.';
        send_json(502, ['error' => $errMsg]);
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

try {
    $pdo = watchlistd_pdo();
} catch (Throwable $e) {
    send_json(503, [
        'error' => 'Unable to connect to local MySQL database. Ensure MySQL is running in XAMPP and database/watchlistd_mysql.sql has been imported.',
    ]);
}

try {
    // GET /api/health
    if ($method === 'GET' && $route === 'health') {
        $count = (int) $pdo->query('SELECT COUNT(*) FROM movies')->fetchColumn();
        send_json(200, ['status' => 'ok', 'database' => 'mysql-xampp', 'movies' => $count]);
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
        if (mb_strlen($displayName) < 2 || mb_strlen($displayName) > 60) {
            send_json(400, ['error' => 'Display name must be between 2 and 60 characters.']);
        }
        if (strlen($password) < 8) {
            send_json(400, ['error' => 'Password must be at least 8 characters long.']);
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
            'INSERT INTO users (email, password_hash, display_name, email_verified, is_16_plus, auth_provider)
             VALUES (?, ?, ?, 0, 1, \\'password\\')'
        );
        $ins->execute([$email, $passwordHash, $displayName]);
        $userId = (int) $pdo->lastInsertId();

        $session = create_user_session($pdo, $userId);
        $uStmt = $pdo->prepare(
            'SELECT id, email, display_name, email_verified, is_16_plus, auth_provider, created_at FROM users WHERE id = ?'
        );
        $uStmt->execute([$userId]);
        $user = $uStmt->fetch();
        $user['id'] = (int) $user['id'];
        $user['email_verified'] = (int) $user['email_verified'];
        $user['is_16_plus'] = (int) $user['is_16_plus'];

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

        $attStmt = $pdo->prepare('SELECT attempts, locked_until FROM login_attempts WHERE ip = ? AND email = ?');
        $attStmt->execute([$ip, $email]);
        $attemptRow = $attStmt->fetch();
        $nowMs = (int) round(microtime(true) * 1000);
        if ($attemptRow && $attemptRow['locked_until'] !== null && (int) $attemptRow['locked_until'] > $nowMs) {
            $minutes = max(1, (int) ceil(((int) $attemptRow['locked_until'] - $nowMs) / 60000));
            send_json(429, ['error' => "Too many failed sign-in attempts. Please wait {$minutes} minute(s) and try again."]);
        }

        $uStmt = $pdo->prepare(
            'SELECT id, email, password_hash, display_name, email_verified, is_16_plus, auth_provider, created_at
             FROM users WHERE email = ? LIMIT 1'
        );
        $uStmt->execute([$email]);
        $user = $uStmt->fetch();

        if (!$user || $user['password_hash'] === '' || !password_verify($password, $user['password_hash'])) {
            $nextAttempts = ($attemptRow ? (int) $attemptRow['attempts'] : 0) + 1;
            $lockedUntil = $nextAttempts >= LOGIN_LOCK_THRESHOLD ? $nowMs + (LOGIN_LOCK_SECONDS * 1000) : null;
            $up = $pdo->prepare(
                'INSERT INTO login_attempts (ip, email, attempts, locked_until, updated_at)
                 VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)
                 ON DUPLICATE KEY UPDATE attempts = VALUES(attempts), locked_until = VALUES(locked_until), updated_at = CURRENT_TIMESTAMP'
            );
            $up->execute([$ip, $email, $nextAttempts, $lockedUntil]);
            send_json(401, ['error' => 'Invalid email or password.']);
        }

        $clear = $pdo->prepare('DELETE FROM login_attempts WHERE ip = ? AND email = ?');
        $clear->execute([$ip, $email]);

        $session = create_user_session($pdo, (int) $user['id']);
        unset($user['password_hash']);
        $user['id'] = (int) $user['id'];
        $user['email_verified'] = (int) $user['email_verified'];
        $user['is_16_plus'] = (int) $user['is_16_plus'];

        send_json(200, [
            'user' => $user,
            'csrfToken' => $session['csrfToken'],
            'sessionToken' => $session['sessionToken'],
        ]);
    }

    // POST /api/auth/logout
    if ($method === 'POST' && $route === 'auth/logout') {
        $auth = resolve_auth($pdo);
        if ($auth !== null) {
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

        $orderSql = match ($sort) {
            'rating' => 'ORDER BY m.vote_avg DESC, m.vote_count DESC, m.id ASC',
            'year_desc' => 'ORDER BY m.release_year DESC, m.popularity DESC, m.id ASC',
            'year_asc' => 'ORDER BY m.release_year ASC, m.popularity DESC, m.id ASC',
            'title' => 'ORDER BY m.title ASC, m.id ASC',
            default => 'ORDER BY m.popularity DESC, m.vote_avg DESC, m.id ASC',
        };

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

    // GET /api/movie/:id
    if ($method === 'GET' && preg_match('#^movie/(\\d+)$#', $route, $m)) {
        $movieId = (int) $m[1];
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
        if ($message === '' || mb_strlen($message) > 1500) {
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

    send_json(404, ['error' => 'Endpoint not found.']);
} catch (Throwable $e) {
    send_json(500, ['error' => 'An unexpected server error occurred.']);
}
`;

const XAMPP_SETUP_MD = `# Watchlistd — Local XAMPP Hosting Guide

This folder (\`xampp-htdocs/\`) is a complete, self-contained **Apache + PHP 8 + MySQL** deployment bundle for running **Watchlistd** locally via XAMPP.

## Prerequisites
- **XAMPP** (Apache + MySQL/MariaDB + PHP 8.1+ with \`pdo_mysql\` and \`curl\` enabled)

## Setup Steps

1. **Copy into \`htdocs\`**
   Copy the entire contents of \`xampp-htdocs/\` into a new folder inside your XAMPP web root:
   - Windows: \`C:\\xampp\\htdocs\\watchlistd\\\`
   - macOS: \`/Applications/XAMPP/xamppfiles/htdocs/watchlistd/\`
   - Linux: \`/opt/lampp/htdocs/watchlistd/\`

2. **Start Apache & MySQL and Import the Database**
   - Open the **XAMPP Control Panel** and start **Apache** and **MySQL**.
   - Visit \`http://localhost/phpmyadmin/\`.
   - Click **Import**, choose \`database/watchlistd_mysql.sql\` from your \`watchlistd\` folder, and click **Go**.
   - This creates the \`watchlistd\` database and seeds all **14 genres** and **216 curated films**.

3. **Configure Database & Optional Cinema Concierge Key**
   - Open \`api/config.php\`.
   - Default credentials (\`127.0.0.1\`, port \`3306\`, database \`watchlistd\`, user \`root\`, empty password) match a fresh XAMPP installation.
   - To enable live Google Search-grounded replies in the **Cinema Concierge** drawer locally, set your server-side \`gemini_api_key\` inside \`api/config.php\` (never exposed to browsers; \`.htaccess\` blocks HTTP access to \`api/config.php\`).

4. **Open Watchlistd**
   - Navigate to \`http://localhost/watchlistd/\` in your browser.
   - Ensure Apache \`mod_rewrite\` and \`AllowOverride All\` are enabled in \`httpd.conf\` (enabled by default in XAMPP).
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

  const apiDir = path.join(OUT_DIR, 'api');
  const dbDir = path.join(OUT_DIR, 'database');
  fs.mkdirSync(apiDir, { recursive: true });
  fs.mkdirSync(dbDir, { recursive: true });

  fs.writeFileSync(path.join(OUT_DIR, '.htaccess'), HTACCESS_CONTENT, 'utf8');
  fs.writeFileSync(path.join(apiDir, 'config.example.php'), CONFIG_PHP_CONTENT, 'utf8');
  fs.writeFileSync(path.join(apiDir, 'config.php'), CONFIG_PHP_CONTENT, 'utf8');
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
