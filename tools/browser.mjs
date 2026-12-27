import {chromium,firefox,webkit} from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import {preview} from 'vite';
import {readFileSync,readdirSync} from 'node:fs';
import assert from 'node:assert/strict';

const assets='dist-demo/assets/';
const js=readdirSync(assets).filter(path=>path.endsWith('.js')).map(path=>readFileSync(assets+path,'utf8')).join('');
assert(js.includes('demo-family-recipes') && !js.includes('family-recipes-8bbd3'));
const origin='http://127.0.0.1:4189';
const base=origin+'/family-recipes/';
let previous = false;
let upgrade = false;
let unavailable = false;
const server=await preview({plugins:[{
  name:'worker-upgrade-test',
  configurePreviewServer(server){
    server.middlewares.use((request,response,next)=>{
      if(unavailable){response.writeHead(503); response.end(); return;}
      if(request.url==='/outside-scope'){response.setHeader('content-type','text/html');response.end('<title>Upgrade</title>');return;}
      if(upgrade && request.url.endsWith('/sw.js')){
        response.setHeader('content-type','application/javascript');
        response.end(readFileSync('dist-demo/sw.js','utf8').replace(/'[0-9a-f]{16}'/,"'next'"));
        return;
      }
      if(!previous || !request.url.endsWith('/sw.js')) return next();
      response.setHeader('content-type','application/javascript');
      response.setHeader('cache-control','no-store');
      response.end(readFileSync('tools/worker-v3.fixture.js'));
    });
  }
}],base:'/family-recipes/',build:{outDir:'dist-demo'},preview:{host:'127.0.0.1',port:4189,strictPort:true}});
const engine=process.argv[2]??'chromium';
const browser=await ({chromium,firefox,webkit})[engine].launch({executablePath:process.env.RECIPE_BROWSER_PATH});
try {
 const context=await browser.newContext({viewport:{width:375,height:812}});
 // Keep Playwright interception off the service worker's own network requests.
 // The v3 worker forwards navigations with fetch(request) during rollback.
 async function newLocalPage(){
   const tab=await context.newPage();
   await tab.route('**/*',route=>route.request().url().startsWith(origin+'/')?route.continue():route.abort());
   return tab;
 }
 const page=await newLocalPage();
 page.setDefaultTimeout(12000);
 const failures=[];
 page.on('pageerror',err=>failures.push(err.message));
 const updatesOnly=process.argv.includes('--updates');
 if(updatesOnly) await page.goto(base);
 else {
 for(const path of ['', 'categories','recipes/mock-tarator','recipes/mock-tarator/cook','shopping','settings','login','about']){
   await page.goto(base+path);
   await page.locator(path===''?'.recipe-card':path.endsWith('cook')?'progress':'main h1').first().waitFor();
   if(path==='categories') await page.locator('[data-food=salads] small').waitFor();
   await page.evaluate(()=>document.fonts.ready);
   for(const width of [320,360,375,390,391,430,600,601,768,900,1024,1280,1440,1920]){
     await page.setViewportSize({width,height:812});
     if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)) failures.push(path+' overflow '+width);
     if(path===''){
       const layout=await page.locator('.recipe-link').first().evaluate(link=>{
         const image=link.querySelector('.thumbnail').getBoundingClientRect();
         const content=link.querySelector('.recipe-card-content').getBoundingClientRect();
         return {horizontal:image.right<=content.left,fullWidth:link.clientWidth===link.closest('.recipe-grid').clientWidth};
       });
       assert.equal(layout.horizontal,width<=600,'Recipe orientation at '+width);
       if(width<=600) assert(layout.fullWidth,'Single recipe column at '+width);
     }
   }
   await page.setViewportSize({width:375,height:812});
   await page.evaluate(async()=>{await Promise.allSettled(document.getAnimations().filter(a=>a.playState==='running' && a.effect?.getTiming().iterations===1).map(a=>a.finished));});
   if(process.env.RECIPE_CAPTURES) await page.screenshot({path:process.env.RECIPE_CAPTURES+'/'+(path.replaceAll('/','-')||'home')+'.png'});
   const issues=(await new AxeBuilder({page}).analyze()).violations.filter(v=>['serious','critical'].includes(v.impact));
   for(const v of issues) failures.push([path,v.id,v.nodes[0].target,v.nodes[0].failureSummary]);
   if(path==='recipes/mock-tarator'){
     for(const [label,servings,grams] of [['½×',2,400],['2×',8,1600],['3×',12,2400],['1×',4,800]]){
       await page.locator('.presets').getByText(label,{exact:true}).click();
       await page.locator('.presets [aria-pressed=true]').filter({hasText:label}).waitFor();
       assert.equal(await page.locator('.servings input').inputValue(),String(servings));
       assert.equal(await page.locator('.ingredients-list strong').first().innerText(),grams+' г');
       assert.equal(await page.locator('.ingredients-list strong').nth(6).innerText(),'на вкус');
     }
   }
   if(path.endsWith('cook')){
     await page.getByLabel('Изпълнена стъпка').check();
     await page.getByText('Старт',{exact:true}).click();
     await page.getByText('Пауза',{exact:true}).click();
     assert.equal(await page.locator('main app-recipe-cover').count(),0);
     await page.getByRole('button',{name:'Промени'}).click();
     const minutes=page.getByLabel('Минути',{exact:true});
     const seconds=page.getByLabel('Секунди',{exact:true});
     await minutes.fill('0');
     await seconds.fill('60');
     await page.getByText('Задай',{exact:true}).click();
     await page.getByRole('alert').waitFor();
     await seconds.fill('2');
     await page.getByText('Задай',{exact:true}).click();
     await page.getByRole('timer').filter({hasText:/^00:02$/}).waitFor();
     await page.getByText('Старт',{exact:true}).click();
     await page.getByText('Времето изтече!').waitFor();
     await page.getByRole('button',{name:'Промени'}).click();
     await page.getByText('10 мин',{exact:true}).click();
     await page.getByRole('timer').filter({hasText:/^10:00$/}).waitFor();
     await page.getByText('Следваща →').click();
     await page.getByText(/Стъпка 2 от/).waitFor();
     await page.reload();
     await page.getByText(/Стъпка 2 от/).waitFor();
     await page.getByRole('timer').filter({hasText:'10:00'}).waitFor();
     await page.getByText('Изход',{exact:false}).first().click();
     await page.getByRole('tab',{name:'Стъпки'}).click();
     assert(await page.locator('.steps-list input').first().isChecked());
   }
   await page.emulateMedia({colorScheme:'dark',reducedMotion:'reduce'});
   await page.evaluate(async () => {
     await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
     await Promise.allSettled(document.getAnimations().filter(a=>a.effect?.getTiming().iterations===1).map(a=>a.finished));
   });
   const dark=(await new AxeBuilder({page}).analyze()).violations.filter(v=>['serious','critical'].includes(v.impact));
   for(const v of dark) failures.push([path,'dark',v.id,v.nodes[0].target,v.nodes[0].failureSummary]);
   await page.emulateMedia({colorScheme:'light',reducedMotion:'no-preference'});
   console.log(path||'home',issues.length+dark.length);
 }
 await page.goto(base);
 await page.locator('.shortcuts button').click();
 // Angular updates the URL before the filtered grid has rendered.
 async function checkDifficulty(level,count){
   await page.waitForURL(url=>url.searchParams.get('difficulty')===level);
   await page.getByRole('heading',{name:`Резултати (${count})`,exact:true}).waitFor();
   assert.deepEqual(await page.locator('.recipe-card .labels > span').allTextContents(),Array(count).fill(level));
 }
 await checkDifficulty('Лесна',4);
 await page.reload();
 await page.locator('.shortcuts button[aria-pressed=true]').waitFor();
 await page.locator('.shortcuts button').click();
 await page.waitForURL(base);
 await page.getByRole('heading',{name:/^Нови рецепти /}).waitFor();
 await page.getByRole('button',{name:'Филтри',exact:true}).click();
 await page.getByRole('combobox',{name:'Трудност'}).click();
 await page.getByRole('option',{name:'Трудна'}).click();
 await checkDifficulty('Трудна',2);
 await page.getByRole('button',{name:'Премахни филтъра за трудност'}).click();
 await page.waitForURL(base);
 await page.getByRole('heading',{name:/^Нови рецепти /}).waitFor();
 await page.getByRole('button',{name:'Филтри',exact:true}).click();
 const link=page.locator('.recipe-link').nth(5);
 await link.scrollIntoViewIfNeeded();
 const href=await link.getAttribute('href');
 await link.click();
 await page.locator('.recipe-hero').waitFor();
 await page.goBack();
 await page.waitForFunction(href=>document.activeElement?.getAttribute('href')===href,href);
 await page.setViewportSize({width:1280,height:850});
 await page.locator('.desktop-nav a[aria-current="page"]').waitFor();
 await page.locator('.app-toolbar .new-recipe').waitFor();
 await page.locator('.app-toolbar a[aria-label="Настройки"]').waitFor();
 await page.locator('.filters .search-field input').waitFor();
 await page.locator('mat-sidenav').waitFor({state:"detached"});
 await page.setViewportSize({width:1024,height:850});
 const iconPositions=()=>page.locator('.rail mat-icon').evaluateAll(icons=>icons.map(icon=>{
   const {x,y,width,height}=icon.getBoundingClientRect();
   return [x,y,width,height];
 }));
 await page.locator('.rail span').first().waitFor();
 await page.waitForFunction(()=>document.querySelector('mat-sidenav').getBoundingClientRect().left===0);
 const expandedIcons=await iconPositions();
 await page.locator('.menu-button').click();
 await page.locator('mat-sidenav.compact').waitFor();
 assert.deepEqual(await iconPositions(),expandedIcons);
 await page.locator('.menu-button').click();
 await page.locator('.rail span').first().waitFor();
 assert.deepEqual(await iconPositions(),expandedIcons);
 await page.locator('.menu-button').click();
 await page.locator('mat-sidenav.compact').waitFor();
 await page.reload();
 await page.locator('mat-sidenav.compact').waitFor();
 for(const colorScheme of ['light','dark']){
   await page.emulateMedia({colorScheme,reducedMotion:'reduce'});
   const rail=page.locator('.rail');
   await rail.locator('a[aria-current="page"]').waitFor();
   const offsets=await rail.evaluate(nav=>{
     const center=el=>{const box=el.getBoundingClientRect();return box.x+box.width/2;};
     const axis=center(document.querySelector('.menu-button'));
     return [...nav.querySelectorAll('a,mat-icon')].map(el=>Math.abs(center(el)-axis));
   });
   assert(Math.max(...offsets)<=1,'Rail alignment: '+offsets);
   if(process.env.RECIPE_CAPTURES) await page.screenshot({path:process.env.RECIPE_CAPTURES+'/rail-'+colorScheme+'.png',clip:{x:0,y:0,width:260,height:540}});
 }
 await page.setViewportSize({width:375,height:812});
 }
 if(engine==='chromium' || updatesOnly){
 await page.evaluate(async () => {
   await navigator.serviceWorker.register('sw.js');
   await navigator.serviceWorker.ready;
 });
 await page.reload();
 page.on('requestfailed',r=>console.log(r.url(),r.failure()));
 page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,200))});
 await page.locator('main').first().waitFor();
 await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
 // Firefox automation can stop navigation before the worker gets the request.
 if(engine==='firefox') unavailable=true;
 else await context.setOffline(true);
 await page.goto(base+'shopping');

 await page.locator('.product input').fill('Моркови');
 await page.locator('form button').click();
 await page.reload();
 await page.getByText('Моркови',{exact:true}).waitFor();
 unavailable=false;
 if(engine!=='firefox') await context.setOffline(false);
 const before=await page.evaluate(()=>localStorage.getItem('family-recipes.shopping-list.v1'));
 assert(before?.includes('Моркови'));
 const other=await newLocalPage();
 other.setDefaultTimeout(10000);
 await other.goto(base+'shopping');
 const product=other.locator('.product input');
 await product.fill('Лук');
 upgrade=true;
 await page.evaluate(async()=> (await navigator.serviceWorker.ready).update());
 const apply=page.getByRole('button',{name:'Обнови',exact:true});
 await page.getByText('По-късно',{exact:true}).click();
 await apply.waitFor({state:'detached'});
 await page.goto(base+'settings');
 await page.getByText('По-късно',{exact:true}).click();
 await page.getByText('Покажи обновяването',{exact:true}).click();
 await page.locator('main code').filter({hasText:/^[a-f0-9]{16}$/}).waitFor();
 await apply.click();
 await page.locator('aside [role=alert]').waitFor();
 assert.equal(await product.inputValue(),'Лук');
 await product.fill('');
 await Promise.all([page.waitForEvent('load'), other.waitForEvent('load'), apply.click()]);
 await page.locator('main code').waitFor();
 await other.getByText('Моркови',{exact:true}).waitFor();
 assert.equal(await other.evaluate(()=>localStorage.getItem('family-recipes.shopping-list.v1')),before);
 await other.close();
 // The legacy worker fetches uncached scripts from the network. Disable page
 // interception too before switching controllers so Chromium handles the entire
 // navigation and its subresources through the native service worker pipeline.
 await page.unrouteAll({behavior:"wait"});
 await page.waitForFunction(async()=> (await caches.keys()).some(name=>name.endsWith(':next')));
 upgrade=false;
 for(const rollback of [true,false]){
   previous=rollback;
   await page.evaluate(async () => {
     const registration=await navigator.serviceWorker.ready;
     await registration.update();
   });
   if(!rollback){
     await page.waitForFunction(async()=>!!(await navigator.serviceWorker.ready).waiting);
     assert.equal(await page.evaluate(()=>document.querySelector('.shopping-page')!==null),true);
     await page.goto(origin+'/outside-scope');
   }
   // Cache cleanup can finish before the new worker finishes activating.
   // During upgrade the current page is outside the registration scope.
   await page.waitForFunction(async ({scope,isOld})=>{
     const registration=await navigator.serviceWorker.getRegistration(scope);
     if(registration?.active?.state!=='activated' || registration.installing || registration.waiting) return false;
     const names=await caches.keys();
     return names.some(name=>name.startsWith('family-recipes:')&&name.endsWith(':v3')===isOld)
       && !names.some(name=>name.startsWith('family-recipes:')&&name.endsWith(':v3')!==isOld);
   },{scope:base,isOld:rollback},{timeout:30000});
   const phase=rollback?'rollback':'upgrade';
   console.log('Checking shopping after '+phase);
   const scripts=new Map();
   const recordScript=request=>{
     if(request.resourceType()==='script') scripts.set(request.url(),request.failure()?.errorText);
   };
   page.on('requestfailed',recordScript);
   try {
     await page.goto(base+'shopping',{waitUntil:'domcontentloaded',timeout:30000});
     await page.getByText('Моркови',{exact:true}).waitFor();
   } catch(error) {
     if(scripts.size) throw new Error(phase+' failed to load scripts: '+JSON.stringify([...scripts]),{cause:error});
     throw error;
   } finally {
     page.off('requestfailed',recordScript);
   }
   assert.equal(await page.evaluate(()=>localStorage.getItem('family-recipes.shopping-list.v1')),before);
 }
 console.log('Rollback to v3 and upgrade passed');
 }
 assert.deepEqual(failures,[]);
} finally {await browser.close(); await server.close();}
