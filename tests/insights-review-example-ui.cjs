'use strict';
// The legacy report is exercised with isolated synthetic records only.
const { chromium } = require('playwright');
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const root = process.cwd(), origin = 'https://lifeos-today-aplus-preview.onrender.com';
const serve = route => {
  const request = route.request(), url = new URL(request.url()), file = path.resolve(root, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
  return url.origin === origin && request.method() === 'GET' && file.startsWith(root + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()
    ? route.fulfill({ path: file }) : route.fulfill({ status: 404, body: 'isolated synthetic fixture' });
};
(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    for (const theme of ['dark', 'light']) {
      const context = await browser.newContext({ viewport: { width: 393, height: 780 }, isMobile: true, hasTouch: true, timezoneId: 'Europe/Stockholm' });
      const page = await context.newPage(), errors = []; page.on('pageerror', error => errors.push(error.message)); await page.route('**/*', serve);
      try {
        const fixed = new Date('2026-11-26T16:00:00+01:00'); await page.clock.install({ time: fixed }); await page.clock.setFixedTime(fixed);
        await page.addInitScript(() => {
          if (localStorage.getItem('insights-review-example-ui-fixture')) return;
          const now = Date.parse('2026-11-26T15:00:00Z'), item = (id, extra = {}) => ({ id, name: 'Distraction: test', activityType: 'distraction', status: 'finished', startAt: now - 3600000, endAt: now - 1800000, segments: [{ start: now - 3600000, end: now - 1800000 }], ...extra });
          const sessions = [item('real'), item('seed', { source: 'development-seed' }), item('example', { isExample: true }), item('development', { developmentExample: true }), item('note', { notes: 'Synthetic Preview test record' }), { id: 'unknown', name: 'Unclassified', status: 'finished', startAt: now - 1800000, endAt: now - 600000, segments: [{ start: now - 1800000, end: now - 600000 }] }];
          localStorage.setItem('lifeos-live-v1', JSON.stringify({ version: 1, sessions, events: [], schedule: [], todos: [], workouts: [], meals: [], goals: [] }));
          localStorage.setItem('insights-review-example-ui-fixture', '1');
        });
        await page.goto(origin + '/'); await page.waitForFunction(() => document.body.classList.contains('lo-ca-ready') && window.lifeosReadOnlyWorkspace && window.LifeOSInsightsSuiteV94 && document.querySelector('#lo94-content'));
        if (theme === 'light') await page.locator('#todayAPlus .ap-header button').first().click();
        const before = await page.evaluate(() => window.lifeosReadOnlyWorkspace());
        const inspect = async () => {
          await page.locator('#lifeosNavigation [data-view="tracking"]').click(); await page.clock.runFor(250);
          const summary = await page.evaluate(() => { const cards = [...document.querySelectorAll('#lo94-content article')], card = cards.find(node => node.querySelector('span')?.textContent === 'Distractions'); return { count: card?.querySelector('strong')?.textContent, detail: card?.querySelector('small')?.textContent, model: window.LifeOSInsightsSuiteV94.distraction(window.lifeosReadOnlyWorkspace(), Date.now(), 7).count }; });
          assert.equal(summary.count, '1 sessions'); assert.match(summary.detail, /0h 30m explicitly labeled/); assert.equal(summary.model, 1);
        };
        await inspect(); assert.deepEqual(await page.evaluate(() => window.lifeosReadOnlyWorkspace()), before, 'Reviewing the legacy report must not alter source records');
        await page.reload(); await page.waitForFunction(() => document.body.classList.contains('lo-ca-ready') && window.lifeosReadOnlyWorkspace && document.querySelector('#lo94-content'));
        await inspect(); assert.deepEqual(await page.evaluate(() => window.lifeosReadOnlyWorkspace()), before, 'Reload preserves both real and example records'); assert.deepEqual(errors, []);
      } finally { await context.close(); }
    }
    console.log('PASS: legacy distraction report excludes marked examples in both themes and preserves records after reload');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
