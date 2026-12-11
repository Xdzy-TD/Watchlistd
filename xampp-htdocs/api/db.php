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
