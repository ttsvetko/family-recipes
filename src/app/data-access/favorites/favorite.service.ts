import { Injectable } from '@angular/core';
import { collection, deleteDoc, doc, getDocs, setDoc } from 'firebase/firestore';
import { getFirebaseFirestore } from '../../core/firebase/firestore.client';

@Injectable({ providedIn: 'root' })
export class FavoriteService {
  async list(uid: string): Promise<string[]> {
    const firestore = getFirebaseFirestore();
    if (!firestore) return [];
    const snapshot = await getDocs(collection(firestore, 'users', uid, 'favorites'));
    return snapshot.docs.map((entry) => entry.id);
  }

  async add(uid: string, recipeId: string): Promise<void> {
    const firestore = getFirebaseFirestore();
    if (!firestore) throw new Error('Firebase не е конфигуриран.');
    await setDoc(doc(firestore, 'users', uid, 'favorites', recipeId), { recipeId, createdAt: Date.now() });
  }

  async remove(uid: string, recipeId: string): Promise<void> {
    const firestore = getFirebaseFirestore();
    if (!firestore) throw new Error('Firebase не е конфигуриран.');
    await deleteDoc(doc(firestore, 'users', uid, 'favorites', recipeId));
  }
}
