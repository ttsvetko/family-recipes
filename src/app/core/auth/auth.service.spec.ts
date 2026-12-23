import { describe, expect, it } from 'vitest';
import { AuthService } from './auth.service';

describe('AuthService without Firebase configuration', () => {
  it('finishes initialization without creating an authenticated session', async () => {
    const auth = new AuthService();
    await auth.waitUntilReady();

    expect(auth.isConfigured).toBe(false);
    expect(auth.isAuthenticated()).toBe(false);
    expect(auth.isAuthorized()).toBe(false);
    expect(auth.isLoading()).toBe(false);
  });

  it('explains that Google sign-in is not configured', async () => {
    const auth = new AuthService();
    await auth.signInWithGoogle();

    expect(auth.authError()).toContain('Firebase конфигурация');
  });
});
