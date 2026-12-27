import { createRecipeDocument } from '../../data-access/recipes/recipe-document';
import { aiImportSchema } from '../../features/recipes/ai-import';
import { prepareImport } from '../../features/recipes/import-session';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection, deleteField, getDocs,
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { deleteObject, ref, uploadBytes } from 'firebase/storage';
import { readFileSync } from 'node:fs';

const projectId = 'demo-family-recipes';
const allowedEmail = 'owner@example.com';
let testEnv: RulesTestEnvironment;

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId,
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
    storage: { rules: readFileSync('storage.rules', 'utf8') },
  });
});

afterAll(async () => {
  await testEnv.cleanup();
});

beforeEach(async () => {
  await testEnv.clearFirestore();
  await testEnv.clearStorage();
  await testEnv.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), 'config/authorizedUsers'), { emails: [allowedEmail] });
  });
});

function familyContext(uid = 'family-member') {
  return testEnv.authenticatedContext(uid, {
    email: allowedEmail,
    email_verified: true,
  });
}

function recipe(authorUid = 'family-member') {
  return {
    id: 'recipe-1',
    title: 'Боб чорба',
    normalizedTitle: 'боб чорба',
    category: 'soups',
    tags: ['традиционно'],
    baseServings: 4,
    ingredients: [],
    instructions: [],
    authorUid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    schemaVersion: 1,
  };
}

