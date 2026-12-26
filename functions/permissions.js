export async function inspectPermissions(auth, access, ai) {
  const valid = new Set(),
    problems = [],
    seen = new Set();
  const emails = access?.emails;
  if (!Array.isArray(emails)) return ['Missing email list'];
  const accounts = new Map();
  let token;
  do {
    const page = await auth.listUsers(1000, token);
    for (const user of page.users) if (user.email) accounts.set(user.email, user);
    token = page.pageToken;
  } while (token);
  for (const [index, email] of emails.entries()) {
    if (
      typeof email !== 'string' ||
      email !== email.toLowerCase() ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    )
      problems.push('Invalid email #' + index);
    if (seen.has(email)) problems.push('Duplicate email #' + index);
    seen.add(email);
    const user = accounts.get(email);
    if (!user || user.disabled || !user.emailVerified)
      problems.push('Missing, disabled or unverified account #' + index);
    else valid.add(user.uid);
  }
  const admins = access.adminUids;
  const imports =
    ai && Object.hasOwn(ai, 'userIds')
      ? ai.userIds
      : typeof ai?.ownerUid === 'string'
        ? [ai.ownerUid]
        : (ai?.ownerUid ?? []);
  for (const [role, ids] of [
    ['admin', admins],
    ['import', imports],
  ]) {
    if (!Array.isArray(ids)) {
      problems.push('Invalid list: ' + role);
      continue;
    }
    ids.forEach((uid, i) => {
      if (!valid.has(uid) || ids.indexOf(uid) !== i) problems.push('Invalid or duplicate ' + role + ' #' + i);
    });
  }
  if (!Array.isArray(admins) || !admins.some((uid) => valid.has(uid)))
    problems.push('No active administrator');
  return problems;
}
