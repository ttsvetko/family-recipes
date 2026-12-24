import '@angular/compiler';
import { Injector, runInInjectionContext } from '@angular/core';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import { NetworkStatusService } from '../network/network-status.service';
import { AuthService } from './auth.service';
import { allowedUserGuard, importGuard } from './auth.guards';

vi.mock('../../features/recipes/import-access', () => ({
  hasImportAccess: async (uid: string) => uid === 'importer',
}));

function check(path: '/new' | '/import', uid: string | null) {
  const injector = Injector.create({ providers: [
    { provide: AuthService, useValue: {
      waitUntilReady: async () => {},
      isAuthenticated: () => !!uid,
      isAuthorized: () => uid === 'importer' || uid === 'member',
      currentUser: () => uid ? { uid } : null,
    } },
    { provide: NetworkStatusService, useValue: { isOnline: () => true } },
    { provide: Router, useValue: {
      createUrlTree: (commands: string[], options?: unknown) => ({ commands, options }),
    } },
  ] });
  const guard = path === '/new' ? allowedUserGuard : importGuard;
  return runInInjectionContext(injector, () =>
    guard({} as ActivatedRouteSnapshot, { url: path } as RouterStateSnapshot),
  );
}

describe('recipe creation access', () => {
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
