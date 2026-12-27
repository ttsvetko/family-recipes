import { preview } from 'vite';
import { chromium } from 'playwright';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, setDoc } from 'firebase/firestore';
import { execFileSync } from 'node:child_process';
import { cpSync,symlinkSync,writeFileSync,mkdtempSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';

assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:8080');
const projectId='demo-family-recipes';
const root=mkdtempSync(join(tmpdir(),'recipe-fixtures-'));
const outDir=join(root,'dist');
const origin='http://127.0.0.1:4190';
const env=await initializeTestEnvironment({projectId});
const config=async ids=>env.withSecurityRulesDisabled(async context=>{
  const db=context.firestore();
  await setDoc(doc(db,'config/authorizedUsers'),{emails:['chef@example.com']});
  await setDoc(doc(db,'config/aiImport'),{userIds:ids});
});
await config(['chef']);

// Compile synthetic accounts in a temporary project, isolated from the normal app.
for(const file of ['src','public','vite.config.ts','tsconfig.json','tsconfig.app.json','index.html','package.json']){
  cpSync(file,join(root,file),{recursive:true});
}
symlinkSync(join(process.cwd(),'node_modules'),join(root,'node_modules'),'dir');
function transform(code,id){
    if(id.endsWith('/environment.demo.ts'))return `
      export const environment={production:false,useMockData:false,useFirebaseEmulators:true,
        firebase:{apiKey:'demo',projectId:'demo-family-recipes',appId:'demo',storageBucket:'demo-family-recipes.appspot.com'}}`;
    if(id.endsWith('/firestore.client.ts')||id.endsWith('/storage.client.ts'))
      return code.replace(/(connect(?:Firestore|Storage)Emulator\([^;]+)\);/, "$1, {mockUserToken:{sub:'chef',email:'chef@example.com',email_verified:true}});");
    if(id.endsWith('/app.config.ts'))return "import {AuthService} from './core/auth/auth.service';\n"+code.replace('providers: [',`providers: [
      {provide:AuthService,useValue:{
        currentUser:()=>({uid:'chef',displayName:'Chef',email:'chef@example.com'}),
        profiles:()=>[{uid:'chef',name:'Chef'},{uid:'other',name:'Ива'}],
        adminUid:()=>null,isAuthenticated:()=>true,isAuthorized:()=>true,isLoading:()=>false,waitUntilReady:async()=>{}
      }},`);
}
for(const id of ['environments/environment.demo.ts','app/core/firebase/firestore.client.ts','app/core/firebase/storage.client.ts','app/app.config.ts']){
 const file=join(root,'src',id);
 writeFileSync(file,transform(readFileSync(file,'utf8'),file));
}
execFileSync(process.execPath,['node_modules/vite/bin/vite.js','build','--mode','demo','--logLevel','error'],{cwd:root});
const js=readdirSync(join(outDir,'assets')).filter(n=>n.endsWith('.js')).map(n=>readFileSync(join(outDir,'assets',n),'utf8')).join('');
assert(js.includes("chef@example.com")&&js.includes(projectId)&&!js.includes('family-recipes-8bbd3'));
const server=await preview({build:{outDir},preview:{host:'127.0.0.1',port:4190,strictPort:true}});
const browser=await chromium.launch();
const page=await browser.newPage({viewport:{width:1280,height:720}});
try {
 page.setDefaultTimeout(10000);
 page.on('console',m=>{if(m.type()==='error')console.warn(m.text().slice(0,200))});
 page.on('pageerror',err=>console.error(err.message));
 page.on('dialog',dialog=>dialog.accept());
 await page.route('**/*',route=>[origin,'http://127.0.0.1:8080','http://127.0.0.1:9199'].includes(new URL(route.request().url()).origin)?route.continue():route.abort());
 await page.goto(origin+'/new');
 const more=page.getByRole('button',{name:'Още',exact:true});
 const menu=page.getByRole('menu');
 const importLink=menu.locator('a[href="/import"]');
 await more.click();
 await importLink.waitFor();
 await page.keyboard.press('Escape');
 await menu.waitFor({state:'hidden'});
 const title=page.locator('input[formcontrolname=title]');
 const upload=async file=>{
   await page.locator('input[accept*=webp]').setInputFiles(file);
   await page.locator('.image-size').filter({hasText:'→'}).waitFor();
 };
 await title.fill('Тестова супа');
 await page.waitForFunction(()=>Object.keys(localStorage).some(k=>k.includes('recipe-draft')&&localStorage.getItem(k).includes('Тестова супа')));
 await page.reload();
 const restore=page.getByText('Възстанови',{exact:true});
 await restore.click();
 await restore.waitFor({state:'detached'});
 assert.equal(await title.inputValue(),'Тестова супа');
 await upload('public/food/soups.webp');
 await page.locator('textarea[formcontrolname=instruction]').first().fill('Смесете продуктите.');
 await page.locator('button[type=submit]').click();
 await page.locator('.recipe-hero').waitFor();
 await page.getByLabel('Редактирай',{exact:true}).click();
 await page.locator('.image-preview').waitFor();
 await upload('public/food/main.webp');
 await title.fill('Редактирана супа');
 await page.locator('button[type=submit]').click();
 await page.getByRole('heading',{name:'Редактирана супа'}).waitFor();
 await page.getByText('Автор: Chef',{exact:true}).waitFor();
 await page.locator('.recipe-hero img[src*="9199"]').waitFor();
 if(process.env.RECIPE_CAPTURES){
   await page.setViewportSize({width:375,height:812});
   await page.locator('.recipe-hero img').evaluate(image=>image.decode());
   await page.waitForFunction(()=>document.querySelector('mat-sidenav').getBoundingClientRect().right<=1 && document.querySelector('.recipe-hero').getBoundingClientRect().left<=1);
   await page.screenshot({path:process.env.RECIPE_CAPTURES+'/detail-photo.png'});
   await page.setViewportSize({width:1280,height:720});
 }
 const checkHeart=async (selected,container=".detail-actions")=>{
   const path=page.locator(`${container} .heart[aria-pressed="${selected}"]:enabled path`);
   assert.equal(await path.evaluate(el=>getComputedStyle(el).fill!=='none'),selected);
 };
 await checkHeart(false);
 await page.locator('.heart').click();
 await checkHeart(true);
 await page.reload();
 await checkHeart(true);
 if(process.env.RECIPE_CAPTURES){
   await page.setViewportSize({width:320,height:740});
   for(const scope of ['mine','favorites']){
     await page.goto(origin+'/'+scope);
     await page.locator('.recipe-card').first().waitFor();
     await page.evaluate(()=>document.fonts.ready);
     await page.screenshot({path:process.env.RECIPE_CAPTURES+'/'+scope+'.png'});
     await page.getByLabel('Търсене на рецепта или съставка').fill('несъществуваща');
     await page.locator('.empty-catalog').waitFor();
     await page.screenshot({path:process.env.RECIPE_CAPTURES+'/'+scope+'-empty.png',fullPage:true});
   }
   await page.setViewportSize({width:1280,height:720});
 }
 await page.goto(origin+'/');
 await page.locator('.recipe-card').getByText('Автор: Chef',{exact:true}).waitFor();
 await page.getByRole('combobox',{name:'Автор'}).click();
 await page.getByRole('option',{name:'Ива'}).click();
 await page.waitForURL(url=>url.searchParams.get('author')==='other');
 await page.locator('.empty-catalog').waitFor();
 await page.reload();
 await page.locator('.empty-catalog').waitFor();
 await page.getByRole('button',{name:'Премахни филтъра за автор'}).click();
 await page.waitForURL(origin+'/');
 await checkHeart(true,'.recipe-card');
 await page.locator('.recipe-card .heart').click();
 await checkHeart(false,'.recipe-card');
 await page.locator('.recipe-card .heart').click();
 await checkHeart(true,'.recipe-card');
 await page.goto(origin+'/favorites');
 await checkHeart(true,'.recipe-card');
 await page.getByText('Редактирана супа',{exact:true}).click();
 await checkHeart(true);
 await page.locator('.detail-actions .heart').click();
 await checkHeart(false);
 await page.getByLabel('Редактирай',{exact:true}).click();
 await page.locator('.delete-recipe').click();
 await page.getByRole('dialog').getByRole('button',{name:'Изтрий'}).click();
 await page.waitForURL(origin+'/');
 await page.goto(origin+'/import');
 const recipe={title:'Салата',category:'salads',baseServings:null,tags:[],warnings:[],
   ingredients:[{name:'сол',amount:null,quantityText:'на вкус',scalable:false,unit:''}],
   instructions:[{order:1,instruction:'Смеси.'}]};
 await page.locator('app-ai-import textarea').fill(JSON.stringify({formatVersion:1,warnings:[],recipes:[recipe,{...recipe,title:'Салата 2'}]}));
 await page.getByText('Преглед',{exact:true}).click();
 await page.reload();
 await page.getByText('Продължи импорта').click();
 await page.getByText('Импортирай всички',{exact:false}).click();
 await page.getByText('Завършен импорт').waitFor();
 await config([]);
 await page.goto(origin+'/import');
 await page.waitForURL(origin+'/');
 await page.locator('.recipe-card').first().waitFor();
 await more.click();
 await menu.locator('a[href="/about"]').waitFor();
 assert.equal(await importLink.count(),0);
 console.log('Draft, create, edit, bulk import and revoked access passed');
}catch(error){console.error((await page.locator('body').innerText()).slice(0,500));throw error;}finally{await browser.close();await server.close();await env.cleanup();}
