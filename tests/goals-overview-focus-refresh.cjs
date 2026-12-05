'use strict';
// Synthetic, intercepted Goals data. Temporary model changes are not persisted.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd(),origin='https://lifeos-today-aplus-preview.onrender.com';
const serve=route=>{const r=route.request(),u=new URL(r.url()),f=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));return u.origin===origin&&r.method()==='GET'&&f.startsWith(root+path.sep)&&fs.existsSync(f)&&fs.statSync(f).isFile()?route.fulfill({path:f}):route.fulfill({status:404,body:'offline focus fixture'})};
(async()=>{const browser=await chromium.launch({headless:true});try{
 for(const theme of ['dark','light'])for(const width of [320,768]){
  const context=await browser.newContext({viewport:{width,height:650},isMobile:width<500,hasTouch:width<500,timezoneId:'Europe/Stockholm'}),page=await context.newPage(),errors=[];
  try{page.on('pageerror',e=>errors.push(e.message));await page.route('**/*',serve);const now=new Date('2026-11-26T16:00:00+01:00');await page.clock.install({time:now});await page.clock.setFixedTime(now);await page.goto(origin+'/');await page.waitForFunction(()=>document.body.classList.contains('lo-ca-ready'));if(theme==='light')await page.locator('#todayAPlus .ap-header button').first().click();await page.locator('#lifeosNavigation [data-view="goals"]').click();await page.locator('#gv161-app').waitFor({state:'visible'});await page.evaluate(()=>new Promise(resolve=>setTimeout(resolve,200)));
   const before=await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),button=page.locator('#gv161-overview [data-v161-tab="improve"]');await button.focus();assert(await button.evaluate(n=>document.activeElement===n));
   await page.evaluate(()=>{const read=window.lifeosReadOnlyWorkspace;window.syntheticOriginalRead=read;window.lifeosReadOnlyWorkspace=()=>{const w=read();return {...w,goals:[...(w.goals||[]),{id:'synthetic-refresh-goal',name:'Synthetic refresh goal',category:'sessions',match:'Study',unit:'hours',target:5}]}};window.dispatchEvent(new Event('lifeos-v77-tracking-changed'))});
   await page.waitForFunction(()=>document.querySelector('#gv161-overview')?.textContent.includes('Synthetic refresh goal'));assert(await button.evaluate(n=>document.activeElement===n),'A changed Goals overview must preserve focus on the same unchanged action');
   await page.evaluate(()=>{window.lifeosReadOnlyWorkspace=window.syntheticOriginalRead;delete window.syntheticOriginalRead;window.dispatchEvent(new Event('lifeos-v77-tracking-changed'))});await page.waitForFunction(()=>!document.querySelector('#gv161-overview')?.textContent.includes('Synthetic refresh goal'));
   assert(await button.evaluate(n=>document.activeElement===n),'Restoring the original overview must retain focus');assert.equal(await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),before);assert.deepEqual(errors,[]);
  }finally{await context.close()}
 }
 console.log('PASS: Goals Overview preserves focus on unchanged controls across data refreshes');
}finally{await browser.close()}})().catch(error=>{console.error(error);process.exitCode=1});