describe('Firestore recipe rules', () => {
  it('accepts a difficulty from the editor and rejects an unknown level', async () => {
    const target = doc(familyContext().firestore(), 'recipes/recipe-1');
    await assertSucceeds(setDoc(target, { ...recipe(), difficulty: 'Лесна' }));
    await assertFails(updateDoc(target, { difficulty: 'invalid', updatedAt: serverTimestamp() }));
  });

  it('keeps favorites private to the verified family user who owns them', async () => {
    const ownerDb = familyContext('family-member').firestore();
    const otherDb = familyContext('other-member').firestore();
    const outsiderDb = testEnv.unauthenticatedContext().firestore();
    await assertSucceeds(setDoc(doc(ownerDb, 'users/family-member/favorites/recipe-1'), {
      recipeId: 'recipe-1', createdAt: Date.now(),
    }));
    await assertSucceeds(getDoc(doc(ownerDb, 'users/family-member/favorites/recipe-1')));
    await assertFails(getDoc(doc(otherDb, 'users/family-member/favorites/recipe-1')));
    await assertFails(setDoc(doc(otherDb, 'users/family-member/favorites/recipe-2'), {
      recipeId: 'recipe-2', createdAt: Date.now(),
    }));
    await assertFails(getDoc(doc(outsiderDb, 'users/family-member/favorites/recipe-1')));
  });

  it('restricts AI import to the configured family account', async () => {
    const owner = familyContext().firestore();
    const other = familyContext('other').firestore();
    const config = 'config/aiImport';
    const path = 'recipes/recipe-1';
    await assertFails(setDoc(doc(owner, path), { ...recipe(), aiImported: true }));
    await testEnv.withSecurityRulesDisabled(async context => {
      await setDoc(doc(context.firestore(), config), { ownerUid: 'family-member' });
    });
    await assertSucceeds(getDoc(doc(owner, config)));
    await assertFails(getDoc(doc(other, config)));
    await assertFails(setDoc(doc(other, config), { ownerUid: 'other' }));
    await assertFails(setDoc(doc(other, path), { ...recipe('other'), aiImported: true }));
    await assertSucceeds(setDoc(doc(owner, path), { ...recipe(), aiImported: true }));
    await assertFails(updateDoc(doc(other, path), { aiImported: false, updatedAt: serverTimestamp() }));
  });

  it('allows both listed family accounts and denies access after removal', async () => {
    const config = 'config/aiImport';
    const configure = (userIds: string[]) => testEnv.withSecurityRulesDisabled(async context => {
      await setDoc(doc(context.firestore(), config), { userIds, ownerUid: ['two'] });
    });
    await configure(['one', 'two']);
    for (const uid of ['one', 'two', 'three']) {
      const db = familyContext(uid).firestore();
      const check = uid === 'three' ? assertFails : assertSucceeds;
      await check(getDoc(doc(db, config)));
      await check(setDoc(doc(db, 'recipes', uid), { ...recipe(uid), id: uid, aiImported: true }));
    }
    await configure([]);
    const db = familyContext('two').firestore();
    await assertFails(getDoc(doc(db, config)));
    await assertFails(setDoc(doc(db, 'recipes/recipe-1'), { ...recipe('two'), aiImported: true }));
    await assertSucceeds(setDoc(doc(db, 'recipes/recipe-1'), recipe('two')));
  });

  it('accepts a bulk AI import with omitted servings and optional fields', async () => {
    const uid = 'family-member';
    const db = familyContext(uid).firestore();
    await testEnv.withSecurityRulesDisabled(async context => {
      await setDoc(doc(context.firestore(), 'config/aiImport'), { userIds: [uid] });
    });
    const item = aiImportSchema.shape.recipes.element.parse({
      title: 'Скалички', category: 'desserts', tags: [], warnings: ['Няма порции'],
      ingredients: [{ name: 'Какао', amount: 1, unit: 'с.л.', scalable: true }], instructions: [],
    });
    const draft = prepareImport(item, undefined, () => 'ingredient-1');
    if (!draft) throw new Error('Invalid import fixture');
    const data = createRecipeDocument(draft, uid, 'recipe-1');
    expect(data).not.toHaveProperty('baseServings');
    await assertSucceeds(setDoc(doc(db, 'recipes/recipe-1'), data));
  });

  it('accepts recipes without servings and rejects zero servings', async () => {
    const ref = doc(familyContext().firestore(), 'recipes/recipe-1');
    const data: Partial<ReturnType<typeof recipe>> = recipe();
    delete data.baseServings;
    await assertFails(setDoc(ref, { ...data, baseServings: 0 }));
    await assertSucceeds(setDoc(ref, data));
  });

  it('allows public reads and denies public writes', async () => {
    const publicDb = testEnv.unauthenticatedContext().firestore();
    const familyDb = familyContext().firestore();
    await assertSucceeds(getDoc(doc(publicDb, 'recipes/missing')));
    await assertFails(setDoc(doc(publicDb, 'recipes/recipe-1'), recipe()));
    await assertSucceeds(setDoc(doc(familyDb, 'recipes/recipe-1'), recipe()));
  });

  it('requires a verified email on the family whitelist', async () => {
    const unverifiedDb = testEnv.authenticatedContext('family-member', {
      email: allowedEmail,
      email_verified: false,
    }).firestore();
    const outsiderDb = testEnv.authenticatedContext('outsider', {
      email: 'outsider@example.com',
      email_verified: true,
    }).firestore();
    await assertFails(setDoc(doc(unverifiedDb, 'recipes/recipe-1'), recipe()));
    await assertFails(setDoc(doc(outsiderDb, 'recipes/recipe-1'), recipe('outsider')));
  });

  it('restricts Google profiles and transfers ownership only to allowed members', async () => {
    await testEnv.withSecurityRulesDisabled(async context => {
      await updateDoc(doc(context.firestore(), 'config/authorizedUsers'), { adminUids: ['admin'] });
    });
    const profile = { name: 'Ива', email: allowedEmail };
    const member = testEnv.authenticatedContext('iva', {
      ...profile, email_verified: true, firebase: { sign_in_provider: 'google.com', identities: {} },
    }).firestore();
    const admin = familyContext('admin').firestore();
    const owner = familyContext().firestore();
    const path = 'recipes/recipe-1';
    await assertFails(setDoc(doc(member, 'users/other'), profile));
    await assertFails(setDoc(doc(member, 'users/iva'), {...profile, name: 'Друг'}));
    await assertSucceeds(setDoc(doc(member, 'users/iva'), profile));
    await assertFails(getDocs(collection(owner, 'users')));
    const nameRef = doc(member, 'authorNames/iva');
    await assertFails(setDoc(nameRef, profile));
    await assertFails(setDoc(nameRef, {name: 'Друг'}));
    await assertFails(setDoc(doc(member, 'authorNames/other'), {name: 'Ива'}));
    await assertSucceeds(setDoc(nameRef, {name: 'Ива'}));
    await assertSucceeds(getDocs(collection(owner, 'authorNames')));
    await assertFails(getDocs(collection(testEnv.unauthenticatedContext().firestore(), 'authorNames')));
    await assertSucceeds(getDocs(collection(admin, 'users')));
    await assertFails(getDoc(doc(testEnv.unauthenticatedContext().firestore(), 'users/iva')));
    await assertFails(setDoc(doc(owner, path), {...recipe(), authorName: 'Ани'}));
    await testEnv.withSecurityRulesDisabled(async context => {
      await setDoc(doc(context.firestore(), path), {...recipe(), authorName: 'Ани'});
    });
    const transfer = {authorUid: 'iva', authorName: deleteField(), updatedAt: serverTimestamp()};
    await assertFails(updateDoc(doc(owner, path), transfer));
    await assertFails(updateDoc(doc(admin, path), {...transfer, authorUid: 'missing'}));
    await assertFails(updateDoc(doc(admin, path), {...transfer, authorName: 'Друг'}));
    await assertSucceeds(updateDoc(doc(admin, path), transfer));
    const edit = {title: 'Супа', updatedAt: serverTimestamp()};
    await assertFails(updateDoc(doc(owner, path), edit));
    await assertSucceeds(updateDoc(doc(member, path), edit));
  });

  it('enforces admin access, attribution, private data and revocation', async () => {
    const configure = (adminUids: string[]) => testEnv.withSecurityRulesDisabled(async context => {
      await updateDoc(doc(context.firestore(), 'config/authorizedUsers'), { adminUids });
    });
    const owner = familyContext().firestore();
    const admin = familyContext('admin');
    const db = admin.firestore();
    const probe = doc(db, 'users/admin/permissions/admin');
    const target = doc(db, 'recipes/recipe-1');
    const photo = ref(admin.storage(), 'recipe-images/recipe-1/main.webp');
    const upload = () => uploadBytes(photo, new Uint8Array([1]), { contentType: 'image/webp' });
    await assertFails(getDoc(probe));
    await assertFails(setDoc(probe, {}));
    await assertFails(updateDoc(doc(db, 'config/authorizedUsers'), {adminUids: ['admin']}));
    await configure(['admin', 'outsider']);
    await assertSucceeds(getDoc(probe));
    await assertFails(getDoc(doc(db, 'config/authorizedUsers')));
    await assertFails(getDoc(doc(db, 'users/family-member/favorites/recipe-1')));
    await assertFails(setDoc(target, recipe()));
    await assertFails(setDoc(target, {...recipe('admin'), aiImported: true}));
    await assertSucceeds(setDoc(doc(owner, target.path), recipe()));
    const change = {title: 'Ново име', updatedAt: serverTimestamp()};
    await assertSucceeds(updateDoc(target, change));
    for (const field of [{authorName: 'Друг'}, {authorUid: 'admin'}, {createdAt: serverTimestamp()}, {aiImported: true}]) {
      await assertFails(updateDoc(target, {...change, ...field}));
    }
    const outsider = testEnv.authenticatedContext('outsider', {email:'other@example.com', email_verified:true});
    await assertFails(deleteDoc(doc(outsider.firestore(), target.path)));
    await assertFails(uploadBytes(ref(outsider.storage(), photo.fullPath), new Uint8Array([1]), {contentType:'image/webp'}));
    await assertSucceeds(upload());
    await assertSucceeds(upload());
    await configure([]);
    await assertFails(getDoc(probe));
    await assertFails(updateDoc(target, change));
    await assertFails(deleteDoc(target));
    await assertFails(deleteObject(photo));
    await configure(['admin']);
    await assertSucceeds(deleteObject(photo));
    await assertSucceeds(deleteDoc(target));
  });

  it('without admins only lets the author change an existing recipe and its photo', async () => {
    const owner = familyContext();
    const other = familyContext('second-member');
    const path = 'recipes/recipe-1';
    const target = doc(owner.firestore(), path);
    const foreign = doc(other.firestore(), path);
    await assertSucceeds(setDoc(target, recipe()));
    await assertSucceeds(getDoc(foreign));
    await assertFails(updateDoc(foreign, {title:'Друго', updatedAt:serverTimestamp()}));
    await assertFails(deleteDoc(foreign));
    const photo = 'recipe-images/recipe-1/main.webp';
    const upload = (context: ReturnType<typeof familyContext>) =>
      uploadBytes(ref(context.storage(), photo), new Uint8Array([1]), {contentType:'image/webp'});
    await assertSucceeds(upload(owner));
    await assertFails(upload(other));
    await assertFails(deleteObject(ref(other.storage(), photo)));
    await assertSucceeds(deleteObject(ref(owner.storage(), photo)));
  });

  it('checks document id, author, fields and update invariants', async () => {
    const db = familyContext().firestore();
    await assertFails(setDoc(doc(db, 'recipes/different-id'), recipe()));
    await assertFails(setDoc(doc(db, 'recipes/recipe-1'), { ...recipe(), unexpected: true }));
    await assertFails(setDoc(doc(db, 'recipes/recipe-1'), recipe('another-user')));
    await assertSucceeds(setDoc(doc(db, 'recipes/recipe-1'), recipe()));

    await assertFails(updateDoc(doc(db, 'recipes/recipe-1'), {
      title: 'Променен автор',
      authorUid: 'another-user',
      updatedAt: serverTimestamp(),
    }));
    await assertSucceeds(updateDoc(doc(db, 'recipes/recipe-1'), {
      title: 'Боб чорба по семейна рецепта',
      imageCardPath: 'recipe-images/recipe-1/card-id.webp', imageThumbPath: 'recipe-images/recipe-1/thumb-id.webp',
      updatedAt: serverTimestamp(),
    }));
    await assertSucceeds(deleteDoc(doc(db, 'recipes/recipe-1')));
  });
});

