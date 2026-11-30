'use strict';
// Every request is intercepted; all plans and tasks are synthetic.
const { chromium } = require('playwright');
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const root = process.cwd(), origin = 'https://lifeos-today-aplus-preview.onrender.com';
const serve = route => {
  const request = route.request(), url = new URL(request.url());
  const file = path.resolve(root, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
  return url.origin === origin && request.method() === 'GET' && file.startsWith(root + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()
    ? route.fulfill({ path: file }) : route.fulfill({ status: 404, body: 'offline synthetic Agenda fixture' });
};
(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    for (const theme of ['dark', 'light']) {
      const context = await browser.newContext({ viewport: { width: 393, height: 780 }, isMobile: true, hasTouch: true, timezoneId: 'Europe/Stockholm' }), page = await context.newPage(), errors = [];
      try {
        page.on('pageerror', error => errors.push(error.message)); await page.route('**/*', serve);
        const now = new Date('2026-11-26T16:00:00+01:00'); await page.clock.install({ time: now }); await page.clock.setFixedTime(now);
        await page.addInitScript(() => {
          if (localStorage.getItem('small-agenda-fixture')) return;
          const t = value => Date.parse('2026-11-26T' + value + '+01:00');
          const schedule = [
            { id: 'earlier', name: 'Team meeting', startAt: t('10:00:00'), endAt: t('10:30:00'), status: 'completed', sessionId: null },
            { id: 'later', name: 'Dinner with family', startAt: t('18:30:00'), endAt: t('19:30:00'), status: 'planned', sessionId: null }
          ];
          const names = ['Finish study notes', 'Plan next week', 'Reply to emails', 'Update training plan'];
          const todos = names.map((name, i) => ({ id: 'task-' + i, name, due: '2026-11-26', done: i === 0 || i === 2 }));
          localStorage.setItem('lifeos-live-v1', JSON.stringify({ version: 1, sessions: [], events: [], schedule, todos })); localStorage.setItem('small-agenda-fixture', '1');
        });
        await page.goto(origin + '/'); await page.waitForFunction(() => document.body.classList.contains('lo-ca-ready') && window.lifeosTodayAPlusSnapshot);
        if (theme === 'light') await page.locator('#todayAPlus .ap-header button').click();
        const before = await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace())), checkpoint = await page.evaluate(() => localStorage.getItem('lifeos-v4-stage21-atomic'));
        await page.locator('#apTab2').click();
        const card = page.locator('#apPage2 .ap-v1-next-card'), rows = card.locator('#apAgendaCommitments [data-ap-detail="plan"]');
        assert.equal(await card.locator('h3').innerText(), 'Commitments (2)');
        assert.deepEqual(await rows.evaluateAll(nodes => nodes.map(node => node.dataset.apKey)), ['earlier', 'later'], 'A two-commitment day should show both entries without opening View all');
        assert((await rows.nth(0).innerText()).includes('Marked completed')); assert((await rows.nth(1).innerText()).includes('In 2h 30m'));
        assert.equal(await rows.nth(0).locator('.ap-v1-commitment-status').count(), 1);
        for (const size of [{ width: 320, height: 600 }, { width: 393, height: 460 }, { width: 393, height: 780 }]) {
          await page.setViewportSize(size);
          await page.waitForFunction(() => { const nav = document.getElementById('lifeosNavigation')?.getBoundingClientRect(), v = window.visualViewport; return nav && v && Math.abs(nav.bottom - (v.offsetTop + v.height)) < 2; });
          for (const item of [rows.nth(0), rows.nth(1)]) {
            await item.evaluate(node => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
            const g = await item.evaluate(node => { const r = node.getBoundingClientRect(), nav = document.getElementById('lifeosNavigation').getBoundingClientRect(), hit = document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2), copy = node.querySelector('.ap-v1-commitment-copy'); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, nav: nav.top, height: r.height, hit: hit === node || node.contains(hit), clipped: [...copy.children].some(child => child.scrollWidth > child.clientWidth + 1 || child.scrollHeight > child.clientHeight + 1) }; });
            assert(g.left >= 0 && g.right <= size.width + 1 && g.top >= 0 && g.bottom <= g.nav + 1 && g.height >= 44 && g.hit && !g.clipped, 'Both plan actions remain readable and accessible: ' + JSON.stringify({ theme, size, g }));
          }
        }
        if (process.env.TODAY_SMALL_AGENDA_CAPTURE) { await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' })); await page.waitForFunction(() => scrollY === 0); fs.mkdirSync('docs/design/today/current', { recursive: true }); await page.screenshot({ path: 'docs/design/today/current/v1-agenda-small-day-' + theme + '.png' }); }
        await rows.nth(0).focus(); await page.keyboard.press('Enter'); assert((await page.locator('#caDialogBody').innerText()).includes('Team meeting')); await page.locator('#loCADialog [data-ca-close]').last().click();
        await card.locator('.ap-v1-next-actions summary').click(); assert(await card.getByRole('button', { name: 'Start now' }).isVisible()); assert(await card.getByRole('button', { name: 'Remind me' }).isVisible()); await card.locator('.ap-v1-next-actions summary').click();
        assert.equal(await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace())), before); assert.equal(await page.evaluate(() => localStorage.getItem('lifeos-v4-stage21-atomic')), checkpoint);
        await page.reload(); await page.waitForFunction(() => document.body.classList.contains('lo-ca-ready') && window.lifeosTodayAPlusSnapshot); await page.locator('#apTab2').click();
        assert.deepEqual(await rows.evaluateAll(nodes => nodes.map(node => node.dataset.apKey)), ['earlier', 'later']); assert.equal(await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace())), before); assert.deepEqual(errors, []);
      } finally { await context.close(); }
    }
    for (const scenario of ['earlier only', 'upcoming tomorrow']) {
      const context = await browser.newContext({ viewport: { width: 393, height: 780 }, timezoneId: 'Europe/Stockholm' }), page = await context.newPage();
      try {
        await page.route('**/*', serve); const now = new Date('2026-11-26T16:00:00+01:00'); await page.clock.install({ time: now }); await page.clock.setFixedTime(now);
        await page.addInitScript(kind => { const t = value => Date.parse(value + '+01:00'), plan = (id, name, start, end, status = 'planned') => ({ id, name, startAt: t(start), endAt: t(end), status, sessionId: null }); const schedule = [plan('earlier', 'Earlier appointment', '2026-11-26T10:00:00', '2026-11-26T11:00:00', 'completed')]; if (kind === 'earlier only') schedule.push(plan('unverified', 'Unverified appointment', '2026-11-26T13:00:00', '2026-11-26T14:00:00')); else schedule.push(plan('tomorrow', 'Tomorrow appointment', '2026-11-27T10:00:00', '2026-11-27T11:00:00'), plan('tomorrow-later', 'Later tomorrow', '2026-11-27T12:00:00', '2026-11-27T13:00:00')); localStorage.setItem('lifeos-live-v1', JSON.stringify({ version: 1, sessions: [], events: [], todos: [], schedule })); }, scenario);
        await page.goto(origin + '/'); await page.waitForFunction(() => document.body.classList.contains('lo-ca-ready') && window.lifeosTodayAPlusSnapshot); const before = await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace())); await page.locator('#apTab2').click();
        const card = page.locator('#apPage2 .ap-v1-next-card');
        if (scenario === 'earlier only') { assert.deepEqual(await card.locator('#apAgendaCommitments [data-ap-detail="plan"]').evaluateAll(nodes => nodes.map(node => node.dataset.apKey)), ['earlier', 'unverified']); assert((await card.innerText()).includes('Unverified')); }
        else assert.deepEqual(await card.locator('#apAgendaCommitments [data-ap-detail="plan"]').evaluateAll(nodes => nodes.map(node => node.dataset.apKey)), ['tomorrow', 'tomorrow-later'], 'Upcoming commitments outside today remain available');
        assert.equal(await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace())), before);
      } finally { await context.close(); }
    }
    console.log('PASS: a small day shows both saved commitments and retains existing actions without writes');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
