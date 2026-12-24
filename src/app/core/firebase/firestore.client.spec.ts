import { describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  app: {},
  firestore: {},
  initialize: vi.fn(),
}));

vi.mock('./firebase.client', () => ({ getFirebaseApp: () => mocks.app }));
vi.mock('firebase/firestore', () => ({
  initializeFirestore: mocks.initialize.mockReturnValue(mocks.firestore),
  persistentLocalCache: () => ({}),
  persistentMultipleTabManager: () => ({}),
  connectFirestoreEmulator: vi.fn(),
}));

import { getFirebaseFirestore } from './firestore.client';

describe('getFirebaseFirestore', () => {
  it('initializes Firestore only once and reuses the instance', () => {
    expect(getFirebaseFirestore()).toBe(mocks.firestore);
    expect(getFirebaseFirestore()).toBe(mocks.firestore);
    expect(mocks.initialize).toHaveBeenCalledOnce();
  });
});
