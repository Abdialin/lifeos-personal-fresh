'use strict';
// Every request is intercepted; all records below are synthetic.
const { chromium } = require('playwright');
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const analytics = require('../lifeos_unified_analytics.js');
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
      const context = await browser.newContext({ viewport: { width: 393, height: 780 }, isMobile: true, hasTouch: true, timezoneId: 'Europe/Stockholm' });
      const page = await context.newPage(), errors = [];
      try {
        page.on('pageerror', error => errors.push(error.message));
        await page.route('**/*', serve);
        const now = new Date('2026-11-26T16:00:00+01:00');
        await page.clock.install({ time: now }); await page.clock.setFixedTime(now);
        const t = time => Date.parse('2026-11-26T' + time + '+01:00');
        const plan = (id, name, start, end, extra = {}) => ({ id, name, startAt: t(start), endAt: t(end), status: 'planned', sessionId: null, ...extra });
        const original = plan('changed', 'Original appointment', '12:00:00', '13:00:00');
        const changed = { ...original, name: 'Changed appointment', status: 'completed', updatedAt: t('14:00:00'), planOutcomeAuditV1: [{ action: 'commitment-confirm', at: t('14:00:00'), previousStatus: 'planned', reviewedFingerprint: analytics.commitmentReviewFingerprint(original) }] };
        const records = { version: 1, sessions: [], events: [], todos: [{ id: 'task', name: 'Prepare study notes', due: '2026-11-26', done: false }], schedule: [
          plan('complete', 'University lecture and study session', '08:00:00', '09:00:00', { status: 'completed' }),
          plan('unverified', 'Earlier appointment', '10:00:00', '11:00:00'), changed,
          plan('future', 'Evening appointment', '17:00:00', '18:00:00')
        ] };
        await page.addInitScript(data => { if (!localStorage.getItem('agenda-indicator-fixture')) { localStorage.setItem('lifeos-live-v1', JSON.stringify(data)); localStorage.setItem('agenda-indicator-fixture', '1'); } }, records);
        await page.goto(origin + '/');
        await page.waitForFunction(() => document.body.classList.contains('lo-ca-ready') && window.lifeosTodayAPlusSnapshot);
        if (theme === 'light') await page.locator('#todayAPlus .ap-header button').click();
        const before = await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace()));
        const checkpoint = await page.evaluate(() => localStorage.getItem('lifeos-v4-stage21-atomic'));
        await page.locator('#apTab2').click();
        const card = page.locator('#apPage2 .ap-v1-next-card');
        await card.locator('[data-ap-agenda-commitments]').click();
        const row = id => card.locator('#apAgendaCommitments [data-ap-detail="plan"][data-ap-key="' + id + '"]');
        assert((await row('complete').innerText()).includes('Marked completed'));
        assert((await row('unverified').innerText()).includes('Unverified'));
        assert((await row('changed').innerText()).includes('Confirmation needs review'));
        assert.equal(await row('complete').locator('.ap-v1-commitment-status').count(), 1, 'Only an explicitly completed record gets the decorative check');
        for (const id of ['unverified', 'changed', 'future']) assert.equal(await row(id).locator('.ap-v1-commitment-status').count(), 0, 'A check must not imply completion for ' + id);
        assert.equal(await row('complete').locator('.ap-v1-commitment-status').getAttribute('aria-hidden'), 'true', 'Status text remains the accessible description');
        for (const size of [{ width: 320, height: 600 }, { width: 393, height: 460 }, { width: 393, height: 780 }]) {
          await page.setViewportSize(size);
          await page.waitForFunction(() => { const nav = document.getElementById('lifeosNavigation')?.getBoundingClientRect(), v = window.visualViewport; return nav && v && Math.abs(nav.bottom - (v.offsetTop + v.height)) < 2; });
          await row('complete').evaluate(node => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
          const layout = await row('complete').evaluate(node => {
            const r = node.getBoundingClientRect(), copy = node.querySelector('.ap-v1-commitment-copy').getBoundingClientRect(), icon = node.querySelector('.ap-v1-commitment-status').getBoundingClientRect(), nav = document.getElementById('lifeosNavigation').getBoundingClientRect(), hit = document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2);
            const color = value => value.match(/[\d.]+/g).slice(0, 3).map(Number).map(v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }).reduce((n, v, i) => n + v * [.2126, .7152, .0722][i], 0);
            const a = color(getComputedStyle(node.querySelector('.ap-v1-commitment-status')).color), b = color(getComputedStyle(node).backgroundColor);
            return { width: r.width, height: r.height, bottom: r.bottom, nav: nav.top, iconWidth: icon.width, iconHeight: icon.height, copyRight: copy.right, iconLeft: icon.left, hit: hit === node || node.contains(hit), contrast: (Math.max(a, b) + .05) / (Math.min(a, b) + .05) };
          });
          assert(layout.width >= 44 && layout.height >= 44 && layout.bottom <= layout.nav + 1 && layout.iconWidth >= 18 && layout.iconHeight >= 18 && layout.copyRight <= layout.iconLeft + 1 && layout.hit && layout.contrast >= 3, 'Completed item remains readable and reachable: ' + JSON.stringify({ theme, size, layout }));
        }
        if (process.env.TODAY_AGENDA_COMPLETION_CAPTURE) {
          await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
          await page.waitForFunction(() => scrollY === 0);
          fs.mkdirSync('docs/design/today/current', { recursive: true });
          await page.screenshot({ path: 'docs/design/today/current/v1-agenda-completion-indicators-' + theme + '.png' });
        }
        await row('complete').focus(); await page.keyboard.press('Enter');
        assert((await page.locator('#caDialogBody').innerText()).includes('University lecture and study session'));
        await page.locator('#loCADialog [data-ca-close]').last().click();
        assert.equal(await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace())), before);
        assert.equal(await page.evaluate(() => localStorage.getItem('lifeos-v4-stage21-atomic')), checkpoint);
        await page.reload(); await page.waitForFunction(() => window.lifeosTodayAPlusSnapshot && document.body.classList.contains('lo-ca-ready'));
        await page.locator('#apTab2').click(); await page.locator('#apPage2 [data-ap-agenda-commitments]').click();
        assert.equal(await row('complete').locator('.ap-v1-commitment-status').count(), 1);
        assert.equal(await row('changed').locator('.ap-v1-commitment-status').count(), 0);
        assert.equal(await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace())), before);
        assert.deepEqual(errors, []);
      } finally { await context.close(); }
    }
    const duplicateContext = await browser.newContext({ viewport: { width: 393, height: 780 }, timezoneId: 'Europe/Stockholm' });
    try {
      const page = await duplicateContext.newPage(); await page.route('**/*', serve);
      const now = new Date('2026-11-26T16:00:00+01:00'); await page.clock.install({ time: now }); await page.clock.setFixedTime(now);
      await page.addInitScript(() => { const t = s => Date.parse('2026-11-26T' + s + '+01:00'), plan = (name, status, start) => ({ id: 'shared', name, status, startAt: t(start), endAt: t(start) + 1800000, sessionId: null }); localStorage.setItem('lifeos-live-v1', JSON.stringify({ version: 1, sessions: [], events: [], todos: [], schedule: [plan('Ambiguous completion', 'completed', '08:00:00'), plan('Another saved plan', 'planned', '09:00:00')] })); });
      await page.goto(origin + '/'); await page.waitForFunction(() => document.body.classList.contains('lo-ca-ready') && window.lifeosTodayAPlusSnapshot);
      const before = await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace())); await page.locator('#apTab2').click();
      const card = page.locator('#apPage2 .ap-v1-next-card'); await card.locator('[data-ap-agenda-commitments]').click();
      assert((await card.innerText()).includes('Identifier needs review'));
      assert.equal(await card.locator('.ap-v1-commitment-status').count(), 0, 'A shared identifier must never acquire the completed cue');
      assert.equal(await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace())), before);
    } finally { await duplicateContext.close(); }
    console.log('PASS: Agenda completion indicators reflect only saved completion, stay accessible and preserve records');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
