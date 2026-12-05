'use strict';
// Synthetic offline data only: delayed report mounting must not lose the
// requested destination or override a subsequent navigation choice.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd(),origin='https://lifeos-today-aplus-preview.onrender.com';
const serve=route=>{const req=route.request(),u=new URL(req.url()),file=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));return u.origin===origin&&req.method()==='GET'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:'offline synthetic fixture'})};
(async()=>{const browser=await chromium.launch({headless:true});try{for(const leave of [false,true]){const context=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.route('**/*',serve);try{
 await page.goto(origin+'/');await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace&&document.body.classList.contains('lo-ca-ready')&&document.querySelector('#ilv1-app'));const before=await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace()));await page.locator('#lifeosNavigation [data-view="analytics"]').click();
 await page.evaluate(()=>{window.__lookup=document.getElementById;window.__blockReports=true;document.getElementById=function(id){if(id==='lo184-detail-toggle'&&window.__blockReports)return null;return window.__lookup.call(this,id)}});
 await page.locator('#ilv1-app summary[aria-label="Insights settings and tools"]').click();await page.locator('#ilv1-app [data-ilv-reports]').click();assert.equal(await page.evaluate(()=>document.body.dataset.ilv1Pane),'legacy');
 if(leave)await page.locator('#lifeosNavigation [data-view="dashboard"]').click();
 await page.evaluate(()=>{window.__blockReports=false;document.getElementById=window.__lookup;delete window.__lookup;delete window.__blockReports});
 if(leave){await page.waitForTimeout(500);assert.equal(await page.evaluate(()=>document.body.dataset.lifeosView),'dashboard');assert.notEqual(await page.evaluate(()=>document.body.dataset.lo184Advanced),'yes','A late report mount cannot override later navigation')}
 else{await page.waitForFunction(()=>document.body.dataset.lo184Advanced==='yes',null,{timeout:5000});await page.locator('#lo257-insights').waitFor({state:'visible'})}
 assert.equal(await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),before);assert.deepEqual(errors,[]);
 }finally{await context.close()}}console.log('PASS: delayed Insights report handoff opens when ready and respects later navigation')}finally{await browser.close()}})().catch(error=>{console.error(error);process.exitCode=1});
