import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
const cloud = process.argv.includes('--dev');
if (!cloud) {
  process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
  process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8080';
}
initializeApp({ projectId: cloud ? 'family-recipes-dev-8bbd3' : 'demo-family-recipes' });
const auth = getAuth(),
  db = getFirestore();
const emails = [];
for (const uid of ['admin', 'chef', 'visitor']) {
  const email = uid + '@example.com';
  if (uid !== 'visitor') emails.push(email);
  const u = await auth.getUser(uid).catch((e) => {
    if (e.code !== 'auth/user-not-found') throw e;
    return auth.createUser({ uid, email, emailVerified: true, displayName: uid });
  });
  if (u.email !== email) throw Error('Unexpected seed account');
}
for (const [path, data] of Object.entries({
  'config/authorizedUsers': { emails, adminUids: ['admin'] },
  'config/aiImport': { userIds: ['chef'] },
  'recipes/demo': {
    id: 'demo',
    category: 'soups',
    title: 'Таратор',
    normalizedTitle: 'таратор',
    authorUid: 'chef',
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
    schemaVersion: 1,
    ingredients: [],
    instructions: [],
    tags: [],
  },
})) {
  if (!(await db.doc(path).get()).exists) await db.doc(path).create(data);
}
console.log('Seed complete', db.projectId);
