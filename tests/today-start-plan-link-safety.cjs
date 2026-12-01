'use strict';
// Isolated synthetic records only: all requests are served from this checkout.
const { chromium } = require('playwright');
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const root = process.cwd(), origin = 'https://lifeos-today-aplus-preview.onrender.com';
const serve = route => {
  const request = route.request(), url = new URL(request.url());
  const file = path.resolve(root, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
  return url.origin === origin && request.method() === 'GET' && file.startsWith(root + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()
    ? route.fulfill({ path: file }) : route.fulfill({ status: 404, body: 'offline synthetic fixture' });
};
const time = value => Date.parse('2026-11-26T' + value + '+01:00');
const planned = { id: 'plan', name: 'Research commitment', status: 'planned', sessionId: null, startAt: time('17:00:00'), endAt: time('18:00:00'), reminder: false };
const earlier = { id: 'existing', name: 'Earlier research', status: 'finished', plannedId: 'plan', createdAt: time('14:00:00'), startAt: time('14:00:00'), endAt: time('15:00:00'), segments: [{ start: time('14:00:00'), end: time('15:00:00') }] };
(async () => {
  const browser = await chromium.launch({ headless: true });
  async function setup(sessions, theme = 'dark') {
    const context = await browser.newContext({ viewport: { width: 393, height: 780 }, isMobile: true, hasTouch: true, timezoneId: 'Europe/Stockholm' });
    const page = await context.newPage(), errors = [];
    page.on('pageerror', error => errors.push(error.message)); await page.route('**/*', serve);
    const now = new Date('2026-11-26T16:00:00+01:00'); await page.clock.install({ time: now }); await page.clock.setFixedTime(now);
    await page.addInitScript(({ plan, sessions }) => { if (!localStorage.getItem('link-safety-fixture')) { localStorage.setItem('lifeos-live-v1', JSON.stringify({ version: 1, schedule: [plan], sessions, events: [], todos: [] })); localStorage.setItem('link-safety-fixture', '1'); } }, { plan: planned, sessions });
    await page.goto(origin + '/'); await page.waitForFunction(() => document.body.classList.contains('lo-ca-ready') && window.lifeosTodayAPlusAction && window.LifeOSUnifiedAnalytics?.planLinkIndex);
    if (theme === 'light') await page.evaluate(() => document.querySelector('.lifeos-theme-toggle').click());
    return { context, page, errors };
  }
  try {
    for (const theme of ['dark', 'light']) {
      const { context, page, errors } = await setup([earlier], theme);
      try {
        const before = await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace()));
        const checkpoint = await page.evaluate(() => localStorage.getItem('lifeos-v4-stage21-atomic'));
        const direct = await page.evaluate(() => { const plan = window.lifeosReadOnlyWorkspace().schedule[0]; return window.lifeosTodayAPlusAction('start-plan', plan.id, JSON.stringify(plan)); });
        assert.equal(direct, false, 'A reverse-only existing activity must not create another linked timer');
        assert.equal(await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace())), before);
        assert.equal(await page.evaluate(() => localStorage.getItem('lifeos-v4-stage21-atomic')), checkpoint);
        const activation = await page.evaluate(() => { const plan = window.lifeosReadOnlyWorkspace().schedule[0], detail = { type: 'start', id: plan.id, expected: JSON.stringify(plan) }; window.dispatchEvent(new CustomEvent('lifeos-v76-activation', { detail })); return detail.result; });
        assert.equal(activation.ok, false, 'The planned notification action uses the same safe start boundary');
        assert(activation.message.includes('link needs review'), 'The notification action explains why no timer was created');
        assert.equal(await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace())), before);
        await page.locator('#apTab2').click();
        const card = page.locator('#apPage2 .ap-v1-next-card');
        assert((await card.innerText()).includes('Activity link needs review'), 'The reason for withholding Start now is visible');
        assert.equal(await card.locator('[data-ap-live-action="start-plan"]').count(), 0);
        assert.equal(await card.locator('[data-ap-live-action="reminder"]').count(), 1, 'The independent reminder remains available');
        for (const size of [{ width: 320, height: 600 }, { width: 393, height: 460 }, { width: 393, height: 780 }]) {
          await page.setViewportSize(size);
          const button = card.locator('[data-ap-detail="plan"][data-ap-key="plan"]').first();
          await button.evaluate(node => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
          const geometry = await button.evaluate(node => { const rect = node.getBoundingClientRect(), nav = document.getElementById('lifeosNavigation').getBoundingClientRect(), hit = document.elementFromPoint((rect.left + rect.right) / 2, (rect.top + rect.bottom) / 2); return { width: rect.width, height: rect.height, top: rect.top, bottom: rect.bottom, nav: nav.top, hit: hit === node || node.contains(hit), clipped: [...node.querySelectorAll('.ap-v1-commitment-copy>*')].some(child => child.scrollWidth > child.clientWidth + 1 || child.scrollHeight > child.clientHeight + 1), overflow: document.documentElement.scrollWidth > innerWidth + 1 }; });
          assert(geometry.width >= 44 && geometry.height >= 44 && geometry.top >= 0 && geometry.bottom <= geometry.nav + 1 && geometry.hit && !geometry.clipped && !geometry.overflow, 'The review warning and details remain accessible: ' + JSON.stringify({ theme, size, geometry }));
        }
        await card.locator('[data-ap-detail="plan"][data-ap-key="plan"]').first().click();
        await page.locator('#loCADialog').waitFor({ state: 'visible' });
        assert((await page.locator('#caDialogBody').innerText()).includes('Research commitment'));
        await page.locator('#loCADialog [data-ca-close]').last().click();
        if (process.env.TODAY_START_LINK_CAPTURE) { fs.mkdirSync('docs/design/today/current', { recursive: true }); await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' })); await page.screenshot({ path: 'docs/design/today/current/v1-agenda-start-link-review-' + theme + '.png' }); }
        await page.reload(); await page.waitForFunction(() => document.body.classList.contains('lo-ca-ready') && window.lifeosReadOnlyWorkspace);
        assert.equal(await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace())), before, 'Inspection and refusal survive reload without changing records');
        assert.deepEqual(errors, []);
      } finally { await context.close(); }
    }
    {
      const { context, page, errors } = await setup([]);
      try {
        const before = await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace()));
        await page.locator('#apTab2').click(); await page.locator('#apPage2 .ap-v1-next-actions summary').click();
        await page.locator('#apPage2 [data-ap-live-action="start-plan"]').click();
        const consent = page.getByRole('dialog', { name: 'Start planned activity?' }); await consent.waitFor({ state: 'visible' });
        // Simulate evidence becoming unsafe while the user is considering consent.
        await page.evaluate(() => { window.__linkAnalytics = window.LifeOSUnifiedAnalytics; window.LifeOSUnifiedAnalytics = { ...window.__linkAnalytics, planLinkIndex: () => ({ inspect: () => ({ status: 'activity-only' }) }) }; });
        await consent.getByRole('button', { name: 'Start activity', exact: true }).click();
        await page.waitForFunction(() => document.querySelector('#apPage2 .ap-v1-live-feedback')?.textContent.includes('changed while confirmation'));
        assert.equal(await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace())), before, 'Changed link evidence invalidates consent without creating a session');
        await page.evaluate(() => { window.LifeOSUnifiedAnalytics = window.__linkAnalytics; delete window.__linkAnalytics; });
        assert.deepEqual(errors, []);
      } finally { await context.close(); }
    }
    {
      const { context, page } = await setup([]);
      try {
        const before = await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace()));
        const result = await page.evaluate(() => { const plan = window.lifeosReadOnlyWorkspace().schedule[0]; window.__linkAnalytics = window.LifeOSUnifiedAnalytics; window.LifeOSUnifiedAnalytics = { ...window.__linkAnalytics }; delete window.LifeOSUnifiedAnalytics.planLinkIndex; return window.lifeosTodayAPlusAction('start-plan', plan.id, JSON.stringify(plan)); });
        assert.equal(result, false, 'Starting fails closed when link validation is unavailable');
        assert.equal(await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace())), before);
        await page.locator('#apTab2').click();
        await page.evaluate(() => document.querySelector('#apPage0 [data-ap-live-part="0"]').click());
        assert((await page.locator('#apPage2 .ap-v1-next-card').innerText()).includes('Activity link needs review'));
        assert.equal(await page.locator('#apPage2 [data-ap-live-action="start-plan"]').count(), 0);
        await page.evaluate(() => { window.LifeOSUnifiedAnalytics = window.__linkAnalytics; delete window.__linkAnalytics; });
        await page.evaluate(() => document.querySelector('#apPage0 [data-ap-live-part="0"]').click());
        assert.equal(await page.locator('#apPage2 [data-ap-live-action="start-plan"]').count(), 1, 'The normal action returns after validation recovers');
      } finally { await context.close(); }
    }
    console.log('PASS: planned starts reject reverse-only and unavailable link evidence, preserve records and recheck consent');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
