'use strict';
// Intercepted synthetic activities only; never contacts the hosted Preview.
const { chromium } = require('playwright');
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const root = process.cwd(), origin = 'https://lifeos-today-aplus-preview.onrender.com';
const serve = route => { const request = route.request(), url = new URL(request.url()), file = path.resolve(root, '.' + (url.pathname === '/' ? '/index.html' : url.pathname)); return url.origin === origin && request.method() === 'GET' && file.startsWith(root + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile() ? route.fulfill({ path: file }) : route.fulfill({ status: 404, body: 'offline synthetic fixture' }); };
(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    for (const count of [3, 10]) for (const theme of ['dark', 'light']) {
      const context = await browser.newContext({ viewport: { width: 393, height: 780 }, isMobile: true, hasTouch: true, timezoneId: 'Europe/Stockholm' }), page = await context.newPage(), errors = [];
      try {
        page.on('pageerror', error => errors.push(error.message)); await page.route('**/*', serve);
        const fixed = new Date('2026-11-26T12:00:00+01:00'); await page.clock.install({ time: fixed }); await page.clock.setFixedTime(fixed);
        await page.addInitScript(count => { const start = Date.parse('2026-11-26T06:00:00+01:00'), categories = ['Sleep', 'Work & business', 'University', 'Quran & Arabic', 'Prayer', 'Nutrition', 'Fitness', 'Distraction', 'Other / review', 'Study'].slice(0, count), sessions = categories.map((category, i) => { const a = start + i * 1800000, b = a + 1800000; return { id: 'synthetic-' + i, name: category, status: 'finished', createdAt: a, startAt: a, endAt: b, segments: [{ start: a, end: b }], precision: 'measured', activityDetailsV252: { category } }; }); localStorage.setItem('lifeos-live-v1', JSON.stringify({ version: 1, sessions, events: [], schedule: [{ id: 'plan', name: 'Planned review', status: 'planned', startAt: start + 18000000, endAt: start + 19800000, sessionId: null }], todos: [] })); }, count);
        await page.goto(origin + '/'); await page.waitForFunction(() => window.lifeosTodayAPlusSnapshot && document.body.classList.contains('lo-ca-ready'));
        if (theme === 'light') await page.evaluate(() => document.querySelector('.lifeos-theme-toggle').click());
        const before = await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace())), checkpoint = await page.evaluate(() => localStorage.getItem('lifeos-v4-stage21-atomic'));
        await page.locator('#apTab1').click(); await page.locator('#apPage1 [data-ap-live-period="1"]').click();
        await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
        const legend = page.locator('#apPage1 .ap-v1-legend'), categories = legend.locator('[data-ap-live-cat]'), more = legend.locator('.ap-v1-legend-more'), summary = more.locator('summary');
        assert.equal(await categories.count(), count);
        if (count === 3) { assert.equal(await more.count(), 0, 'Small legends remain fully visible'); assert.equal(await categories.filter({ visible: true }).count(), 3); }
        else {
          assert.equal(await more.count(), 1, 'A dense legend has a disclosure for the remaining categories');
          assert.equal(await categories.filter({ visible: true }).count(), 2);
          assert.equal(await summary.getAttribute('aria-label'), '8 additional categories');
          for (const width of [390, 393, 412]) for (const font of ['', 'Arial, sans-serif', 'DejaVu Sans, sans-serif', 'Liberation Sans, sans-serif']) {
            await page.setViewportSize({ width, height: 780 });
            await page.waitForFunction(() => { const nav = document.getElementById('lifeosNavigation')?.getBoundingClientRect(), viewport = window.visualViewport; return nav && viewport && Math.abs(nav.bottom - (viewport.offsetTop + viewport.height)) < 2; });
            await page.locator('#todayAPlus').evaluate((node, value) => node.style.fontFamily = value, font);
            const layout = await legend.evaluate(node => { const nav = document.getElementById('lifeosNavigation').getBoundingClientRect(), controls = [...node.querySelectorAll(':scope > button, :scope > span, :scope > details > summary')], l = value => value.match(/[\d.]+/g).slice(0, 3).map(Number).map(x => { x /= 255; return x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }).reduce((n, x, i) => n + x * [.2126, .7152, .0722][i], 0), bg = l(getComputedStyle(node.closest('.ap-card')).backgroundColor); return controls.map(control => { const r = control.getBoundingClientRect(), hit = document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2), s = getComputedStyle(control), fg = l(s.color); return { text: control.textContent.trim(), action: control.tagName !== 'SPAN', left: r.left, right: r.right, width: r.width, height: r.height, top: r.top, bottom: r.bottom, nav: nav.top, font: parseFloat(s.fontSize), contrast: (Math.max(fg, bg) + .05) / (Math.min(fg, bg) + .05), clipped: control.scrollWidth > control.clientWidth + 1 || control.scrollHeight > control.clientHeight + 1, hit: hit === control || control.contains(hit) }; }); });
            assert(layout.length === 5 && layout.every(item => item.font >= 12 && item.contrast >= 4.5 && !item.clipped && item.top >= 0 && item.bottom <= item.nav + 1 && (!item.action || item.width >= 44 && item.height >= 44 && item.hit)) && layout.every((a, i) => layout.every((b, j) => i === j || a.right <= b.left + 1 || b.right <= a.left + 1 || a.bottom <= b.top + 1 || b.bottom <= a.top + 1)), 'The compact legend, explanation and disclosure remain above navigation: ' + JSON.stringify({ theme, width, font, layout }));
          }
          await page.locator('#todayAPlus').evaluate(node => node.style.fontFamily = ''); await page.setViewportSize({ width: 393, height: 780 });
          if (process.env.TODAY_LEGEND_DISCLOSURE_CAPTURE) { fs.mkdirSync('docs/design/today/current', { recursive: true }); await page.screenshot({ path: 'docs/design/today/current/v1-timeline-legend-disclosure-' + theme + '.png' }); }
          await page.keyboard.press('Tab'); await summary.focus(); const outline = await summary.evaluate(node => ({ style: getComputedStyle(node).outlineStyle, width: parseFloat(getComputedStyle(node).outlineWidth) })); assert(outline.style !== 'none' && outline.width >= 2, 'The disclosure has a visible keyboard focus'); await page.keyboard.press('Enter'); assert(await more.evaluate(node => node.open)); assert.equal(await categories.filter({ visible: true }).count(), 10);
          if (process.env.TODAY_LEGEND_DISCLOSURE_CAPTURE) { await more.evaluate(node => node.scrollIntoView({ block: 'center', behavior: 'instant' })); await page.evaluate(() => document.activeElement?.blur()); await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))); await page.screenshot({ path: 'docs/design/today/current/v1-timeline-legend-expanded-' + theme + '.png' }); }
          const prayer = legend.locator('[data-ap-live-cat="Prayer"]'); await prayer.evaluate(node => node.scrollIntoView({ block: 'center', behavior: 'instant' })); await prayer.focus(); await page.keyboard.press('Space');
          assert.equal(await prayer.getAttribute('aria-pressed'), 'true'); assert(await more.evaluate(node => node.open), 'Selecting a category retains the expanded legend');
          assert(await prayer.evaluate(node => document.activeElement === node), 'Selection preserves keyboard focus');
          await summary.scrollIntoViewIfNeeded(); await summary.click(); assert(!(await more.evaluate(node => node.open)));
          assert((await summary.getAttribute('aria-label')).includes('Prayer'), 'A selected hidden filter remains announced');
          await summary.click(); assert.equal(await prayer.getAttribute('aria-pressed'), 'true'); await prayer.click(); assert.equal(await prayer.getAttribute('aria-pressed'), 'false');
          for (const size of [{ width: 320, height: 600 }, { width: 393, height: 460 }]) { await page.setViewportSize(size); await summary.evaluate(node => node.scrollIntoView({ block: 'center', behavior: 'instant' })); const layout = await summary.evaluate(node => { const r = node.getBoundingClientRect(), nav = document.getElementById('lifeosNavigation').getBoundingClientRect(), hit = document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2); return { width: r.width, height: r.height, top: r.top, bottom: r.bottom, nav: nav.top, hit: hit === node || node.contains(hit) }; }); assert(layout.width >= 44 && layout.height >= 44 && layout.top >= 0 && layout.bottom <= layout.nav + 1 && layout.hit, 'Additional categories remain accessible after scrolling: ' + JSON.stringify({ theme, size, layout })); }
        }
        assert.equal(await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace())), before); assert.equal(await page.evaluate(() => localStorage.getItem('lifeos-v4-stage21-atomic')), checkpoint); assert.deepEqual(errors, []);
      } finally { await context.close(); }
    }
    console.log('PASS: dense Timeline legends disclose all category actions without losing filters or records');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
