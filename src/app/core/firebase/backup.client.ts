import { getFirebaseApp } from './firebase.client';
import { getFunctions, httpsCallable, connectFunctionsEmulator } from 'firebase/functions';
import { environment } from '../../../environments/environment';

export interface Archive {
  id: string;
  created: string;
  size: number;
  counts: Record<string, number>;
  kind: string;
}
export interface Preview {
  token: string;
  missing: string[];
  conflicts: string[];
  identical: number;
  permissions: string[];
}
export interface Report {
  archives?: Archive[];
  preview?: Preview;
  url?: string;
  restored?: number;
  orphans?: string[];
  failed?: number;
}
let connected = false;
export async function backup(action: string, params: Record<string, unknown> = {}) {
  const app = getFirebaseApp();
  if (!app) throw Error('Firebase unavailable');
  const functions = getFunctions(app, 'europe-west1');
  if (environment.useFirebaseEmulators && !connected) {
    connectFunctionsEmulator(functions, '127.0.0.1', 5001);
    connected = true;
  }
  const invoke = httpsCallable<Record<string, unknown>, Report>(functions, 'manageBackups', {
    timeout: 540000,
  });
  return (await invoke({ action, ...params })).data;
}
