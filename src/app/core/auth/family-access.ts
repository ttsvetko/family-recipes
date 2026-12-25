import { collection, doc, getDocFromServer, getDocsFromServer, limit, query } from 'firebase/firestore';
import { getFirebaseFirestore } from '../firebase/firestore.client';

export async function verifyFamilyAccess(uid: string): Promise<boolean> {
  const firestore = getFirebaseFirestore();
  if (!firestore) throw new Error('Връзката с базата не е настроена.');
  const family = getDocsFromServer(query(collection(firestore, 'users', uid, 'favorites'), limit(1)));
  // A permitted server read establishes the role even when the probe document is absent.
  const admin = getDocFromServer(doc(firestore, 'users', uid, 'permissions', 'admin'))
    .then(() => true, () => false);
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const fallback = new Promise<boolean>(resolve => {
      timer = setTimeout(() => resolve(false), 5000);
    });
    const [, isAdmin] = await Promise.all([family, Promise.race([admin, fallback])]);
    return isAdmin;
  } finally {
    clearTimeout(timer);
  }
}
