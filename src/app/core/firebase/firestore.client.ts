import {
  connectFirestoreEmulator,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore';
import { environment } from '../../../environments/environment';
import { getFirebaseApp } from './firebase.client';

let cachedFirestore: Firestore | undefined = import.meta.hot?.data?.['firestore'] as Firestore | undefined;

if (import.meta.hot) {
  import.meta.hot.dispose((data: Record<string, unknown>) => {
    data['firestore'] = cachedFirestore;
  });
}

export function getFirebaseFirestore() {
  if (cachedFirestore) return cachedFirestore;
  const app = getFirebaseApp();
  if (!app) return null;

  const firestore = initializeFirestore(app, {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
  });
  if (environment.useFirebaseEmulators) {
    connectFirestoreEmulator(firestore, '127.0.0.1', 8080);
  }
  cachedFirestore = firestore;
  return firestore;
}
