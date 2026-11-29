'use strict';
// Read-only projections and explicit synthetic approvals; no hosted requests.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const root = process.cwd(), origin = 'https://lifeos-today-aplus-preview.onrender.com';
const serve = route => {
  const request = route.request(), url = new URL(request.url());
  const file = path.resolve(root, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
  return url.origin === origin && request.method() === 'GET' && file.startsWith(root + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()
    ? route.fulfill({ path: file }) : route.fulfill({ status: 404, body: 'offline synthetic routine clock fixture' });
};
const cases = [
  { zone: 'Europe/Stockholm', now: '2026-03-28T12:00:00+01:00', reviewDate: '2026-03-28', start: '02:30', issue: 'does not exist', slug: 'spring' },
  { zone: 'Europe/Stockholm', now: '2026-10-24T12:00:00+02:00', reviewDate: '2026-10-24', start: '02:30', issue: 'occurs twice', endStart: '01:30', endDuration: 60, slug: 'autumn' },
  { zone: 'Australia/Lord_Howe', now: '2026-04-04T12:00:00+11:00', reviewDate: '2026-04-04', start: '01:40', issue: 'occurs twice', slug: 'half-hour' },
  { zone: 'America/New_York', now: '2026-10-31T12:00:00-04:00', reviewDate: '2026-10-31', start: '01:30', issue: 'occurs twice', slug: 'western' }
];
(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    for (const scenario of cases) for (const theme of ['dark', 'light']) {
      const context = await browser.newContext({ viewport: { width: 393, height: 780 }, isMobile: true, hasTouch: true, timezoneId: scenario.zone });
      const page = await context.newPage(), errors = [], dialogs = [];
      page.on('pageerror', error => errors.push(error.message));
      page.on('dialog', dialog => { dialogs.push(dialog.message()); return dialog.dismiss(); });
      await page.route('**/*', serve);
      const fixed = new Date(scenario.now); await page.clock.install({ time: fixed }); await page.clock.setFixedTime(fixed);
      await page.addInitScript(({ scenario, at }) => {
        if (localStorage.getItem('routine-clock-fixture')) return;
        const record = { id: 'record', name: 'Existing activity', status: 'finished', createdAt: at - 7200000, startAt: at - 7200000, endAt: at - 3600000, segments: [{ start: at - 7200000, end: at - 3600000 }] };
        const existing = { id: 'existing', name: 'Existing plan', status: 'planned', startAt: at - 10800000, endAt: at - 9000000, sessionId: null };
        const routine = (id, name, start, durationMinutes) => ({ id, name, start, durationMinutes, dayOfWeek: 0 });
        const idealRoutines = [routine('unsafe', 'Clock change routine', scenario.start, 30), routine('safe', 'Ordinary routine', '05:00', 30)];
        if (scenario.endStart) idealRoutines.push(routine('unsafe-end', 'Clock change finish', scenario.endStart, scenario.endDuration));
        localStorage.setItem('lifeos-live-v1', JSON.stringify({ version: 1, sessions: [record], schedule: [existing], events: [], todos: [], idealRoutines }));
        localStorage.setItem('routine-clock-fixture', '1');
      }, { scenario, at: +fixed });
      try {
        await page.goto(origin + '/');
        await page.waitForFunction(() => window.lifeosReadOnlyWorkspace && document.body.classList.contains('lo-ca-ready'));
        if (theme === 'light') await page.evaluate(() => document.querySelector('.lifeos-theme-toggle').click());
        await page.locator('#apTab2').click(); await page.getByRole('button', { name: 'Manage routines' }).click();
        await page.locator('#loCADialog [data-ca-routine-tools]').click(); await page.locator('#idealRoutineForm').waitFor({ state: 'visible' });
        const before = await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace()));
        await page.evaluate(date => { const day = document.getElementById('scheduleDay'); day.value = date; day.dispatchEvent(new Event('change')); document.getElementById('idealReview').click(); }, scenario.reviewDate);
        await page.evaluate(() => document.getElementById('smartIdeal').click());
        const smart = await page.locator('#smartScheduleOutput').textContent();
        assert(smart.includes('ideal preview is incomplete') && smart.includes('Ordinary routine') && !smart.includes('Clock change routine'), 'The advanced ideal preview identifies and excludes uncertain times: ' + smart);
        assert.equal(await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace())), before, 'The ideal preview is read-only');
        const list = page.locator('#idealProposalList');
        const bad = list.locator('.schedule-entry').filter({ hasText: 'Clock change routine' });
        assert.equal(await bad.count(), 1, 'The occurrence requiring review remains visible');
        assert(await bad.locator('button').isDisabled());
        const badText = await bad.innerText();
        assert(badText.includes(scenario.issue) && badText.includes('preferred ' + scenario.start) && badText.includes('unambiguous local time'), 'The blocked occurrence explains its local time: ' + badText);
        if (scenario.issue === 'does not exist') assert(!badText.includes('03:30'), 'A normalized time is not presented as the requested preference');
        if (scenario.endStart) {
          const badEnd = list.locator('.schedule-entry').filter({ hasText: 'Clock change finish' });
          assert(await badEnd.locator('button').isDisabled());
          assert((await badEnd.innerText()).includes('occurs twice'), 'An ambiguous finish also requires review');
          const readability = await page.evaluate(() => {
            const root = document.querySelector('#idealRoutineForm').closest('details');
            const nodes = [...root.querySelectorAll(':scope > summary, #idealRoutineForm label, #idealRoutineForm input, #idealRoutineForm select, #idealRoutineForm button, #idealReview, #idealProposalList .schedule-entry > span, #idealProposalList small[role="status"], #idealProposalList button:not(:disabled)')].filter(node => node.getClientRects().length && (node.textContent.trim() || node.matches('input,select')));
            const rgb = value => value.match(/[\d.]+/g).slice(0, 4).map(Number);
            const luminance = value => rgb(value).slice(0, 3).map(x => { x /= 255; return x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }).reduce((sum, x, i) => sum + x * [.2126, .7152, .0722][i], 0);
            return nodes.map(node => {
              const style = getComputedStyle(node); let surface = node;
              while (surface && rgb(getComputedStyle(surface).backgroundColor)[3] === 0) surface = surface.parentElement;
              const a = luminance(style.color), b = luminance(getComputedStyle(surface || document.body).backgroundColor);
              return { label: node.textContent.trim() || node.id, font: parseFloat(style.fontSize), contrast: (Math.max(a, b) + .05) / (Math.min(a, b) + .05) };
            });
          });
          assert(readability.length >= 12 && readability.every(item => item.font >= 12 && item.contrast >= 4.5), 'Routine review text and controls remain readable: ' + JSON.stringify({ theme, readability }));
          for (const size of [{ width: 320, height: 600 }, { width: 393, height: 460 }, { width: 412, height: 780 }]) {
            await page.setViewportSize(size);
            await page.waitForFunction(() => { const nav = document.getElementById('lifeosNavigation'), v = window.visualViewport; return nav && v && Math.abs(nav.getBoundingClientRect().bottom - (v.offsetTop + v.height)) < 2; });
            for (const control of [page.locator('#idealReview'), list.locator('.schedule-entry').filter({ hasText: 'Ordinary routine' }).locator('button')]) {
              await control.evaluate(node => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
              const g = await control.evaluate(node => { const r = node.getBoundingClientRect(), nav = document.getElementById('lifeosNavigation').getBoundingClientRect(), hit = document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2); return { width: r.width, height: r.height, top: r.top, bottom: r.bottom, navTop: nav.top, hit: hit === node || node.contains(hit) }; });
              assert(g.width >= 44 && g.height >= 44 && g.top >= 0 && g.bottom <= g.navTop + 1 && g.hit, 'Routine review actions remain reachable above navigation: ' + JSON.stringify({ theme, size, g }));
            }
            assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
          }
          await page.setViewportSize({ width: 393, height: 780 });
        }
        // The final mutation must repeat the guard even if a stale or altered UI
        // makes the disabled button clickable.
        await bad.locator('button').evaluate(button => { button.disabled = false; button.click(); });
        await page.waitForFunction(() => [...document.querySelectorAll('#idealProposalList [role="status"]')].some(node => node.textContent.includes('No plan was added')));
        assert.equal(await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace())), before, 'A clock issue cannot change saved records');
        assert.equal(await page.getByRole('dialog', { name: 'Add routine to plan?' }).count(), 0, 'The mutation guard refuses the altered control before consent');
        assert.deepEqual(dialogs, []);
        await page.evaluate(() => document.getElementById('idealReview').click());
        assert(await bad.locator('button').isDisabled(), 'A refreshed review restores the unavailable action');
        if (process.env.TODAY_ROUTINE_CLOCK_CAPTURE && scenario.slug === 'autumn') {
          await bad.scrollIntoViewIfNeeded(); fs.mkdirSync('docs/design/today/current', { recursive: true });
          await page.screenshot({ path: 'docs/design/today/current/v1-routine-clock-review-' + theme + '.png' });
        }
        if (scenario.slug === 'spring' && theme === 'dark') {
          await page.evaluate(() => { window.__routineClockIssue = window.LifeOSIdealPlanning.clockIssue; delete window.LifeOSIdealPlanning.clockIssue; document.getElementById('idealReview').click(); });
          const unavailable = list.locator('.schedule-entry').filter({ hasText: 'Ordinary routine' });
          assert(await unavailable.locator('button').isDisabled());
          assert((await unavailable.innerText()).includes('clock-change review is unavailable'));
          assert.equal(await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace())), before, 'Unavailable validation fails closed without a write');
          await page.evaluate(() => { window.LifeOSIdealPlanning.clockIssue = window.__routineClockIssue; delete window.__routineClockIssue; document.getElementById('idealReview').click(); });
        }
        const good = list.locator('.schedule-entry').filter({ hasText: 'Ordinary routine' });
        assert(await good.locator('button').isEnabled(), 'An ordinary occurrence remains available');
        await good.locator('button').click();
        const consent = page.getByRole('dialog', { name: 'Add routine to plan?' }); await consent.waitFor({ state: 'visible' });
        await consent.getByRole('button', { name: 'Add to plan' }).click();
        await page.waitForFunction(() => window.lifeosReadOnlyWorkspace().schedule.some(plan => plan.name === 'Ordinary routine'));
        const after = await page.evaluate(() => window.lifeosReadOnlyWorkspace()), original = JSON.parse(before), added = after.schedule.find(plan => plan.name === 'Ordinary routine');
        assert.equal(added.endAt - added.startAt, 30 * 60000);
        assert.equal(await page.evaluate(at => new Date(at).getHours(), added.startAt), 5);
        assert.deepEqual(after.sessions, original.sessions); assert.deepEqual(after.idealRoutines, original.idealRoutines);
        assert.deepEqual(after.schedule.filter(plan => plan.id !== added.id), original.schedule);
        await page.reload(); await page.waitForFunction(() => window.lifeosReadOnlyWorkspace?.().schedule.some(plan => plan.name === 'Ordinary routine'));
        const saved = await page.evaluate(() => window.lifeosReadOnlyWorkspace());
        assert.equal(saved.schedule.filter(plan => plan.name === 'Ordinary routine').length, 1);
        assert(!saved.schedule.some(plan => /Clock change/.test(plan.name)));
        assert.deepEqual(saved.sessions, original.sessions);
        const comparison = await page.evaluate(() => { const api = window.LifeOSPlanConcept; return api.compareModel(window.lifeosReadOnlyWorkspace(), api.week(Date.now()), 7, Date.now()); });
        assert(comparison.idealUnavailable && comparison.idealIssue.includes('clock-change'));
        assert.equal(comparison.totals.ideal, null); assert(comparison.series.every(day => day.ideal === null));
        assert(comparison.idealRows.every(row => row.name === 'Ordinary routine'), 'Uncertain ideal times do not enter the comparison');
        await page.waitForFunction(() => window.LifeOSThreeViewV57 && window.LifeOSPredictivePreviewV56 && window.LifeOSPersonalPlanner && window.LifeOSActivityTimelineV54 && window.lifeosScheduleComparisonV40?.analyze);
        const legacy = await page.evaluate(() => window.LifeOSThreeViewV57.compare(window.lifeosReadOnlyWorkspace(), Date.now(), window.LifeOSPredictivePreviewV56, window.LifeOSPersonalPlanner, window.LifeOSActivityTimelineV54));
        assert(legacy.error && legacy.error.includes('clock-change or recovery review'), 'Legacy comparison cannot issue incomplete conflict evidence');
        const v40 = await page.evaluate(() => window.lifeosScheduleComparisonV40.analyze(window.lifeosReadOnlyWorkspace(), Date.now()));
        assert(v40.ideal.incomplete && v40.ideal.clockIssues > 0);
        assert.equal(v40.ideal.minutes, null); assert.equal(v40.ideal.overlaps, null); assert.equal(v40.ideal.conflicts, null);
        assert(v40.ideal.items.every(row => row.name === 'Ordinary routine'), 'Legacy ideal comparison excludes uncertain times');
        const projected = await page.evaluate(() => {
          const engine = window.LifeOSPersonalPlanner, from = new Date(); from.setHours(0, 0, 0, 0); const end = new Date(from); end.setDate(end.getDate() + 7);
          const result = engine.build({ routines: window.lifeosReadOnlyWorkspace().idealRoutines, schedule: [], sessions: [], from: +from, to: +end });
          let refused = false; try { engine.approve(result.proposals[0], [], 'not-saved', Date.now()); } catch (_) { refused = true; }
          return { result, refused };
        });
        assert(projected.result.idealIncomplete && projected.result.idealIssueCount > 0 && projected.refused);
        assert(projected.result.proposals.every(row => row.name === 'Ordinary routine' && row.idealIncomplete), 'The old proposal model excludes uncertain times and cannot approve a partial result');
        await page.evaluate(() => document.getElementById('personalReviewWeek').click());
        assert((await page.locator('#personalCompletionResults').textContent()).includes('list is incomplete and cannot be approved'), 'The old review screen discloses incomplete proposals');
        if (scenario.slug === 'spring' && theme === 'dark') {
          await page.waitForFunction(() => document.querySelector('#lo40Compare [data-lo40-tab="ideal"]'));
          await page.evaluate(() => document.querySelector('#lo40Compare [data-lo40-tab="ideal"]').click());
          const oldView = await page.locator('#lo40Compare').textContent();
          assert(oldView.includes('ideal comparisons are incomplete') && oldView.includes('—'), 'The legacy view discloses incomplete totals');
        }
        await page.locator('#lifeosNavigation [data-view="schedule"]').click();
        await page.waitForSelector('#lifeosPlanOverview[data-ready="true"]');
        if (scenario.slug === 'spring' && theme === 'dark') {
          await page.waitForFunction(() => document.getElementById('v7-plan-tab-ideal'));
          await page.evaluate(() => document.getElementById('v7-plan-tab-ideal').click());
          await page.waitForFunction(() => document.getElementById('v7IntegratedWeekPreview')?.textContent.includes('unavailable'));
          assert((await page.locator('#v7-plan-panel-ideal').textContent()).includes('list is incomplete and cannot be approved'), 'The old ideal card discloses incomplete proposals');
        }
        await page.locator('[data-v136-tab="compare"]:visible').first().click();
        const compare = page.locator('#paCompare');
        assert((await compare.innerText()).includes('Ideal comparisons are unavailable for this period'));
        assert.equal(await compare.locator('.pa-total').filter({ hasText: 'Ideal' }).locator('strong').innerText(), '—');
        const bars = await compare.locator('.pa-category-bars .pa-ideal').evaluateAll(nodes => nodes.map(node => node.style.width));
        assert(bars.every(width => width === '0%'), 'Unavailable ideal category values cannot appear as partial bars');
        if (scenario.slug === 'autumn') {
          assert((await compare.locator('.pa-chart-axis').innerText()).includes('0.75h'), 'The fixture exercises fractional-hour axis labels');
          for (const width of [320, 393, 412]) for (const font of ['Arial, sans-serif', 'monospace']) {
            await page.setViewportSize({ width, height: 780 });
            await compare.evaluate((node, value) => { node.style.fontFamily = value; }, font);
            const axis = await compare.locator('.pa-chart-axis').evaluate(node => {
              const box = node.getBoundingClientRect(), chart = node.nextElementSibling.getBoundingClientRect();
              return [...node.querySelectorAll('span')].map(label => { const r = label.getBoundingClientRect(), range = document.createRange(); range.selectNodeContents(label); return { text: label.textContent, lines: range.getClientRects().length, left: r.left, right: r.right, axisLeft: box.left, axisRight: box.right, chartLeft: chart.left, font: parseFloat(getComputedStyle(label).fontSize), clipped: label.scrollWidth > label.clientWidth + 1 }; });
            });
            assert(axis.length === 5 && axis.every(label => label.lines === 1 && label.font >= 12 && label.left >= label.axisLeft - 1 && label.right <= label.axisRight + 1 && label.axisRight <= label.chartLeft + 1 && !label.clipped), 'Fractional-hour ticks stay readable and outside the chart: ' + JSON.stringify({ theme, width, font, axis }));
          }
          await compare.evaluate(node => { node.style.fontFamily = ''; }); await page.setViewportSize({ width: 393, height: 780 });
        }
        if (process.env.TODAY_ROUTINE_CLOCK_CAPTURE && scenario.slug === 'autumn') {
          await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
          await page.screenshot({ path: 'docs/design/today/current/v1-routine-clock-compare-' + theme + '.png' });
        }
        assert.equal(await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace())), JSON.stringify(saved), 'Comparison is read-only');
        assert.deepEqual(errors, []); assert.deepEqual(dialogs, []);
      } finally { await context.close(); }
    }
    console.log('PASS: routine clock-change review, guarded approval, ordinary occurrence, saved records and reload');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
