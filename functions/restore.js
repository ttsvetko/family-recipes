import { digest, fingerprint } from './archive.js';

export function compare(source, current) {
  const missing = [],
    conflicts = [],
    permissions = [],
    state = [];
  let identical = 0;
  for (const key of ['docs', 'images']) {
    const hash = key === 'images' ? digest : fingerprint;
    for (const [path, value] of source[key]) {
      const old = current[key].get(path);
      const before = old === undefined ? null : hash(old),
        after = hash(value);
      state.push([path, before, after]);
      if (before === after) identical++;
      else if (path.startsWith('config/')) permissions.push(path);
      else if (!before) missing.push(path);
      else conflicts.push(path);
    }
  }
  return { missing, conflicts, permissions, identical, token: digest(JSON.stringify(state)) };
}

export async function applyRestore(source, current, selected, operations) {
  const report = compare(source, current);
  const optional = new Set([...report.conflicts, ...report.permissions]);
  if (selected.some((path) => !optional.has(path))) throw Error('Refresh preview');
  const chosen = new Set([...report.missing, ...selected]);
  if (!chosen.size) return 0;
  const docs = [],
    config = [];
  for (const [path, value] of source.docs) {
    if (!chosen.has(path)) continue;
    if (path.startsWith('config/')) config.push([path, value]);
    else docs.push([path, value]);
  }
  if (config.length) {
    const effective = new Map([...current.docs, ...config]);
    const issues = await operations.validate(
      effective.get('config/authorizedUsers'),
      effective.get('config/aiImport'),
    );
    if (issues.length) throw Error('Invalid permissions');
  }
  await operations.before();
  for (const [path, bytes] of source.images) {
    if (chosen.has(path)) await operations.writeImage(path, bytes, current.versions.get(path));
  }
  // Re-running a preview skips all previously committed rows, even after an interrupted batch.
  for (let i = 0; i < docs.length; i += 100) await operations.writeDocs(docs.slice(i, i + 100));
  if (config.length) await operations.writeDocs(config);
  return chosen.size;
}
