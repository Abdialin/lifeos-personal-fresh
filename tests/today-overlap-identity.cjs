'use strict';
// Synthetic sessions and an intercepted read-only snapshot: no hosted data.
const { chromium } = require('playwright');
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const root = process.cwd(), origin = 'https://lifeos-today-aplus-preview.onrender.com';
const serve = route => {
  const req = route.request(), url = new URL(req.url()), file = path.resolve(root, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
  return url.origin === origin && req.method() === 'GET' && file.startsWith(root + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()
    ? route.fulfill({ path: file }) : route.fulfill({ status: 404, body: 'offline synthetic overlap fixture' });
};
(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    for (const scenario of ['mixed', 'short']) {
      const context = await browser.newContext({ viewport: { width: 393, height: 780 }, isMobile: true, hasTouch: true, timezoneId: 'Europe/Stockholm' });
      const page = await context.newPage(), errors = [];
      try {
        page.on('pageerror', error => errors.push(error.message)); await page.route('**/*', serve);
        const fixed = new Date('2026-11-26T16:00:00+01:00'); await page.clock.install({ time: fixed }); await page.clock.setFixedTime(fixed);
        await page.addInitScript(kind => {
          const t = time => Date.parse('2026-11-26T' + time + '+01:00');
          const session = (id, name, a, b) => ({ id, name, status: 'finished', createdAt: t(a), startAt: t(a), endAt: t(b), segments: [{ start: t(a), end: t(b) }], precision: 'measured' });
          const sessions = kind === 'mixed'
            ? [session('a','First synthetic activity','08:00:00','08:10:00'),session('b','First partner','08:05:00','08:15:00'),session('c','Second synthetic activity','10:00:00','10:03:00'),session('d','Second partner','10:01:00','10:04:00'),session('e','Brief activity','11:00:00','11:00:30'),session('f','Brief partner','11:00:00','11:00:30')]
            : [session('a','First synthetic activity','08:00:00','08:00:30'),session('b','First partner','08:00:00','08:00:30')];
          localStorage.setItem('lifeos-live-v1', JSON.stringify({ version: 1, sessions, events: [], schedule: [], todos: [] }));
        }, scenario);
        await page.goto(origin + '/'); await page.waitForFunction(() => document.body.classList.contains('lo-ca-ready') && window.lifeosTodayAPlusSnapshot);
        const original = await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace())), before = await page.evaluate(() => localStorage.getItem('lifeos-live-v1')), checkpoint = await page.evaluate(() => localStorage.getItem('lifeos-v4-stage21-atomic'));
        const expected = scenario === 'mixed' ? 450000 : 30000;
        assert.equal((await page.evaluate(() => window.lifeosTodayAPlusSnapshot())).metrics.overlap, expected);
        await page.evaluate(() => { const workspace = window.lifeosReadOnlyWorkspace(); workspace.sessions.push({ ...workspace.sessions.find(s => s.id === 'a'), name: 'Duplicate synthetic identity' }); window.__overlapOriginalRead = window.lifeosReadOnlyWorkspace; window.lifeosReadOnlyWorkspace = () => structuredClone(workspace); });
        await page.locator('#apTab3').click(); await page.locator('[data-ap-review-shift="-1"]').click(); await page.locator('[data-ap-review-shift="1"]').click();
        const review = page.locator('#apPage3');
        assert.equal(await review.locator('.ap-v250-overlap [data-ap-key="a"]').count(), 0, 'An ambiguous identity must not receive an individual overlap action');
        if (scenario === 'mixed') {
          const identity = review.locator('.ap-v1-review-overlap-identity');
          assert((await identity.innerText()).includes('overlapping'), 'Explain why some overlap details need review');
          const pair = review.locator('.ap-v250-overlap');
          assert.equal(await pair.count(), 1, 'The separate unambiguous pair is still reviewable');
          assert((await pair.innerText()).includes('2m concurrent'));
          assert.deepEqual(await pair.locator('[data-ap-detail="record"]').evaluateAll(nodes => nodes.map(node => node.dataset.apKey).sort()), ['c','d']);
          for (const theme of ['dark','light']) {
            if (theme === 'light') await page.locator('#todayAPlus .ap-header button').click();
            for (const size of [{width:320,height:600},{width:393,height:460},{width:393,height:780}]) {
              await page.setViewportSize(size); await identity.evaluate(node => node.scrollIntoView({block:'center',behavior:'instant'}));
              const layout = await identity.evaluate(node => { const r=node.getBoundingClientRect(),style=getComputedStyle(node),background=getComputedStyle(node.closest('.ap-card')).backgroundColor,l=v=>v.match(/[\d.]+/g).slice(0,3).map(Number).map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4}).reduce((n,x,i)=>n+x*[.2126,.7152,.0722][i],0),a=l(style.color),b=l(background);return {font:parseFloat(style.fontSize),contrast:(Math.max(a,b)+.05)/(Math.min(a,b)+.05),clipped:node.scrollWidth>node.clientWidth+1||r.left<0||r.right>innerWidth+1}; });
              assert(layout.font >= 12 && layout.contrast >= 4.5 && !layout.clipped, 'Overlap warning remains readable: '+JSON.stringify({theme,size,layout}));
            }
            await page.setViewportSize({width:393,height:780}); await identity.evaluate(node => node.scrollIntoView({block:'center',behavior:'instant'}));
            if (process.env.TODAY_OVERLAP_IDENTITY_CAPTURE) { fs.mkdirSync('docs/design/today/current',{recursive:true}); await page.screenshot({path:'docs/design/today/current/v1-review-overlap-identity-'+theme+'.png'}); }
          }
          await pair.locator('[data-ap-key="c"]').click(); assert((await page.locator('#caDialogBody').innerText()).includes('Second synthetic activity')); await page.locator('#loCADialog [data-ca-close]').last().click();
          await page.evaluate(() => { const w=window.__overlapOriginalRead(); w.sessions=w.sessions.filter(s=>s.id!=='a'); window.lifeosReadOnlyWorkspace=()=>structuredClone(w); }); await page.locator('[data-ap-review-shift="-1"]').click(); await page.locator('[data-ap-review-shift="1"]').click();
          assert.equal(await review.locator('.ap-v250-overlap [data-ap-key="a"]').count(),0,'A missing source is also unsafe');
          assert.equal(await review.locator('.ap-v1-review-overlap-identity').count(),1);
        } else {
          assert.equal(await review.locator('.ap-v1-review-overlap-identity').count(),0,'An isolated sub-minute overlap does not produce a warning');
          assert.equal(await review.locator('.ap-v250-overlap').count(),0);
        }
        assert.equal((await page.evaluate(() => window.lifeosTodayAPlusSnapshot())).metrics.overlap, expected, 'Raw additional overlap remains unchanged');
        assert.equal(await page.evaluate(() => localStorage.getItem('lifeos-live-v1')), before); assert.equal(await page.evaluate(() => localStorage.getItem('lifeos-v4-stage21-atomic')), checkpoint);
        await page.evaluate(() => { window.lifeosReadOnlyWorkspace=window.__overlapOriginalRead; delete window.__overlapOriginalRead; }); await page.locator('[data-ap-review-shift="-1"]').click(); await page.locator('[data-ap-review-shift="1"]').click();
        assert.equal(await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace())), original);
        if (scenario === 'mixed') assert.equal(await review.locator('.ap-v250-overlap [data-ap-key="a"]').count(),1,'A unique source remains individually accessible again');
        assert.deepEqual(errors, []);
      } finally { await context.close(); }
    }
    console.log('PASS: ambiguous overlap links are withheld without losing raw time, safe pairs or sub-minute suppression');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
