'use strict';
// All requests are intercepted and all activity/plan records are synthetic.
const { chromium } = require('playwright');
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const root = process.cwd(), origin = 'https://lifeos-today-aplus-preview.onrender.com';
const serve = route => {
  const request = route.request(), url = new URL(request.url());
  const file = path.resolve(root, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
  return url.origin === origin && request.method() === 'GET' && file.startsWith(root + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()
    ? route.fulfill({ path: file }) : route.fulfill({ status: 404, body: 'offline Agenda link fixture' });
};
(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const t = s => Date.parse('2026-11-26T' + s + '+01:00');
    const activity = (extra = {}) => ({ id: 'activity', name: 'Research project', status: 'running', plannedId: 'current', startAt: t('15:00:00'), endAt: null, createdAt: t('15:00:00'), segments: [{ start: t('15:00:00'), end: null }], ...extra });
    const plan = (extra = {}) => ({ id: 'current', name: 'Research commitment', status: 'started', sessionId: 'activity', startAt: t('15:00:00'), endAt: t('17:00:00'), ...extra });
    const cases = [
      { name: 'running', schedule: [plan()], sessions: [activity()], expected: 'Running · scheduled', review: false },
      { name: 'paused', schedule: [plan()], sessions: [activity({ status: 'paused', segments: [{ start: t('15:00:00'), end: t('15:30:00') }] })], expected: 'Paused · scheduled', review: false },
      { name: 'started ahead of schedule', schedule: [plan({ startAt: t('17:00:00'), endAt: t('18:00:00') })], sessions: [activity()], expected: 'Running · scheduled', review: false },
      // Startup rejects duplicate activity IDs, so exercise a transient
      // ambiguous read without placing invalid data into stored history.
      { name: 'duplicate activity IDs', schedule: [plan()], sessions: [activity()], expected: 'link needs review', review: true, injectDuplicate: true },
      { name: 'competing commitments', schedule: [plan(), plan({ id: 'other', name: 'Other commitment' })], sessions: [activity({ plannedId: undefined })], expected: 'link needs review', review: true },
      { name: 'conflicting reverse link', schedule: [plan()], sessions: [activity({ plannedId: 'another-plan' })], expected: 'link needs review', review: true },
      { name: 'missing linked activity', schedule: [plan()], sessions: [], expected: 'link needs review', review: true },
      { name: 'unavailable validator', schedule: [plan()], sessions: [activity()], expected: 'link needs review', review: true, removeValidator: true }
    ];
    for (const fixture of cases) for (const theme of fixture.name === 'duplicate activity IDs' ? ['dark', 'light'] : ['dark']) {
      const context = await browser.newContext({ viewport: { width: 393, height: 780 }, isMobile: true, hasTouch: true, timezoneId: 'Europe/Stockholm' }), page = await context.newPage(), errors = [];
      try {
        page.on('pageerror', error => errors.push(error.message)); await page.route('**/*', serve);
        const now = new Date('2026-11-26T16:00:00+01:00'); await page.clock.install({ time: now }); await page.clock.setFixedTime(now);
        await page.addInitScript(data => { if (!localStorage.getItem('active-link-fixture')) { localStorage.setItem('lifeos-live-v1', JSON.stringify({ version: 1, events: [], todos: [], schedule: data.schedule, sessions: data.sessions })); localStorage.setItem('active-link-fixture', '1'); } }, fixture);
        await page.goto(origin + '/'); await page.waitForFunction(() => document.body.classList.contains('lo-ca-ready') && window.lifeosTodayAPlusSnapshot);
        if (theme === 'light') await page.locator('#todayAPlus .ap-header button').click();
        const before = await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace()));
        if (fixture.injectDuplicate) await page.evaluate(() => { window.__originalWorkspaceRead = window.lifeosReadOnlyWorkspace; window.lifeosReadOnlyWorkspace = () => { const value = window.__originalWorkspaceRead(); value.sessions.push({ ...value.sessions[0], name: 'Transient duplicate' }); return value; }; });
        if (fixture.removeValidator) await page.evaluate(() => { window.LifeOSUnifiedAnalytics = { ...window.LifeOSUnifiedAnalytics }; delete window.LifeOSUnifiedAnalytics.planLinkIndex; });
        await page.locator('#apTab2').click();
        // Force a fresh view after replacing the read-only evidence source.
        if (fixture.injectDuplicate || fixture.removeValidator) { const toggle = page.locator('#apPage2 [data-ap-agenda-commitments]'); await toggle.click(); await toggle.click(); }
        const row = page.locator('#apPage2 .ap-v1-next-card [data-ap-key="current"]');
        try { await row.waitFor({ state: 'visible', timeout: 8000 }); } catch (error) { throw Error('Current commitment was not visible for ' + fixture.name + ': ' + await page.locator('#apPage2 .ap-v1-next-card').innerText()); }
        const description = await row.innerText();
        assert(description.includes(fixture.expected), fixture.name + ' must show ' + fixture.expected + ': ' + description);
        if (fixture.review) assert(!/\b(?:Running|Paused) · scheduled\b/.test(description), 'Unreliable links cannot claim a specific live activity');
        if (fixture.injectDuplicate) for (const size of [{ width: 320, height: 600 }, { width: 393, height: 460 }, { width: 393, height: 780 }]) {
          await page.setViewportSize(size);
          await page.waitForFunction(() => { const nav = document.getElementById('lifeosNavigation')?.getBoundingClientRect(), v = window.visualViewport; return nav && v && Math.abs(nav.bottom - (v.offsetTop + v.height)) < 2; });
          await row.evaluate(node => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
          const geometry = await row.evaluate(node => { const r = node.getBoundingClientRect(), copy = node.querySelector('.ap-v1-commitment-copy'), nav = document.getElementById('lifeosNavigation').getBoundingClientRect(), hit = document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, nav: nav.top, height: r.height, clipped: [...copy.children].some(child => child.scrollWidth > child.clientWidth + 1 || child.scrollHeight > child.clientHeight + 1), hit: hit === node || node.contains(hit) }; });
          assert(geometry.left >= 0 && geometry.right <= size.width + 1 && geometry.top >= 0 && geometry.bottom <= geometry.nav + 1 && geometry.height >= 44 && !geometry.clipped && geometry.hit, 'Link warning must remain readable and reachable: ' + JSON.stringify({ theme, size, geometry }));
        }
        if (fixture.name === 'duplicate activity IDs' && process.env.TODAY_AGENDA_LINK_CAPTURE) {
          await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' })); await page.waitForFunction(() => scrollY === 0);
          fs.mkdirSync('docs/design/today/current', { recursive: true }); await page.screenshot({ path: 'docs/design/today/current/v1-agenda-active-link-review-' + theme + '.png' });
        }
        await row.click(); await page.locator('#loCADialog').waitFor({ state: 'visible' });
        assert((await page.locator('#caDialogBody').innerText()).includes('Research commitment'));
        await page.locator('#loCADialog [data-ca-close]').last().click();
        assert.equal(await page.evaluate(() => JSON.stringify((window.__originalWorkspaceRead || window.lifeosReadOnlyWorkspace)())), before, 'Inspecting a link must not modify records');
        await page.reload(); await page.waitForFunction(() => window.lifeosTodayAPlusSnapshot && document.body.classList.contains('lo-ca-ready'));
        assert.equal(await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace())), before, 'All synthetic activity and plan records survive reload');
        assert.deepEqual(errors, []);
      } finally { await context.close(); }
    }
    console.log('PASS: Agenda live plan labels require unique, consistent activity links');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
