'use strict';
// Offline synthetic Today workspaces. Navigation must not write saved data.
const { chromium } = require('playwright');
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const root = process.cwd(), origin = 'https://lifeos-today-aplus-preview.onrender.com';

(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    for (const populated of [false, true]) {
      const context = await browser.newContext({ viewport: { width: 393, height: 780 }, timezoneId: 'Europe/Stockholm' });
      const page = await context.newPage(), errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.route('**/*', route => {
        const request = route.request(), url = new URL(request.url()), file = path.resolve(root, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
        if (url.origin === origin && request.method() === 'GET' && file.startsWith(root + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()) return route.fulfill({ path: file });
        return route.fulfill({ status: 404, body: 'offline synthetic fixture' });
      });
      await page.addInitScript(populated => {
        const start = Date.now() - 7200000, end = Date.now() - 3600000;
        const sessions = populated ? [{ id: 'synthetic', name: 'Synthetic recorded activity', status: 'finished', startAt: start, endAt: end, createdAt: start, segments: [{ start, end }] }] : [];
        localStorage.setItem('lifeos-live-v1', JSON.stringify({ version: 1, sessions, events: [], schedule: [], todos: [] }));
      }, populated);
      try {
        await page.goto(origin + '/'); await page.waitForFunction(() => document.body.classList.contains('lo-ca-ready') && window.lifeosReadOnlyWorkspace);
        const before = await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace()));
        const root = page.locator('#todayAPlus'), list = root.getByRole('tablist', { name: 'Today sections' });
        assert.equal(await list.count(), 1);
        const expectTab = async index => {
          const state = await root.locator('.ap-tabs [role="tab"]').evaluateAll(nodes => nodes.map(node => ({ id: node.id, selected: node.getAttribute('aria-selected'), tabIndex: node.tabIndex, focused: document.activeElement === node, panel: node.getAttribute('aria-controls') })));
          assert.equal(state.length, 4);
          assert(state.every((tab, i) => tab.selected === String(i === index) && tab.tabIndex === (i === index ? 0 : -1) && tab.focused === (i === index)), 'Roving tab state: ' + JSON.stringify(state));
          assert.equal(await page.locator('#apPage' + index).getAttribute('aria-labelledby'), 'apTab' + index);
          assert.equal(await page.locator('#apPage' + index).getAttribute('tabindex'), '0');
          assert(await page.locator('#apPage' + index).isVisible());
          for (let i = 0; i < 4; i++) if (i !== index) assert(await page.locator('#apPage' + i).isHidden());
        };
        for (const theme of ['dark', 'light']) {
          if (theme === 'light') await root.locator('.ap-header button').click();
          await page.locator('#apTab0').click(); await page.locator('#apTab0').focus(); await expectTab(0);
          await page.keyboard.press('ArrowRight'); await expectTab(1);
          await page.keyboard.press('ArrowRight'); await expectTab(2);
          await page.keyboard.press('End'); await expectTab(3);
          await page.keyboard.press('ArrowRight'); await expectTab(0);
          await page.keyboard.press('ArrowLeft'); await expectTab(3);
          await page.keyboard.press('Home'); await expectTab(0);
          await page.locator('#apPage0').focus(); assert.equal(await page.evaluate(() => document.activeElement.id), 'apPage0', 'The selected panel can be reached by keyboard');
          if (populated) {
            await root.locator('#apPage0 .ap-v1-distribution').click();
            assert.equal(await page.locator('#apTab1').getAttribute('aria-selected'), 'true', 'An in-page shortcut selects its destination tab');
            assert.equal(await page.locator('#apTab1').getAttribute('tabindex'), '0');
            assert.equal(await page.locator('#apTab0').getAttribute('tabindex'), '-1');
            await page.locator('#lifeosNavigation [data-view="schedule"]').click();
            await page.locator('#lifeosNavigation [data-view="dashboard"]').click();
            assert.equal(await page.locator('#apTab1').getAttribute('aria-selected'), 'true', 'Today preserves its selected tab after section navigation');
          }
        }
        assert.equal(await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace())), before, 'Tab navigation does not mutate saved data');
        assert.deepEqual(errors, []);
      } finally { await context.close(); }
    }
    console.log('Today tab keyboard navigation works in both themes and empty/populated states');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
