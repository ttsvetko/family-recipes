import type { AuthorProfile } from './family-access';
import { computed, Injectable, signal } from '@angular/core';
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { getFirebaseAuth } from '../firebase/firebase.client';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly auth = getFirebaseAuth();
  private resolveReady!: () => void;
  private readonly readyPromise = new Promise<void>((resolve) => (this.resolveReady = resolve));
  private pendingCheck?: Promise<void>;
  private authGeneration = 0;

  readonly profiles = signal<AuthorProfile[]>([]);
  readonly adminUid = signal<string | null>(null);
  readonly currentUser = signal<User | null>(null);
  readonly isAuthenticated = computed(() => this.currentUser() !== null);
  readonly isAuthorized = signal(false);
  readonly isLoading = signal(true);
  readonly authError = signal<string | null>(null);
  readonly isConfigured = this.auth !== null;

  constructor() {
    if (!this.auth) {
      this.isLoading.set(false);
      this.resolveReady();
      return;
    }

    onAuthStateChanged(
      this.auth,
      (user) => {
        const check = this.checkAccess(user);
        this.pendingCheck = check;
        return check.finally(() => {
          if (this.pendingCheck === check) this.pendingCheck = undefined;
        });
      },
      (error: unknown) => {
        this.authGeneration++;
        this.profiles.set([]);
        this.adminUid.set(null);
        this.currentUser.set(null);
        this.isAuthorized.set(false);
        this.isLoading.set(false);
        this.setError(error);
        this.resolveReady();
      },
    );
  }

  async waitUntilReady(): Promise<void> {
    await this.readyPromise;
  }

  async signInWithGoogle(): Promise<void> {
    if (!this.auth) {
      this.authError.set('Входът не е настроен. Добавете Firebase конфигурация за тази среда.');
      return;
    }

    this.isLoading.set(true);
    this.authError.set(null);
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });

    try {
      // Redirects lose the session on cross-origin hosts with partitioned storage.
      const { user } = await signInWithPopup(this.auth, provider);
      // The observer normally runs first. Recheck explicitly for a repeated sign-in.
      if (this.currentUser()?.uid !== user.uid || !this.pendingCheck) {
        await this.checkAccess(user);
      } else {
        await this.pendingCheck;
      }
    } catch (error: unknown) {
      this.isLoading.set(false);
      this.setError(error);
    }
  }

  async signOut(): Promise<void> {
    this.authGeneration++;
    this.profiles.set([]);
    this.adminUid.set(null);
    if (this.auth) await signOut(this.auth);
    this.currentUser.set(null);
    this.isAuthorized.set(false);
  }

  async retryAccessCheck(): Promise<void> {
    await this.checkAccess(this.currentUser());
  }

  async refreshProfiles(): Promise<void> {
    const generation = this.authGeneration;
    if (!this.adminUid()) return;
    const { listProfiles } = await import('./family-access');
    const profiles = await listProfiles();
    if (generation === this.authGeneration) this.profiles.set(profiles);
  }

  private async syncProfile(user: User, admin: boolean): Promise<void> {
    const name = user.providerData?.find(provider => provider.providerId === 'google.com')?.displayName
      || user.displayName;
    if (name?.trim() && user.email) {
      const { saveProfile } = await import('./family-access');
      await saveProfile(user.uid, name, user.email).catch(() => {
        console.warn('Името на потребителя не беше записано.');
      });
    }
    if (admin) await this.refreshProfiles();
  }

  private async checkAccess(user: User | null): Promise<void> {
    const generation = ++this.authGeneration;
    this.profiles.set([]);
    this.adminUid.set(null);
    this.currentUser.set(user);
    this.isAuthorized.set(false);
    this.authError.set(null);
    this.isLoading.set(true);
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      if (user?.emailVerified) {
        const accessQuery = import('./family-access').then(({ verifyFamilyAccess }) =>
          verifyFamilyAccess(user.uid),
        );
        const admin = await Promise.race([accessQuery, new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error('Времето за проверка изтече.')), 12000);
        })]);
        if (generation === this.authGeneration) {
          this.adminUid.set(admin ? user.uid : null);
          this.isAuthorized.set(true);
          void this.syncProfile(user, admin).catch(() => console.warn('Списъкът с автори не беше зареден.'));
        }
      }
    } catch (error: unknown) {
      if (generation === this.authGeneration && !(typeof error === 'object' && error !== null && 'code' in error && error.code === 'permission-denied')) {
        this.authError.set('Достъпът не може да бъде проверен. Проверете връзката и опитайте отново.');
      }
    } finally {
      if (timer !== undefined) clearTimeout(timer);
      if (generation === this.authGeneration) {
        this.isLoading.set(false);
        this.resolveReady();
      }
    }
  }

  private setError(error: unknown): void {
    const code = typeof error === 'object' && error && 'code' in error ? error.code : null;
    if (code === 'auth/popup-blocked') {
      this.authError.set('Разрешете изскачащите прозорци за този сайт и опитайте отново.');
      return;
    }
    if (code === 'auth/popup-closed-by-user') {
      this.authError.set('Прозорецът за вход беше затворен. Опитайте отново.');
      return;
    }
    const message = error instanceof Error ? error.message : 'Възникна грешка при вход.';
    this.authError.set(message);
  }
}
