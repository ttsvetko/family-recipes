const { initializeApp, deleteApp } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');

async function backfill(db, auth, apply) {
  const emails = (await db.doc('config/authorizedUsers').get()).get('emails');
  if (!Array.isArray(emails) || !emails.every(email => typeof email === 'string' && email)) {
    throw new Error('Проверете config/authorizedUsers.emails.');
  }
  const allowed = [...new Set(emails)];
  const counts = {
    allowed: allowed.length, namesToSync: 0, skipped: 0, existing: 0, missing: 0, incomplete: 0,
    created: 0, repaired: 0, verified: 0,
    reasons: { notFound: 0, noGoogle: 0, disabled: 0, unverified: 0, emailMismatch: 0, noValidName: 0 },
  };
  for (let i = 0; i < allowed.length; i += 100) {
    const batch = allowed.slice(i, i + 100);
    const { users } = await auth.getUsers(batch.map(email => ({ email })));
    counts.reasons.notFound += batch.length - users.length;
    for (const user of users) {
      const google = user.providerData.find(provider => provider.providerId === 'google.com');
      const name = google?.displayName?.trim() || user.displayName?.trim();
      if (user.disabled) { counts.reasons.disabled++; continue; }
      if (!user.emailVerified) { counts.reasons.unverified++; continue; }
      if (!google) { counts.reasons.noGoogle++; continue; }
      if (!batch.includes(user.email) || user.email !== user.email.toLowerCase()) {
        counts.reasons.emailMismatch++;
        continue;
      }
      if (!name || name === user.uid || name.length > 256) { counts.reasons.noValidName++; continue; }

      const ref = db.collection('users').doc(user.uid);
      const snapshot = await ref.get();
      const saved = snapshot.get('name');
      const patch = {};
      if (typeof saved !== 'string' || !saved.trim() || saved.trim() === user.uid || saved.length > 256) {
        patch.name = name;
      }
      if (snapshot.get('email') !== user.email) patch.email = user.email;
      const nameRef = db.collection('authorNames').doc(user.uid);
      const displayName = patch.name ?? saved;
      if ((await nameRef.get()).get('name') !== displayName) {
        counts.namesToSync++;
        if (apply) await nameRef.set({ name: displayName });
      }
      if (!Object.keys(patch).length) {
        counts.existing++;
        continue;
      }
      if (snapshot.exists) counts.incomplete++;
      else counts.missing++;
      if (!apply) continue;

      if (snapshot.exists) {
        await ref.update(patch, { lastUpdateTime: snapshot.updateTime });
        counts.repaired++;
      } else {
        await ref.create(patch);
        counts.created++;
      }
      const result = await ref.get();
      if (result.get('name') !== (patch.name ?? saved) || result.get('email') !== user.email) {
        throw new Error('Проверката на записания профил в users е неуспешна. Повторете --profiles.');
      }
      counts.verified++;
    }
  }
  counts.skipped = Object.values(counts.reasons).reduce((sum, n) => sum + n, 0);
  return counts;
}

async function cleanRecipes(db, apply) {
  const counts = { scanned: 0, withAuthorName: 0, removed: 0 };
  const recipes = db.collection('recipes').select('authorName');
  for await (const recipe of recipes.stream()) {
    counts.scanned++;
    if (recipe.get('authorName') === undefined) continue;
    counts.withAuthorName++;
    if (apply) {
      await recipe.ref.update({ authorName: FieldValue.delete() });
      counts.removed++;
    }
  }
  return counts;
}

async function main([projectId, mode, ...extra]) {
  if (!projectId || projectId.startsWith('-') || extra.length || !['--profiles', '--preview', '--apply', '--remove-recipe-names'].includes(mode)) {
    throw new Error('node tools/backfill-authors.cjs PROJECT_ID --profiles|--preview|--apply|--remove-recipe-names');
  }
  if (process.env.FIREBASE_AUTH_EMULATOR_HOST || process.env.FIRESTORE_EMULATOR_HOST) {
    throw new Error('Изключете променливите за емулаторите, за да не смесите среди.');
  }
  process.env.GOOGLE_CLOUD_QUOTA_PROJECT ||= projectId;
  const app = initializeApp({ projectId });
  try {
    console.log(projectId, '(default)', 'users/{uid}', mode);
    const db = getFirestore(app);
    if (mode !== '--remove-recipe-names') console.log(await backfill(db, getAuth(app), mode === '--apply'));
    if (mode === '--preview' || mode === '--remove-recipe-names') console.log(await cleanRecipes(db, mode === '--remove-recipe-names'));
  } finally {
    await deleteApp(app);
  }
}

module.exports = { backfill, cleanRecipes };
if (require.main === module) main(process.argv.slice(2)).catch(error => {
  console.error(error.code ?? "ERROR", JSON.stringify(error.message));
  process.exitCode = 1;
});
