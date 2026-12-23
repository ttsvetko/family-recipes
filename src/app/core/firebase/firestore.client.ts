import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore';
import { environment } from '../../../environments/environment';
import { getFirebaseApp } from './firebase.client';

let emulatorConnected = false;

export function getFirebaseFirestore() {
  const app = getFirebaseApp();
  if (!app) return null;

  const firestore = getFirestore(app);
  if (environment.useFirebaseEmulators && !emulatorConnected) {
    connectFirestoreEmulator(firestore, '127.0.0.1', 8080);
    emulatorConnected = true;
  }
  return firestore;
}
