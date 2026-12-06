'use strict';
// Synthetic, intercepted fixtures only. No hosted account is contacted.
const { chromium } = require('playwright');
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const root = process.cwd(), origin = 'https://lifeos-today-aplus-preview.onrender.com';
const serve = route => {
  const req = route.request(), url = new URL(req.url()), file = path.resolve(root, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
  return url.origin === origin && req.method() === 'GET' && file.startsWith(root + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()
    ? route.fulfill({ path: file }) : route.fulfill({ status: 404, body: 'isolated synthetic fixture' });
};
(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    for (const theme of ['dark', 'light']) {
      const context = await browser.newContext({ viewport: { width: 393, height: 780 }, isMobile: true, hasTouch: true, timezoneId: 'Europe/Stockholm' });
      const page = await context.newPage(), errors = [];
      try {
        page.on('pageerror', e => errors.push(e.message)); await page.route('**/*', serve);
        const now = new Date('2026-11-26T16:00:00+01:00'); await page.clock.install({ time: now }); await page.clock.setFixedTime(now);
        await page.addInitScript(() => {
          if (localStorage.getItem('unplaced-plan-fixture')) return;
          const time = s => Date.parse('2026-11-26T' + s + ':00+01:00');
          const schedule = [
            { id: 'legacy', name: 'Readable routine', status: 'planned', idealProposalId: 'approved-legacy', startAt: String(time('07:00')), endAt: String(time('07:30')) },
            { id: 'unknown', name: 'Unplaced routine', status: 'planned', idealProposalId: 'approved-unknown', startAt: 'unreadable', endAt: null },
            { id: 'cancelled', name: 'Cancelled routine', status: 'cancelled', idealProposalId: 'approved-cancelled', startAt: 'unreadable', endAt: null },
            { id: 'future', name: 'Known appointment', status: 'planned', startAt: time('18:00'), endAt: time('19:00'), sessionId: null }
          ];
          const a = time('10:00'), b = time('11:00');
          const sessions = [{ id: 'history', name: 'Recorded session', status: 'finished', startAt: a, endAt: b, segments: [{ start: a, end: b }] }];
          localStorage.setItem('lifeos-live-v1', JSON.stringify({ version: 1, sessions, schedule, events: [], todos: [] }));
          localStorage.setItem('unplaced-plan-fixture', '1');
        });
        await page.goto(origin + '/');
        await page.waitForFunction(() => document.body.classList.contains('lo-ca-ready') && window.LifeOSInsightsV257?.planSummary && window.LifeOSPlanOverview?.build);
        if (theme === 'light') await page.locator('#todayAPlus .ap-header button').first().click();
        const before = await page.evaluate(() => window.lifeosReadOnlyWorkspace());
        const checkpoint = await page.evaluate(() => localStorage.getItem('lifeos-v4-stage21-atomic'));
        await page.locator('#apTab2').click();
        const routine = page.locator('#apPage2 .ap-v1-agenda-routines');
        assert((await routine.innerText()).includes('Some saved routine times are unavailable'));
        assert(await routine.locator('[data-ap-live-routine="legacy"]').isDisabled());
        await page.locator('#lifeosNavigation [data-view="schedule"]').click();
        await page.waitForFunction(() => document.body.dataset.lifeosView === 'schedule' && document.querySelector('#lifeosPlanOverview .pov-workload'));
        const overview = page.locator('#lifeosPlanOverview'), workload = overview.locator('.pov-workload');
        let txt = await overview.innerText();
        assert(txt.includes('Readable routine') && txt.includes('Known appointment'));
        assert(txt.includes('Some saved routine times need review.'));
        assert(!txt.includes('Next ·'), 'Do not assert the next commitment when another routine is unplaceable');
        assert((await workload.innerText()).includes('Planned time unavailable'));
        assert((await workload.innerText()).includes('1h recorded'));
        assert((await workload.locator('[role="img"]').getAttribute('aria-label')).includes('planned time unavailable'));
        assert.equal(await overview.locator('.pov-summary-grid > div').nth(2).locator('strong').innerText(), '—');
        const conflict = overview.locator('.pov-pair > section').filter({ hasText: 'Schedule Conflicts' });
        assert.equal(await conflict.locator('.pov-badge').innerText(), '—');
        assert(!(await conflict.innerText()).includes('No overlapping plans this week.'));
        for (const size of [{ width: 320, height: 600 }, { width: 393, height: 780 }]) {
          await page.setViewportSize(size);
          assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'No horizontal Plan overflow at ' + size.width);
          const button = overview.locator('.pov-plan-row[data-v137-id="future"]'); await button.scrollIntoViewIfNeeded();
          const hit = await button.evaluate(node => { const r = node.getBoundingClientRect(), nav = document.getElementById('lifeosNavigation').getBoundingClientRect(), el = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return r.width >= 44 && r.height >= 44 && r.bottom <= nav.top + 1 && (el === node || node.contains(el)); });
          assert(hit, 'Known commitment remains accessible above navigation');
        }
        await page.setViewportSize({ width: 393, height: 780 }); await page.evaluate(() => scrollTo(0, 0));
        if (process.env.UNPLACED_PLAN_CAPTURE) { fs.mkdirSync('docs/design/plan/current', { recursive: true }); await page.screenshot({ path: 'docs/design/plan/current/v1-unplaced-plan-' + theme + '.png' }); }
        await page.locator('#lifeosNavigation [data-view="analytics"]').click();await page.locator('#ilv1-app [data-ilv-tab="review"]').click();await page.locator('#ilv1-app [data-ir-legacy]').click();
        await page.locator('#lo184-detail-toggle').click();
        const stat = page.locator('#lo257-insights .lo257-stat').filter({ hasText: 'Verified past plans' });
        await stat.waitFor({ state: 'visible' }); assert.equal(await stat.locator('strong').innerText(), 'Unavailable');
        txt = await page.locator('#lo257-insights').innerText();
        assert(txt.includes('Plan confirmations unavailable') && txt.includes('plan times'));
        const models = await page.evaluate(() => {
          const w = window.lifeosReadOnlyWorkspace(), a = window.LifeOSUnifiedAnalytics;
          return [undefined, () => { throw Error('unavailable'); }].map(inspect => {
            const engine = { ...a, unplacedRoutinePlans: inspect };
            return { insights: window.LifeOSInsightsV257.planSummary(w, 7, Date.now(), engine), plan: window.LifeOSPlanOverview.build(w, Date.now(), engine).planTimesUnavailable };
          });
        });
        for (const result of models) { assert.equal(result.insights.confirmationUnavailable, true); assert.equal(result.insights.past, null); assert.equal(result.plan, true); }
        if (process.env.UNPLACED_PLAN_CAPTURE) { fs.mkdirSync('docs/design/insights/current', { recursive: true }); await stat.scrollIntoViewIfNeeded(); await page.screenshot({ path: 'docs/design/insights/current/v1-unplaced-plan-' + theme + '.png' }); }
        assert.deepEqual(await page.evaluate(() => window.lifeosReadOnlyWorkspace()), before, 'Inspection does not change saved activities or plans');
        assert.equal(await page.evaluate(() => localStorage.getItem('lifeos-v4-stage21-atomic')), checkpoint);
        await page.reload(); await page.waitForFunction(() => document.body.classList.contains('lo-ca-ready'));
        assert.deepEqual(await page.evaluate(() => window.lifeosReadOnlyWorkspace()), before, 'All records survive reload');
        assert.deepEqual(errors, []);
      } finally { await context.close(); }
    }
    console.log('PASS: Today, Plan Overview and Insights withhold incomplete routine totals without changing records');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
