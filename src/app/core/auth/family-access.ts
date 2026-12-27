import { collection, setDoc, doc, getDocFromServer, getDocsFromServer, limit, query } from 'firebase/firestore';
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

export interface AuthorProfile {
  uid: string;
  name: string;
  email: string;
}

export async function saveProfile(uid: string, name: string, email: string): Promise<void> {
  const db = getFirebaseFirestore();
  if (!db) return;
  await setDoc(doc(db, 'users', uid), { name, email });
  await setDoc(doc(db, 'authorNames', uid), { name });
}

export async function listProfiles(admin: boolean): Promise<AuthorProfile[]> {
  const db = getFirebaseFirestore();
  if (!db) throw new Error('Firebase не е конфигуриран.');
  const result = await getDocsFromServer(collection(db, admin ? 'users' : 'authorNames'));
  return result.docs.map(entry => ({
    uid: entry.id, name: String(entry.get('name') ?? '').trim(), email: String(entry.get('email') ?? ''),
  })).filter(profile => (!admin || profile.email) && profile.name && profile.name !== profile.uid)
    .sort((a, b) => a.name.localeCompare(b.name, 'bg'));
}
