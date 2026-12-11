<?php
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
            while ($i < $len && $sql[$i] !== "\n") {
                $i++;
            }
            continue;
        }

        if ($ch === "\\" && ($inSingle || $inDouble)) {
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
        $sql = str_replace('`watchlistd`', '`' . $dbName . '`', $sql);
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
