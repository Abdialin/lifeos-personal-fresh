'use strict';
// Synthetic browser-only current-interface equivalent of the historical export diagnostic.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd(),origin='https://lifeos-preview.local',secret='synthetic-token-never-export';
const serve=route=>{const r=route.request(),u=new URL(r.url()),f=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));return u.origin===origin&&r.method()==='GET'&&f.startsWith(root+path.sep)&&fs.existsSync(f)&&fs.statSync(f).isFile()?route.fulfill({path:f}):route.abort()};
(async()=>{const browser=await chromium.launch({headless:true}),context=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true,acceptDownloads:true}),page=await context.newPage(),errors=[];try{
 page.on('pageerror',error=>errors.push(error.message));await page.route('**/*',serve);await page.goto(origin+'/');await page.waitForFunction(()=>document.body.classList.contains('lo-ca-ready'));
 await page.locator('#lifeosNavigation [data-view="tracking"]').click();await page.locator('#caLive [data-ca-sheet="start"]').first().click();await page.locator('#caCustomName').fill('Synthetic export activity');await page.locator('#loCADialog [data-ca-custom-start]').click();
 await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace().sessions.some(x=>x.name==='Synthetic export activity'&&x.status==='running'));
 const row=await page.evaluate(()=>window.lifeosReadOnlyWorkspace().sessions.find(x=>x.name==='Synthetic export activity'&&x.status==='running'));const finish=page.locator('#caLive [data-ca-act="finish"][data-ca-id="'+row.id+'"]');await finish.click();await finish.click();
 await page.waitForFunction(id=>window.lifeosReadOnlyWorkspace().sessions.some(x=>x.id===id&&x.status==='finished'),row.id);if(await page.locator('#activityDetailsModal').isVisible())await page.locator('#loDetailSkip').click();
 const checkpoint=await page.evaluate(()=>JSON.parse(localStorage.getItem('lifeos-v4-stage21-atomic')));assert(checkpoint.journal.length>0);
 await page.locator('#lifeosNavigation [data-view="life"]').click();await page.locator('#mlv1-hub [data-ml-open="settings"]').click();await page.locator('#mlv1-settings [data-ml-settings-target="advanced"]').click();await page.waitForFunction(()=>document.body.dataset.lifeosView==='settings');
 const cloud=page.locator('#cloudSyncPanel');if(await cloud.locator('.lo-advanced-toggle').getAttribute('aria-expanded')==='false')await cloud.locator('.lo-advanced-toggle').click();const recovery=page.locator('#recoveryTools');if(!(await recovery.evaluate(node=>node.open)))await recovery.locator('summary').first().click();
 await page.evaluate(value=>{sessionStorage.setItem('lifeos-private-sync-token-tab-v1',value);document.getElementById('syncToken').value=value},secret);
 const download=page.waitForEvent('download');await page.locator('#lifeosV150Backup').click();const file=await download,bundle=JSON.parse(fs.readFileSync(await file.path(),'utf8'));
 assert.equal(bundle.format,'lifeos-recovery-v1');assert.deepEqual(bundle.atomicCheckpoint,checkpoint);assert(bundle.workspace.sessions.some(x=>x.id===row.id&&x.status==='finished'));assert(!JSON.stringify(bundle).includes(secret),'Recovery bundle must exclude the sync token');
 assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('lifeos-v4-stage21-atomic'))),checkpoint,'Export must not change the checkpoint');await page.reload();await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace);assert((await page.evaluate(()=>window.lifeosReadOnlyWorkspace())).sessions.some(x=>x.id===row.id));assert.deepEqual(errors,[]);
 console.log('PASS: current recovery export includes the exact synthetic checkpoint, excludes the token and preserves records');
 }finally{await context.close();await browser.close()}})().catch(error=>{console.error(error);process.exitCode=1});
