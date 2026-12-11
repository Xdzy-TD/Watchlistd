# Watchlistd — Local XAMPP Hosting Guide

This folder (`xampp-htdocs/`) is a complete, self-contained **Apache + PHP 8 + MySQL** deployment bundle for running **Watchlistd** locally via XAMPP.

## Prerequisites
- **XAMPP** (Apache + MySQL/MariaDB + PHP 8.1+ with `pdo_mysql` and `curl` enabled)

## Setup Steps

1. **Copy into `htdocs`**
   Copy the entire contents of `xampp-htdocs/` into a new folder inside your XAMPP web root:
   - Windows: `C:\xampp\htdocs\watchlistd\`
   - macOS: `/Applications/XAMPP/xamppfiles/htdocs/watchlistd/`
   - Linux: `/opt/lampp/htdocs/watchlistd/`

2. **Start Apache & MySQL and Import the Database**
   - Open the **XAMPP Control Panel** and start **Apache** and **MySQL**.
   - Visit `http://localhost/phpmyadmin/`.
   - Click **Import**, choose `database/watchlistd_mysql.sql` from your `watchlistd` folder, and click **Go**.
   - This creates the `watchlistd` database and seeds all **14 genres** and **216 curated films**.

3. **Configure Database & Optional Cinema Concierge Key**
   - Open `api/config.php`.
   - Default credentials (`127.0.0.1`, port `3306`, database `watchlistd`, user `root`, empty password) match a fresh XAMPP installation.
   - To enable live Google Search-grounded replies in the **Cinema Concierge** drawer locally, set your server-side `gemini_api_key` inside `api/config.php` (never exposed to browsers; `.htaccess` blocks HTTP access to `api/config.php`).

4. **Open Watchlistd**
   - Navigate to `http://localhost/watchlistd/` in your browser.
   - Ensure Apache `mod_rewrite` and `AllowOverride All` are enabled in `httpd.conf` (enabled by default in XAMPP).
