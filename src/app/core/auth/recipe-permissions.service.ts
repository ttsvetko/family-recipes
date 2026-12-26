import { computed, inject, Injectable } from '@angular/core';
import type { Recipe } from '../../domain/recipes/recipe.model';
import { AuthService } from './auth.service';

export type UserRole = 'admin' | 'user';

@Injectable({ providedIn: 'root' })
export class RecipePermissionsService {
  private readonly auth = inject(AuthService);
  readonly role = computed<UserRole | null>(() => {
    const uid = this.auth.currentUser()?.uid;
    if (!uid || !this.auth.isAuthorized()) return null;
    return uid === this.auth.adminUid() ? 'admin' : 'user';
  });
  readonly isAdmin = computed(() => this.role() === 'admin');

  authorLabel(recipe: Recipe): string | null {
    if (!this.isAdmin()) return null;
    const name = this.auth.profiles().find(profile => profile.uid === recipe.authorUid)?.name;
    return name && name !== recipe.authorUid ? `Автор: ${name}` : 'Неизвестен автор';
  }

  canCreateRecipe(): boolean {
    return this.role() !== null;
  }

  canEditRecipe(recipe: Recipe): boolean {
    return this.isAdmin() || (this.canCreateRecipe() && recipe.authorUid === this.auth.currentUser()?.uid);
  }

  canDeleteRecipe(recipe: Recipe): boolean {
    return this.canEditRecipe(recipe);
  }
}
