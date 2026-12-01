'use strict';
// Synthetic, intercepted fixtures: no hosted data or server is contacted.
const { chromium } = require('playwright');
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const root = process.cwd(), origin = 'https://lifeos-today-aplus-preview.onrender.com';
const serve = route => { const request = route.request(), url = new URL(request.url()), file = path.resolve(root, '.' + (url.pathname === '/' ? '/index.html' : url.pathname)); return url.origin === origin && request.method() === 'GET' && file.startsWith(root + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile() ? route.fulfill({ path: file }) : route.fulfill({ status: 404, body: 'offline synthetic fixture' }); };
(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    for (const laterPlan of [false, true]) for (const theme of ['dark', 'light']) {
      const context = await browser.newContext({ viewport: { width: 393, height: 780 }, isMobile: true, hasTouch: true, timezoneId: 'Europe/Stockholm' }), page = await context.newPage(), errors = [];
      try {
        page.on('pageerror', error => errors.push(error.message)); await page.route('**/*', serve);
        const fixed = new Date('2026-11-26T16:00:00+01:00'); await page.clock.install({ time: fixed }); await page.clock.setFixedTime(fixed);
        await page.addInitScript(hasLater => { if (localStorage.getItem('future-link-fixture')) return; const t = value => Date.parse('2026-11-26T' + value + '+01:00'); const schedule = [{ id: 'needs-review', name: 'Research commitment', startAt: t('17:00:00'), endAt: t('17:30:00'), status: 'planned', sessionId: 'missing-activity', reminder: false }]; if (hasLater) schedule.push({ id: 'later', name: 'Later meeting', startAt: t('18:00:00'), endAt: t('19:00:00'), status: 'planned', sessionId: null, reminder: false }); localStorage.setItem('lifeos-live-v1', JSON.stringify({ version: 1, schedule, sessions: [], events: [], todos: [] })); localStorage.setItem('future-link-fixture', '1'); }, laterPlan);
        await page.goto(origin + '/'); await page.waitForFunction(() => document.body.classList.contains('lo-ca-ready') && window.lifeosReadOnlyWorkspace && window.LifeOSUnifiedAnalytics?.planLinkIndex);
        if (theme === 'light') await page.evaluate(() => document.querySelector('.lifeos-theme-toggle').click());
        const before = await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace())), checkpoint = await page.evaluate(() => localStorage.getItem('lifeos-v4-stage21-atomic'));
        const overview = page.locator('#apPage0 .ap-v1-overview-next');
        const text = await overview.innerText();
        assert(text.includes('Research commitment'), 'A future commitment with an unresolved forward link remains visible: ' + text);
        assert(text.includes('Activity link needs review'), 'The unresolved link is identified without guessing the outcome');
        assert(!(text.includes('No upcoming commitments')), 'An unresolved record must not become a false empty state');
        const glanceReview = page.getByRole('button', { name: 'Upcoming plans need review. Open Agenda' });
        assert.equal(await glanceReview.locator('strong').innerText(), 'Review', 'An uncertain upcoming count is not presented as complete');
        assert.equal(await glanceReview.evaluate(node => node.tagName), 'BUTTON', 'The review state is an actionable route to Agenda');
        assert((await glanceReview.getAttribute('aria-label')).includes('Agenda'));
        if (process.env.TODAY_FUTURE_LINK_CAPTURE && laterPlan) {
          fs.mkdirSync('docs/design/today/current', { recursive: true });
          await page.evaluate(() => { document.activeElement?.blur(); window.scrollTo({ top: 0, behavior: 'instant' }); });
          await page.waitForFunction(() => { const timer = document.getElementById('lo86-timer'); return scrollY === 0 && timer && (getComputedStyle(timer).visibility === 'hidden' || getComputedStyle(timer).display === 'none'); });
          await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
          await page.screenshot({ path: 'docs/design/today/current/v1-overview-future-link-review-' + theme + '.png' });
        }
        for (const size of [{ width: 320, height: 600 }, { width: 393, height: 460 }, { width: 393, height: 780 }]) {
          await page.setViewportSize(size); await glanceReview.evaluate(node => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
          const layout = await glanceReview.evaluate(node => { const r = node.getBoundingClientRect(), nav = document.getElementById('lifeosNavigation').getBoundingClientRect(), hit = document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2), l = value => value.match(/[\d.]+/g).slice(0, 3).map(Number).map(x => { x /= 255; return x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }).reduce((n, x, i) => n + x * [.2126, .7152, .0722][i], 0), fg = l(getComputedStyle(node).color), bg = l(getComputedStyle(node.closest('.ap-card')).backgroundColor); return { width: r.width, height: r.height, top: r.top, bottom: r.bottom, nav: nav.top, hit: hit === node || node.contains(hit), contrast: (Math.max(fg, bg) + .05) / (Math.min(fg, bg) + .05), clipped: node.scrollWidth > node.clientWidth + 1 || node.scrollHeight > node.clientHeight + 1, overflow: document.documentElement.scrollWidth > innerWidth + 1 }; });
          assert(layout.width >= 44 && layout.height >= 44 && layout.top >= 0 && layout.bottom <= layout.nav + 1 && layout.hit && layout.contrast >= 4.5 && !layout.clipped && !layout.overflow, 'The review action remains usable: ' + JSON.stringify({ theme, size, layout }));
        }
        await glanceReview.focus(); await page.keyboard.press('Enter'); assert.equal(await page.locator('#apTab2').getAttribute('aria-selected'), 'true');
        assert((await page.locator('#apPage2 .ap-v1-next-card').innerText()).includes('Research commitment'));
        await page.locator('#apTab0').click();
        if (laterPlan) assert(text.indexOf('Research commitment') < text.indexOf('Later meeting'), 'The earlier commitment remains first');
        await page.locator('#apPage0 [data-ap-intelligence-open]').click();
        const insight = await page.locator('#apPage0 [data-ap-intel-next]').innerText();
        assert(insight.includes('Research commitment') && insight.includes('Activity link needs review'), 'Daily Intelligence uses the same next commitment and caveat: ' + insight);
        await page.clock.setFixedTime(new Date('2026-11-26T16:01:00+01:00'));
        await page.waitForFunction(() => { const text = document.querySelector('#apPage0 [data-ap-intel-next]')?.textContent || ''; return text.includes('59m') && text.includes('Activity link needs review'); });
        await page.locator('#apPage0 [data-ap-intelligence-back]').click();
        await page.locator('#apTab1').click();
        await page.locator('#apTimelineLiveDetails > summary').click();
        const timelineNext = page.locator('#apTimelineLiveDetails [data-ap-detail="plan"][data-ap-key="needs-review"]');
        assert((await timelineNext.innerText()).includes('Activity link needs review'), 'The Timeline timer disclosure shows the same review state');
        await page.locator('#apTab2').click();
        const card = page.locator('#apPage2 .ap-v1-next-card'), entry = card.locator('[data-ap-detail="plan"][data-ap-key="needs-review"]');
        assert.equal(await entry.count(), 1); assert((await entry.innerText()).includes('Activity link needs review'));
        assert.equal(await card.locator('[data-ap-live-action="start-plan"][data-ap-live-id="needs-review"]').count(), 0);
        assert.equal(await card.locator('[data-ap-live-action="reminder"][data-ap-live-id="needs-review"]').count(), 0);
        for (const size of [{ width: 320, height: 600 }, { width: 393, height: 460 }, { width: 393, height: 780 }]) {
          await page.setViewportSize(size); await entry.evaluate(node => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
          const layout = await entry.evaluate(node => { const r = node.getBoundingClientRect(), nav = document.getElementById('lifeosNavigation').getBoundingClientRect(), hit = document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2), text = node.querySelector('.ap-v1-commitment-copy small:last-child'), l = value => value.match(/[\d.]+/g).slice(0, 3).map(Number).map(x => { x /= 255; return x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }).reduce((n, x, i) => n + x * [.2126, .7152, .0722][i], 0), fg = l(getComputedStyle(text).color), bg = l(getComputedStyle(node).backgroundColor); return { width: r.width, height: r.height, top: r.top, bottom: r.bottom, nav: nav.top, hit: hit === node || node.contains(hit), font: parseFloat(getComputedStyle(text).fontSize), contrast: (Math.max(fg, bg) + .05) / (Math.min(fg, bg) + .05), clipped: [...node.querySelectorAll('.ap-v1-commitment-copy>*')].some(child => child.scrollWidth > child.clientWidth + 1 || child.scrollHeight > child.clientHeight + 1), overflow: document.documentElement.scrollWidth > innerWidth + 1 }; });
          assert(layout.width >= 44 && layout.height >= 44 && layout.top >= 0 && layout.bottom <= layout.nav + 1 && layout.hit && layout.font >= 12 && layout.contrast >= 4.5 && !layout.clipped && !layout.overflow, 'The warning and detail remain readable and reachable: ' + JSON.stringify({ theme, size, layout }));
        }
        await entry.click(); await page.locator('#loCADialog').waitFor({ state: 'visible' }); assert((await page.locator('#caDialogBody').innerText()).includes('Research commitment')); await page.locator('#loCADialog [data-ca-close]').last().click();
        if (process.env.TODAY_FUTURE_LINK_CAPTURE && laterPlan) {
          fs.mkdirSync('docs/design/today/current', { recursive: true });
          await page.evaluate(() => { document.activeElement?.blur(); window.scrollTo({ top: 0, behavior: 'instant' }); });
          await page.waitForFunction(() => { const timer = document.getElementById('lo86-timer'); return scrollY === 0 && timer && (getComputedStyle(timer).visibility === 'hidden' || getComputedStyle(timer).display === 'none'); });
          await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
          await page.screenshot({ path: 'docs/design/today/current/v1-agenda-future-link-review-' + theme + '.png' });
        }
        assert.equal(await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace())), before); assert.equal(await page.evaluate(() => localStorage.getItem('lifeos-v4-stage21-atomic')), checkpoint);
        await page.reload(); await page.waitForFunction(() => document.body.classList.contains('lo-ca-ready') && window.lifeosReadOnlyWorkspace); assert.equal(await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace())), before); assert.deepEqual(errors, []);
      } finally { await context.close(); }
    }
    {
      // Some old backups have a planned status even though a uniquely linked
      // activity is already running. Do not duplicate that current row when
      // the compact Agenda also shows the next commitment.
      const context = await browser.newContext({ viewport: { width: 393, height: 780 }, isMobile: true, hasTouch: true, timezoneId: 'Europe/Stockholm' }), page = await context.newPage();
      try {
        await page.route('**/*', serve); const fixed = new Date('2026-11-26T16:00:00+01:00'); await page.clock.install({ time: fixed }); await page.clock.setFixedTime(fixed);
        await page.addInitScript(() => { const t = value => Date.parse('2026-11-26T' + value + '+01:00'), plan = (id, name, start, end, extra = {}) => ({ id, name, startAt: t(start), endAt: t(end), status: 'planned', sessionId: null, ...extra }), start = t('15:00:00'); localStorage.setItem('lifeos-live-v1', JSON.stringify({ version: 1, schedule: [plan('active', 'Active commitment', '17:00:00', '17:30:00', { sessionId: 'running' }), plan('next', 'Following commitment', '18:00:00', '18:30:00'), plan('later', 'Later commitment', '19:00:00', '19:30:00')], sessions: [{ id: 'running', name: 'Active commitment', status: 'running', plannedId: 'active', startAt: start, createdAt: start, endAt: null, segments: [{ start, end: null }] }], events: [], todos: [] })); });
        await page.goto(origin + '/'); await page.waitForFunction(() => document.body.classList.contains('lo-ca-ready') && window.lifeosReadOnlyWorkspace); const before = await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace()));
        await page.locator('#apTab2').click(); const card = page.locator('#apPage2 .ap-v1-next-card');
        assert.equal(await card.locator('[data-ap-detail="plan"][data-ap-key="active"]').count(), 1, 'An already running plan is shown once in the compact Agenda');
        assert((await card.innerText()).includes('Following commitment'), 'The next separate commitment stays available');
        await card.locator('[data-ap-agenda-commitments]').click();
        const activeRow = card.locator('[data-ap-detail="plan"][data-ap-key="active"]');
        assert.equal(await activeRow.count(), 1); assert((await activeRow.innerText()).includes('Running · scheduled'), 'The expanded list keeps the validated running status');
        assert.equal(await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace())), before);
      } finally { await context.close(); }
    }
    console.log('PASS: unresolved future plan links remain visible and reviewable across Today without writes');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
