'use strict';

// Only intercepted files and synthetic records are used by this fixture.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = process.cwd(), origin = 'https://lifeos-today-aplus-preview.onrender.com';
const serve = route => {
  const req = route.request(), url = new URL(req.url()), file = path.resolve(root, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
  return url.origin === origin && req.method() === 'GET' && file.startsWith(root + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()
    ? route.fulfill({ path: file }) : route.fulfill({ status: 404, body: 'offline category-precision fixture' });
};

(async () => {
  const browser = await chromium.launch({ headless: true }), errors = [];
  async function open(shortOnly) {
    const context = await browser.newContext({ viewport: { width: 393, height: 780 }, isMobile: true, hasTouch: true, timezoneId: 'Europe/Stockholm' });
    const page = await context.newPage(), fixed = new Date('2026-11-26T16:00:00+01:00');
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', serve); await page.clock.install({ time: fixed }); await page.clock.setFixedTime(fixed);
    await page.addInitScript(shortOnly => {
      if (localStorage.getItem('category-precision-fixture')) return;
      const t = value => Date.parse('2026-11-26T' + value + '+01:00');
      const row = (id, category, a, b) => ({ id, name: category, status: 'finished', createdAt: t(a), startAt: t(a), endAt: t(b), segments: [{ start: t(a), end: t(b) }], activityDetailsV252: { category } });
      const sessions = shortOnly ? [row('brief', shortOnly === 'distractionTiny' ? 'Distraction' : 'Prayer', '11:00:00.000', shortOnly === 'tiny' || shortOnly === 'distractionTiny' ? '11:00:00.200' : shortOnly === 'nearMinute' ? '11:00:59.800' : '11:00:10.300')] : [
        row('long', 'Sleep', '00:00:00.000', '10:00:00.000'),
        row('brief', 'Prayer', '11:00:00.000', '11:00:10.300'),
        row('tiny', 'University', '11:05:00.000', '11:05:00.200')
      ];
      localStorage.setItem('lifeos-live-v1', JSON.stringify({ version: 1, sessions, events: [], schedule: [], todos: [] }));
      localStorage.setItem('category-precision-fixture', '1');
    }, shortOnly);
    await page.goto(origin + '/');
    await page.waitForFunction(() => document.body.classList.contains('lo-ca-ready') && window.lifeosTodayAPlusSnapshot);
    return { context, page };
  }
  try {
    const { context, page } = await open(false);
    try {
      const before = await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace())), snapshot = await page.evaluate(() => window.lifeosTodayAPlusSnapshot());
      assert.equal(snapshot.metrics.total, 36010500);
      for (const theme of ['dark', 'light']) {
        if (theme === 'light') await page.locator('#todayAPlus .ap-header button').click();
        await page.locator('#apTab0').click();
        const overview = page.locator('#apPage0 .ap-v1-distribution'), label = await overview.getAttribute('aria-label');
        for (const part of ['Sleep >99%', 'Prayer <1%', 'University <1%']) assert(label.includes(part), 'Overview reports a truthful category share: ' + label);
        assert((await overview.innerText()).includes('<1%'));
        for (const width of [320, 393, 412]) {
          await page.setViewportSize({ width, height: 780 });
          const rows = await overview.evaluate(node => [...node.querySelectorAll(':scope > div > div')].map(row => {
            const r = row.getBoundingClientRect(), name = row.querySelector('span'), n = name.getBoundingClientRect(), value = row.querySelector('strong'), v = value.getBoundingClientRect();
            return { name: name.textContent, nameRight: n.right, valueLeft: v.left, valueRight: v.right, rowRight: r.right, clipped: name.scrollWidth > name.clientWidth + 1 || value.scrollWidth > value.clientWidth + 1 };
          }));
          assert(rows.every(row => row.nameRight <= row.valueLeft + 1 && row.valueRight <= row.rowRight + 1 && !row.clipped), 'Overview category names and bounded shares remain distinct: ' + JSON.stringify({ theme, width, rows }));
        }

        await page.locator('#apTab1').click();
        const distribution = page.locator('#apPage1 .ap-card').filter({ has: page.getByRole('heading', { name: 'Activity distribution', exact: true }) });
        for (const [name, text] of [['Sleep', '10h · >99.9%'], ['Prayer', '10s · <0.1%'], ['University', '<1s · <0.1%']]) {
          const row = distribution.locator('[data-ap-live-cat]').filter({ hasText: name });
          assert((await row.innerText()).includes(text), 'Timeline category remains accurate: ' + await row.innerText());
          const c = snapshot.categories.find(category => category.name === name), width = await row.locator('.ap-bar i').evaluate(node => Number(node.getAttribute('style').match(/width:([^%;]+)%/)[1]));
          assert(Math.abs(width - c.durationMs / snapshot.metrics.total * 100) < .000000001, 'Timeline bar retains the raw share: ' + JSON.stringify({ name, width, expected: c.durationMs / snapshot.metrics.total * 100 }));
        }

        await page.locator('#apTab3').click();
        for (const [name, text] of [['Sleep', '10h · >99%'], ['Prayer', '10s · <1%'], ['University', '<1s · <1%']]) {
          const row = page.locator('#apPage3 [data-ap-live-reviewcat]').filter({ hasText: name });
          assert((await row.innerText()).includes(text), 'Review category remains accurate: ' + await row.innerText());
          assert((await row.getAttribute('aria-label')).includes(text), 'The same facts are announced to assistive technology');
          const c = snapshot.categories.find(category => category.name === name), width = await row.locator('.ap-v1-review-track i').evaluate(node => Number(node.getAttribute('style').match(/width:([^%;]+)%/)[1]));
          assert(Math.abs(width - c.durationMs / snapshot.metrics.total * 100) < .000000001, 'Review bar retains the raw share: ' + JSON.stringify({ name, width, expected: c.durationMs / snapshot.metrics.total * 100 }));
        }
        for (const size of [{ width: 320, height: 600 }, { width: 393, height: 460 }, { width: 393, height: 780 }, { width: 412, height: 780 }]) {
          await page.setViewportSize(size);
          await page.waitForFunction(height => { const n = document.getElementById('lifeosNavigation')?.getBoundingClientRect(), v = window.visualViewport; return innerHeight === height && n && Math.abs(n.bottom - (v.offsetTop + v.height)) < 2 }, size.height);
          const geometry = await page.locator('#apPage3 [data-ap-live-reviewcat]').evaluateAll(nodes => nodes.map(node => {
            const r = node.getBoundingClientRect(), label = node.querySelector('.ap-v1-review-label').getBoundingClientRect(), bar = node.querySelector('.ap-v1-review-track').getBoundingClientRect(), value = node.querySelector('strong'), v = value.getBoundingClientRect();
            return { height: r.height, left: r.left, right: r.right, labelRight: label.right, barLeft: bar.left, barRight: bar.right, valueLeft: v.left, clipped: value.scrollWidth > value.clientWidth + 1 || value.scrollHeight > value.clientHeight + 1 };
          }));
          assert(geometry.every(x => x.height >= 44 && x.left >= 0 && x.right <= size.width + 1 && x.labelRight <= x.barLeft + 1 && x.barRight <= x.valueLeft + 1 && !x.clipped), JSON.stringify({ theme, size, geometry }));
          assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
        }
        if (process.env.TODAY_CATEGORY_PRECISION_CAPTURE) {
          await page.setViewportSize({ width: 393, height: 780 });
          await page.waitForFunction(() => Math.abs(document.getElementById('lifeosNavigation').getBoundingClientRect().bottom - (visualViewport.offsetTop + visualViewport.height)) < 2);
          await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
          fs.mkdirSync('docs/design/today/current', { recursive: true });
          await page.screenshot({ path: 'docs/design/today/current/v1-review-small-category-' + theme + '.png' });
        }
        await page.locator('#lifeosNavigation [data-view="tracking"]').click();
        await page.locator('[data-ca-tab="review"]').click();
        await page.locator('[data-ca-review-period="today"]').click();
        for (const [name, text] of [['Sleep', '10h · >99%'], ['Prayer', '10s · <1%'], ['University', '<1s · <1%']]) {
          const row = page.locator('#caReview [data-ca-review-drill]').filter({ hasText: name });
          assert((await row.innerText()).includes(text), 'Track and Today must present the same positive duration and bounded share: ' + await row.innerText());
          const accessible = await row.getAttribute('aria-label');
          assert(accessible.includes(text.replace(' · ', ', ')), 'Track exposes the same facts to assistive technology: ' + JSON.stringify({ name, text, accessible }));
        }
        if (process.env.TODAY_TRACK_PRECISION_CAPTURE) {
          await page.setViewportSize({ width: 393, height: 780 });
          await page.waitForFunction(() => Math.abs(document.getElementById('lifeosNavigation').getBoundingClientRect().bottom - (visualViewport.offsetTop + visualViewport.height)) < 2);
          await page.locator('#caReview .ca-donut-area').scrollIntoViewIfNeeded();
          await page.locator('#caReview .ca-donut-area').evaluate(node => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
          fs.mkdirSync('docs/design/track/current', { recursive: true });
          await page.screenshot({ path: 'docs/design/track/current/v1-short-category-' + theme + '.png' });
        }
        await page.locator('#lifeosNavigation [data-view="dashboard"]').click();
      }
      assert.equal(await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace())), before);
      await page.reload(); await page.waitForFunction(() => window.lifeosReadOnlyWorkspace?.().sessions.length === 3);
      assert.equal(await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace())), before);
    } finally { await context.close(); }

    const short = await open(true);
    try {
      const before = await short.page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace()));
      const overview = short.page.locator('#apPage0 .ap-v1-distribution');
      assert((await overview.getAttribute('aria-label')).includes('Recorded time 10s'));
      assert((await overview.getAttribute('aria-label')).includes('Prayer 100%'));
      await short.page.locator('#apTab1').click();
      const map = short.page.locator('#apPage1 .ap-v1-map-card');
      assert((await map.innerText()).includes('10s\nTotal recorded'));
      await short.page.locator('#apPage1 [data-ap-live-period="1"]').click();
      const period = short.page.locator('#apPage1 .ap-v1-period-accounting');
      assert((await period.innerText()).includes('10s\nUnique tracked') && (await period.innerText()).includes('+10s\nDifference'));
      const distribution = short.page.locator('#apPage1 .ap-card').filter({ has: short.page.getByRole('heading', { name: 'Activity distribution', exact: true }) });
      assert((await distribution.locator('[data-ap-live-cat]').innerText()).includes('10s · 100.0%'));
      await short.page.locator('#apTab3').click();
      assert.equal(await short.page.locator('#apPage3 .ap-v1-review-metric').filter({ hasText: 'Unique tracked' }).locator('strong').innerText(), '10s');
      assert((await short.page.locator('#apPage3 [data-ap-live-reviewcat]').innerText()).includes('10s · 100%'));
      await short.page.locator('#lifeosNavigation [data-view="tracking"]').click();
      await short.page.locator('[data-ca-tab="live"]').click();
      assert.equal(await short.page.locator('[data-ca-live-unique]').innerText(), '10s', 'Track Live must agree with Today for a short total');
      assert.equal(await short.page.locator('[data-ca-live-total]').innerText(), '10s');
      await short.page.locator('[data-ca-tab="history"]').click();
      assert.equal(await short.page.locator('[data-ca-history-total]').innerText(), '10s');
      const day = short.page.locator('#caHistory details[data-ca-day="2026-11-26"]');
      if (!(await day.evaluate(node => node.open))) await day.locator('summary').click();
      assert((await day.locator('summary').innerText()).includes('summed 10s'));
      assert.equal(await day.locator('[data-ca-id="brief"] .ca-h-duration').innerText(), '10s');
      await short.page.locator('[data-ca-tab="review"]').click();
      await short.page.locator('[data-ca-review-period="today"]').click();
      assert.equal(await short.page.locator('#caReview .ca-metric b').first().innerText(), '10s');
      assert((await short.page.locator('#caReview [data-ca-review-drill="Prayer"]').innerText()).includes('10s · 100%'));
      assert.equal(await short.page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace())), before);
    } finally { await short.context.close(); }
    const tiny = await open('tiny');
    try {
      const before = await tiny.page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace()));
      assert.equal((await tiny.page.evaluate(() => window.lifeosTodayAPlusSnapshot())).metrics.total, 200);
      assert((await tiny.page.locator('#apPage0 .ap-v1-distribution').getAttribute('aria-label')).includes('Recorded time <1s'));
      assert((await tiny.page.locator('#apPage0 .ap-v1-category-ring').textContent()).includes('<1s'), 'The short total is visible in SVG text rather than parsed as markup');
      await tiny.page.locator('#apTab1').click();
      assert((await tiny.page.locator('#apPage1 .ap-v1-map-card').innerText()).includes('<1s\nTotal recorded'));
      await tiny.page.locator('#apTab3').click();
      assert.equal(await tiny.page.locator('#apPage3 .ap-v1-review-metric').filter({ hasText: 'Unique tracked' }).locator('strong').innerText(), '<1s');
      assert((await tiny.page.locator('#apPage3 [data-ap-live-reviewcat]').innerText()).includes('<1s · 100%'));
      await tiny.page.locator('#lifeosNavigation [data-view="tracking"]').click();
      await tiny.page.locator('[data-ca-tab="live"]').click();
      assert.equal(await tiny.page.locator('[data-ca-live-unique]').innerText(), '<1s');
      await tiny.page.locator('[data-ca-tab="history"]').click();
      assert.equal(await tiny.page.locator('[data-ca-history-total]').innerText(), '<1s');
      const day = tiny.page.locator('#caHistory details[data-ca-day="2026-11-26"]');
      if (!(await day.evaluate(node => node.open))) await day.locator('summary').click();
      assert((await day.locator('summary').innerText()).includes('summed <1s'), 'The short duration is text, not HTML markup');
      assert.equal(await day.locator('[data-ca-id="brief"] .ca-h-duration').innerText(), '<1s');
      await tiny.page.locator('[data-ca-period="month"]').click();
      const month = tiny.page.locator('#caHistory details[data-ca-month="2026-11"]');
      assert((await month.locator(':scope > summary').innerText()).includes('summed <1s'));
      if (!(await month.evaluate(node => node.open))) await month.locator(':scope > summary').click();
      const week = month.locator('details.ca-history-week').first();
      assert((await week.locator(':scope > summary').innerText()).includes('summed <1s'));
      await tiny.page.locator('[data-ca-tab="review"]').click();
      await tiny.page.locator('[data-ca-review-period="today"]').click();
      assert.equal(await tiny.page.locator('#caReview .ca-metric b').first().innerText(), '<1s');
      assert((await tiny.page.locator('#caReview [data-ca-review-drill="Prayer"]').innerText()).includes('<1s · 100%'));
      assert.equal(await tiny.page.locator('#caReview .ca-donut-inner strong').innerText(), '<1s');
      assert((await tiny.page.locator('#caReview .ca-bar[title]').first().getAttribute('title')).includes('<1s'));
      assert((await tiny.page.locator('#caReview .ca-insight-row').filter({ hasText: 'recorded' }).innerText()).includes('<1s recorded'));
      assert.equal(await tiny.page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace())), before);
    } finally { await tiny.context.close(); }
    const nearMinute = await open('nearMinute');
    try {
      assert.equal((await nearMinute.page.evaluate(() => window.lifeosTodayAPlusSnapshot())).metrics.total, 59800);
      assert((await nearMinute.page.locator('#apPage0 .ap-v1-distribution').getAttribute('aria-label')).includes('Recorded time 1m'));
      await nearMinute.page.locator('#apTab1').click();
      assert((await nearMinute.page.locator('#apPage1 .ap-v1-map-card').innerText()).includes('1m\nTotal recorded'));
      await nearMinute.page.locator('#apTab3').click();
      assert((await nearMinute.page.locator('#apPage3 [data-ap-live-reviewcat]').innerText()).includes('1m · 100%'), 'Rounding near a minute is carried into minutes rather than shown as 60s');
      await nearMinute.page.locator('[data-ap-summary-open]').click();
      assert.equal(await nearMinute.page.locator('#apPage3 .ap-v1-daily-metrics .ap-v1-review-metric').first().locator('strong').innerText(), '1m');
    } finally { await nearMinute.context.close(); }
    const distraction = await open('distractionTiny');
    try {
      const before = await distraction.page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace()));
      await distraction.page.locator('#lifeosNavigation [data-view="tracking"]').click();
      await distraction.page.locator('[data-ca-tab="review"]').click();
      await distraction.page.locator('[data-ca-review-period="today"]').click();
      await distraction.page.locator('#caReview [data-ca-sheet="distraction"]').click();
      assert.equal(await distraction.page.locator('#loCADialog .ca-distraction-stats b').nth(1).innerText(), '<1s');
      assert((await distraction.page.locator('#loCADialog .ca-distraction-row').innerText()).includes('<1s'));
      assert.equal(await distraction.page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace())), before);
    } finally { await distraction.context.close(); }
    assert.deepEqual(errors, []);
    console.log('PASS: short durations and bounded category shares across Today and Track, with unchanged records');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1 });
