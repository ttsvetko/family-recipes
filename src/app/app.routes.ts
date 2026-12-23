import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', loadComponent: () => import('./pages/index.page').then((m) => m.IndexPage) },
  { path: 'about', loadComponent: () => import('./pages/about.page').then((m) => m.AboutPage) },
  { path: 'login', loadComponent: () => import('./pages/login.page').then((m) => m.LoginPage) },
  { path: 'new', loadComponent: () => import('./pages/placeholder.page').then((m) => m.PlaceholderPage) },
  { path: 'recipes/:id/edit', loadComponent: () => import('./pages/placeholder.page').then((m) => m.PlaceholderPage) },
  { path: 'recipes/:id', loadComponent: () => import('./pages/placeholder.page').then((m) => m.PlaceholderPage) },
  { path: 'admin/backup', loadComponent: () => import('./pages/placeholder.page').then((m) => m.PlaceholderPage) },
  { path: '**', redirectTo: '' },
];
