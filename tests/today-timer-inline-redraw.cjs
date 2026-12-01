'use strict';
// Intercept all requests and use only a disposable synthetic activity.
const { chromium } = require('playwright');
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const root = process.cwd(), origin = 'https://lifeos-today-aplus-preview.onrender.com';
const serve = route => { const request = route.request(), url = new URL(request.url()), file = path.resolve(root, '.' + (url.pathname === '/' ? '/index.html' : url.pathname)); return url.origin === origin && request.method() === 'GET' && file.startsWith(root + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile() ? route.fulfill({ path: file }) : route.fulfill({ status: 404, body: 'isolated timer fixture' }); };
(async () => {
 const browser = await chromium.launch({ headless: true });
 try {
  for (const theme of ['dark', 'light']) {
   const context = await browser.newContext({ viewport: { width: 393, height: 780 }, isMobile: true, hasTouch: true, timezoneId: 'Europe/Stockholm' });
   const page = await context.newPage(), errors = []; page.on('pageerror', error => errors.push(error.message)); await page.route('**/*', serve);
   const fixed = new Date('2026-11-26T16:00:00+01:00'); await page.clock.install({ time: fixed }); await page.clock.setFixedTime(fixed);
   await page.addInitScript(() => {
    const original = window.setInterval;
    window.setInterval = function (callback, delay, ...args) {
     // Suppress only the optional one-second fallback so the test specifically
     // verifies that an in-page redraw itself schedules a visibility update.
     if (delay === 1000 && String(callback) === '()=>{if(!document.hidden)render()}') { window.__timerIntervalSuppressed = true; return 0; }
     return original.call(this, callback, delay, ...args);
    };
    const start = Date.parse('2026-11-26T15:00:00+01:00');
    localStorage.setItem('lifeos-live-v1', JSON.stringify({ version: 1, sessions: [{ id: 'active', name: 'Research project', status: 'running', createdAt: start, startAt: start, endAt: null, segments: [{ start, end: null }] }], events: [], schedule: [], todos: [] }));
   });
   try {
    await page.goto(origin + '/'); await page.waitForFunction(() => document.body.classList.contains('lo-ca-ready') && window.lifeosReadOnlyWorkspace && window.__timerIntervalSuppressed);
    if (theme === 'light') await page.locator('#todayAPlus .ap-header button').click();
    const before = await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace())), checkpoint = await page.evaluate(() => localStorage.getItem('lifeos-v4-stage21-atomic'));
    for (const size of [{ width: 393, height: 780 }, { width: 320, height: 600 }, { width: 393, height: 460 }]) {
     await page.setViewportSize(size);
     for (const [tab, selector, clock] of [[0, '#apPage0 .ap-v1-live-row', '[data-ap-live-clock]'], [1, '#apTimelineLiveDetails', '> summary [data-ap-live-clock]'], [2, '#apAgendaLiveDetails', '> summary [data-ap-live-clock]'], [3, '#apReviewLiveDetails', '> summary [data-ap-live-clock]']]) {
      await page.locator('#apTab' + tab).click(); await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
      await page.waitForFunction(() => { const timer = document.getElementById('lo86-timer'); return timer && (getComputedStyle(timer).display === 'none' || getComputedStyle(timer).visibility === 'hidden'); });
      await page.evaluate(selector => { const node = document.querySelector(selector); window.__timerRedraw = { node, parent: node.parentNode, next: node.nextSibling }; node.remove(); window.dispatchEvent(new Event('scroll')); }, selector);
      await page.waitForFunction(() => { const timer = document.getElementById('lo86-timer'); return timer && getComputedStyle(timer).display !== 'none' && getComputedStyle(timer).visibility !== 'hidden'; });
      await page.evaluate(() => { const { node, parent, next } = window.__timerRedraw; parent.insertBefore(node, next?.parentNode === parent ? next : null); });
      try { await page.waitForFunction(() => { const timer = document.getElementById('lo86-timer'); return timer && (getComputedStyle(timer).display === 'none' || getComputedStyle(timer).visibility === 'hidden'); }, null, { timeout: 5000 }); }
      catch(error) { const state = await page.evaluate(selector => { const timer = document.getElementById('lo86-timer'), row = document.querySelector(selector), nav = document.getElementById('lifeosNavigation'), box = node => { const r = node?.getBoundingClientRect(); return r && { top:r.top, bottom:r.bottom, width:r.width, height:r.height }; }; return { scrollY, timer:box(timer), timerClass:timer?.className, timerDisplay:timer && getComputedStyle(timer).display, selected:document.getElementById('lo86-select')?.value, row:box(row), nav:box(nav) }; }, selector); throw new Error('Inline timer did not settle: '+JSON.stringify({theme,size,tab,state}),{cause:error}); }
      assert.equal(await page.locator(selector + ' ' + clock).getAttribute('data-ap-live-clock'), 'active', 'The matching clock remains available in tab ' + tab);
      const bounds = await page.locator(selector + (tab ? ' > summary' : '')).evaluate(node => { const r = node.getBoundingClientRect(), nav = document.getElementById('lifeosNavigation').getBoundingClientRect(), hit = document.elementFromPoint((r.left+r.right)/2, (r.top+r.bottom)/2); return { top:r.top, bottom:r.bottom, height:r.height, navTop:nav.top, hit:hit === node || node.contains(hit) }; });
      assert(bounds.top >= 0 && bounds.bottom <= bounds.navTop + 1 && bounds.height >= 44 && bounds.hit, 'The surviving inline control remains fully visible and reachable: ' + JSON.stringify({theme,size,tab,bounds}));
      if (process.env.TODAY_TIMER_REDRAW_CAPTURE && size.width === 393 && size.height === 460 && tab === 0) { fs.mkdirSync('docs/design/today/current',{recursive:true}); await page.screenshot({path:'docs/design/today/current/v1-inline-redraw-'+theme+'.png'}); }
     }
    }
    assert.equal(await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace())), before); assert.equal(await page.evaluate(() => localStorage.getItem('lifeos-v4-stage21-atomic')), checkpoint); assert.deepEqual(errors, []);
   } finally { await context.close(); }
  }
  console.log('PASS: Today redraw restores the matching inline timer without waiting for a later scroll or periodic tick');
 } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
