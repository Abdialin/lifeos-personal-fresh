'use strict';

// All requests are intercepted; the two origins exercise Preview-specific and
// ordinary browser styling without contacting either host.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = process.cwd(), views = ['dashboard', 'tracking', 'schedule', 'goals', 'analytics', 'life'];

(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    for (const origin of ['https://lifeos-today-aplus-preview.onrender.com', 'http://lifeos.local']) {
      const context = await browser.newContext({ viewport: { width: 393, height: 780 }, isMobile: true, hasTouch: true, timezoneId: 'Europe/Stockholm' });
      const page = await context.newPage(), errors = [];
      try {
        page.on('pageerror', error => errors.push(error.message));
        await page.route('**/*', route => {
          const req = route.request(), url = new URL(req.url()), file = path.resolve(root, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
          return url.origin === origin && req.method() === 'GET' && file.startsWith(root + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()
            ? route.fulfill({ path: file }) : route.fulfill({ status: 404, body: 'offline navigation contrast fixture' });
        });
        await page.addInitScript(() => localStorage.setItem('lifeos-live-v1', JSON.stringify({ version: 1, sessions: [], schedule: [], todos: [], events: [] })));
        await page.goto(origin + '/'); await page.waitForFunction(() => document.body.classList.contains('lo-ca-ready'));
        const before = await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace()));
        for (const theme of ['dark', 'light']) {
          if (theme === 'light') {
            await page.locator('#lifeosNavigation [data-view="dashboard"]').click();
            await page.locator('#todayAPlus .ap-header button').click();
          }
          await page.waitForFunction(value => document.documentElement.dataset.lifeosTheme === value, theme);
          for (const width of [320, 393, 412]) {
            await page.setViewportSize({ width, height: 780 });
            for (const view of views) {
              await page.locator('#lifeosNavigation [data-view="' + view + '"]').click();
              await page.waitForFunction(value => document.body.dataset.lifeosView === value, view);
              const colors = await page.evaluate(() => {
                const nav = document.getElementById('lifeosNavigation'), parse = value => {
                  const values = value.match(/[\d.]+/g).map(Number), scale = value.startsWith('color(srgb ') ? 255 : 1;
                  return [values[0] * scale, values[1] * scale, values[2] * scale, values.length > 3 ? values[3] : 1];
                };
                const blend = (fg, bg) => [0, 1, 2].map(i => fg[i] * fg[3] + bg[i] * (1 - fg[3])).concat(1);
                const luminance = c => c.slice(0, 3).map(x => { x /= 255; return x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4 }).reduce((sum, x, i) => sum + x * [.2126, .7152, .0722][i], 0);
                const ratio = (fg, bg) => { const a = luminance(blend(fg, bg)), b = luminance(bg); return (Math.max(a, b) + .05) / (Math.min(a, b) + .05) };
                const html = blend(parse(getComputedStyle(document.documentElement).backgroundColor), [255, 255, 255, 1]);
                const body = blend(parse(getComputedStyle(document.body).backgroundColor), html);
                const base = blend(parse(getComputedStyle(nav).backgroundColor), body);
                return [...nav.querySelectorAll('button[data-view]')].map(button => {
                  const style = getComputedStyle(button), bg = blend(parse(style.backgroundColor), base);
                  const score = selector => {
                    const node = button.querySelector(selector), s = getComputedStyle(node), color = parse(s.color);
                    color[3] *= Number(s.opacity) * Number(style.opacity);
                    return ratio(color, bg);
                  };
                  return { view: button.dataset.view, selected: button.getAttribute('aria-current') === 'page', label: score('.lifeos-tab-label'), icon: score('.lifeos-tab-icon') };
                });
              });
              assert.equal(colors.length, 6);
              assert(colors.every(x => x.label >= 4.5 && x.icon >= 3), 'Navigation text and icons remain readable: ' + JSON.stringify({ origin, theme, width, view, colors }));
              if (origin.startsWith('https:') && theme === 'light' && width === 393 && view === 'tracking' && process.env.NAV_CONTRAST_CAPTURE) {
                fs.mkdirSync('docs/design/track/current', { recursive: true });
                await page.screenshot({ path: 'docs/design/track/current/v1-track-navigation-light.png' });
              }
            }
          }
        }
        assert.equal(await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace())), before);
        assert.deepEqual(errors, []);
      } finally { await context.close(); }
    }
    console.log('PASS: selected and inactive navigation contrast across all six sections, both themes and two browser origins');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1 });
