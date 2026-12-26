import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { inspectPermissions } from './permissions.js';
const projectId = process.argv[2] ?? 'demo-family-recipes';
if (!['demo-family-recipes', 'family-recipes-dev-8bbd3', 'family-recipes-8bbd3'].includes(projectId))
  throw Error('Unknown project');
if (projectId.startsWith('demo-')) {
  process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
  process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8080';
} else if (process.env.FIREBASE_AUTH_EMULATOR_HOST || process.env.FIRESTORE_EMULATOR_HOST)
  throw Error('Mixed environments');
initializeApp({ projectId });
const db = getFirestore();
const [access, ai] = await db.getAll(db.doc('config/authorizedUsers'), db.doc('config/aiImport'));
const issues = await inspectPermissions(getAuth(), access.data(), ai.data());
console.log({ projectId, issues });
if (issues.length) process.exitCode = 1;
