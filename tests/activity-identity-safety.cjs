'use strict';
// Intercepted synthetic data only. Never contacts the hosted Preview.
const { chromium } = require('playwright');
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const root = process.cwd(), origin = 'https://lifeos-today-aplus-preview.onrender.com';
const serve = route => {
 const request = route.request(), url = new URL(request.url()), file = path.resolve(root, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
 return url.origin === origin && request.method() === 'GET' && file.startsWith(root + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()
  ? route.fulfill({ path: file }) : route.fulfill({ status: 404, body: 'isolated activity identity fixture' });
};
(async () => {
 const browser = await chromium.launch({ headless: true });
 const context = await browser.newContext({ viewport: { width: 393, height: 780 }, isMobile: true, hasTouch: true, timezoneId: 'Europe/Stockholm' });
 const page = await context.newPage(), errors = [], alerts = [];
 page.on('pageerror', e => errors.push(e.message));page.on('dialog', d => { alerts.push(d.message());d.dismiss() });await page.route('**/*', serve);
 const now = new Date('2026-11-26T16:00:00+01:00');await page.clock.install({ time: now });await page.clock.setFixedTime(now);
 await page.addInitScript(() => {
  if (localStorage.getItem('activity-identity-fixture')) return;
  const time = value => Date.parse('2026-11-26T' + value + '+01:00');
  const finished = (id, name, start, end, category) => ({ id, name, status: 'finished', startAt: time(start), endAt: time(end), createdAt: time(start), segments: [{ start: time(start), end: time(end) }], notes: 'preserve', precision: 'measured', activityDetailsV252: { category } });
  const activeStart = time('15:00:00');
  const sessions = [finished('shared', 'Original activity', '08:00:00', '09:00:00', 'Sleep'), finished('unique', 'Unique activity', '12:00:00', '13:00:00', 'University'), { id:'live', name:'Active activity', status:'running', createdAt:activeStart, startAt:activeStart, endAt:null, segments:[{start:activeStart,end:null}], notes:'', precision:'measured' }];
  localStorage.setItem('lifeos-live-v1', JSON.stringify({ version:1, sessions, events:[], schedule:[], todos:[] }));localStorage.setItem('activity-identity-fixture', '1');
 });
 const saved = () => page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace()));
 const close = () => page.locator('#loCADialog [data-ca-close]').last().click();
 try {
  await page.goto(origin + '/');await page.waitForFunction(() => document.body.classList.contains('lo-ca-ready') && window.lifeosTodayAPlusSnapshot && window.lifeosActivityIdentityIssue);
  assert.equal(await page.evaluate(() => window.lifeosActivityIdentityIssue('shared')), '');
  for (const id of ['', null, 0, 'missing']) assert(await page.evaluate(id => !!window.lifeosActivityIdentityIssue(id), id), 'Reject invalid identity ' + id);
  const original = await saved(), originalMetrics = await page.evaluate(() => window.lifeosTodayAPlusSnapshot().metrics);
  await page.locator('#lifeosNavigation [data-view="tracking"]').click();await page.locator('[data-ca-tab="history"]').click();
  const day = page.locator('#caHistory details[data-ca-day="2026-11-26"]');if (!(await day.evaluate(node => node.open))) await day.locator('summary').click();
  assert.equal(await day.locator('[data-ca-sheet="record"][data-ca-id="shared"]').count(),1);
  await page.locator('#lifeosNavigation [data-view="dashboard"]').click();
  for (const theme of ['dark', 'light']) {
   if (theme === 'light') await page.evaluate(() => document.querySelector('.lifeos-theme-toggle').click());
   const beforeCheckpoint = await page.evaluate(() => localStorage.getItem('lifeos-v4-stage21-atomic'));
   // Force the generated session ID to collide. On the next UUID request the
   // new session has been added in memory but has not reached the checkpoint.
   // Attempt the affected actions synchronously inside that window.
   await page.evaluate(() => {
    const originalRandom = crypto.randomUUID.bind(crypto);let calls = 0;
    Object.defineProperty(crypto, 'randomUUID', { configurable:true, value:() => {
     calls++;
     if (calls === 1) return 'shared';
     if (calls === 2) {
      const category = {id:'shared', fields:{category:'Nutrition'}};window.dispatchEvent(new CustomEvent('lifeos-v252-save-review',{detail:category}));
      const timer = {id:'shared', action:'finish'};window.dispatchEvent(new CustomEvent('lifeos-v77-timer-action',{detail:timer}));
      const duration = {id:'shared',type:'finish'};window.dispatchEvent(new CustomEvent('lifeos-v78-duration-action',{detail:duration}));
      const deletion = {id:'shared',options:{}};window.dispatchEvent(new CustomEvent('lifeos-v270-delete-reviewed-activity',{detail:deletion}));
      window.__identityResults = {category:category.result,timer:timer.result,duration:duration.result,deletion:deletion.promise};
      window.__identityResults.snapshot = window.lifeosTodayAPlusSnapshot();
      const history = document.querySelector('#caHistory [data-ca-sheet="record"][data-ca-id="shared"]');
      if (!history) throw new Error('Synthetic history control was not retained');
      history.click();window.__identityResults.history = document.getElementById('caDialogBody').textContent;
      const luminance = value => value.match(/[\d.]+/g).slice(0,3).map(Number).map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4}).reduce((n,x,i)=>n+x*[.2126,.7152,.0722][i],0);
      const contrast = (a,b) => {a=luminance(a);b=luminance(b);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05)};
      const note=document.querySelector('#loCADialog .ca-identity-issue'),sheet=document.querySelector('#loCADialog .ca-sheet'),heading=document.getElementById('caDialogTitle');
      window.__identityResults.historyContrast = [contrast(getComputedStyle(note).color,getComputedStyle(note).backgroundColor),contrast(getComputedStyle(heading).color,getComputedStyle(sheet).backgroundColor)];
      window.lifeosTrackOpenTodayItem('record','shared',Date.parse('2026-11-26T08:00:00+01:00'));
     }
     return originalRandom();
    }});
    document.getElementById('pastName').value = 'Gym';
    document.getElementById('pastStart').value = '2026-11-26T14:00';
    document.getElementById('pastEnd').value = '2026-11-26T14:30';
    document.getElementById('pastForm').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));
    delete crypto.randomUUID;
   });
   const bad = await page.evaluate(async () => { const r=window.__identityResults;return {actions:[r.category,r.timer,r.duration,await r.deletion],history:r.history,historyContrast:r.historyContrast,snapshot:r.snapshot} });
   assert(bad.actions.every(result => !result.ok && /identifier/i.test(result.message)), JSON.stringify(bad));assert(bad.history.includes('shares an identifier')&&!bad.history.includes('Original activity'),'Track History must not open the wrong record');assert(bad.historyContrast.every(value=>value>=4.5),'Track warning contrast: '+JSON.stringify({theme,bad}));
   const originalInterval=bad.snapshot.recorded.find(row=>row.name==='Original activity'),newInterval=bad.snapshot.recorded.find(row=>row.name==='Gym');
   assert.equal(originalInterval?.category,'Sleep');assert.equal(newInterval?.category,'Fitness','A colliding identifier must not borrow the other record’s explicit category');assert.equal(newInterval?.precision,'retrospective-approximate','A colliding identifier must not borrow the other record’s precision');assert(!('sourceIndex' in newInterval),'Internal source positions are not exposed in the Today snapshot');
   assert.equal(bad.snapshot.categories.find(row=>row.name==='Sleep')?.durationMs,3600000);assert.equal(bad.snapshot.categories.find(row=>row.name==='Fitness')?.durationMs,1800000);assert.equal(bad.snapshot.metrics.total,originalMetrics.total+1800000);assert.equal(bad.snapshot.metrics.unique,originalMetrics.unique+1800000,'Correct classification does not change raw time accounting');
   assert.equal(await saved(), original, 'A rejected ID collision must preserve the original in-memory activity, other records and events');
   assert.equal(await page.evaluate(() => localStorage.getItem('lifeos-v4-stage21-atomic')), beforeCheckpoint, 'The prior checkpoint is not replaced');
   const dialog = page.locator('#loCADialog');assert(await dialog.isVisible());assert((await dialog.innerText()).includes('shares an identifier'));assert(!(await dialog.innerText()).includes('Original activity'));
   assert.equal(await dialog.locator('[data-ca-category-save], [data-ca-today-edit], [data-ca-today-record]').count(), 0);
   for (const size of [{width:320,height:600},{width:393,height:460},{width:393,height:780}]) {
    await page.setViewportSize(size);await page.waitForFunction(height => innerHeight === height, size.height);await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const control = await dialog.locator('[data-ca-close]').last().evaluate(el => {const r=el.getBoundingClientRect(),hit=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2);return {width:r.width,height:r.height,top:r.top,bottom:r.bottom,hit:hit===el||el.contains(hit)}});
    assert(control.width>=44 && control.height>=44 && control.top>=0 && control.bottom<=size.height && control.hit, JSON.stringify({theme,size,control}));
    const note = await dialog.locator('.ca-identity-issue').evaluate(el => {const s=getComputedStyle(el),lum=v=>v.match(/[\d.]+/g).slice(0,3).map(Number).map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4}).reduce((n,x,i)=>n+x*[.2126,.7152,.0722][i],0),a=lum(s.color),b=lum(s.backgroundColor);return {font:parseFloat(s.fontSize),contrast:(Math.max(a,b)+.05)/(Math.min(a,b)+.05),clipped:el.scrollWidth>el.clientWidth+1||el.scrollHeight>el.clientHeight+1}});
    assert(note.font>=13 && note.contrast>=4.5 && !note.clipped, 'The warning remains readable: '+JSON.stringify({theme,size,note}));
   }
   if (process.env.ACTIVITY_IDENTITY_CAPTURE) {fs.mkdirSync('docs/design/today/current',{recursive:true});await page.screenshot({path:'docs/design/today/current/v1-activity-identity-'+theme+'.png'})}
   await close();
  }
  assert.equal(alerts.length,2);assert(alerts.every(message=>message.includes('NOT saved')));
  const unavailableSource=await page.evaluate(()=>{const engine=window.LifeOSUnifiedAnalytics;window.LifeOSUnifiedAnalytics={...engine,summarize(...args){const result=engine.summarize(...args);return {...result,recorded:result.recorded.map(({sourceIndex,...row})=>row)}}};try{window.lifeosTodayAPlusSnapshot();return 'unexpected success'}catch(error){return error.message}finally{window.LifeOSUnifiedAnalytics=engine}});
  assert.equal(unavailableSource,'Interval source unavailable','An outdated engine without source association must fail closed rather than guess a classification');assert.equal(await saved(),original,'Checking an unavailable source must not alter activity records');
  // A regular explicit change after the rejected attempts must not checkpoint
  // an accidentally deleted original, and must survive reload.
  const correction = await page.evaluate(() => {const detail={id:'unique',fields:{category:'Nutrition'}};window.dispatchEvent(new CustomEvent('lifeos-v252-save-review',{detail}));return detail.result});assert(correction.ok,correction.message);
  const afterCorrection = await saved();assert.equal(JSON.parse(afterCorrection).sessions.length,3);
  await page.locator('#apTab1').click();await page.locator('[data-ap-live-period="2"]').click();await page.locator('#apPage1 svg [data-ap-detail="record"][data-ap-key="unique"]').first().dispatchEvent('click');await page.locator('[data-ca-today-edit]').click();await page.locator('#caEditName').waitFor({state:'visible'});
  await page.locator('#caEditName').fill('Stale edited name');
  const newer = await page.evaluate(() => {const detail={id:'unique',fields:{category:'Fitness'}};window.dispatchEvent(new CustomEvent('lifeos-v252-save-review',{detail}));return detail.result});assert(newer.ok,newer.message);
  const afterNewer = await saved();await page.locator('[data-ca-save-edit]').click();assert((await page.locator('#caEditError').innerText()).includes('changed while the editor was open'));assert.equal(await saved(),afterNewer,'A stale edit must not overwrite a newer correction');
  await close();await page.reload();await page.waitForFunction(() => window.lifeosReadOnlyWorkspace && document.body.classList.contains('lo-ca-ready'));assert.equal(await saved(),afterNewer,'Original activity and the separate correction survive reload');
  assert.deepEqual(errors,[]);console.log('PASS: ID-collision rollback preserves history, ambiguous actions fail closed, stale edit and reload');
 } finally {await context.close();await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
