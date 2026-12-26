import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  environment: {
    useMockData: true,
    useFirebaseEmulators: false,
    firebase: { apiKey: 'configured-key', projectId: 'configured-project', appId: 'configured-app' },
  },
  initializeApp: vi.fn(() => ({})),
  getApps: vi.fn(() => []),
  getApp: vi.fn(),
  getAuth: vi.fn(() => ({})),
}));

vi.mock('../../../environments/environment', () => ({ environment: mocks.environment }));
vi.mock('firebase/app', () => mocks);
vi.mock('firebase/auth', () => ({ getAuth: mocks.getAuth, connectAuthEmulator: vi.fn() }));

describe('Firebase isolation', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    mocks.environment.useMockData = true;
  });

  it('disables Firebase and authentication in mock mode even with credentials', async () => {
    const client = await import('./firebase.client');
    expect(client.getFirebaseApp()).toBeNull();
    expect(client.getFirebaseAuth()).toBeNull();
    expect(mocks.getApps).not.toHaveBeenCalled();
    expect(mocks.initializeApp).not.toHaveBeenCalled();
    expect(mocks.getAuth).not.toHaveBeenCalled();
  });

  it('preserves normal initialization and instance reuse outside mock mode', async () => {
    mocks.environment.useMockData = false;
    const client = await import('./firebase.client');
    const app = client.getFirebaseApp();
    expect(app).not.toBeNull();
    expect(client.getFirebaseApp()).toBe(app);
    expect(mocks.initializeApp).toHaveBeenCalledExactlyOnceWith(mocks.environment.firebase);
  });

  it('does not expose an already initialized app after mock mode is enabled', async () => {
    mocks.environment.useMockData = false;
    const client = await import('./firebase.client');
    client.getFirebaseApp();
    mocks.environment.useMockData = true;
    expect(client.getFirebaseApp()).toBeNull();
    expect(client.getFirebaseAuth()).toBeNull();
  });
});

it('connects local authentication to the emulator once',async()=>{
  vi.resetModules();
  mocks.environment.useMockData=false;
  mocks.environment.useFirebaseEmulators=true;
  const {connectAuthEmulator}=await import('firebase/auth');
  try{
    const client=await import('./firebase.client');
    client.getFirebaseAuth();
    client.getFirebaseAuth();
    expect(connectAuthEmulator).toHaveBeenCalledExactlyOnceWith(expect.anything(),'http://127.0.0.1:9099',{disableWarnings:true});
  }finally{mocks.environment.useFirebaseEmulators=false;}
});
