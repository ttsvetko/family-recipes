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
import { collection, getDocsFromServer, limit, query } from 'firebase/firestore';
import { getFirebaseAuth } from '../firebase/firebase.client';
import { getFirebaseFirestore } from '../firebase/firestore.client';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly auth = getFirebaseAuth();
  private resolveReady!: () => void;
  private readonly readyPromise = new Promise<void>((resolve) => (this.resolveReady = resolve));
  private authGeneration = 0;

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
      (user) => this.checkAccess(user),
      (error: unknown) => {
        this.authGeneration++;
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
        const result = await signInWithPopup(this.auth, provider);
        await this.checkAccess(result.user);
      }
    } catch (error: unknown) {
      this.isLoading.set(false);
      this.setError(error);
    }
  }

  async signOut(): Promise<void> {
    this.authGeneration++;
    if (this.auth) await signOut(this.auth);
    this.currentUser.set(null);
    this.isAuthorized.set(false);
  }

  async retryAccessCheck(): Promise<void> {
    await this.checkAccess(this.currentUser());
  }

  private async checkAccess(user: User | null): Promise<void> {
    const generation = ++this.authGeneration;
    this.currentUser.set(user);
    this.isAuthorized.set(false);
    this.authError.set(null);
    this.isLoading.set(true);
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      if (user?.emailVerified) {
        const firestore = getFirebaseFirestore();
        if (!firestore) throw new Error('Връзката с базата не е настроена.');
        const accessQuery = getDocsFromServer(query(collection(firestore, 'users', user.uid, 'favorites'), limit(1)));
        await Promise.race([accessQuery, new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error('Времето за проверка изтече.')), 12000);
        })]);
        if (generation === this.authGeneration) this.isAuthorized.set(true);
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

  private isMobileBrowser(): boolean {
    return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  }

  private setError(error: unknown): void {
    const message = error instanceof Error ? error.message : 'Възникна грешка при вход.';
    this.authError.set(message);
  }
}
