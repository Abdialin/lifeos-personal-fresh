'use strict';
// Isolated synthetic service only. Block all state mutations to the hosted server.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const origin='https://lifeos-synthetic-testing-preview.onrender.com';
const creds=JSON.parse(fs.readFileSync(process.env.LIFEOS_SYNTHETIC_CREDENTIALS_FILE || (()=>{throw new Error('Set LIFEOS_SYNTHETIC_CREDENTIALS_FILE to the separate demo credentials file')})(),'utf8'));
const evidence=process.env.LIFEOS_SYNTHETIC_EVIDENCE_DIR || path.join(require('node:os').tmpdir(),'lifeos-hosted-review-evidence');fs.mkdirSync(evidence,{recursive:true});
(async()=>{
 const browser=await chromium.launch({headless:true,proxy:process.env.HTTPS_PROXY?{server:process.env.HTTPS_PROXY}:undefined});
 const context=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm',ignoreHTTPSErrors:true}),page=await context.newPage(),errors=[];
 try{
  page.on('pageerror',error=>errors.push(error.message));
  await context.route('**/*',route=>{const req=route.request(),url=new URL(req.url());if(url.origin!==origin)return route.abort();if(url.pathname.startsWith('/api/')&&req.method()!=='GET')return route.abort();return route.continue()});
  assert.equal((await context.request.get(origin+'/healthz')).status(),200);
  await page.goto(origin+'/login',{waitUntil:'domcontentloaded',timeout:90000});assert((await page.locator('body').innerText()).includes('Do not enter your personal LifeOS credentials'));
  await page.locator('#username').fill(creds.username);await page.locator('#password').fill(creds.password);await page.getByRole('button',{name:'Sign in securely'}).click();
  await page.waitForFunction(()=>document.body?.classList.contains('lo-ca-ready')&&window.lifeosSetDayReviewed,null,{timeout:45000});
  assert(await page.locator('#lifeos-synthetic-banner').isVisible());assert(await page.locator('input[type="file"]').evaluateAll(items=>items.length>0&&items.every(item=>item.disabled)));
  const before=await page.evaluate(()=>window.lifeosReadOnlyWorkspace());assert(before.sessions.length>=5&&before.sessions.every(s=>s.source==='development-seed'));
  const day=await page.evaluate(()=>new Date().toLocaleDateString('sv-SE'));
  await page.locator('#apTab3').click();const button=page.locator('#apPage3 [data-ap-review-marker]');assert.equal(await button.innerText(),'Mark day reviewed');await button.click();
  await page.waitForFunction(day=>window.lifeosDayReviewState(day)?.reviewed===true,day);let saved=await page.evaluate(()=>window.lifeosReadOnlyWorkspace());assert.deepEqual(saved.sessions,before.sessions);assert.deepEqual(saved.events,before.events);assert.equal(saved.dailyReviewEventsV1.length,1);
  for(const theme of ['dark','light']){if(theme==='light')await page.evaluate(()=>document.querySelector('.lifeos-theme-toggle').click());await button.scrollIntoViewIfNeeded();await page.screenshot({path:path.join(evidence,'review-marker-'+theme+'.png')})}
  await page.reload();await page.waitForFunction(day=>window.lifeosDayReviewState?.(day)?.reviewed===true,day,{timeout:45000});await page.locator('#apTab3').click();assert.equal(await button.innerText(),'Undo reviewed status');await button.click();await page.waitForFunction(day=>window.lifeosDayReviewState(day)?.reviewed===false,day);saved=await page.evaluate(()=>window.lifeosReadOnlyWorkspace());assert.equal(saved.dailyReviewEventsV1.length,2);assert.deepEqual(saved.sessions,before.sessions);assert.deepEqual(saved.events,before.events);
  assert.deepEqual(errors,[]);console.log('PASS: hosted health, synthetic login and seed, blocked server writes, review mark/undo/reload, unchanged sessions, disabled imports and dark/light captures');
 }finally{await context.close();await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
