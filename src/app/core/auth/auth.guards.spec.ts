import '@angular/compiler';
import { Injector, runInInjectionContext } from '@angular/core';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import { NetworkStatusService } from '../network/network-status.service';
import { AuthService } from './auth.service';
import { RecipePermissionsService } from './recipe-permissions.service';
import { adminGuard, allowedUserGuard, importGuard } from './auth.guards';

vi.mock('../../features/recipes/import-access', () => ({
  hasImportAccess: async (uid: string) => uid === 'importer',
}));

function check(path: '/new' | '/import' | '/admin/backup', uid: string | null) {
  const injector = Injector.create({ providers: [
    RecipePermissionsService,
    { provide: AuthService, useValue: {
      waitUntilReady: async () => {},
      isAuthenticated: () => !!uid,
      isAuthorized: () => uid === 'importer' || uid === 'member' || uid === 'admin',
      adminUid: () => 'admin',
      currentUser: () => uid ? { uid } : null,
    } },
    { provide: NetworkStatusService, useValue: { isOnline: () => true } },
    { provide: Router, useValue: {
      createUrlTree: (commands: string[], options?: unknown) => ({ commands, options }),
    } },
  ] });
  const guard = {'/new': allowedUserGuard, '/import': importGuard, '/admin/backup': adminGuard}[path];
  return runInInjectionContext(injector, () =>
    guard({} as ActivatedRouteSnapshot, { url: path } as RouterStateSnapshot),
  );
}

describe('recipe creation access', () => {
  it('restricts backup to admins and keeps import separate', async () => {
    expect(await check('/admin/backup', 'admin')).toBe(true);
    expect(await check('/admin/backup', 'member')).toMatchObject({commands: ['/']});
    expect(await check('/import', 'admin')).toMatchObject({commands: ['/']});
  });

  it('lets family members add recipes manually but restricts AI import', async () => {
    expect(await check('/new', 'member')).toBe(true);
    expect(await check('/import', 'member')).toMatchObject({ commands: ['/'] });
    expect(await check('/new', 'importer')).toBe(true);
    expect(await check('/import', 'importer')).toBe(true);
  });

  it.each([null, 'outsider'])('shows login or an access explanation for %s', async uid => {
    expect(await check('/new', uid)).toEqual({
      commands: ['/login'], options: { queryParams: { returnUrl: '/new' } },
    });
  });
});
