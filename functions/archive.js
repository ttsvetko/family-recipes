import { createHash } from 'node:crypto';
import { zipSync, unzipSync } from 'fflate';
import { Timestamp } from 'firebase-admin/firestore';
import assert from 'node:assert/strict';

export const digest = (bytes) => createHash('sha256').update(bytes).digest('hex');
export const limit = 256 * 1024 * 1024;
export const photo = /^recipe-images\/[\w-]+\/(main|thumb|card)(-[\w-]+)?\.(webp|jpg|png)$/;
export const groups = {
  recipes: /^recipes\/[^/]+$/,
  favorites: /^users\/[^/]+\/favorites\/[^/]+$/,
  permissions: /^config\/(authorizedUsers|aiImport)$/,
};

// Maps are represented as sorted pairs, so a user field cannot impersonate a Timestamp.
function encode(value) {
  if (value instanceof Timestamp) return { time: [value.seconds, value.nanoseconds] };
  if (Array.isArray(value)) return value.map(encode);
  if (value && typeof value === 'object') {
    assert(Object.getPrototypeOf(value) === Object.prototype);
    return {
      entries: Object.keys(value)
        .sort()
        .map((key) => [key, encode(value[key])]),
    };
  }
  assert(value === null || ['boolean', 'string'].includes(typeof value) || Number.isFinite(value));
  return value;
}
function decode(value) {
  if (Array.isArray(value)) return value.map(decode);
  if (!value || typeof value !== 'object') return value;
  if (value.time) return new Timestamp(...value.time);
  return Object.fromEntries(value.entries.map(([k, v]) => [k, decode(v)]));
}
export const fingerprint = (value) => digest(JSON.stringify(encode(value)));
export function pack(project, docs, images) {
  const files = {};
  const add = (name, data) => {
    files[name] = Buffer.from(JSON.stringify(data));
  };
  const counts = { images: images.size };
  for (const [group, pattern] of Object.entries(groups)) {
    const rows = [...docs].filter(([path]) => pattern.test(path));
    counts[group] = rows.length;
    add(
      group + '.json',
      rows.map(([path, value]) => [path, encode(value)]),
    );
  }
  for (const [path, bytes] of images) {
    assert(photo.test(path));
    files['images/' + path] = bytes;
  }
  const manifest = { project, backupVersion: 1, schemaVersion: 1, created: new Date().toISOString(), counts };
  add('manifest.json', manifest);
  add('checksums.json', Object.fromEntries(Object.entries(files).map(([k, b]) => [k, digest(b)])));
  assert(Object.values(files).reduce((sum, b) => sum + b.length, 0) <= limit);
  return Buffer.from(zipSync(files, { level: 0 }));
}
export function unpack(project, bytes) {
  let total = 0;
  const names = new Set();
  const files = unzipSync(bytes, {
    filter: (entry) => {
      total += entry.originalSize;
      assert(total <= limit && !names.has(entry.name));
      names.add(entry.name);
      return true;
    },
  });
  const read = (name) => JSON.parse(Buffer.from(files[name]).toString());
  const checks = read('checksums.json');
  delete files['checksums.json'];
  assert.deepEqual(Object.keys(files).sort(), Object.keys(checks).sort());
  for (const [name, value] of Object.entries(files)) assert.equal(digest(value), checks[name]);
  const manifest = read('manifest.json');
  assert(manifest.project === project && manifest.backupVersion === 1 && manifest.schemaVersion === 1);
  const docs = new Map(),
    images = new Map();
  for (const [group, pattern] of Object.entries(groups)) {
    const rows = read(group + '.json');
    assert.equal(rows.length, manifest.counts[group]);
    for (const [path, item] of rows) {
      assert(pattern.test(path) && !docs.has(path));
      const data = decode(item);
      if (group === 'recipes') assert(data.schemaVersion === 1 && path === 'recipes/' + data.id);
      if (group === 'favorites') assert(path.split('/')[3] === data.recipeId);
      docs.set(path, data);
    }
  }
  for (const [key, value] of Object.entries(files)) {
    if (!key.startsWith('images/')) continue;
    const path = key.slice(7);
    assert(photo.test(path));
    images.set(path, Buffer.from(value));
  }
  assert.equal(images.size, manifest.counts.images);
  assert.equal(Object.keys(files).length, 4 + images.size);
  for (const [path, recipe] of docs) {
    if (!path.startsWith('recipes/')) continue;
    for (const key of ['imagePath', 'imageCardPath', 'imageThumbPath']) {
      if (recipe[key])
        assert(recipe[key].startsWith('recipe-images/' + recipe.id + '/') && images.has(recipe[key]));
    }
  }
  return { manifest, docs, images };
}
