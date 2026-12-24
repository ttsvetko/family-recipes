import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';
import { NetworkStatusService } from '../network/network-status.service';

export const authGuard: CanActivateFn = async (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  await auth.waitUntilReady();
  return auth.isAuthenticated()
    ? true
    : router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
};

export const allowedUserGuard = (async (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const network = inject(NetworkStatusService);
  await auth.waitUntilReady();
  if (!network.isOnline()) return router.createUrlTree(['/'], { queryParams: { offline: 'true' } });
  if (!auth.isAuthenticated()) {
    return router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
  }
  return auth.isAuthorized() ? true : router.createUrlTree(['/']);
}) satisfies CanActivateFn;

export const importGuard: CanActivateFn = async (route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const allowed = await allowedUserGuard(route, state);
  if (allowed !== true) return allowed;
  const uid = auth.currentUser()?.uid;
  const { hasImportAccess } = await import('../../features/recipes/import-access');
  return uid && await hasImportAccess(uid) && auth.currentUser()?.uid === uid && auth.isAuthorized()
    ? true : router.createUrlTree(['/']);
};
