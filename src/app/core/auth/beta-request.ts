import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { getFirebaseFirestore } from '../firebase/firestore.client';

export async function requestBetaAccess(uid: string, email: string): Promise<void> {
  const db = getFirebaseFirestore();
  if (!db) throw new Error('Firebase не е настроен.');
  await setDoc(doc(db, 'betaRequests', uid), {
    email,
    createdAt: serverTimestamp(),
    toUids: ['owner'],
    message: {
      subject: 'Семейни рецепти — заявка за достъп',
      text: 'Заявка за затворената бета от ' + email,
    },
  });
}
