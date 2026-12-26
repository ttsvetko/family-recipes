import { initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check';
import { getApp, getApps, initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth } from 'firebase/auth';
import { environment } from '../../../environments/environment';

let cachedApp: ReturnType<typeof initializeApp> | null | undefined;
let authEmulatorConnected = false;

export function getFirebaseApp() {
  // Mock mode must not initialize any Firebase client, even with real credentials.
  if (environment.useMockData) return null;
  if (cachedApp !== undefined) return cachedApp;
  if (typeof window === 'undefined') return (cachedApp = null);

  const config = environment.firebase;
  if (!config.apiKey || !config.projectId || !config.appId) return (cachedApp = null);

  const app = getApps().length ? getApp() : initializeApp(config);
  const siteKey = import.meta.env.MODE === 'production'
    ? import.meta.env.VITE_APP_CHECK_PROD_KEY : import.meta.env.MODE === "cloud"
      ? import.meta.env.VITE_APP_CHECK_DEV_KEY || "6LdZe1EuAAAAAMq7o6L99m7nW4h1xUKWW5Ug18GM" : undefined;
  if (!environment.useFirebaseEmulators && siteKey) {
    initializeAppCheck(app, {
      provider: new ReCaptchaEnterpriseProvider(siteKey),
      isTokenAutoRefreshEnabled: true,
    });
  }
  return (cachedApp = app);
}

export function getFirebaseAuth() {
  const app = getFirebaseApp();
  if (!app) return null;
  const auth = getAuth(app);
  if (environment.useFirebaseEmulators && !authEmulatorConnected) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    authEmulatorConnected = true;
  }
  return auth;
}