describe('Storage recipe image rules', () => {
  it.each([['main.webp', 'image/webp'], ['main.jpg', 'image/jpeg'], ['main-next.png', 'image/png'], ['card-id.webp','image/webp'], ['thumb-id.webp','image/webp']])(
    'allows family image writes for %s', async (name, contentType) => {
    const storage = familyContext().storage();
    const imageRef = ref(storage, `recipe-images/recipe-1/${name}`);
    await assertSucceeds(uploadBytes(imageRef, new Uint8Array([1, 2, 3]), { contentType }));
    await assertSucceeds(deleteObject(imageRef));
  });

  it('rejects unsupported types, oversized files and non-family writes', async () => {
    const storage = familyContext().storage();
    const imageRef = ref(storage, 'recipe-images/recipe-1/main.webp');
    await assertFails(uploadBytes(imageRef, new Uint8Array([1]), { contentType: 'application/pdf' }));
    await assertFails(uploadBytes(imageRef, new Uint8Array(5 * 1024 * 1024 + 1), { contentType: 'image/png' }));

    const outsider = testEnv.authenticatedContext('outsider', {
      email: 'outsider@example.com',
      email_verified: true,
    }).storage();
    await assertFails(uploadBytes(ref(outsider, 'recipe-images/recipe-2/main.webp'), new Uint8Array([1]), {
      contentType: 'image/webp',
    }));
  });
});

