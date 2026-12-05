'use strict';
// Synthetic local browser storage only. All network requests are intercepted.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd(),origin='https://lifeos-preview.local',key='lifeos-v4-stage21-atomic';
const serve=route=>{const req=route.request(),url=new URL(req.url()),file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));return url.origin===origin&&req.method()==='GET'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:'offline fixture'})};
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  for(const [theme,size] of [['dark',{width:320,height:480}],['light',{width:393,height:780}]]){
   const context=await browser.newContext({viewport:size,isMobile:true,hasTouch:true}),page=await context.newPage(),errors=[];
   try{
    page.on('pageerror',error=>errors.push(error.message));await page.route('**/*',serve);
    await page.addInitScript(()=>{const start=Date.now()-120000,end=start+60000;localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions:[{id:'synthetic-status',name:'Synthetic activity',status:'finished',startAt:start,endAt:end,segments:[{start,end}]}],events:[],schedule:[],todos:[]}))});
    await page.goto(origin+'/');await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace&&document.body.classList.contains('lo-ca-ready'));
    if(theme==='light')await page.evaluate(()=>document.querySelector('.lifeos-theme-toggle').click());
    await page.locator('#lifeosNavigation [data-view="schedule"]').click();await page.waitForSelector('#lifeosPlanOverview[data-ready="true"]');
    await page.locator('.pov-settings summary').click();await page.locator('[data-pov-settings]').click();await page.waitForFunction(()=>document.body.dataset.lifeosView==='settings');
    const status=page.locator('#lo14SettingsHub #loStorageHealth');await status.waitFor({state:'visible'});
    await page.waitForFunction(()=>document.querySelector('#loStorageHealth .lo-storage-health-state')?.textContent.includes('Saved on device'));
    assert.equal(await status.getAttribute('data-health'),'ok');assert.match(await status.innerText(),/cloud sync not verified/i);
    await page.evaluate(()=>{const indicator=document.getElementById('loStorageHealth');document.getElementById('trackActivePanel').after(indicator);window.dispatchEvent(new Event('lifeos-v14-settings-ready'))});
    assert(await status.isVisible(),'Delayed Settings initialization keeps the existing health indicator accessible');
    await status.scrollIntoViewIfNeeded();assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    if(process.env.STORAGE_HEALTH_CAPTURE_DIR){fs.mkdirSync(process.env.STORAGE_HEALTH_CAPTURE_DIR,{recursive:true});await page.screenshot({path:path.join(process.env.STORAGE_HEALTH_CAPTURE_DIR,'settings-storage-health-'+theme+'.png')})}
    const raw=await page.evaluate(key=>{const workspace={version:1,...window.lifeosReadOnlyWorkspace()},entry={id:'synthetic-journal',createdAt:Date.now(),snapshot:workspace},encoded=window.LifeOSCompactRecovery.pack(workspace,[entry],{revision:null,dirty:true});localStorage.setItem(key,JSON.stringify(encoded));return localStorage.getItem(key)},key);
    await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
    try{await page.waitForFunction(()=>document.querySelector('#loStorageHealth .lo-storage-health-state')?.textContent.includes('1 change not confirmed'),null,{timeout:5000})}
    catch(error){console.error('Synthetic compact health:',JSON.stringify(await page.evaluate(key=>({view:document.body.dataset.lifeosView,health:document.querySelector('#loStorageHealth')?.dataset.health,text:document.querySelector('#loStorageHealth .lo-storage-health-state')?.textContent,format:JSON.parse(localStorage.getItem(key))?.format,unpack:typeof window.LifeOSCompactRecovery?.unpack,decoded:(()=>{try{const r=window.LifeOSCompactRecovery.unpack(JSON.parse(localStorage.getItem(key)));return {version:r.workspace?.version,sessions:Array.isArray(r.workspace?.sessions),journal:Array.isArray(r.journal),meta:typeof r.meta}}catch(e){return {error:String(e.message)}}})()}),key)));throw error}

    assert.equal(await status.getAttribute('data-health'),'ok','Valid compact checkpoints remain readable');assert.equal(await page.evaluate(key=>localStorage.getItem(key),key),raw,'Inspection never rewrites the checkpoint');
    await page.evaluate(key=>{localStorage.setItem(key,'{synthetic-unreadable');window.dispatchEvent(new Event('focus'))},key);
    await page.waitForFunction(()=>document.querySelector('#loStorageHealth')?.dataset.health==='warning');assert.match(await status.innerText(),/do not clear browser data/i);
    assert.equal(await page.evaluate(key=>localStorage.getItem(key),key),'{synthetic-unreadable','Unreadable data is preserved for recovery');
    await page.evaluate(key=>{localStorage.removeItem(key);localStorage.setItem('lifeos-live-v1','{synthetic-unreadable-legacy');window.dispatchEvent(new Event('focus'))},key);
    await page.waitForFunction(()=>document.querySelector('#loStorageHealth')?.dataset.health==='warning');
    assert.equal(await page.evaluate(()=>localStorage.getItem('lifeos-live-v1')),'{synthetic-unreadable-legacy','Unreadable legacy data is preserved for recovery');
    assert.deepEqual(errors,[]);
   }finally{await context.close()}
  }
  console.log('PASS: Settings storage health is visible and safely reports normal, compact and unreadable synthetic checkpoints');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
