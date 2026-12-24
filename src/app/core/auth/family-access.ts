import { collection, getDocsFromServer, limit, query } from 'firebase/firestore';
import { getFirebaseFirestore } from '../firebase/firestore.client';

export async function verifyFamilyAccess(uid: string): Promise<void> {
  const firestore = getFirebaseFirestore();
  if (!firestore) throw new Error('Връзката с базата не е настроена.');
  await getDocsFromServer(query(collection(firestore, 'users', uid, 'favorites'), limit(1)));
}
