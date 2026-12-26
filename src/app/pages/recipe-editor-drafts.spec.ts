import '@angular/compiler';
import { Injector, runInInjectionContext } from '@angular/core';
import { FormBuilder } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { ActivatedRoute, ActivatedRouteSnapshot, convertToParamMap, Router } from '@angular/router';
import { afterEach, expect, it, vi } from 'vitest';
import { RecipeRouteReuseStrategy } from '../app.config';
import { AuthService } from '../core/auth/auth.service';
import { RecipePermissionsService } from '../core/auth/recipe-permissions.service';
import { ImportPermissionService } from '../core/auth/import-permission.service';
import { ImageService } from '../data-access/images/image.service';
import { RecipeService } from '../data-access/recipes/recipe.service';
import { RecipeEditorPage } from './recipe-editor.page';

const cleanup: (() => void)[] = [];
afterEach(() => {
  cleanup.splice(0).forEach(destroy => destroy());
  localStorage.clear();
  vi.useRealTimers();
});

async function openEditor(id?: string, uid = 'alice', authorUid = uid) {
  const snapshot = { data: {}, paramMap: convertToParamMap(id ? { id } : {}) };
  const injector = Injector.create({ providers: [
    RecipePermissionsService,
    { provide: FormBuilder, useValue: new FormBuilder() },
    { provide: ActivatedRoute, useValue: { snapshot } },
    { provide: Router, useValue: {} },
    { provide: AuthService, useValue: { currentUser: () => ({ uid }), isAuthorized: () => true, adminUid: () => 'admin' } },
    { provide: RecipeService, useValue: { getById: async () => ({
      authorUid, title: id, category: 'main', tags: [], ingredients: [], instructions: [],
    }) } },
    { provide: ImageService, useValue: {} },
    { provide: ImportPermissionService, useValue: {} },
    { provide: MatDialog, useValue: {} },
  ] });
  cleanup.push(() => injector.destroy());
  const editor = runInInjectionContext(injector, () => new RecipeEditorPage());
  editor.ngOnInit();
  await vi.advanceTimersByTimeAsync(0);
  if (id) expect(editor.loaded()).toBe(uid === authorUid || uid === 'admin');
  return editor;
}

async function edit(id: string) {
  const editor = await openEditor(id);
  editor.form.controls.title.markAsDirty();
  editor.form.controls.title.setValue(id + ' edited');
  await vi.advanceTimersByTimeAsync(350);
}

it('only offers a draft for its recipe and owner and waits for explicit restoration', async () => {
  vi.useFakeTimers();
  await edit('A');
  expect((await openEditor('B')).availableDraft()).toBeNull();
  expect((await openEditor()).availableDraft()).toBeNull();
  expect((await openEditor('A', 'bob')).availableDraft()).toBeNull();
  const editor = await openEditor('A');
  expect(editor.form.value.title).toBe('A');
  expect(editor.availableDraft()?.title).toBe('A edited');
  editor.restoreDraft(editor.availableDraft()!);
  expect(editor.form.value.title).toBe('A edited');
  expect(editor.hasEdits()).toBe(true);
  expect(editor.availableDraft()).toBeNull();
});

it('discards only the selected draft', async () => {
  vi.useFakeTimers();
  await edit('A');
  await edit('B');
  (await openEditor('B')).discardDraft();
  expect((await openEditor('B')).availableDraft()).toBeNull();
  expect((await openEditor('A')).availableDraft()?.title).toBe('A edited');
});

it('recreates the editor when switching recipe IDs on the same route', () => {
  const routeConfig = { path: 'recipes/:id/edit' };
  const route = (id: string) => ({ routeConfig, paramMap: convertToParamMap({ id }) } as ActivatedRouteSnapshot);
  const strategy = new RecipeRouteReuseStrategy();
  expect(strategy.shouldReuseRoute(route('B'), route('A'))).toBe(false);
  expect(strategy.shouldReuseRoute(route('A'), route('A'))).toBe(true);
});

it('retains unreadable data while the user continues editing',async()=>{
  vi.useFakeTimers();
  const key='family-recipes.recipe-draft.v2.'+JSON.stringify(['alice','A']);
  localStorage.setItem(key,'{broken');
  await edit('A');
  expect(localStorage.getItem(key)).toBe('{broken');
  expect((await openEditor('A')).drafts.warning()).toBeTruthy();
});

it('blocks direct editor links for another family member', async () => {
  vi.useFakeTimers();
  const editor = await openEditor('soup', 'bob', 'alice');
  expect(editor.message()).toContain('Само авторът');
  expect(editor.form.controls.title.value).not.toBe('soup');
});

it('allows admin edits and keeps drafts separate from the author', async () => {
  vi.useFakeTimers();
  const editor = await openEditor('soup', 'admin', 'alice');
  expect(editor.canDelete()).toBe(true);
  editor.form.controls.title.markAsDirty();
  editor.form.controls.title.setValue('Admin draft');
  await vi.advanceTimersByTimeAsync(350);
  expect((await openEditor('soup', 'alice')).availableDraft()).toBeNull();
  expect((await openEditor('soup', 'admin', 'alice')).availableDraft()?.title).toBe('Admin draft');
});

it('blocks an app update during editing and saving', async () => {
  vi.useFakeTimers();
  const editor = await openEditor('soup');
  const blocked = () => {
    const event = new Event('before-app-update', {cancelable:true});
    editor.protectEdits(event);
    return event.defaultPrevented;
  };
  expect(blocked()).toBe(false);
  editor.saving.set(true);
  expect(blocked()).toBe(true);
  editor.saving.set(false);
  editor.form.controls.title.markAsDirty();
  editor.form.controls.title.setValue('Soup with rice');
  expect(blocked()).toBe(true);
});
