import type { RecipeEditorPage } from './pages/recipe-editor.page';
import { inject, Injector, runInInjectionContext } from '@angular/core';
import { CanActivateFn, GuardResult, Routes } from '@angular/router';
import { firstValueFrom, isObservable } from 'rxjs';

async function evaluateLazyGuard(
  guard: CanActivateFn,
  injector: Injector,
  route: Parameters<CanActivateFn>[0],
  state: Parameters<CanActivateFn>[1],
): Promise<GuardResult> {
  const result = runInInjectionContext(injector, () => guard(route, state));
  return isObservable(result) ? firstValueFrom(result) : result;
}

const lazyAuthGuard: CanActivateFn = async (route, state) => {
  const injector = inject(Injector);
  const { authGuard } = await import('./core/auth/auth.guards');
  return evaluateLazyGuard(authGuard, injector, route, state);
};

const lazyAllowedUserGuard: CanActivateFn = async (route, state) => {
  const injector = inject(Injector);
  const { allowedUserGuard } = await import('./core/auth/auth.guards');
  return evaluateLazyGuard(allowedUserGuard, injector, route, state);
};

const confirmLeave = (editor: RecipeEditorPage) => editor.canLeave();

const standardRoutes: Routes = [
  { path: '', loadComponent: () => import('./features/home/home.page').then((m) => m.HomePage) },
  { path: 'categories', loadComponent: () => import('./pages/categories.page').then(m => m.CategoriesPage) },
  { path: 'favorites', data: {scope:'favorites'}, canActivate: [lazyAuthGuard], loadComponent: () => import('./pages/catalog.page').then(m => m.CatalogPage) },
  { path: 'mine', data: {scope:'mine'}, canActivate: [lazyAuthGuard], loadComponent: () => import('./pages/catalog.page').then(m => m.CatalogPage) },
  { path: 'settings', loadComponent: () => import('./pages/settings.page').then(m => m.SettingsPage) },
  { path: 'about', loadComponent: () => import('./pages/about.page').then((m) => m.AboutPage) },
  { path: 'shopping', loadComponent: () => import('./pages/shopping-list.page').then((m) => m.ShoppingListPage) },
  { path: 'login', loadComponent: () => import('./pages/login.page').then((m) => m.LoginPage) },
  {
    path: 'import',
    data: { aiImport: true },
    canActivate: [async (route, state) => {
      const injector = inject(Injector);
      const { importGuard } = await import('./core/auth/auth.guards');
      return evaluateLazyGuard(importGuard, injector, route, state);
    }],
    loadComponent: () => import('./pages/recipe-editor.page').then(m => m.RecipeEditorPage),
  },
  { path: 'new', canDeactivate: [confirmLeave], canActivate: [lazyAllowedUserGuard], loadComponent: () => import('./pages/recipe-editor.page').then((m) => m.RecipeEditorPage) },
  { path: 'recipes/:id/edit', canDeactivate: [confirmLeave], canActivate: [lazyAllowedUserGuard], loadComponent: () => import('./pages/recipe-editor.page').then((m) => m.RecipeEditorPage) },
  { path: 'recipes/:id', loadComponent: () => import('./pages/recipe-detail.page').then((m) => m.RecipeDetailPage) },
  { path: 'admin/backup', canActivate: [async (route, state) => {
    const injector = inject(Injector);
    const { adminGuard } = await import('./core/auth/auth.guards');
    return evaluateLazyGuard(adminGuard, injector, route, state);
  }], loadComponent: () => import('./pages/placeholder.page').then((m) => m.PlaceholderPage) },
  { path: '**', redirectTo: '' },
];

export const routes: Routes = [
  { path: 'recipes/:id/cook', canDeactivate: [(page: import('./features/cooking/cooking.page').CookingPage) => page.canLeave()],
    loadComponent: () => import('./features/cooking/cooking.page').then(m => m.CookingPage) },
  {
    path: '',
    loadComponent: () => import('./layouts/main-layout/main-layout.component').then(m => m.MainLayoutComponent),
    children: standardRoutes,
  },
];
