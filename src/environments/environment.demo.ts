/** Read-only fixtures. Firebase is deliberately unavailable in this mode. */
export const environment = {
  production: false,
  useMockData: true,
  firebase: {
    apiKey: '',
    authDomain: '',
    projectId: 'demo-family-recipes',
    storageBucket: '',
    messagingSenderId: '',
    appId: '',
    measurementId: '',
  },
  useFirebaseEmulators: false,
};
