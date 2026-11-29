'use strict';
// Synthetic pause segments only; the browser cannot contact the hosted app.
const { chromium } = require('playwright');
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const root = process.cwd(), origin = 'https://lifeos-today-aplus-preview.onrender.com';

(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    for (const scenario of [
      { name: 'short segments add up', durations: [40000, 40000], extra: true, expected: 1 },
      { name: 'long segments form one pair', durations: [75000, 80000], extra: false, expected: 1 },
      { name: 'exactly one minute', durations: [30000, 30000], extra: false, expected: 1 },
      { name: 'one millisecond under a minute', durations: [29999, 30000], extra: false, expected: 0 }
    ]) {
      const context = await browser.newContext({ viewport: { width: 393, height: 780 }, timezoneId: 'Europe/Stockholm' });
      const page = await context.newPage(), errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.route('**/*', route => {
        const request = route.request(), url = new URL(request.url()), file = path.resolve(root, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
        if (url.origin === origin && request.method() === 'GET' && file.startsWith(root + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()) return route.fulfill({ path: file });
        return route.fulfill({ status: 404, body: 'offline synthetic fixture' });
      });
      const fixed = new Date('2026-11-26T16:00:00+01:00'); await page.clock.install({ time: fixed }); await page.clock.setFixedTime(fixed);
      await page.addInitScript(({ durations, extra }) => {
        const base = Date.parse('2026-11-26T10:00:00+01:00');
        const segments = [{ start: base, end: base + durations[0] }, { start: base + 180000, end: base + 180000 + durations[1] }];
        const record = (id, name, parts) => ({ id, name, status: 'finished', startAt: parts[0].start, endAt: parts.at(-1).end, createdAt: parts[0].start, segments: parts, precision: 'measured' });
        const sessions = [record('first', 'Study session', segments), record('second', 'Research session', segments.map(segment => ({ ...segment })))];
        if (extra) sessions.push(record('brief', 'Brief interruption', [{ start: base + 5000, end: base + 35000 }]));
        localStorage.setItem('lifeos-live-v1', JSON.stringify({ version: 1, sessions, events: [], schedule: [], todos: [] }));
      }, scenario);
      try {
        await page.goto(origin + '/'); await page.waitForFunction(() => document.body.classList.contains('lo-ca-ready') && window.lifeosTodayAPlusSnapshot);
        const before = await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace())), snapshot = await page.evaluate(() => window.lifeosTodayAPlusSnapshot());
        const sum = scenario.durations.reduce((a, b) => a + b, 0);
        assert.equal(snapshot.metrics.total, sum * 2 + (scenario.extra ? 30000 : 0));
        assert.equal(snapshot.metrics.unique, sum);
        assert.equal(snapshot.metrics.overlap, sum + (scenario.extra ? 30000 : 0));
        for (const theme of ['dark', 'light']) {
          if (theme === 'light') await page.locator('#todayAPlus .ap-header button').click();
          await page.locator('#apTab3').click();
          const review = page.locator('#apPage3'), overlaps = review.locator('.ap-v250-overlap');
          assert.equal(await overlaps.count(), scenario.expected, scenario.name + ': one warning per concurrent session pair, not per segment');
          if (scenario.expected) {
            const keys = await overlaps.first().locator('[data-ap-detail="record"]').evaluateAll(nodes => nodes.map(node => node.dataset.apKey).sort());
            assert.deepEqual(keys, ['first', 'second']);
            assert.equal(await overlaps.first().locator('[data-ap-key="brief"]').count(), 0, 'Sub-minute overlap does not create a warning');
            const seconds = Math.round(sum / 1000), label = [Math.floor(seconds / 60) ? Math.floor(seconds / 60) + 'm' : '', seconds % 60 ? seconds % 60 + 's' : ''].filter(Boolean).join(' ');
            assert((await overlaps.first().innerText()).includes(label + ' concurrent'), 'The combined overlap duration is shown with useful seconds');
            for (const activity of await overlaps.first().locator('[data-ap-detail="record"]').all()) assert((await activity.innerText()).includes(label + ' active'), 'Each activity summarizes all of its active segments');
            assert((await review.getByRole('button', { name: 'Inspect concurrent activity' }).innerText()).includes(label), 'The review action uses the same overlap duration');
            if (process.env.TODAY_OVERLAP_CAPTURE && scenario.name === 'short segments add up') {
              await overlaps.first().evaluate(node => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
              await page.waitForFunction(() => { const item = document.querySelector('#apPage3 .ap-v250-overlap')?.getBoundingClientRect(), nav = document.getElementById('lifeosNavigation')?.getBoundingClientRect(); return item && nav && item.top >= 0 && item.bottom <= nav.top; });
              fs.mkdirSync('docs/design/today/current', { recursive: true });
              await page.screenshot({ path: 'docs/design/today/current/v1-review-overlap-grouped-' + theme + '.png' });
            }
            await overlaps.first().locator('[data-ap-key="first"]').click();
            await page.locator('[data-ca-today-tab="overlap"]').click();
            assert((await page.locator('#caDialogBody [data-ca-today-id="second"]').innerText()).includes(label));
            await page.locator('#loCADialog [data-ca-close]').last().click();
          }
        }
        assert.equal(await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace())), before, 'Review must not alter historical activity records');
        assert.deepEqual(errors, []);
      } finally { await context.close(); }
    }
    // Overlapping segments inside one session are invalid saved data. The
    // startup recovery guard must retain those exact bytes and pause writes;
    // the read-only interval engine can still inspect the synthetic payload.
    for(const scenario of [
      {name:'sub-minute union',first:[[0,40000],[20000,60000]],second:[[25000,55000]],raw:110000,unique:60000,overlap:50000,pair:30000},
      {name:'one-minute union',first:[[0,70000],[30000,100000]],second:[[20000,90000]],raw:210000,unique:100000,overlap:110000,pair:70000}
    ]){
      const context=await browser.newContext({viewport:{width:393,height:780},timezoneId:'Europe/Stockholm'}),page=await context.newPage(),errors=[];
      try{
        page.on('pageerror',error=>errors.push(error.message));page.on('dialog',dialog=>dialog.dismiss());await page.route('**/*',route=>{const req=route.request(),url=new URL(req.url()),file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));return url.origin===origin&&req.method()==='GET'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:'offline synthetic fixture'})});
        const fixed=new Date('2026-11-26T16:00:00+01:00');await page.clock.install({time:fixed});await page.clock.setFixedTime(fixed);
        await page.addInitScript(({first,second})=>{if(localStorage.getItem('overlap-recovery-fixture'))return;const base=Date.parse('2026-11-26T10:00:00+01:00'),record=(id,parts)=>({id,name:'Synthetic '+id,status:'finished',startAt:base+parts[0][0],endAt:base+parts.at(-1)[1],createdAt:base+parts[0][0],segments:parts.map(([a,b])=>({start:base+a,end:base+b}))});localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions:[record('first',first),record('second',second)],events:[],schedule:[],todos:[]}));localStorage.setItem('overlap-recovery-fixture','1')},scenario);
        await page.goto(origin+'/');await page.waitForFunction(()=>document.body.classList.contains('lo-ca-ready')&&window.lifeosTodayAPlusSnapshot&&window.lifeosRecoveryBlocked);const before=await page.evaluate(()=>localStorage.getItem('lifeos-live-v1'));assert(before,scenario.name+': the original synthetic payload is retained');assert((await page.locator('#lifeosRecoveryWarning').innerText()).includes('Saving and sync are paused'));
        const report=await page.evaluate(()=>{const w=JSON.parse(localStorage.getItem('lifeos-live-v1')),engine=window.LifeOSUnifiedAnalytics,start=Date.parse('2026-11-26T00:00:00+01:00'),end=Date.parse('2026-11-27T00:00:00+01:00');return {totals:engine.summarize(w,{start,end,now:Date.now()}),pair:engine.intersectionDuration(w.sessions[0].segments,w.sessions[1].segments)}});
        assert.equal(report.totals.summedRecordedMs,scenario.raw);assert.equal(report.totals.uniqueRecordedMs,scenario.unique);assert.equal(report.totals.overlapRecordedMs,scenario.overlap);assert.equal(report.pair,scenario.pair,'Read-only pair inspection uses the union intersection');
        const checkpoint=await page.evaluate(()=>localStorage.getItem('lifeos-v4-stage21-atomic'));await page.evaluate(()=>{document.getElementById('pastName').value='Blocked synthetic entry';document.getElementById('pastStart').value='2026-11-26T09:00';document.getElementById('pastEnd').value='2026-11-26T09:10';document.getElementById('pastForm').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}))});assert.equal(await page.evaluate(()=>localStorage.getItem('lifeos-live-v1')),before,'A blocked save must not replace the rejected payload');assert.equal(await page.evaluate(()=>localStorage.getItem('lifeos-v4-stage21-atomic')),checkpoint,'A blocked save must not replace the recovery checkpoint');assert.equal(await page.evaluate(()=>window.lifeosReadOnlyWorkspace().sessions.length),0);
        await page.reload();await page.waitForFunction(()=>window.lifeosRecoveryBlocked);assert.equal(await page.evaluate(()=>localStorage.getItem('lifeos-live-v1')),before,'Reload must not overwrite the rejected historical payload');assert.deepEqual(errors,[]);
      }finally{await context.close()}
    }
    {
      const context = await browser.newContext({ viewport: { width: 393, height: 780 }, timezoneId: 'Europe/Stockholm' });
      try {
        const page = await context.newPage();
        await page.route('**/*', route => {
          const request = route.request(), url = new URL(request.url()), file = path.resolve(root, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
          if (url.origin === origin && request.method() === 'GET' && file.startsWith(root + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()) return route.fulfill({ path: file });
          return route.fulfill({ status: 404, body: 'offline synthetic fixture' });
        });
        const fixed = new Date('2026-11-26T16:00:00+01:00'); await page.clock.install({ time: fixed }); await page.clock.setFixedTime(fixed);
        await page.addInitScript(() => {
          const start = Date.parse('2026-11-25T23:59:20+01:00'), end = Date.parse('2026-11-26T00:00:40+01:00');
          const sessions = ['overnight-a', 'overnight-b'].map(id => ({ id, name: id, status: 'finished', startAt: start, endAt: end, createdAt: start, segments: [{ start, end }] }));
          localStorage.setItem('lifeos-live-v1', JSON.stringify({ version: 1, sessions, events: [], schedule: [], todos: [] }));
        });
        await page.goto(origin + '/'); await page.waitForFunction(() => document.body.classList.contains('lo-ca-ready') && window.lifeosTodayAPlusSnapshot);
        const before = await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace())), today = await page.evaluate(() => window.lifeosTodayAPlusSnapshot());
        assert.equal(today.metrics.unique, 40000); assert.equal(today.metrics.overlap, 40000);
        await page.locator('#apTab3').click(); assert.equal(await page.locator('#apPage3 .ap-v250-overlap').count(), 0, 'A cross-midnight overlap is not combined across two local days');
        await page.locator('#apPage3 [data-ap-review-shift="-1"]').click(); assert.equal(await page.locator('#apPage3 .ap-v250-overlap').count(), 0);
        assert.equal(await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace())), before);
      } finally { await context.close(); }
    }
    console.log('Today Review groups overlap segments before applying its one-minute warning threshold');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
