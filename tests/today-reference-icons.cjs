'use strict';
// Synthetic activities and intercepted requests only.
const { chromium } = require('playwright');
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const root = process.cwd(), origin = 'https://lifeos-today-aplus-preview.onrender.com';
const serve = route => { const request = route.request(), url = new URL(request.url()), file = path.resolve(root, '.' + (url.pathname === '/' ? '/index.html' : url.pathname)); return url.origin === origin && request.method() === 'GET' && file.startsWith(root + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile() ? route.fulfill({ path: file }) : route.fulfill({ status: 404, body: 'isolated visual fixture' }); };
(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    for (const theme of ['dark', 'light']) {
      const context = await browser.newContext({ viewport: { width: 393, height: 780 }, isMobile: true, hasTouch: true, timezoneId: 'Europe/Stockholm' });
      const page = await context.newPage(), errors = [];
      try {
        page.on('pageerror', e => errors.push(e.message)); await page.route('**/*', serve);
        const fixed = new Date('2026-11-26T16:00:00+01:00'); await page.clock.install({ time: fixed }); await page.clock.setFixedTime(fixed);
        await page.addInitScript(() => {
          const time = s => Date.parse('2026-11-26T' + s + ':00+01:00');
          const session = (id, name, category, a, b) => ({ id, name, category, status: 'finished', startAt: time(a), endAt: time(b), segments: [{ start: time(a), end: time(b) }] });
          const sessions = [session('sleep', 'Sleep', 'Sleep', '00:00', '06:20'), session('prayer', 'Fajr prayer', 'Prayer', '06:20', '06:35'), session('food', 'Breakfast', 'Nutrition', '06:35', '07:05'), session('study', 'University study', 'University', '08:00', '10:00'), session('work', 'Project work', 'Work & business', '10:00', '12:00'), session('exercise', 'Gym', 'Fitness', '13:00', '14:00')];
          const plan = (id, name, a, b, extra = {}) => ({ id, name, status: 'planned', startAt: time(a), endAt: time(b), sessionId: null, reminder: false, ...extra });
          const schedule = [plan('meeting', 'Team meeting', '10:00', '10:30', { status: 'completed' }), plan('dinner', 'Dinner with family', '18:30', '19:00'), plan('morning', 'Morning routine', '07:00', '07:30', { idealProposalId: 'approved-morning' }), plan('evening', 'Evening routine', '19:30', '20:00', { idealProposalId: 'approved-evening' })];
          const todos = ['Finish study notes', 'Plan next week', 'Reply to emails', 'Update training plan'].map((name, i) => ({ id: 'task-' + i, name, due: '2026-11-26', done: i === 0 || i === 2 }));
          localStorage.setItem('lifeos-live-v1', JSON.stringify({ version: 1, sessions, schedule, events: [], todos }));
        });
        await page.goto(origin + '/'); await page.waitForFunction(() => document.body.classList.contains('lo-ca-ready') && window.lifeosReadOnlyWorkspace);
        if (theme === 'light') await page.locator('#todayAPlus .ap-header button').first().click();
        const before = await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace()));
        const checkpoint = await page.evaluate(() => localStorage.getItem('lifeos-v4-stage21-atomic'));
        for (const size of [{ width: 320, height: 600 }, { width: 360, height: 780 }, { width: 393, height: 780 }, { width: 412, height: 780 }, { width: 393, height: 460 }]) {
          await page.setViewportSize(size);
          await page.waitForFunction(() => { const r = document.getElementById('lifeosNavigation').getBoundingClientRect(), v = window.visualViewport; return Math.abs(r.bottom - (v.offsetTop + v.height)) < 2; });
          const icons = await page.locator('#lifeosNavigation button').evaluateAll(nodes => nodes.map(button => {
            const icon = button.querySelector('.lifeos-tab-icon'), ir = icon.getBoundingClientRect(), br = button.getBoundingClientRect(), pseudo = getComputedStyle(icon, '::before'), hit = document.elementFromPoint(br.left + br.width / 2, br.top + br.height / 2);
            return { label: button.getAttribute('aria-label'), width: br.width, height: br.height, iconWidth: ir.width, iconHeight: ir.height, fontSize: parseFloat(getComputedStyle(icon).fontSize), mask: pseudo.maskImage || pseudo.webkitMaskImage, color: pseudo.backgroundColor, hit: hit === button || button.contains(hit) };
          }));
          assert.deepEqual(icons.map(x => x.label), ['Today', 'Track', 'Plan', 'Goals', 'Insights', 'My Life']);
          assert(icons.every(x => x.width >= 44 && x.height >= 44 && x.iconWidth >= 19 && x.iconHeight >= 19 && x.fontSize === 0 && x.mask.includes('data:image/svg+xml') && x.hit), 'Six distinct navigation controls and reference icons remain reachable: ' + JSON.stringify({ theme, size, icons }));
          assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
        }
        await page.setViewportSize({ width: 393, height: 780 }); await page.evaluate(() => scrollTo(0, 0));
        if (process.env.TODAY_REFERENCE_ICONS_CAPTURE) { fs.mkdirSync('docs/design/today/current', { recursive: true }); await page.screenshot({ path: 'docs/design/today/current/v1-reference-icons-overview-' + theme + '.png' }); }
        if (process.env.TODAY_HEADER_REFERENCE_CAPTURE) { fs.mkdirSync('docs/design/today/current', { recursive: true }); await page.screenshot({ path: 'docs/design/today/current/v1-quiet-header-overview-' + theme + '.png' }); }
        for (const [tab, section] of [[1, 'timeline'], [2, 'agenda'], [3, 'review']]) {
          await page.locator('#apTab' + tab).click();
          const date = page.locator('#apPage' + tab + ' .ap-v1-date-select'), icon = date.locator('svg.ap-v1-date-icon');
          await icon.waitFor({ state: 'visible' }); assert((await date.innerText()).includes('26 Nov 2026'));
          const measured = await icon.evaluate(node => { const r = node.getBoundingClientRect(), s = getComputedStyle(node); return { w: r.width, h: r.height, stroke: s.stroke }; });
          assert(measured.w >= 16 && measured.h >= 16 && measured.stroke !== 'none', section + ' calendar icon remains visible');
          const input = date.locator('input[type="date"]'); assert(await input.isEnabled()); assert.equal(await input.inputValue(), '2026-11-26');
          const group = date.locator('xpath=..'), previous = group.getByRole('button').first(), next = group.getByRole('button').last();
          const arrow = await previous.evaluate(node => { const r = node.getBoundingClientRect(), s = getComputedStyle(node); return { w: r.width, h: r.height, background: s.backgroundColor, color: s.color }; });
          assert(arrow.w >= 44 && arrow.h >= 44 && arrow.background === 'rgba(0, 0, 0, 0)', section + ' date arrow retains its full transparent touch target: ' + JSON.stringify(arrow));
          await page.keyboard.press('Tab'); await previous.focus(); assert(await previous.evaluate(node => node.matches(':focus-visible')), 'Date navigation has keyboard-visible focus');
          await previous.click(); await page.waitForFunction(selector => document.querySelector(selector)?.value === '2026-11-25', '#apPage' + tab + ' input[type="date"]');
          await next.click(); await page.waitForFunction(selector => document.querySelector(selector)?.value === '2026-11-26', '#apPage' + tab + ' input[type="date"]');
          if (section === 'timeline') await page.locator('#apPage1 [data-ap-live-period="1"]').click();
          if (process.env.TODAY_REFERENCE_ICONS_CAPTURE) { await page.evaluate(() => { document.activeElement?.blur(); scrollTo(0, 0); }); await page.screenshot({ path: 'docs/design/today/current/v1-reference-icons-' + section + '-' + theme + '.png' }); }
          if (process.env.TODAY_HEADER_REFERENCE_CAPTURE) { await page.evaluate(() => { document.activeElement?.blur(); scrollTo(0, 0); }); await page.screenshot({ path: 'docs/design/today/current/v1-quiet-header-' + section + '-' + theme + '.png' }); }
        }
        for (const view of ['tracking', 'schedule', 'goals', 'analytics', 'life', 'dashboard']) {
          await page.locator('#lifeosNavigation [data-view="' + view + '"]').click();
          await page.waitForFunction(v => document.body.dataset.lifeosView === v, view);
          if (view === 'tracking') assert.equal(await page.locator('#lifeosNavigation [data-view="tracking"] .lifeos-tab-icon').textContent(), '◉', 'Track retains its existing navigation glyph');
        }
        assert.equal(await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace())), before); assert.equal(await page.evaluate(() => localStorage.getItem('lifeos-v4-stage21-atomic')), checkpoint); assert.deepEqual(errors, []);
      } finally { await context.close(); }
    }
    console.log('PASS: Today reference icons, dates, six-section navigation and mobile controls');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
