/**
 * Firebase Client Authentication Module (Google Sign-In via Popup)
 * Loads official Firebase v11 modular ESM SDK lazily using public web config
 * served by /api/auth/firebase-config. Fresh ID tokens are fetched on demand
 * via currentUser.getIdToken() and never stored in localStorage.
 */

const FIREBASE_VERSION = '11.10.0';

let initPromise = null;
let authInstance = null;
let authSdk = null;
let currentFirebaseUser = null;

async function loadFirebaseModules() {
  if (initPromise) return initPromise;

  initPromise = (async () => {
    try {
      const cfgRes = await fetch('/api/auth/firebase-config', {
        credentials: 'same-origin',
      });
      if (!cfgRes.ok) return null;
      const cfg = await cfgRes.json();
      if (!cfg?.apiKey || !cfg?.projectId) return null;

      const [appMod, authMod] = await Promise.all([
        import(`https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}/firebase-app.js`),
        import(`https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}/firebase-auth.js`),
      ]);

      const existing = appMod.getApps();
      const firebaseApp =
        existing.length > 0 ? appMod.getApp() : appMod.initializeApp(cfg);
      authInstance = authMod.getAuth(firebaseApp);
      authSdk = authMod;
      return { auth: authInstance, authMod };
    } catch (err) {
      console.warn('Firebase Auth SDK initialization unavailable:', err);
      initPromise = null;
      return null;
    }
  })();

  return initPromise;
}

export async function initFirebaseAuth(onStateChange) {
  const loaded = await loadFirebaseModules();
  if (!loaded) return null;

  const { auth, authMod } = loaded;
  return new Promise((resolve) => {
    let settled = false;
    const timer = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve(currentFirebaseUser);
      }
    }, 2500);

    authMod.onAuthStateChanged(auth, (fbUser) => {
      currentFirebaseUser = fbUser || null;
      if (!settled) {
        settled = true;
        window.clearTimeout(timer);
        resolve(currentFirebaseUser);
      } else if (typeof onStateChange === 'function') {
        onStateChange(currentFirebaseUser);
      }
    });
  });
}

export async function getFreshFirebaseIdToken() {
  const user = authInstance?.currentUser || currentFirebaseUser;
  if (!user) return null;
  try {
    return await user.getIdToken();
  } catch {
    return null;
  }
}

export async function signInWithGooglePopup() {
  const loaded = await loadFirebaseModules();
  if (!loaded) {
    throw new Error(
      'Google Sign-In is currently unavailable. Please use email sign-in or try again shortly.'
    );
  }
  const { auth, authMod } = loaded;
  const provider = new authMod.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });

  try {
    const credential = await authMod.signInWithPopup(auth, provider);
    currentFirebaseUser = credential.user || null;
    if (!currentFirebaseUser) {
      throw new Error('Google Sign-In did not return an account.');
    }
    const idToken = await currentFirebaseUser.getIdToken(true);
    return { user: currentFirebaseUser, idToken };
  } catch (err) {
    const code = err?.code || '';
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      throw new Error('Google Sign-In popup was closed before completing.');
    }
    if (code === 'auth/popup-blocked') {
      throw new Error('Your browser blocked the Google Sign-In popup. Please allow popups and try again.');
    }
    if (code === 'auth/unauthorized-domain') {
      throw new Error('This preview domain is not yet authorized for Google Sign-In. Email login remains available.');
    }
    throw new Error(err?.message || 'Unable to complete Google Sign-In.');
  }
}

export async function signOutFirebase() {
  if (!authInstance || !authSdk) return;
  try {
    await authSdk.signOut(authInstance);
  } catch {
    // ignore sign-out error
  } finally {
    currentFirebaseUser = null;
  }
}
