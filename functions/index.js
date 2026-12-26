import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';
import { getAuth } from 'firebase-admin/auth';
import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { defineString } from 'firebase-functions/params';
import { randomUUID } from 'node:crypto';
import { pack, unpack, digest, photo, limit } from './archive.js';
import { inspectPermissions } from './permissions.js';
import { compare, applyRestore } from './restore.js';

initializeApp();
const db = getFirestore(),
  storage = getStorage();
const project = process.env.GCLOUD_PROJECT;
const archiveBucket = defineString('ARCHIVE_BUCKET');
const serviceAccount = defineString('BACKUP_SERVICE_ACCOUNT');
const options = {
  serviceAccount,
  region: 'europe-west1',
  timeoutSeconds: 540,
  memory: '4GiB',
  maxInstances: 1,
  concurrency: 1,
};
const daily = 'Автоматичен';
const access = 'config/authorizedUsers';
function vault() {
  const name = archiveBucket.value();
  if (!name || name === storage.bucket().name) throw Error('Separate archive bucket required');
  return storage.bucket(name);
}
async function authorize(auth) {
  const cfg = (await db.doc(access).get()).data();
  if (
    !auth?.token.email_verified ||
    !Array.isArray(cfg?.adminUids) ||
    !cfg.adminUids.includes(auth.uid) ||
    !Array.isArray(cfg.emails) ||
    !cfg.emails.includes(auth.token.email)
  )
    throw new HttpsError('permission-denied', 'Administrator required');
  const user = await getAuth().getUser(auth.uid);
  if (user.disabled || !user.emailVerified || user.email !== auth.token.email)
    throw new HttpsError('permission-denied', 'Inactive administrator');
}
async function snapshot() {
  const docs = new Map(),
    images = new Map(),
    versions = new Map();
  let total = 0;
  for (const query of [db.collection('recipes'), db.collectionGroup('favorites'), db.collection('config')]) {
    for (const doc of (await query.get()).docs) {
      const path = doc.ref.path;
      if (path.startsWith('config/') && ![access, 'config/aiImport'].includes(path)) continue;
      if (path.includes('/favorites/') && !/^users\/[^/]+\/favorites\/[^/]+$/.test(path)) continue;
      docs.set(path, doc.data());
      versions.set(path, doc.updateTime);
      total += JSON.stringify(doc.data()).length;
    }
  }
  if (!docs.has(access)) throw Error('Missing access configuration');
  const [files] = await storage.bucket().getFiles({ prefix: 'recipe-images/' });
  for (const file of files) {
    if (!photo.test(file.name)) continue;
    total += Number(file.metadata.size);
    if (total > limit) throw Error('Archive too large');
    const [bytes] = await file.download();
    images.set(file.name, bytes);
    versions.set(file.name, file.metadata.generation);
  }
  return { docs, images, versions };
}
async function store(state, kind) {
  const id = randomUUID(),
    bytes = pack(project, state.docs, state.images);
  const object = vault().file('archives/' + id + '.zip');
  await object.save(bytes, { contentType: 'application/zip', preconditionOpts: { ifGenerationMatch: 0 } });
  const [saved] = await object.download();
  if (digest(bytes) !== digest(saved)) throw Error('Archive verification failed');
  const { manifest } = unpack(project, saved);
  await db
    .doc('archives/' + id)
    .create({ ...manifest, id, kind, size: bytes.length, checksum: digest(saved) });
}
async function load(id) {
  if (typeof id !== 'string' || !/^[a-f0-9-]{36}$/.test(id)) throw Error('Invalid archive id');
  const meta = (await db.doc('archives/' + id).get()).data();
  if (!meta || Date.parse(meta.created) < Date.now() - 30 * 86400000) throw Error('Expired archive');
  const file = vault().file('archives/' + id + '.zip');
  const [bytes] = await file.download();
  if (digest(bytes) !== meta.checksum) throw Error('Incorrect checksum');
  return { ...unpack(project, bytes), file };
}
async function locked(action, work) {
  const lock = db.doc('operations/backup'),
    id = randomUUID();
  await db.runTransaction(async (tx) => {
    const current = (await tx.get(lock)).data();
    if (current?.until > Date.now()) throw new HttpsError('aborted', 'Busy');
    tx.set(lock, { id, until: Date.now() + 600000, action });
  });
  try {
    return await work();
  } catch (error) {
    await db.collection('backupFailures').add({ action, created: new Date().toISOString() });
    throw error;
  } finally {
    await db.runTransaction(async (tx) => {
      if ((await tx.get(lock)).data()?.id === id) tx.delete(lock);
    });
  }
}
const since = () => new Date(Date.now() - 30 * 86400000).toISOString();
async function list() {
  const result = await db
    .collection('archives')
    .where('created', '>=', since())
    .orderBy('created', 'desc')
    .get();
  const failures = await db.collection('backupFailures').where('created', '>=', since()).count().get();
  return { archives: result.docs.map((d) => d.data()), failed: failures.data().count };
}
export const dailyBackup = onSchedule(
  { ...options, schedule: '0 4 * * *', timeZone: 'Europe/Sofia', retryCount: 2, minBackoffSeconds: 300 },
  async () => {
    await locked('daily', async () => {
      const history = await list();
      if (
        !history.archives.some((a) => a.kind === daily && Date.parse(a.created) > Date.now() - 12 * 3600000)
      )
        await store(await snapshot(), daily);
      for (const collection of ['archives', 'backupFailures']) {
        for (const doc of (await db.collection(collection).where('created', '<', since()).get()).docs)
          await doc.ref.delete();
      }
      const stale = await db
        .collection('imageReservations')
        .where('started', '<', new Date(Date.now() - 86400000))
        .limit(500)
        .get();
      for (const doc of stale.docs) await doc.ref.delete({ lastUpdateTime: doc.updateTime });
    });
  },
);
export const checkBackups = onSchedule(
  { serviceAccount, region: 'europe-west1', schedule: 'every 60 minutes' },
  async () => {
    const { archives } = await list();
    const last = archives.find((a) => a.kind === daily);
    if (!last || Date.parse(last.created) < Date.now() - 26 * 3600000) throw Error('BACKUP_OVERDUE');
    if (
      !(
        await vault()
          .file('archives/' + last.id + '.zip')
          .exists()
      )[0]
    )
      throw Error('BACKUP_MISSING');
  },
);

