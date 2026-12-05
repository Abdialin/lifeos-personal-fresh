'use strict';
// Synthetic browser only; network is intercepted and no real token is used.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),crypto=require('node:crypto'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd(),origin='https://lifeos-preview.local',token='synthetic-'+crypto.randomBytes(24).toString('hex');
(async()=>{
 const browser=await chromium.launch({headless:true});
 const context=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true});
 const page=await context.newPage(),errors=[];let calls=0;
 page.on('pageerror',error=>errors.push(error.message));
 await page.route('**/*',route=>{
  const request=route.request(),url=new URL(request.url());
  if(url.origin===origin&&url.pathname==='/api/state'){
   calls++;
   if(request.headers()['x-lifeos-token']!==token)return route.fulfill({status:401,contentType:'application/json',body:JSON.stringify({error:'Invalid test token'})});
   return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({revision:0,data:null})});
  }
  const file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));
  if(url.origin===origin&&request.method()==='GET'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile())return route.fulfill({path:file});
  return route.fulfill({status:404,body:'offline synthetic fixture'});
 });
 await page.addInitScript(()=>{
  if(localStorage.getItem('lifeos-live-v1'))return;
  const start=Date.now()-120000,end=start+60000;
  localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions:[{id:'synthetic-token-check',name:'Synthetic activity',status:'finished',startAt:start,endAt:end,segments:[{start,end}]}],events:[],schedule:[],todos:[]}));
 });
 async function settings(){
  await page.locator('#lifeosNavigation [data-view="schedule"]').click();await page.waitForSelector('#lifeosPlanOverview[data-ready="true"]');
  const menu=page.locator('.pov-settings');if(!(await menu.evaluate(node=>node.open)))await menu.locator('summary').click();
  await page.locator('[data-pov-settings]').click();await page.waitForFunction(()=>document.body.dataset.lifeosView==='settings');
  const cloud=page.locator('#cloudSyncPanel');if(await cloud.locator('.lo-advanced-toggle').getAttribute('aria-expanded')==='false')await cloud.locator('.lo-advanced-toggle').click();
 }
 try{
  await page.goto(origin+'/');await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace&&document.body.classList.contains('lo-ca-ready'));
  const original=await page.evaluate(()=>window.lifeosReadOnlyWorkspace());await settings();
  await page.locator('#syncToken').fill('incorrect-synthetic-token');await page.locator('#rememberSyncTab').check();await page.locator('#connectSync').click();
  await page.waitForFunction(()=>document.querySelector('#syncStatus')?.textContent.includes('Could not connect'));
  assert.equal(await page.evaluate(()=>sessionStorage.getItem('lifeos-private-sync-token-tab-v1')),null,'Failed authentication cannot persist a token');
  await page.locator('#syncToken').fill(token);await page.locator('#connectSync').click();
  await page.waitForFunction(()=>document.querySelector('#syncStatus')?.textContent.includes('Connected'));
  assert.equal(await page.evaluate(()=>sessionStorage.getItem('lifeos-private-sync-token-tab-v1')),token);
  assert(!(await page.evaluate(()=>JSON.stringify(Object.values(localStorage)))).includes(token),'Sync token cannot enter persistent localStorage');
  await page.reload();await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace&&document.body.classList.contains('lo-ca-ready'));await settings();
  assert.equal(await page.locator('#syncToken').inputValue(),token);assert(await page.locator('#rememberSyncTab').isChecked());
  await page.locator('#syncToken').fill(token+'-changed');assert.equal(await page.evaluate(()=>sessionStorage.getItem('lifeos-private-sync-token-tab-v1')),null,'Editing invalidates the remembered token');
  await page.locator('#syncToken').fill(token);await page.locator('#connectSync').click();
  await page.waitForFunction(()=>!!sessionStorage.getItem('lifeos-private-sync-token-tab-v1'));
  await page.locator('#rememberSyncTab').uncheck();assert.equal(await page.evaluate(()=>sessionStorage.getItem('lifeos-private-sync-token-tab-v1')),null);
  await page.reload();await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace&&document.body.classList.contains('lo-ca-ready'));await settings();
  assert.equal(await page.locator('#syncToken').inputValue(),'');assert.deepEqual(await page.evaluate(()=>window.lifeosReadOnlyWorkspace()),original);
  assert(calls>=2);assert.deepEqual(errors,[]);
  console.log('PASS: opt-in tab-only sync token survives reload, clears on request, and leaves records unchanged');
 }finally{await context.close();await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
