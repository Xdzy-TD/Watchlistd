import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

interface FirebaseClientConfig {
  projectId?: string;
  apiKey?: string;
  authDomain?: string;
  appId?: string;
  storageBucket?: string;
  messagingSenderId?: string;
}

declare global {
  interface Window {
    __WATCHLISTD_FIREBASE_CONFIG__?: FirebaseClientConfig;
    __WATCHLISTD_DISABLE_GOOGLE_AUTH__?: boolean;
  }
}

const localOverride =
  typeof window !== 'undefined'
    ? window.__WATCHLISTD_FIREBASE_CONFIG__
    : undefined;

const disableGoogleAuth =
  typeof window !== 'undefined' &&
  window.__WATCHLISTD_DISABLE_GOOGLE_AUTH__ === true;

const activeConfig: FirebaseClientConfig =
  localOverride && localOverride.projectId && localOverride.apiKey
    ? localOverride
    : firebaseConfig;

const hasValidConfig = Boolean(
  !disableGoogleAuth &&
    activeConfig &&
    activeConfig.projectId &&
    activeConfig.projectId !== 'remixed-project-id' &&
    activeConfig.apiKey
);

const app = hasValidConfig
  ? getApps().length
    ? getApp()
    : initializeApp(activeConfig)
  : null;

export const firebaseEnabled = Boolean(app);
export const firebaseProjectId = activeConfig.projectId ?? '';
export const auth = app ? getAuth(app) : null;
export const googleAuthProvider = new GoogleAuthProvider();

export async function signInWithGoogle() {
  if (!auth) {
    throw new Error('Google Sign-In is not configured in this environment.');
  }
  return signInWithPopup(auth, googleAuthProvider);
}

export async function signOutFirebase() {
  if (!auth) return;
  await signOut(auth);
}

export async function getFirebaseIdToken(): Promise<string | null> {
  if (!auth) return null;
  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user) return null;
  return user.getIdToken();
}

export function formatFirebaseAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code ?? '')
      : '';
  const message = err instanceof Error ? err.message : String(err ?? '');

  if (
    code === 'auth/unauthorized-domain' ||
    message.includes('auth/unauthorized-domain')
  ) {
    const host =
      typeof window !== 'undefined' ? window.location.hostname : 'localhost';
    const isLoopbackIp = host === '127.0.0.1';
    if (isLoopbackIp) {
      return `Google Sign-In is blocked on 127.0.0.1 by Firebase. Open this site via http://localhost/ instead, add "${host}" under Firebase Console → Authentication → Settings → Authorized domains (project ${firebaseProjectId || 'configured project'}), or use Email & Password sign-in below.`;
    }
    return `Domain "${host}" is not authorized for Google Sign-In on Firebase project "${firebaseProjectId || 'configured project'}". Add "${host}" in Firebase Console → Authentication → Settings → Authorized domains, configure your own Firebase Web app in firebase-local.js + api/config.php, or use Email & Password sign-in below (works directly with XAMPP MySQL).`;
  }

  if (code === 'auth/popup-closed-by-user') {
    return 'Google sign-in popup was closed before completing authentication.';
  }
  if (code === 'auth/popup-blocked') {
    return 'Your browser blocked the Google sign-in popup. Allow popups for this site or sign in with email and password below.';
  }

  return message || 'Unable to sign in with Google.';
}
