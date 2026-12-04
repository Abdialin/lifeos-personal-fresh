'use strict';
// Offline synthetic fixture: inspect the retained Track tools through Settings.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd(),origin='https://lifeos-today-aplus-preview.onrender.com';
const serve=route=>{const req=route.request(),u=new URL(req.url()),file=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));return u.origin===origin&&req.method()==='GET'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:'offline synthetic fixture'})};
const now=new Date('2026-11-26T16:00:00+01:00');
const fixture={version:1,sessions:[{id:'running',name:'Synthetic timer',status:'running',startAt:Date.parse('2026-11-26T15:00:00+01:00'),endAt:null,segments:[{start:Date.parse('2026-11-26T15:00:00+01:00'),end:null}]}],events:[],schedule:[],todos:[{id:'keep',name:'Synthetic task',done:false}]};
(async()=>{const browser=await chromium.launch({headless:true});try{
 for(const theme of ['dark','light'])for(const size of [{width:393,height:780},{width:320,height:480}]){
  const context=await browser.newContext({viewport:size,isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'}),page=await context.newPage(),errors=[];
  try{
   page.on('pageerror',e=>errors.push(e.message));await page.route('**/*',serve);await page.clock.install({time:now});await page.clock.setFixedTime(now);
   await page.addInitScript(data=>{if(!localStorage.getItem('track-tools-fixture')){localStorage.setItem('track-tools-fixture','1');localStorage.setItem('lifeos-live-v1',JSON.stringify(data))}},fixture);
   await page.goto(origin+'/');await page.waitForFunction(()=>document.body?.classList.contains('lo-ca-ready')&&window.lifeosReadOnlyWorkspace&&document.getElementById('lo14SettingsHub'));
   if(theme==='light')await page.evaluate(()=>document.querySelector('.lifeos-theme-toggle').click());
   const before=await page.evaluate(()=>window.lifeosReadOnlyWorkspace());
   await page.locator('#lifeosNavigation [data-view="life"]').click();await page.locator('#mlv1-hub [data-ml-open="settings"]').click();await page.locator('#mlv1-settings [data-ml-settings-target="advanced"]').click();await page.waitForFunction(()=>document.body.dataset.lifeosView==='settings');
   console.log('TOOL-LOCATION',JSON.stringify(await page.evaluate(()=>['sessionToolsPanel','connectedDatabasePanel','cloudSyncPanel'].map(id=>{const el=document.getElementById(id);return{id,parent:el?.parentElement?.id,hidden:el?.hidden,area:el?.dataset.lifeosArea,settings:!!document.getElementById('lo14SettingsHub')?.contains(el)}}))));
   for(const id of ['sessionToolsPanel','connectedDatabasePanel','cloudSyncPanel']){
    const panel=page.locator('#'+id),toggle=panel.locator('.lo-advanced-toggle');
    if(!await panel.isVisible())console.log('HIDDEN-PANEL',id,JSON.stringify(await panel.evaluate(n=>{let a=n,out=[];while(a&&out.length<9){let c=getComputedStyle(a);out.push({id:a.id,tag:a.tagName,hidden:a.hidden,cls:a.className,display:c.display,visibility:c.visibility,aria:a.getAttribute('aria-hidden')});a=a.parentElement}return out})));
    assert(await panel.isVisible(),id+' should be accessible from advanced Settings');assert(await toggle.isVisible(),id+' should have its disclosure');
    const initial=await toggle.getAttribute('aria-expanded');assert.equal(initial,'false',id+' should start collapsed');
    await toggle.scrollIntoViewIfNeeded();const geometry=await toggle.evaluate(n=>{const r=n.getBoundingClientRect(),nav=document.getElementById('lifeosNavigation').getBoundingClientRect(),hit=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2);return{width:r.width,height:r.height,top:r.top,bottom:r.bottom,nav:nav.top,hit:hit===n||n.contains(hit)}});
    assert(geometry.width>=44&&geometry.height>=44&&geometry.top>=0&&geometry.bottom<=geometry.nav+1&&geometry.hit,'Disclosure must be reachable: '+JSON.stringify({id,theme,size,geometry}));
    await toggle.click();assert.equal(await toggle.getAttribute('aria-expanded'),'true',id+' opens');await toggle.click();assert.equal(await toggle.getAttribute('aria-expanded'),'false',id+' closes');
   }
   assert.deepEqual(await page.evaluate(()=>window.lifeosReadOnlyWorkspace()),before,'Opening tools must not modify records');assert.deepEqual(errors,[]);
   console.log('PASS: current Track secondary tools ('+theme+', '+size.width+'x'+size.height+')');
  }finally{await context.close()}
 }
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
