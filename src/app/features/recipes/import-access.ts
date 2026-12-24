import { doc, getDocFromServer } from 'firebase/firestore';
import { getFirebaseFirestore } from '../../core/firebase/firestore.client';
import { canImportAi } from './ai-import';

export async function hasImportAccess(uid: string): Promise<boolean> {
  try {
    const db = getFirebaseFirestore();
    if (!db) return false;
    const snapshot = await getDocFromServer(doc(db, 'config/aiImport'));
    return canImportAi(snapshot.data(), uid);
  } catch {
    return false;
  }
}
