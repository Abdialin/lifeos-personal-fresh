'use strict';
// Read-only synthetic workspace. Every request is fulfilled locally.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = process.cwd(), origin = 'https://lifeos-today-aplus-preview.onrender.com';
const serve = route => {
  const request = route.request(), url = new URL(request.url());
  const file = path.resolve(root, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
  return url.origin === origin && request.method() === 'GET' && file.startsWith(root + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()
    ? route.fulfill({ path: file }) : route.fulfill({ status: 404, body: 'offline synthetic Overview fixture' });
};

(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 393, height: 780 }, isMobile: true, hasTouch: true, timezoneId: 'Europe/Stockholm' });
  const page = await context.newPage(), errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', serve);
  const now = new Date('2026-11-26T16:00:00+01:00');
  await page.clock.install({ time: now }); await page.clock.setFixedTime(now);
  await page.addInitScript(() => {
    const t = value => Date.parse('2026-11-26T' + value + ':00+01:00');
    const finished = (id, name, category, start, end) => ({ id, name, category, status: 'finished', createdAt: t(start), startAt: t(start), endAt: t(end), segments: [{ start: t(start), end: t(end) }] });
    const ongoing = (id, name, start, status, end = null) => ({ id, name, status, createdAt: t(start), startAt: t(start), endAt: null, segments: [{ start: t(start), end: end ? t(end) : null }] });
    const sessions = [
      finished('sleep', 'Sleep', 'Sleep', '00:00', '06:20'),
      finished('prayer', 'Prayer', 'Prayer', '06:20', '06:35'),
      finished('study', 'University lecture with a long synthetic name', 'University', '08:00', '10:00'),
      finished('work', 'Work project', 'Work & business', '10:00', '12:00'),
      finished('gym', 'Gym', 'Fitness', '12:00', '13:00'),
      ongoing('running', 'Extremely long concurrent synthetic activity name to test the available space in the panel', '15:00', 'running'),
      ongoing('extra', 'Third additional running activity', '14:30', 'running'),
      ongoing('paused', 'Parallel paused activity with another long name', '14:00', 'paused', '14:20')
    ];
    const schedule = [{ id: 'next', name: 'University seminar', status: 'planned', startAt: t('17:00'), endAt: t('18:00'), sessionId: null }];
    const todos = [{ id: 'task', name: 'Prepare lecture notes', due: '2026-11-26', done: false }];
    localStorage.setItem('lifeos-live-v1', JSON.stringify({ version: 1, sessions, schedule, todos, events: [] }));
  });
  try {
    await page.goto(origin + '/');
    await page.waitForFunction(() => document.body.classList.contains('lo-ca-ready') && window.lifeosTodayAPlusSnapshot);
    const before = await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace()));
    const checkpoint = await page.evaluate(() => localStorage.getItem('lifeos-v4-stage21-atomic'));
    const summary = page.locator('#apPage0 .ap-v1-active-more > summary');
    for (const theme of ['dark', 'light']) {
      if (theme === 'light') await page.locator('#todayAPlus .ap-header button').click();
      if (!await summary.evaluate(node => node.parentElement.open)) await summary.click();
      assert.equal(await page.locator('#apPage0 .ap-v1-active-more [data-ap-detail="active"]').count(), 2);
      for (const size of [{ width: 320, height: 600 }, { width: 393, height: 460 }, { width: 393, height: 780 }, { width: 412, height: 780 }]) {
        await page.setViewportSize(size);
        await page.waitForFunction(() => {
          const nav = document.getElementById('lifeosNavigation'), v = window.visualViewport;
          return nav && v && Math.abs(nav.getBoundingClientRect().bottom - (v.offsetTop + v.height)) < 2;
        });
        const controls = page.locator('#apPage0 button:visible:not(:disabled), #apPage0 summary:visible');
        const count = await controls.count();
        assert(count >= 30, 'The populated Overview and expanded timers expose their controls');
        for (let i = 0; i < count; i++) {
          const control = controls.nth(i);
          await control.evaluate(node => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
          const state = await control.evaluate(node => {
            const r = node.getBoundingClientRect(), nav = document.getElementById('lifeosNavigation').getBoundingClientRect();
            const hit = document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2);
            return { name: node.getAttribute('aria-label') || node.innerText.trim(), width: r.width, height: r.height, top: r.top, bottom: r.bottom, navTop: nav.top, hit: hit === node || node.contains(hit) };
          });
          assert(state.name && state.width >= 44 && state.height >= 44 && state.top >= 0 && state.bottom <= state.navTop + 1 && state.hit,
            'Overview control must be named, reachable and at least 44 pixels: ' + JSON.stringify({ theme, size, state }));
        }
        for (const font of ['', 'Arial, sans-serif', 'monospace']) {
          await page.locator('#apPage0 .ap-v1-live-card').evaluate((node, value) => { node.style.fontFamily = value; }, font);
          const timers = await page.locator('#apPage0 .ap-v1-active-more .ap-v1-active-detail').evaluateAll(nodes => nodes.map(node => {
            const title = node.querySelector('span:first-child'), clock = node.querySelector('b [data-ap-live-clock]');
            const r = node.getBoundingClientRect(), label = title.getBoundingClientRect(), clockBox = clock.getBoundingClientRect();
            const range = document.createRange(); range.selectNodeContents(clock);
            return { name: title.innerText, time: clock.textContent, lines: range.getClientRects().length, clockLeft: clockBox.left, clockRight: clockBox.right, labelRight: label.right, rowRight: r.right, clipped: title.scrollWidth > title.clientWidth + 1 || title.scrollHeight > title.clientHeight + 1, font: parseFloat(getComputedStyle(clock).fontSize) };
          }));
          assert(timers.length === 2 && timers.every(timer => timer.lines === 1 && timer.clockLeft >= timer.labelRight - 1 && timer.clockRight <= timer.rowRight + 1 && !timer.clipped && timer.font >= 12),
            'Long names must not wrap or overlap concurrent timer values: ' + JSON.stringify({ theme, size, font, timers }));
        }
        await page.locator('#apPage0 .ap-v1-live-card').evaluate(node => { node.style.fontFamily = ''; });
        assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'Overview has no horizontal page overflow');
      }
      await page.setViewportSize({ width: 393, height: 780 });
      await page.keyboard.press('Tab'); // Switch the browser to keyboard focus indication.
      const controls = page.locator('#apPage0 button:visible:not(:disabled), #apPage0 summary:visible');
      for (let i = 0, count = await controls.count(); i < count; i++) {
        const control = controls.nth(i);
        await control.focus();
        const focus = await control.evaluate(node => {
          const style = getComputedStyle(node);
          const color = value => value.match(/[\d.]+/g).slice(0, 4).map(Number);
          const luminance = value => color(value).slice(0, 3).map(x => { x /= 255; return x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }).reduce((sum, x, i) => sum + x * [.2126, .7152, .0722][i], 0);
          let parent = node.parentElement;
          while (parent && color(getComputedStyle(parent).backgroundColor)[3] === 0) parent = parent.parentElement;
          const background = getComputedStyle(parent || document.body).backgroundColor;
          const a = luminance(style.outlineColor), b = luminance(background);
          return { name: node.getAttribute('aria-label') || node.innerText.trim(), focused: document.activeElement === node, visible: node.matches(':focus-visible'), style: style.outlineStyle, width: parseFloat(style.outlineWidth), contrast: (Math.max(a, b) + .05) / (Math.min(a, b) + .05) };
        });
        assert(focus.focused && focus.visible && focus.style !== 'none' && focus.width >= 2 && focus.contrast >= 3,
          'Overview keyboard focus must be visible against its surrounding surface: ' + JSON.stringify({ theme, focus }));
      }
      await summary.focus();
      await page.keyboard.press('Enter'); assert(!await summary.evaluate(node => node.parentElement.open), 'Keyboard closes the additional timer list');
      await page.keyboard.press('Enter'); assert(await summary.evaluate(node => node.parentElement.open), 'Keyboard opens the additional timer list');
      if (process.env.TODAY_OVERVIEW_FOCUS_CAPTURE) {
        const link = page.locator('#apPage0 .ap-v1-progress-card [data-ap-live-nav="goals"]');
        await link.evaluate(node => node.scrollIntoView({ block: 'center', behavior: 'instant' })); await link.focus();
        fs.mkdirSync('docs/design/today/current', { recursive: true });
        await page.screenshot({ path: 'docs/design/today/current/v1-overview-keyboard-focus-' + theme + '.png' });
      }
    }
    assert.equal(await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace())), before, 'Read-only controls do not change records');
    assert.equal(await page.evaluate(() => localStorage.getItem('lifeos-v4-stage21-atomic')), checkpoint, 'Read-only controls do not create a checkpoint');
    assert.deepEqual(errors, []);
    console.log('PASS: populated Overview controls, expanded concurrent timers, keyboard focus and mobile viewport clearance');
  } finally { await context.close(); await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
