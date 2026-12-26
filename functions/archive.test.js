import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Timestamp } from 'firebase-admin/firestore';
import { pack, unpack } from './archive.js';
import { applyRestore, compare } from './restore.js';
import { inspectPermissions } from './permissions.js';

const path = 'recipe-images/a/main.webp';
const recipe = {
  id: 'a',
  schemaVersion: 1,
  createdAt: new Timestamp(1234, 999),
  imagePath: path,
  title: 'Боб',
};
const docs = new Map([
  ['recipes/a', recipe],
  ['config/authorizedUsers', { adminUids: ['a'] }],
  ['users/a/favorites/a', { recipeId: 'a' }],
]);
const images = new Map([[path, Buffer.from('test-image')]]);
const bytes = pack('demo', docs, images);
const source = unpack('demo', bytes);
test('complete archive, foreign project, corruption and missing file', () => {
  assert.deepEqual(source.docs, docs);
  assert.deepEqual(source.images, images);
  assert.throws(() => unpack('prod', bytes));
  const bad = Buffer.from(bytes);
  bad[bad.indexOf('test-image')] ^= 1;
  assert.throws(() => unpack('demo', bad));
  assert.throws(() => unpack('demo', pack('demo', docs, new Map())));
});
test('partial restore resumes, preserving existing documents and excluding access by default', async () => {
  const current = {
    docs: new Map([['recipes/a', { ...recipe, title: 'Нов' }]]),
    images: new Map(),
    versions: new Map(),
  };
  const order = [];
  const ops = {
    before: async () => order.push('guard'),
    writeImage: async (p, b) => {
      order.push('image');
      current.images.set(p, b);
    },
    writeDocs: async () => {
      throw Error('interrupted');
    },
  };
  await assert.rejects(applyRestore(source, current, [], ops), /interrupted/);
  assert.deepEqual(order, ['guard', 'image']);
  ops.writeDocs = async (rows) => rows.forEach(([p, d]) => current.docs.set(p, d));
  assert.equal(await applyRestore(source, current, [], ops), 1);
  assert.equal(current.docs.get('recipes/a').title, 'Нов');
  assert.equal(current.docs.has('config/authorizedUsers'), false);
  assert.equal(await applyRestore(source, current, ['recipes/a'], ops), 1);
  assert.equal(compare(source, current).identical, 3);
  await assert.rejects(
    applyRestore(source, current, ['config/authorizedUsers'], { ...ops, validate: async () => ['invalid'] }),
  );
});
test('permissions detect duplicates and revoked users', async () => {
  const auth = {
    listUsers: async () => ({ users: [{ uid: 'a', email: 'a@example.org', emailVerified: true }] }),
  };
  const access = { emails: ['a@example.org'], adminUids: ['a'] };
  assert.deepEqual(await inspectPermissions(auth, access, { ownerUid: 'a' }), []);
  assert.equal(
    (
      await inspectPermissions(
        auth,
        { ...access, emails: [...access.emails, ...access.emails] },
        { userIds: ['other'] },
      )
    ).length,
    2,
  );
});
