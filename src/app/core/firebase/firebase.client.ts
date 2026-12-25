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

  return (cachedApp = getApps().length ? getApp() : initializeApp(config));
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

