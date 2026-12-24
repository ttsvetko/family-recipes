import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  startAfter,
  type DocumentData,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { Recipe, normalizeSearchText, recipeSchema } from './recipe.model';
import { getFirebaseFirestore } from '../../core/firebase/firestore.client';
import { environment } from '../../../environments/environment';

export type RecipeDraft = Omit<
  Recipe,
  'id' | 'normalizedTitle' | 'authorUid' | 'createdAt' | 'updatedAt' | 'schemaVersion'
>;

export interface RecipePage {
  recipes: Recipe[];
  isPartial: boolean;
}

@Injectable({ providedIn: 'root' })
export class RecipeService {
  private readonly http = inject(HttpClient);
  readonly isConfigured = environment.useMockData || getFirebaseFirestore() !== null;

  async listCatalog(): Promise<RecipePage> {
    if (environment.useMockData) return firstValueFrom(this.http.get<RecipePage>('/api/mock/recipes'));
    const firestore = getFirebaseFirestore();
    if (!firestore) return { recipes: [], isPartial: false };

    const recipeCollection = collection(firestore, 'recipes');
    const recipes: Recipe[] = [];
    let cursor: QueryDocumentSnapshot<DocumentData> | undefined;
    const pageSize = 50;
    const maxRecipes = 500;

    while (recipes.length < maxRecipes) {
      const nextQuery = cursor
        ? query(recipeCollection, orderBy('createdAt', 'desc'), startAfter(cursor), limit(pageSize))
        : query(recipeCollection, orderBy('createdAt', 'desc'), limit(pageSize));
      const snapshot = await getDocs(nextQuery);
      if (snapshot.empty) break;
      recipes.push(...snapshot.docs.map((entry) => recipeSchema.parse(entry.data())));
      cursor = snapshot.docs.at(-1);
      if (snapshot.size < pageSize) break;
    }

    if (recipes.length < maxRecipes || !cursor) return { recipes, isPartial: false };
    const overflowQuery = query(recipeCollection, orderBy('createdAt', 'desc'), startAfter(cursor), limit(1));
    return { recipes, isPartial: !(await getDocs(overflowQuery)).empty };
  }

  async getById(id: string): Promise<Recipe | null> {
    if (environment.useMockData) return firstValueFrom(this.http.get<Recipe>(`/api/mock/recipes/${encodeURIComponent(id)}`));
    const firestore = getFirebaseFirestore();
    if (!firestore) return null;
    const snapshot = await getDoc(doc(firestore, 'recipes', id));
    return snapshot.exists() ? recipeSchema.parse(snapshot.data()) : null;
  }

  async create(draft: RecipeDraft, authorUid: string): Promise<string> {
    return this.createWithId(draft, authorUid);
  }

  newId(): string {
    const firestore = getFirebaseFirestore();
    if (!firestore) throw new Error('Firebase не е конфигуриран за тази среда.');
    return doc(collection(firestore, 'recipes')).id;
  }

  async createWithId(draft: RecipeDraft, authorUid: string, id?: string): Promise<string> {
    const firestore = getFirebaseFirestore();
    if (!firestore) throw new Error('Firebase не е конфигуриран за тази среда.');
    const recipeRef = id ? doc(firestore, 'recipes', id) : doc(collection(firestore, 'recipes'));
    const recipe = recipeSchema.parse(stripUndefined({
      ...draft,
      id: recipeRef.id,
      normalizedTitle: normalizeSearchText(draft.title),
      authorUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      schemaVersion: 1,
    }));
    await setDoc(recipeRef, recipe);
    return recipeRef.id;
  }

  async update(id: string, updates: Partial<RecipeDraft>): Promise<void> {
    const firestore = getFirebaseFirestore();
    if (!firestore) throw new Error('Firebase не е конфигуриран за тази среда.');
    const recipeRef = doc(firestore, 'recipes', id);
    const currentSnapshot = await getDoc(recipeRef);
    if (!currentSnapshot.exists()) throw new Error('Рецептата не е намерена.');

    const current = recipeSchema.parse(currentSnapshot.data());
    const next = recipeSchema.parse(stripUndefined({
      ...current,
      ...updates,
      authorName: current.authorName,
      normalizedTitle: normalizeSearchText(updates.title ?? current.title),
      updatedAt: serverTimestamp(),
    }));
    await setDoc(recipeRef, next);
  }

  async delete(id: string): Promise<void> {
    const firestore = getFirebaseFirestore();
    if (!firestore) throw new Error('Firebase не е конфигуриран за тази среда.');
    await deleteDoc(doc(firestore, 'recipes', id));
  }
}

function stripUndefined(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stripUndefined);
  if (typeof value !== 'object' || value === null) return value;
  const prototype = Object.getPrototypeOf(value) as object | null;
  if (prototype !== Object.prototype && prototype !== null) return value;
  return Object.fromEntries(
    Object.entries(value)
      .filter(([, entry]) => entry !== undefined)
      .map(([key, entry]) => [key, stripUndefined(entry)]),
  );
}
