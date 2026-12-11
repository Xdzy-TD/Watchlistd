<?php
/**
 * XAMPP Root Redirector for Watchlistd.
 *
 * When the full project folder is extracted into XAMPP's htdocs directory
 * (e.g. C:\xampp\htdocs\watchlistd\), Apache loads index.php before Vite's
 * development index.html and forwards visitors directly to the prebuilt
 * Apache + PHP + MySQL bundle in xampp-htdocs/.
 */
$scriptDir = rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '')), '/');
$target = ($scriptDir === '' ? '' : $scriptDir) . '/xampp-htdocs/';
header('Location: ' . $target, true, 302);
exit;
