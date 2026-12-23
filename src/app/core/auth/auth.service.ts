import { computed, Injectable, signal } from '@angular/core';
import {
  GoogleAuthProvider,
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import { environment } from '../../../environments/environment';
import { getFirebaseAuth } from '../firebase/firebase.client';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly auth = getFirebaseAuth();
  private resolveReady!: () => void;
  private readonly readyPromise = new Promise<void>((resolve) => (this.resolveReady = resolve));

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

    void getRedirectResult(this.auth).catch((error: unknown) => this.setError(error));
    onAuthStateChanged(
      this.auth,
      (user) => {
        this.currentUser.set(user);
        const email = user?.email?.toLocaleLowerCase('en-US') ?? '';
        this.isAuthorized.set(
          !!user && user.emailVerified && environment.authorizedEmails.includes(email),
        );
        this.isLoading.set(false);
        this.resolveReady();
      },
      (error: unknown) => {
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
      if (this.isMobileBrowser()) {
        await signInWithRedirect(this.auth, provider);
      } else {
        await signInWithPopup(this.auth, provider);
      }
    } catch (error: unknown) {
      this.isLoading.set(false);
      this.setError(error);
    }
  }

  async signOut(): Promise<void> {
    if (this.auth) await signOut(this.auth);
    this.currentUser.set(null);
    this.isAuthorized.set(false);
  }

  private isMobileBrowser(): boolean {
    return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  }

  private setError(error: unknown): void {
    const message = error instanceof Error ? error.message : 'Възникна грешка при вход.';
    this.authError.set(message);
  }
}
