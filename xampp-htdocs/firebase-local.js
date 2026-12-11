/**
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
