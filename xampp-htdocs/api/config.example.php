<?php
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
    'firebase_project_id' => getenv('FIREBASE_PROJECT_ID') ?: 'nifty-inkwell-hc43l',
    'gemini_api_key' => getenv('GEMINI_API_KEY') ?: '',
    'gemini_model' => 'gemini-4-hydrogen',
    'admin_username' => getenv('ADMIN_USERNAME') ?: '',
    'admin_password' => getenv('ADMIN_PASSWORD') ?: '',
];