export const manageBackups = onCall({ ...options, enforceAppCheck: true }, async (request) => {
  await authorize(request.auth);
  const { action, id, selected, token } = request.data;
  if (action === 'list') return list();
  if (!['create', 'download', 'preview', 'restore', 'orphans'].includes(action))
    throw new HttpsError('invalid-argument', 'Action');
  return locked(action, async () => {
    if (action === 'download') {
      const archive = await load(id);
      const [url] = await archive.file.getSignedUrl({
        action: 'read',
        version: 'v4',
        expires: Date.now() + 300000,
      });
      return { url };
    }
    const current = await snapshot();
    if (action === 'orphans') {
      const used = new Set(
        [...current.docs]
          .filter(([p]) => p.startsWith('recipes/'))
          .flatMap(([, r]) => [r.imagePath, r.imageCardPath, r.imageThumbPath]),
      );
      return { orphans: [...current.images.keys()].filter((path) => !used.has(path)) };
    }
    if (action === 'create') {
      await store(current, 'Ръчен');
      return list();
    }
    const source = await load(id);
    const preview = compare(source, current);
    if (action === 'preview') return { preview };
    if (token !== preview.token || !Array.isArray(selected))
      throw new HttpsError('aborted', 'Refresh preview');
    const restored = await applyRestore(source, current, selected, {
      before: async () => {
        await store(current, 'Предпазен');
        await authorize(request.auth);
      },
      validate: (cfg, ai) => inspectPermissions(getAuth(), cfg, ai),
      writeImage: async (path, bytes, generation) => {
        const contentType = path.endsWith('.jpg')
          ? 'image/jpeg'
          : path.endsWith('.png')
            ? 'image/png'
            : 'image/webp';
        await storage
          .bucket()
          .file(path)
          .save(bytes, { contentType, preconditionOpts: { ifGenerationMatch: generation ?? 0 } });
      },
      writeDocs: async (rows) => {
        // Verify the exact snapshot read at preview, then replace full documents atomically.
        await db.runTransaction(async (tx) => {
          const refs = rows.map(([path]) => db.doc(path));
          const snapshots = await tx.getAll(...refs);
          for (const [index, [path, value]] of rows.entries()) {
            const version = current.versions.get(path);
            if (version ? !version.isEqual(snapshots[index].updateTime) : snapshots[index].exists)
              throw new HttpsError('aborted', 'Document changed');
            tx.set(refs[index], value);
          }
        });
      },
    });
    return { ...(await list()), restored };
  });
});
