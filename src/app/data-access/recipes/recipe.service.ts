import { recordIssue } from '../../core/diagnostics';
import { readRecipeDocument, createRecipeDocument, stripUndefined } from './recipe-document';
import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  getCountFromServer,
  where,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  startAfter,
  type DocumentData,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { Recipe, normalizeSearchText, recipeSchema } from '../../domain/recipes/recipe.model';
import { getFirebaseFirestore } from '../../core/firebase/firestore.client';
import { environment } from '../../../environments/environment';

import { recipeCategories } from '../../domain/recipes/categories';
import type {RecipeDraft} from '../../domain/recipes/recipe.model';
export type {RecipeDraft} from '../../domain/recipes/recipe.model';

export interface RecipePage {
  recipes: Recipe[];
  skipped?: number;
  cursor?: QueryDocumentSnapshot<DocumentData>;
}

@Injectable({ providedIn: 'root' })
export class RecipeService {
  private readonly http = inject(HttpClient);
  readonly isConfigured = environment.useMockData || getFirebaseFirestore() !== null;

  private cached?: { page: RecipePage; expires: number };

  private counts?: {value: Promise<Record<string,number>>; expires:number};
  private requests = new Map<RecipePage|undefined, Promise<RecipePage>>();
  private invalidate(){
    this.cached=undefined;
    this.counts=undefined;
    this.requests=new Map();
  }

  categoryCounts(): Promise<Record<string,number>> {
    if(this.counts && Date.now()<this.counts.expires)return this.counts.value;
    const value=this.fetchCounts();
    this.counts={value,expires:Date.now()+300_000};
    value.catch(()=>{if(this.counts?.value===value)this.counts=undefined;});
    return value;
  }

  private async fetchCounts(): Promise<Record<string, number>> {
    if (environment.useMockData) {
      const { recipes } = await this.listCatalog();
      return Object.fromEntries(recipeCategories.map(id => [id, recipes.filter(r => r.category === id).length]));
    }
    const db = getFirebaseFirestore();
    if (!db) return {};
    const counts = await Promise.all(recipeCategories.map(async id => {
      const result = await getCountFromServer(query(collection(db, 'recipes'), where('category', '==', id)));
      return [id, result.data().count] as const;
    }));
    return Object.fromEntries(counts);
  }

  listCatalog(previous?: RecipePage): Promise<RecipePage> {
    const requests=this.requests;
    const active=requests.get(previous);
    if(active)return active;
    const request=this.loadPage(previous).then(page=>{
      if(this.requests===requests && this.cached?.page!==page && (!previous || this.cached?.page===previous)){
        this.cached={page,expires:Date.now()+60_000};
      }
      return page;
    }).catch(error=>{recordIssue('каталог');throw error;}).finally(()=>requests.delete(previous));
    requests.set(previous,request);
    return request;
  }

  private async loadPage(previous?: RecipePage): Promise<RecipePage> {
    if (environment.useMockData) return firstValueFrom(this.http.get<RecipePage>('/api/mock/recipes'));
    if (!previous && this.cached && Date.now() < this.cached.expires) return this.cached.page;
    const db = getFirebaseFirestore();
    if (!db) return { recipes: [] };
    const size = previous ? 96 : 24;
    const snapshot = await getDocs(query(collection(db, 'recipes'), orderBy('createdAt', 'desc'),
      ...(previous?.cursor ? [startAfter(previous.cursor)] : []), limit(size + 1)));
    const batch = snapshot.docs.slice(0, size);
    const valid:Recipe[]=[];
    for (const entry of batch) {
      const recipe=readRecipeDocument(entry.data(),entry.id);
      if(recipe) valid.push(recipe);
      else recordIssue('невалидна рецепта');
    }
    const page = {
      skipped:(previous?.skipped ?? 0)+batch.length-valid.length,
      recipes: [...(previous?.recipes ?? []), ...valid],
      cursor: snapshot.size > size ? batch.at(-1) : undefined,
    };
    return page;
  }

  async getById(id: string, fresh=false): Promise<Recipe | null> {
    if(!fresh && this.cached && Date.now()<this.cached.expires){
      const loaded=this.cached.page.recipes.find(recipe=>recipe.id===id);
      if(loaded)return loaded;
    }
    if (environment.useMockData) return firstValueFrom(this.http.get<Recipe>(`/api/mock/recipes/${encodeURIComponent(id)}`));
    const firestore = getFirebaseFirestore();
    if (!firestore) return null;
    const snapshot = await getDoc(doc(firestore, 'recipes', id));
    if(!snapshot.exists())return null;
    const recipe=readRecipeDocument(snapshot.data(),id);
    if(!recipe)throw Error('Рецептата е повредена или е от неподдържана версия.');
    return recipe;
  }

  async create(draft: RecipeDraft, authorUid: string): Promise<string> {
    return this.createWithId(draft, authorUid);
  }

  async existingTitles(titles: string[]) {
    const db=getFirebaseFirestore();
    if(!db)return new Set<string>();
    const matches=new Set<string>();
    const unique=[...new Set(titles.filter(Boolean))];
    for(let i=0;i<unique.length;i+=30){
      const result=await getDocs(query(collection(db,'recipes'),where('normalizedTitle','in',unique.slice(i,i+30))));
      if(result.metadata.fromCache)throw Error('Offline');
      for(const row of result.docs)matches.add(row.get('normalizedTitle'));
    }
    return matches;
  }

  async reserveImages(id: string, uid: string): Promise<void> {
    const db = getFirebaseFirestore();
    if (!db) throw new Error('Липсва връзка с базата.');
    await setDoc(doc(db,'imageReservations',id), {uid, started:serverTimestamp()});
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
    const recipe = createRecipeDocument(draft, authorUid, recipeRef.id);
    await setDoc(recipeRef, recipe);
    this.invalidate();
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
    this.invalidate();
  }

  async delete(id: string): Promise<void> {
    const firestore = getFirebaseFirestore();
    if (!firestore) throw new Error('Firebase не е конфигуриран за тази среда.');
    await deleteDoc(doc(firestore, 'recipes', id));
    this.invalidate();
  }
}
