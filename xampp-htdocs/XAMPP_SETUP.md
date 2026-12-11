# Watchlistd — Local XAMPP Hosting Guide

This folder (`xampp-htdocs/`) is a complete, self-contained **Apache + PHP (7.4 / 8.x) + MySQL** deployment bundle for running **Watchlistd** locally via XAMPP.

## Prerequisites
- **XAMPP** (Apache + MySQL/MariaDB + PHP 7.4 or 8.x with `pdo_mysql` and `curl` enabled)

## Setup Steps

1. **Copy into `htdocs`**
   Copy the contents of `xampp-htdocs/` into a folder inside your XAMPP web root:
   - Windows: `C:\xampp\htdocs\watchlistd\`
   - macOS: `/Applications/XAMPP/xamppfiles/htdocs/watchlistd/`
   - Linux: `/opt/lampp/htdocs/watchlistd/`
   *(If you extracted the entire repository into `htdocs/watchlistd/`, visiting `http://localhost/watchlistd/` will automatically redirect to `/watchlistd/xampp-htdocs/` via the root `index.php`.)*

2. **Start Apache & MySQL and Import the Database**
   - Open the **XAMPP Control Panel** and start **Apache** and **MySQL**.
   - Visit `http://localhost/phpmyadmin/`.
   - Click **Import**, choose `database/watchlistd_mysql.sql`, and click **Go**.
   - This creates the `watchlistd` database and seeds all **14 genres** and **216 curated films**.

3. **Verify the API & Configure MySQL (if needed)**
   - Visit `http://localhost/watchlistd/api/health` (or `http://localhost/watchlistd/xampp-htdocs/api/health`).
   - You should see `{"status":"ok","database":"mysql-xampp","movies":216}`.
   - If your XAMPP MySQL uses a non-default port (such as `3307`) or a root password, update `api/config.php`.

4. **Open Watchlistd**
   - Navigate to `http://localhost/watchlistd/` in your browser (use `localhost`, not `127.0.0.1`).
   - To establish your local administrator account on a fresh MySQL database, visit `/admin` and claim `admin@adtu` with your chosen password.

5. **Google Sign-In (`auth/unauthorized-domain`) in XAMPP**
   - Email & Password registration/sign-in works immediately with local MySQL without Firebase.
   - If clicking **Continue with Google** shows `auth/unauthorized-domain`:
     1. Ensure you are visiting `http://localhost/...` (not `127.0.0.1`).
     2. In **Firebase Console → Authentication → Settings → Authorized domains**, add `localhost` (and `127.0.0.1` if needed), **or** paste your own Firebase Web App config into `firebase-local.js` and set matching `firebase_project_id` in `api/config.php`.
     3. To hide the Google button on XAMPP and use MySQL email/password auth only, set `window.__WATCHLISTD_DISABLE_GOOGLE_AUTH__ = true;` in `firebase-local.js`.
