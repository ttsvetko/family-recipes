import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  onChange: undefined as ((user: { uid: string; emailVerified: boolean } | null) => Promise<void>) | undefined,
  write: vi.fn().mockResolvedValue(undefined), admin: vi.fn(), read: vi.fn(), popup: vi.fn(),
}));

vi.mock('../firebase/firebase.client', () => ({ getFirebaseAuth: () => ({}) }));
vi.mock('../firebase/firestore.client', () => ({ getFirebaseFirestore: () => ({}) }));
vi.mock('firebase/auth', () => ({
  signInWithPopup: mocks.popup,
  GoogleAuthProvider: class { setCustomParameters = vi.fn(); },
  onAuthStateChanged: (_auth: unknown, callback: typeof mocks.onChange) => { mocks.onChange = callback; },
}));
vi.mock('firebase/firestore', () => ({
  collection: vi.fn(() => ({})), query: vi.fn(() => ({})), limit: vi.fn(() => ({})),
  setDoc: mocks.write, doc: vi.fn(), getDocFromServer: mocks.admin,
  getDocsFromServer: mocks.read,
}));

import { AuthService } from './auth.service';

describe('server-side family access check', () => {
  beforeEach(() => { mocks.read.mockReset().mockResolvedValue({docs: []});
    mocks.admin.mockReset().mockRejectedValue({code: 'permission-denied'}); });

  it('saves the Google profile only after family access succeeds', async () => {
    const auth = new AuthService();
    const user = {uid: 'iva', emailVerified: true, email: 'iva@example.com',
      providerData: [{providerId: 'google.com', displayName: 'Ива'}]};
    mocks.read.mockRejectedValueOnce({code: 'permission-denied'});
    await mocks.onChange?.(user);
    expect(mocks.write).not.toHaveBeenCalled();
    await mocks.onChange?.(user);
    expect(auth.isAuthorized()).toBe(true);
    await vi.waitFor(() => expect(mocks.write).toHaveBeenCalledWith(undefined, {name: 'Ива', email: user.email}));
  });

  it('uses a popup on mobile and shares the observer access check', async () => {
    vi.stubGlobal('navigator', {userAgent: 'iPhone'});
    try {
      const auth = new AuthService();
      const user = {uid: 'member', emailVerified: true};
      mocks.popup.mockImplementationOnce(async () => {
        void mocks.onChange?.(user);
        return {user};
      });
      await auth.signInWithGoogle();
      expect(auth.isAuthorized()).toBe(true);
      await vi.waitFor(() => expect(mocks.read).toHaveBeenCalledTimes(2));
      mocks.popup.mockRejectedValueOnce({code:'auth/popup-blocked'});
      await auth.signInWithGoogle();
      expect(auth.authError()).toContain('изскачащите');
      expect(auth.isLoading()).toBe(false);
    } finally { vi.unstubAllGlobals(); }
  });

  it('skips the database access check for guests and unverified users', async () => {
    const auth = new AuthService();
    await mocks.onChange?.(null);
    await mocks.onChange?.({ uid: 'pending', emailVerified: false });
    expect(mocks.read).not.toHaveBeenCalled();
    expect(auth.isAuthorized()).toBe(false);
    expect(auth.isLoading()).toBe(false);
  });

  it('authorizes a verified user after the server permits their favorites query', async () => {
    mocks.read.mockResolvedValueOnce({}).mockResolvedValueOnce({
      docs: [{id: 'iva', get: (key: string) => key === 'name' ? 'Ива' : undefined}],
    });
    const auth = new AuthService();
    await mocks.onChange?.({ uid: 'member', emailVerified: true });
    expect(auth.isAuthorized()).toBe(true);
    expect(auth.isLoading()).toBe(false);
    await vi.waitFor(() => expect(auth.profiles()).toEqual([{uid: 'iva', name: 'Ива', email: ''}]));
  });

  it('clears admin access on account changes and falls back to user on probe failure', async () => {
    const auth = new AuthService();
    mocks.admin.mockResolvedValueOnce({});
    await mocks.onChange?.({uid: 'admin', emailVerified: true});
    expect(auth.adminUid()).toBe('admin');
    mocks.admin.mockRejectedValueOnce({code: 'unavailable'});
    const next = mocks.onChange?.({uid: 'member', emailVerified: true});
    expect(auth.adminUid()).toBeNull();
    await next;
    expect(auth.isAuthorized()).toBe(true);
    expect(auth.adminUid()).toBeNull();
    await mocks.onChange?.(null);
    expect(auth.isAuthorized()).toBe(false);
  });

  it('distinguishes a denied user from an unavailable server', async () => {
    const auth = new AuthService();
    mocks.read.mockRejectedValueOnce({ code: 'permission-denied' });
    await mocks.onChange?.({ uid: 'outsider', emailVerified: true });
    expect(auth.isAuthorized()).toBe(false);
    expect(auth.authError()).toBeNull();
    mocks.read.mockRejectedValueOnce({ code: 'unavailable' });
    await mocks.onChange?.({ uid: 'member', emailVerified: true });
    expect(auth.isAuthorized()).toBe(false);
    expect(auth.authError()).toContain('не може да бъде проверен');
  });

  it('stops loading when the access check takes too long and allows a retry', async () => {
    vi.useFakeTimers();
    try {
      mocks.read.mockReturnValueOnce(new Promise(() => {})).mockResolvedValueOnce({});
      const auth = new AuthService();
      const pending = mocks.onChange?.({ uid: 'member', emailVerified: true });
      await vi.advanceTimersByTimeAsync(12000);
      await pending;
      expect(auth.isLoading()).toBe(false);
      expect(auth.authError()).toContain('не може да бъде проверен');
      await auth.retryAccessCheck();
      expect(auth.isAuthorized()).toBe(true);
      expect(auth.authError()).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });
});
