import assert from 'node:assert/strict';
import { getFirestore } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';
for (const [key, port] of Object.entries({
  FIRESTORE_EMULATOR_HOST: 8080,
  FIREBASE_AUTH_EMULATOR_HOST: 9099,
  FIREBASE_STORAGE_EMULATOR_HOST: 9199,
})) {
  assert.equal(process.env[key], '127.0.0.1:' + port);
}
process.env.GCLOUD_PROJECT = 'demo-family-recipes';
process.env.FIREBASE_CONFIG = JSON.stringify({
  projectId: process.env.GCLOUD_PROJECT,
  storageBucket: 'demo-family-recipes.appspot.com',
});
process.env.ARCHIVE_BUCKET = 'demo-archives.appspot.com';
const { manageBackups } = await import('./index.js');
const invoke = (action, params = {}, uid = 'admin') =>
  manageBackups.run({
    auth: { uid, token: { email_verified: true, email: uid + '@example.com' } },
    data: { action, ...params },
  });
await assert.rejects(invoke('list', {}, 'chef'), /Administrator/);
const db = getFirestore(),
  recipe = db.doc('recipes/demo'),
  favorite = db.doc('users/chef/favorites/demo');
const file = getStorage().bucket().file('recipe-images/demo/main.webp');
await file.save(Buffer.from('test'), { resumable: false, contentType: 'image/webp' });
await recipe.update({ imagePath: file.name });
await favorite.set({ recipeId: 'demo', createdAt: 1 });
const { archives } = await invoke('create');
const id = archives[0].id;
await recipe.delete();
await favorite.delete();
await file.delete();
const { preview } = await invoke('preview', { id });
assert.equal(preview.missing.length, 3);
await assert.rejects(invoke('restore', { id, token: 'stale', selected: [] }), /Refresh/);
const result = await invoke('restore', { id, token: preview.token, selected: [] });
assert.equal(result.restored, 3);
assert.equal((await recipe.get()).data().title, 'Таратор');
assert.equal((await favorite.get()).data().recipeId, 'demo');
assert.equal((await file.download())[0].toString(), 'test');
console.log('Archive round trip passed');
await recipe.update({ title: 'Конфликт' });
const conflict = (await invoke('preview', { id })).preview;
assert.deepEqual(conflict.conflicts, ['recipes/demo']);
await invoke('restore', { id, token: conflict.token, selected: ['recipes/demo'] });
assert.equal((await recipe.get()).data().title, 'Таратор');
console.log('Explicit overwrite passed');