it('accepts one fixed owner notification per verified Google applicant', async () => {
  const email = 'guest@gmail.com';
  const claims = {email, email_verified:true, firebase:{sign_in_provider:'google.com' as const, identities:{}}};
  const db = testEnv.authenticatedContext('guest',claims).firestore();
  const ref = doc(db,'betaRequests/guest');
  const data = {email, createdAt:serverTimestamp(), toUids:['owner'], message:{
    subject:'Семейни рецепти — заявка за достъп', text:'Заявка за затворената бета от '+email
  }};
  await assertFails(setDoc(ref,{...data,email:allowedEmail}));
  await assertFails(setDoc(ref,{...data,to:['other@example.com']}));
  await assertFails(setDoc(ref,{...data,toUids:['other']}));
  await assertFails(setDoc(ref,{...data,message:{text:'spam'}}));
  await assertFails(setDoc(doc(db,'betaRequests/other'),data));
  await assertFails(setDoc(doc(testEnv.unauthenticatedContext().firestore(),'betaRequests/guest'),data));
  await assertFails(getDoc(ref));
  await assertSucceeds(setDoc(ref,data));
  await assertFails(setDoc(ref,data));
  await assertFails(getDoc(doc(familyContext().firestore(),'betaRequests/guest')));
  await assertFails(getDoc(doc(db,'mailRecipients/owner')));
});
