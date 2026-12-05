'use strict';
// Browser viewport simulation only; this does not verify a native keyboard.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd(),origin='https://lifeos-today-aplus-preview.onrender.com';
const serve=route=>{const r=route.request(),u=new URL(r.url()),f=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));return u.origin===origin&&r.method()==='GET'&&f.startsWith(root+path.sep)&&fs.existsSync(f)&&fs.statSync(f).isFile()?route.fulfill({path:f}):route.fulfill({status:404,body:'offline viewport fixture'})};
(async()=>{const browser=await chromium.launch({headless:true}),context=await browser.newContext({viewport:{width:320,height:480},isMobile:true,hasTouch:true}),page=await context.newPage(),errors=[];try{
 page.on('pageerror',e=>errors.push(e.message));await page.route('**/*',serve);await page.goto(origin+'/');await page.waitForFunction(()=>document.body.classList.contains('lo-ca-ready'));const before=await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace()));await page.locator('#lifeosNavigation [data-view="schedule"]').click();await page.waitForSelector('#lifeosPlanOverview[data-ready="true"]');await page.locator('[data-pov-search-toggle]').click();const field=page.locator('#povSearch');await field.focus();assert(await field.evaluate(n=>document.activeElement===n));
 // The native system keyboard is not emulated: shrink the browser viewport and
 // hide the navigation to exercise the visual-viewport fallback independently.
 await page.evaluate(()=>document.getElementById('lifeosNavigation').style.display='none');await page.setViewportSize({width:320,height:180});
 const wasObscured=await page.evaluate(()=>{window.scrollTo({top:0,behavior:'instant'});const field=document.getElementById('povSearch'),hidden=field.getBoundingClientRect().bottom>innerHeight;window.visualViewport.dispatchEvent(new Event('resize'));return hidden});assert(wasObscured,'The synthetic viewport must initially obscure the focused input');
 await page.waitForFunction(()=>{const n=document.getElementById('povSearch'),r=n.getBoundingClientRect();return document.activeElement===n&&r.top>=0&&r.bottom<=innerHeight},null,{timeout:5000});
 assert.equal(await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),before);assert.deepEqual(errors,[]);console.log('PASS: focused Plan search remains visible when the browser viewport shrinks with navigation hidden');
}finally{await context.close();await browser.close()}})().catch(error=>{console.error(error);process.exitCode=1});
