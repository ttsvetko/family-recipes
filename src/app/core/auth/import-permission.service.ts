import { computed, inject, Injectable, resource } from '@angular/core';
import { NetworkStatusService } from '../network/network-status.service';
import { AuthService } from './auth.service';

@Injectable({ providedIn: 'root' })
export class ImportPermissionService {
  private readonly auth = inject(AuthService);
  private readonly network = inject(NetworkStatusService);
  private readonly uid = computed(() =>
    this.auth.isAuthorized() && this.network.isOnline() ? this.auth.currentUser()?.uid : undefined,
  );

  // Only controls visibility. The route guard rechecks access with Firestore on entry.
  private readonly permission = resource({
    params: this.uid,
    loader: async ({ params: uid }) => {
      const { hasImportAccess } = await import('../../features/recipes/import-access');
      return await hasImportAccess(uid) ? uid : null;
    },
  });

  readonly allowed = computed(() =>
    !!this.uid() && this.permission.hasValue() && this.permission.value() === this.uid(),
  );
}
