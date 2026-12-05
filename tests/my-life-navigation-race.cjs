'use strict';
// All requests and records are isolated; exercise queued tab choices while
// the browser is busy, without changing the workspace.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd(),origin='https://lifeos-today-aplus-preview.onrender.com';
const serve=route=>{const req=route.request(),url=new URL(req.url()),file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));return url.origin===origin&&req.method()==='GET'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:'offline synthetic navigation fixture'})};
(async()=>{const browser=await chromium.launch({headless:true}),context=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'}),page=await context.newPage(),errors=[];try{
 page.on('pageerror',e=>errors.push(e.message));await page.route('**/*',serve);await page.clock.install({time:new Date('2026-11-26T16:00:00+01:00')});await page.clock.setFixedTime(new Date('2026-11-26T16:00:00+01:00'));await page.addInitScript(()=>localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions:[],events:[],schedule:[],todos:[],goals:[],workouts:[],meals:[],personalLogs:[],habitDefinitions:[],habitChecks:[]})));
 await page.goto(origin+'/');await page.waitForFunction(()=>document.body.classList.contains('lo-ca-ready')&&window.LifeOSLifeNavigationV76);await page.locator('#lifeosNavigation [data-view="life"]').click();await page.waitForFunction(()=>document.body.dataset.lifeosView==='life'&&document.getElementById('lo182-life-hub')&&document.querySelector('#loLifeSectionTabs [data-lo-life-section="friends"]'));await page.locator('#mlv1-hub [data-ml-open="overview"]').click();await page.locator('#mlv1-overview [data-ml-detail]').click();await page.waitForTimeout(250);const before=await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace()));
 for(const theme of ['dark','light']){if(theme==='light')await page.evaluate(()=>document.querySelector('.lifeos-theme-toggle').click());for(const target of ['routines','fitness','nutrition','friends']){
  await page.locator('#loLifeSectionTabs [data-lo-life-section="overview"]').click();await page.waitForFunction(()=>document.body.dataset.loLifeSection==='overview');await page.waitForTimeout(30);
  const trace=await page.evaluate(target=>new Promise(resolve=>{
   const body=document.body,hub=document.getElementById('lo182-life-hub'),states=[],observer=new MutationObserver(()=>states.push({section:body.dataset.loLifeSection,hub:getComputedStyle(hub).display}));observer.observe(body,{attributes:true,attributeFilter:['data-lo-life-section']});
   document.querySelector('#loLifeSectionTabs [data-lo-life-section="overview"]').click();document.querySelector('#loLifeSectionTabs [data-lo-life-section="'+target+'"]').click();
   setTimeout(()=>{observer.disconnect();resolve({states,section:body.dataset.loLifeSection,hub:getComputedStyle(hub).display})},120);
  }),target);
  assert.equal(trace.section,target,'The last selected subsection must remain active: '+JSON.stringify({theme,target,trace}));assert.equal(trace.hub,'none','Overview must stay hidden: '+JSON.stringify({theme,target,trace}));assert(!trace.states.some(state=>state.section==='overview'||state.hub!=='none'),'An earlier queued selection must not reactivate Overview: '+JSON.stringify({theme,target,trace}));
 }
 const direct=await page.evaluate(()=>new Promise(resolve=>{
  const body=document.body,states=[],observer=new MutationObserver(()=>states.push(body.dataset.loLifeSection));observer.observe(body,{attributes:true,attributeFilter:['data-lo-life-section']});
  document.querySelector('#loLifeSectionTabs [data-lo-life-section="overview"]').click();document.querySelector('#loLifeSectionTabs [data-lo-life-section="routines"]').click();window.LifeOSLifeNavigationV76.choose('nutrition');
  setTimeout(()=>{observer.disconnect();resolve({states,section:body.dataset.loLifeSection})},120);
 }));
 assert.equal(direct.section,'nutrition','A newer explicit navigation request must not be replaced by queued tab clicks: '+JSON.stringify({theme,direct}));assert(direct.states.every(section=>section==='nutrition'),'Queued tab clicks cannot temporarily undo an explicit request: '+JSON.stringify({theme,direct}));
 }
 assert.equal(await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),before);assert.deepEqual(errors,[]);console.log('PASS: queued My Life selections keep the latest subsection and preserve records');
 }finally{await context.close();await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
