import { connectStorageEmulator, getStorage } from 'firebase/storage';
import { environment } from '../../../environments/environment';
import { getFirebaseApp } from './firebase.client';

let emulatorConnected = false;

export function getFirebaseStorage() {
  const app = getFirebaseApp();
  if (!app) return null;

  const storage = getStorage(app);
  if (environment.useFirebaseEmulators && !emulatorConnected) {
    connectStorageEmulator(storage, '127.0.0.1', 9199);
    emulatorConnected = true;
  }
  return storage;
}

export { deleteObject, getDownloadURL, ref, uploadBytes } from 'firebase/storage';
