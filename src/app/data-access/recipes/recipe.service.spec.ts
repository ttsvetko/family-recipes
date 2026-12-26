import '@angular/compiler';
import { Injector, runInInjectionContext } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { expect, it, vi } from 'vitest';
import { RecipeService } from './recipe.service';
import { SearchService } from '../../features/recipes/search.service';

const read = vi.hoisted(() => vi.fn());
vi.mock('../../core/firebase/firestore.client', () => ({ getFirebaseFirestore: () => ({}) }));
vi.mock('firebase/firestore', () => ({
  collection: vi.fn(),
  orderBy: vi.fn(),
  limit: (size: number) => ({ size }),
  startAfter: (last: { index: number }) => ({ offset: last.index + 1 }),
  query: (...args: unknown[]) => Object.assign({ offset: 0 }, ...args),
  getDocs: read,
  where: vi.fn(), getCountFromServer:vi.fn(async()=>({data:()=>({count:1})})),
}));

it('loads only one initial batch and can find an ingredient beyond recipe 1000', async () => {
  const docs = Array.from({ length: 1050 }, (_, index) => ({
    index,
    data: () => ({
      id: String(index),
      title: 'Супа',
      normalizedTitle: 'супа',
      tags: [],
      category: 'soups',
      createdAt: new Date(),
      updatedAt: new Date(),
      authorUid: 'member',
      authorName: 'Старо име',
      schemaVersion: 1,
      instructions: [],
      ingredients:
        index === 1049 ? [{ id: 'a', name: 'праз', amount: 1, unit: 'бр.', scalable: true }] : [],
    }),
  }));
  read.mockImplementation(({ offset, size }) => ({
    docs: docs.slice(offset, offset + size),
    size: Math.min(size, docs.length - offset),
  }));
  const service = runInInjectionContext(
    Injector.create({ providers: [{ provide: HttpClient, useValue: {} }] }),
    () => new RecipeService(),
  );
  let page = await service.listCatalog();
  expect(read).toHaveBeenCalledOnce();
  expect(page.recipes).toHaveLength(24);
  expect(page.recipes[0]).not.toHaveProperty('authorName');
  while (page.cursor && read.mock.calls.length < 20) page = await service.listCatalog(page);
  expect(page.recipes.map((r) => r.id)).toEqual(docs.map((d) => String(d.index)));
  expect(new SearchService().searchLoadedRecipes(page.recipes, { query: 'праз' })[0]?.id).toBe(
    '1049',
  );
  expect(await service.listCatalog()).toBe(page);
});

it('skips corrupt rows while advancing past the full raw batch',async()=>{
  const docs=Array.from({length:25},(_,index)=>({index,data:()=>({schemaVersion:2})}));
  read.mockResolvedValueOnce({docs,size:25}).mockResolvedValueOnce({docs:docs.slice(24),size:1});
  const service=runInInjectionContext(Injector.create({providers:[{provide:HttpClient,useValue:{}}]}),()=>new RecipeService());
  const page=await service.listCatalog();
  expect(page.skipped).toBe(24);
  expect(page.cursor).toBe(docs[23]);
  expect((await service.listCatalog(page)).skipped).toBe(25);
});

it('shares concurrent catalog and category queries and expires counts after five minutes',async()=>{
  const {getCountFromServer}=await import('firebase/firestore');
  const service=runInInjectionContext(Injector.create({providers:[{provide:HttpClient,useValue:{}}]}),()=>new RecipeService());
  read.mockResolvedValueOnce({docs:[],size:0});
  const first=service.listCatalog();
  expect(service.listCatalog()).toBe(first);
  await first;
  vi.useFakeTimers();
  try{
    await Promise.all([service.categoryCounts(),service.categoryCounts()]);
    await service.categoryCounts();
    expect(getCountFromServer).toHaveBeenCalledTimes(8);
    vi.advanceTimersByTime(300001);
    await service.categoryCounts();
    expect(getCountFromServer).toHaveBeenCalledTimes(16);
  }finally{vi.useRealTimers();}
});
