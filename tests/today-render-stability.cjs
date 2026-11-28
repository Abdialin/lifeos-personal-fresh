'use strict';
// Fixed-clock, network-intercepted synthetic workspace; checks redraw identity.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd(),origin='https://lifeos-today-aplus-preview.onrender.com';
(async()=>{
 const browser=await chromium.launch({headless:true}),context=await browser.newContext({viewport:{width:360,height:650},isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'}),page=await context.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',route=>{const req=route.request(),u=new URL(req.url()),f=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));return u.origin===origin&&req.method()==='GET'&&f.startsWith(root+path.sep)&&fs.existsSync(f)&&fs.statSync(f).isFile()?route.fulfill({path:f}):route.fulfill({status:404,body:'offline redraw fixture'})});
 const now=new Date('2026-11-26T16:00:00+01:00');await page.clock.install({time:now});await page.clock.setFixedTime(now);
 await page.addInitScript(()=>{const start=Date.parse('2026-11-26T15:00:00+01:00');localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions:[{id:'active',name:'Research',status:'running',createdAt:start,startAt:start,endAt:null,segments:[{start,end:null}],precision:'measured'}],events:[],schedule:[],todos:[]}))});
 try{
  await page.goto(origin+'/');await page.waitForFunction(()=>document.body.classList.contains('lo-ca-ready')&&window.lifeosTodayAPlusSnapshot);await page.waitForTimeout(400);
  const original=await page.locator('#apPage0 [data-ap-live-action="pause"]').elementHandle();
  const before=await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace()));
  await page.locator('#lifeosNavigation [data-view="tracking"]').click();await page.waitForFunction(()=>document.body.dataset.lifeosView==='tracking');
  await page.locator('#lifeosNavigation [data-view="dashboard"]').click();await page.waitForFunction(()=>document.body.dataset.lifeosView==='dashboard');await page.waitForTimeout(250);
  assert.equal(await original.evaluate(node=>node.isConnected&&node===document.querySelector('#apPage0 [data-ap-live-action="pause"]')),true,'Read-only return to Today must not replace an unchanged activity control');
  assert.equal(await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),before,'Read-only navigation must not change records');
  await page.locator('#apPage0 [data-ap-live-action="pause"]').focus();
  await page.clock.setFixedTime(new Date('2026-11-26T16:01:00+01:00'));
  await page.waitForFunction(()=>document.getElementById('apClock')?.textContent.includes('16:01'));
  await page.waitForFunction(old=>!old.isConnected,original);
  assert.equal(await page.evaluate(()=>document.activeElement?.dataset.apLiveAction),'pause','A necessary clock redraw must preserve focus on the matching control');
  await page.locator('#lifeosNavigation [data-view="tracking"]').click();await page.waitForFunction(()=>document.body.dataset.lifeosView==='tracking');
  assert.equal(await page.evaluate(()=>window.lifeosTodayAPlusAction('pause','active')),true);
  await page.locator('#lifeosNavigation [data-view="dashboard"]').click();await page.waitForFunction(()=>document.body.dataset.lifeosView==='dashboard');
  await page.waitForFunction(()=>document.querySelector('#apPage0 [data-ap-live-action="resume"]')?.getAttribute('aria-label')?.startsWith('Resume '));
  assert.equal(await original.evaluate(node=>node.isConnected),false,'A changed session must replace stale controls');
  assert.equal(await page.evaluate(()=>window.lifeosReadOnlyWorkspace().sessions.find(x=>x.id==='active').status),'paused');
  assert.deepEqual(errors,[]);console.log('PASS: Today preserves unchanged controls and refreshes changed activity state');
 }finally{await context.close();await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
