'use strict';
// Dedicated synthetic service / explicit disposable loopback only; do not inject a fixture.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const hosted='https://lifeos-synthetic-testing-preview.onrender.com',origin=process.env.LIFEOS_SYNTHETIC_TEST_ORIGIN||hosted,url=new URL(origin);
if(origin!==hosted&&!(url.protocol==='http:'&&url.hostname==='127.0.0.1'&&url.port&&url.pathname==='/'&&!url.search&&!url.hash))throw Error('Only the synthetic service or an explicit loopback rehearsal is allowed');
if(!process.env.LIFEOS_SYNTHETIC_CREDENTIALS_FILE||!process.env.LIFEOS_SYNTHETIC_EVIDENCE_DIR)throw Error('Set synthetic credentials and a new evidence directory');
const credentials=JSON.parse(fs.readFileSync(process.env.LIFEOS_SYNTHETIC_CREDENTIALS_FILE,'utf8')),output=process.env.LIFEOS_SYNTHETIC_EVIDENCE_DIR;
fs.mkdirSync(output,{recursive:true});const digest=b=>crypto.createHash('sha256').update(b).digest('hex'),date='2026-11-26';
(async()=>{const browser=await chromium.launch({headless:true,proxy:origin===hosted&&process.env.HTTPS_PROXY?{server:process.env.HTTPS_PROXY}:undefined});try{
 for(const theme of ['dark','light'])for(const size of [{width:393,height:780},{width:320,height:480}]){
  const context=await browser.newContext({viewport:size,isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm',ignoreHTTPSErrors:origin===hosted}),page=await context.newPage(),errors=[];
  try{
   page.setDefaultTimeout(15000);page.on('pageerror',e=>errors.push(e.message));await context.route('**/*',route=>{const req=route.request(),u=new URL(req.url());return u.origin!==origin||(u.pathname.startsWith('/api/')&&req.method()!=='GET')?route.abort():route.continue()});
   const fixed=new Date('2026-11-26T16:00:00+01:00');await page.clock.install({time:fixed});await page.clock.setFixedTime(fixed);
   assert.equal((await context.request.get(origin+'/healthz')).status(),200);await page.goto(origin+'/login',{waitUntil:'domcontentloaded',timeout:90000});assert.match(await page.locator('body').innerText(),/Do not enter your personal LifeOS credentials/i);
   await page.locator('#username').fill(credentials.username);await page.locator('#password').fill(credentials.password);await page.getByRole('button',{name:'Sign in securely'}).click();await page.waitForFunction(()=>document.body?.classList.contains('lo-ca-ready')&&window.lifeosReadOnlyWorkspace&&window.lifeosSetDayReviewed,null,{timeout:45000});await page.clock.runFor(2500);
   assert.match(await page.locator('#lifeos-synthetic-banner').innerText(),/Synthetic test data only/);assert(await page.locator('input[type="file"]').evaluateAll(nodes=>nodes.every(n=>n.disabled)));
   for(const file of ['index.html','synthetic_preview_bootstrap.js']){const response=await context.request.get(origin+'/'+file);assert.equal(response.status(),200);assert.equal(digest(await response.body()),digest(fs.readFileSync(file)),'Hosted asset matches candidate: '+file)}
   const server=async()=>{const r=await context.request.get(origin+'/api/state',{headers:{'X-LifeOS-Token':credentials.token}});assert.equal(r.status(),200);return r.json()},beforeServer=await server(),read=()=>page.evaluate(()=>window.lifeosReadOnlyWorkspace()),before=await read();
   assert.equal(await page.evaluate(()=>localStorage.getItem('lifeos-synthetic-render-marker')),'synthetic-only-v1');assert.equal(before.sessions.length,6);assert(before.sessions.every(s=>s.source==='development-seed'));assert.equal(before.sessions.find(s=>s.id==='cloud-demo-live')?.status,'running');assert(before.todos.some(t=>t.id==='cloud-demo-task-1'));
   if(theme==='light'){await page.locator('#todayAPlus .ap-header button').first().click();assert.equal(await page.locator('html').getAttribute('data-lifeos-theme'),'light')}
   if(size.width===393)await page.screenshot({path:path.join(output,'fresh-overview-'+theme+'.png')});
   await page.locator('#apTab3').click();const button=page.locator('#apPage3 [data-ap-review-marker]');await button.scrollIntoViewIfNeeded();assert.equal(await button.innerText(),'Mark day reviewed');await button.click();await page.waitForFunction(day=>window.lifeosDayReviewState(day)?.reviewed===true,date);let saved=await read();assert.deepEqual(saved.sessions,before.sessions);assert.deepEqual(saved.todos,before.todos);
   if(size.width===393)await page.screenshot({path:path.join(output,'fresh-reviewed-'+theme+'.png')});
   await page.reload({waitUntil:'domcontentloaded',timeout:60000});await page.waitForFunction(day=>window.lifeosDayReviewState?.(day)?.reviewed===true,date,{timeout:45000});await page.locator('#apTab3').click();assert.equal(await button.innerText(),'Undo reviewed status');await button.click();await page.waitForFunction(day=>window.lifeosDayReviewState(day)?.reviewed===false,date);saved=await read();assert.deepEqual(saved.sessions,before.sessions);assert.deepEqual(saved.todos,before.todos);assert.equal(saved.sessions.find(s=>s.id==='cloud-demo-live')?.status,'running');assert.deepEqual(await server(),beforeServer);assert.deepEqual(errors,[]);
   console.log(`PASS: fresh synthetic seed and reviewed-day action (${theme}, ${size.width}x${size.height})`);
  }finally{await context.close()}
 }
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
