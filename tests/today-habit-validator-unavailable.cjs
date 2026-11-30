'use strict';
// Only synthetic local records; all network requests are intercepted.
const { chromium } = require('playwright');
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const root = process.cwd(), origin = 'https://lifeos-today-aplus-preview.onrender.com';
const serve = route => {
  const request = route.request(), url = new URL(request.url()), file = path.resolve(root, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
  return url.origin === origin && request.method() === 'GET' && file.startsWith(root + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()
    ? route.fulfill({ path: file }) : route.fulfill({ status: 404, body: 'offline habit-validation fixture' });
};
(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    for (const theme of ['dark', 'light']) {
      const context = await browser.newContext({ viewport: { width: 393, height: 780 }, isMobile: true, hasTouch: true, timezoneId: 'Europe/Stockholm' });
      const page = await context.newPage(), errors = [];
      try {
        page.on('pageerror', error => errors.push(error.message)); await page.route('**/*', serve);
        const now = new Date('2026-11-26T16:00:00+01:00'); await page.clock.install({ time: now }); await page.clock.setFixedTime(now);
        await page.addInitScript(() => {
          if (localStorage.getItem('habit-validator-fixture')) return;
          const habitDefinitions = [{ id: 'read', title: 'Read', startDate: '2026-11-26', everyDays: 1 }, { id: 'stretch', title: 'Stretch', startDate: '2026-11-26', everyDays: 1 }];
          const habitChecks = [{ id: 'read-check', habitId: 'read', date: '2026-11-26', done: true, checkSource: 'manual', createdAt: 1 }, { id: 'old-check', habitId: 'stretch', date: '2026-11-25', done: true, createdAt: 1 }];
          const personalLogs = [{ id: 'routine-log', date: '2026-11-26', category: 'Study', minutes: 10 }];
          localStorage.setItem('lifeos-live-v1', JSON.stringify({ version: 1, sessions: [], events: [], schedule: [], todos: [], personalLogs, habitDefinitions, habitChecks }));
          localStorage.setItem('habit-validator-fixture', '1');
        });
        await page.goto(origin + '/');
        await page.waitForFunction(() => document.body.classList.contains('lo-ca-ready') && window.lifeosHabitIdentityIssue && window.lifeosHabitToggleToday && window.lifeosSocialHabitBridge?.read);
        if (theme === 'light') await page.locator('#todayAPlus .ap-header button').click();
        const saved = () => page.evaluate(() => JSON.stringify(window.lifeosSocialHabitBridge.read()));
        const before = await saved(), checkpoint = await page.evaluate(() => localStorage.getItem('lifeos-v4-stage21-atomic'));
        await page.locator('#apTab2').click();
        const input = page.locator('#apPage2 [data-ap-live-habit="read"]');
        assert(await input.isChecked() && await input.isEnabled());
        await page.evaluate(() => {
          window.__habitValidator = window.lifeosHabitIdentityIssue; delete window.lifeosHabitIdentityIssue;
          const node = document.querySelector('#apPage2 [data-ap-live-habit="read"]'); node.checked = false; node.dispatchEvent(new Event('change', { bubbles: true }));
        });
        assert.equal(await saved(), before, 'A stale action cannot modify a check after validation disappears');
        assert(await input.isDisabled(), 'An unavailable validator makes the stale control read-only');
        await page.evaluate(() => { window.lifeosHabitIdentityIssue = window.__habitValidator; });
        await page.waitForFunction(() => { const node = document.querySelector('#apPage2 [data-ap-live-habit="read"]'); return node && !node.disabled && node.checked; });
        const disclosure = page.locator('#apPage2 .ap-v1-agenda-habits details.ap-v1-routines');
        await disclosure.locator('summary').click(); assert(await disclosure.evaluate(node => node.open));
        for (const mode of ['missing', 'throws', 'invalid']) {
          await page.locator('#apTab0').click();
          const stableLiveCard = await page.locator('#apPage0 .ap-v1-live-card').elementHandle();
          await page.evaluate(mode => { if (mode === 'missing') delete window.lifeosHabitIdentityIssue; else window.lifeosHabitIdentityIssue = mode === 'throws' ? () => { throw Error('synthetic validation failure'); } : () => undefined; }, mode);
          await page.waitForFunction(() => !!document.querySelector('#apPage0 .ap-v1-life-areas [aria-label="Habits checked is unavailable; saved habit checks need review."]'), null, { timeout: 5000 });
          assert(await stableLiveCard.evaluate(node => node.isConnected && node === document.querySelector('#apPage0 .ap-v1-live-card')), 'A validator change must not recreate the unrelated live control');
          await page.locator('#apTab2').click();
          await page.waitForFunction(() => [...document.querySelectorAll('#apPage2 .ap-v1-agenda-compact h3')].some(node => node.textContent.includes('Habits') && node.textContent.includes('need review')), null, { timeout: 5000 });
          const count = await page.locator('#apPage2 .ap-v1-agenda-habits .ap-v1-agenda-count').innerText();
          assert(!count.includes('0 confirmed'), 'An unverifiable checked habit must not be presented as zero confirmed');
          assert(await input.isDisabled(), mode + ' validation must not leave the check editable');
          assert.equal(await input.getAttribute('aria-label'), 'Review needed for Read');
          assert(await disclosure.evaluate(node => node.open), 'A passive validation refresh must retain an open routine-record disclosure');
          const direct = await input.evaluate(node => window.lifeosHabitToggleToday(node.dataset.apLiveHabit, node.dataset.apHabitDay, node.dataset.apHabitRevision, node.dataset.apHabitDefinition));
          assert.equal(direct.ok, false, mode + ' validation must also refuse the shared mutation entry point');
          await input.evaluate(node => { node.checked = false; node.dispatchEvent(new Event('change', { bubbles: true })); });
          assert.equal(await saved(), before, mode + ' validation must preserve current and historical checks');
          assert.equal(await page.evaluate(() => localStorage.getItem('lifeos-v4-stage21-atomic')), checkpoint);
          if (mode === 'missing') {
            for (const size of [{ width: 320, height: 600 }, { width: 393, height: 460 }, { width: 393, height: 780 }]) {
              await page.setViewportSize(size);
              await page.waitForFunction(() => { const nav = document.getElementById('lifeosNavigation')?.getBoundingClientRect(), v = window.visualViewport; return nav && v && Math.abs(nav.bottom - (v.offsetTop + v.height)) < 2; });
              for (const locator of [page.locator('#apPage2 .ap-v1-agenda-habits .ap-v1-agenda-count'), page.locator('#apHabitMessage')]) {
                await locator.evaluate(node => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
                const bounds = await locator.evaluate(node => { const r = node.getBoundingClientRect(), nav = document.getElementById('lifeosNavigation').getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, navTop: nav.top, font: parseFloat(getComputedStyle(node).fontSize), clipped: node.scrollWidth > node.clientWidth + 1 || node.scrollHeight > node.clientHeight + 1 }; });
                assert(bounds.left >= 0 && bounds.right <= size.width + 1 && bounds.top >= 0 && bounds.bottom <= bounds.navTop + 1 && bounds.font >= 12 && !bounds.clipped, 'The review state stays legible above navigation: ' + JSON.stringify({ theme, size, bounds }));
              }
            }
          }
          await page.locator('#apTab0').click();
          const overview = page.locator('#apPage0 .ap-v1-life-areas').getByRole('group', { name: 'Habits checked is unavailable; saved habit checks need review.' });
          assert((await overview.innerText()).includes('Review'), 'Overview must withhold the unsafe habit total');
          await page.locator('#apTab2').click();
          if (process.env.TODAY_HABIT_VALIDATOR_CAPTURE && mode === 'missing') {
            fs.mkdirSync('docs/design/today/current', { recursive: true });
            await input.locator('xpath=ancestor::section[1]').scrollIntoViewIfNeeded();
            await page.screenshot({ path: 'docs/design/today/current/v1-agenda-habit-validator-' + theme + '.png' });
          }
          await page.evaluate(() => { window.lifeosHabitIdentityIssue = window.__habitValidator; });
          await page.waitForFunction(() => { const node = document.querySelector('#apPage2 [data-ap-live-habit="read"]'); return node && !node.disabled && node.checked; }, null, { timeout: 5000 });
        }
        await input.uncheck();
        await page.waitForFunction(() => window.lifeosSocialHabitBridge.read().habitChecks.find(row => row.id === 'read-check')?.done === false);
        await page.reload();
        await page.waitForFunction(() => window.lifeosSocialHabitBridge?.read()?.habitChecks.find(row => row.id === 'read-check')?.done === false);
        assert.equal(await page.evaluate(() => window.lifeosSocialHabitBridge.read().habitChecks.find(row => row.id === 'old-check')?.done), true);
        assert.deepEqual(errors, []);
      } finally { await context.close(); }
    }
    console.log('PASS: unavailable habit validation withholds Today totals and actions, preserves records and recovers when restored');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
