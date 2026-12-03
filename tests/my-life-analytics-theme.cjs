'use strict';
// A synthetic, intercepted browser fixture; no hosted account is contacted.
const { chromium } = require('playwright');
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const root = process.cwd(), origin = 'https://lifeos-today-aplus-preview.onrender.com';
const serve = route => {
  const request = route.request(), url = new URL(request.url());
  const file = path.resolve(root, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
  return url.origin === origin && request.method() === 'GET' && file.startsWith(root + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()
    ? route.fulfill({ path: file }) : route.fulfill({ status: 404, body: 'offline synthetic analytics fixture' });
};
(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    for (const populated of [false, true]) {
      const context = await browser.newContext({ viewport: { width: 393, height: 780 }, isMobile: true, hasTouch: true, timezoneId: 'Europe/Stockholm' });
      const page = await context.newPage(), errors = [];
      page.on('pageerror', error => errors.push(error.message)); await page.route('**/*', serve);
      const now = new Date('2026-11-26T16:00:00+01:00'); await page.clock.install({ time: now }); await page.clock.setFixedTime(now);
      await page.addInitScript(populated => {
        const t = value => Date.parse('2026-11-26T' + value + ':00+01:00');
        const make = (id, name, start, end) => ({ id, name, status: 'finished', createdAt: t(start), startAt: t(start), endAt: t(end), segments: [{ start: t(start), end: t(end) }], precision: 'measured' });
        const sessions = populated ? [make('prayer','Prayer','08:00','08:15'), make('study','Study','09:00','10:00')] : [];
        const goals = populated ? [{id:'study-goal',name:'Weekly study',category:'sessions',match:'Study',unit:'hours',target:3}] : [];
        localStorage.setItem('lifeos-live-v1', JSON.stringify({ version: 1, sessions, events: [], schedule: [], todos: [], goals, personalLogs: [] }));
      }, populated);
      try {
        await page.goto(origin + '/'); await page.waitForFunction(() => document.body.classList.contains('lo-ca-ready') && window.lifeosReadOnlyWorkspace);
        const before = await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace()));
        const checkpoint = await page.evaluate(() => localStorage.getItem('lifeos-v4-stage21-atomic'));
        await page.locator('#lifeosNavigation [data-view="life"]').click();
        await page.locator('#mlv1-hub [data-ml-open="overview"]').click();
        await page.locator('#mlv1-overview [data-ml-detail]').click();
        const panel = page.locator('#lo253-activity-analytics'); await panel.waitFor({ state: 'visible' });
        const measurements = panel.locator('#lo254-kpi-toggle'), details = panel.locator('#lo254-analytics-more');
        await measurements.waitFor({state:'visible'}); if (await measurements.getAttribute('aria-expanded') !== 'true') await measurements.click();
        if (!await details.evaluate(node => node.open)) await details.locator('summary').click();
        for (const theme of ['dark','light']) {
          if (theme === 'light') await page.evaluate(() => document.querySelector('.lifeos-theme-toggle').click());
          for (const size of [{ width: 320, height: 600 }, { width: 393, height: 780 }, { width: 412, height: 780 }, { width: 393, height: 460 }]) {
            await page.setViewportSize(size);
            const contrast = await panel.evaluate(node => {
              const parse = value => { const a = value.match(/[\d.]+/g)?.map(Number) || [0,0,0,0]; return [a[0],a[1],a[2],a.length > 3 ? a[3] : 1]; };
              const bg = element => { let current = element, layers = []; while (current) { const c = parse(getComputedStyle(current).backgroundColor); if (c[3]) layers.push(c); current = current.parentElement; } let out = [255,255,255]; for (const c of layers.reverse()) out = out.map((v,i) => c[i]*c[3]+v*(1-c[3])); return out; };
              const lum = rgb => rgb.map(x => x/255).map(x => x<=.04045 ? x/12.92 : ((x+.055)/1.055)**2.4).reduce((sum,x,i)=>sum+x*[.2126,.7152,.0722][i],0);
              const samples = [...node.querySelectorAll('h2, p.sub, #lo253-all-overview > strong, #lo253-all-overview > small, .lo258-goal-card strong, .lo258-goal-card .sub, .lo258-goal-line span, .lo258-goal-row small, .lo258-goal-link, .lo255-missing-data strong, .lo255-missing-data button, #lo254-kpi-toggle, #lo254-analytics-more > summary, #lo255-chart-label, #lo255-chart-axis span, div[style*="grid-template-columns"] > div[style*="background"] > :is(strong, span, small), #lo253-all-overview > button > span:first-child, #lo253-all-overview > button > span:last-child')].filter(el => el.getClientRects().length && el.textContent.trim());
              return samples.map(el => { const style = getComputedStyle(el), foreground = lum(parse(style.color).slice(0,3)), background = lum(bg(el)); return { text: el.textContent.trim().slice(0,65), contrast: (Math.max(foreground,background)+.05)/(Math.min(foreground,background)+.05), font: parseFloat(style.fontSize) }; });
            });
            assert(contrast.length >= 8 && contrast.every(x => x.contrast >= 4.5 && x.font >= 12), 'Analytics text needs readable contrast and type: ' + JSON.stringify({ populated, theme, size, contrast }));
            const controls = await panel.locator('select, .lo258-goal-link, #lo254-kpi-toggle, #lo254-analytics-more > summary, .lo255-missing-data button, #lo253-all-overview > button').filter({visible:true}).evaluateAll(nodes => nodes.map(node => {const r=node.getBoundingClientRect();return {name:node.textContent.trim(),width:r.width,height:r.height,clipped:node.scrollWidth>node.clientWidth+1||node.scrollHeight>node.clientHeight+1}}));
            assert(controls.length >= 5 && controls.every(x => x.width >= 44 && x.height >= 44 && !x.clipped), 'Analytics controls remain usable without clipping: ' + JSON.stringify({populated,theme,size,controls}));
            assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
          }
          await page.setViewportSize({ width: 393, height: 780 });
          await panel.locator('h2').scrollIntoViewIfNeeded();
          if (process.env.LIFE_ANALYTICS_THEME_CAPTURE) {
            fs.mkdirSync('docs/design/my-life/current',{recursive:true});
            await page.screenshot({path:'docs/design/my-life/current/v1-activity-analytics-'+(populated?'populated':'empty')+'-'+theme+'.png'});
            await details.locator('summary').scrollIntoViewIfNeeded();
            await page.screenshot({path:'docs/design/my-life/current/v1-activity-analytics-detail-'+(populated?'populated':'empty')+'-'+theme+'.png'});
          }
          await panel.locator('#lo253-category').selectOption({ index: 1 }); await panel.locator('select').nth(1).selectOption('7');
          assert((await panel.locator('[role="status"]').innerText()).includes('finished sessions'));
          if (populated) assert((await panel.locator('#lo258-category-goals').innerText()).includes('Weekly study'), 'The populated category keeps its linked goal evidence');
        }
        assert.equal(await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace())), before);
        assert.equal(await page.evaluate(() => localStorage.getItem('lifeos-v4-stage21-atomic')), checkpoint);
        assert.deepEqual(errors, []);
      } finally { await context.close(); }
    }
    console.log('PASS: My Life activity analytics contrast, themes, data states and read-only controls');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
