'use strict';
// Every request and record in this fixture is local and synthetic.
const { chromium } = require('playwright');
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const root = process.cwd(), origin = 'https://lifeos-today-aplus-preview.onrender.com';
const serve = route => { const request = route.request(), url = new URL(request.url()), file = path.resolve(root, '.' + (url.pathname === '/' ? '/index.html' : url.pathname)); return url.origin === origin && request.method() === 'GET' && file.startsWith(root + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile() ? route.fulfill({ path: file }) : route.fulfill({ status: 404, body: 'isolated confirmation fixture' }); };
(async () => {
 const browser = await chromium.launch({ headless: true });
 try {
  for (const theme of ['dark', 'light']) {
   const context = await browser.newContext({ viewport: { width: 393, height: 780 }, isMobile: true, hasTouch: true, timezoneId: 'Europe/Stockholm', acceptDownloads: true });
   const page = await context.newPage(), errors = []; page.on('pageerror', error => errors.push(error.message)); await page.route('**/*', serve);
   const fixed = new Date('2026-11-26T16:00:00+01:00'); await page.clock.install({ time: fixed }); await page.clock.setFixedTime(fixed);
   await page.addInitScript(() => {
    const start = Date.parse('2026-11-26T09:00:00+01:00'), end = start + 1800000;
    const markers = [{ seedBatch: 'example' }, { assumed: true }, { isExample: true }, { developmentExample: true }, { source: 'development-starter' }, { source: 'development-seed' }, { source: 'assumed-demo' }, { source: 'imported-example' }, { notes: 'Synthetic Preview test record' }];
    const makeSession = (id, marker = {}) => ({ id, name: 'Activity ' + id, status: 'finished', createdAt: start, startAt: start, endAt: end, segments: [{ start, end }], ...marker });
    const makePlan = (id, sessionId, status = 'started') => ({ id, name: 'Commitment ' + id, startAt: start, endAt: end, status, sessionId, reminder: false });
    const sessions = markers.map((marker, index) => makeSession('example-' + index, marker));
    const schedule = markers.map((_, index) => makePlan('example-plan-' + index, 'example-' + index));
    sessions.push(makeSession('real'), makeSession('explicit-example', { source: 'development-seed' }));
    schedule.push(makePlan('real-plan', 'real'), makePlan('explicit-plan', null, 'completed'), makePlan('explicit-example-plan', 'explicit-example', 'completed'));
    localStorage.setItem('lifeos-live-v1', JSON.stringify({ version: 1, sessions, events: [], schedule, todos: [] }));
   });
   try {
    await page.goto(origin + '/'); await page.waitForFunction(() => document.body.classList.contains('lo-ca-ready') && window.lifeosReadOnlyWorkspace && window.LifeOSInsightsV257);
    if (theme === 'light') await page.locator('#todayAPlus .ap-header button').click();
    const before = await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace())), checkpoint = await page.evaluate(() => localStorage.getItem('lifeos-v4-stage21-atomic'));
    const progress = page.locator('#apPage0 .ap-v1-progress-row').filter({ has: page.locator('span', { hasText: 'Commitments' }) });
    assert.equal(await progress.locator('strong').innerText(), '3 / 12', 'Overview counts real linked and explicit confirmations, not example evidence');
    await page.locator('#apTab3').click();
    const metric = page.locator('#apPage3 .ap-v1-review-metric').filter({ hasText: 'Confirmed plans' });
    assert.equal(await metric.locator('strong').innerText(), '3 / 12', 'Review agrees with Overview');
    const attention = page.locator('#apPage3 .ap-card').filter({ has: page.getByRole('heading', { name: 'Needs your attention' }) });
    assert((await attention.innerText()).includes('9 potentially unconfirmed'), 'Unverified example-linked commitments remain unknown');
    assert(!(await attention.innerText()).toLowerCase().includes('missed'), 'Untracked plans are not called missed');
    if (process.env.TODAY_PLAN_EXAMPLES_CAPTURE) { fs.mkdirSync('docs/design/today/current', { recursive: true }); await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' })); await page.screenshot({ path: 'docs/design/today/current/v1-plan-example-confirmations-' + theme + '.png' }); }
    await page.locator('[data-ap-summary-open]').click();
    const [download] = await Promise.all([page.waitForEvent('download'), page.locator('[data-ap-summary-export]').click()]);
    const exported = JSON.parse(fs.readFileSync(await download.path(), 'utf8')); assert.equal(exported.confirmedPlans, 3); assert.equal(exported.todayPlans, 12);
    const cross = await page.evaluate(() => { const w = window.lifeosReadOnlyWorkspace(), a = window.LifeOSUnifiedAnalytics; return { plan: window.LifeOSPlanOverview.build(w, Date.now(), a), insights: window.LifeOSInsightsV257.planSummary(w, 7, Date.now(), a) }; });
    assert.equal(cross.plan.confirmed, 3, 'Plan agrees with Today'); assert.equal(cross.insights.confirmed, 3, 'Insights agrees with Today'); assert.equal(cross.insights.unverified, 9);
    await page.locator('#lifeosNavigation [data-view="schedule"]').click();
    await page.waitForFunction(() => document.body.dataset.lifeosView === 'schedule' && document.querySelector('#lifeosPlanOverview .pov-summary-grid'));
    assert.equal(await page.locator('#lifeosPlanOverview .pov-summary-grid>div').first().locator('strong').innerText(), '3 / 12', 'The visible Plan summary uses the same evidence');
    await page.locator('#lifeosNavigation [data-view="analytics"]').click();await page.locator('#ilv1-app [data-ilv-tab="review"]').click();await page.locator('#ilv1-app [data-ir-legacy]').click(); await page.locator('#lo184-detail-toggle').click();
    const insight = page.locator('#lo257-insights .lo257-stat').filter({ hasText: 'Verified past plans' }); await insight.waitFor({ state: 'visible' });
    assert.equal(await insight.locator('strong').innerText(), '3 / 12', 'The visible Insights summary uses the same evidence');
    assert.equal(await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace())), before); assert.equal(await page.evaluate(() => localStorage.getItem('lifeos-v4-stage21-atomic')), checkpoint);
    await page.reload(); await page.waitForFunction(() => document.body.classList.contains('lo-ca-ready') && window.lifeosReadOnlyWorkspace); assert.equal(await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace())), before); assert.deepEqual(errors, []);
   } finally { await context.close(); }
  }
  console.log('PASS: example-linked confirmations remain unknown consistently across Today, Plan, Insights and export');
 } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
