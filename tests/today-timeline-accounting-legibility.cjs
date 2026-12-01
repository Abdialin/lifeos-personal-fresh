'use strict';
// Test readable accounting text with disposable records and intercepted traffic.
const { chromium } = require('playwright');
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const root = process.cwd(), origin = 'https://lifeos-today-aplus-preview.onrender.com';
const serve = route => { const request = route.request(), url = new URL(request.url()), file = path.resolve(root, '.' + (url.pathname === '/' ? '/index.html' : url.pathname)); return url.origin === origin && request.method() === 'GET' && file.startsWith(root + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile() ? route.fulfill({ path: file }) : route.fulfill({ status: 404, body: 'isolated timeline fixture' }); };
(async () => {
 const browser = await chromium.launch({ headless: true });
 try {
  for (const theme of ['dark', 'light']) {
   const context = await browser.newContext({ viewport: { width: 393, height: 780 }, isMobile: true, hasTouch: true, timezoneId: 'Europe/Stockholm' });
   const page = await context.newPage(), errors = []; page.on('pageerror', e => errors.push(e.message)); await page.route('**/*', serve);
   const fixed = new Date('2026-11-26T16:00:00+01:00'); await page.clock.install({ time: fixed }); await page.clock.setFixedTime(fixed);
   await page.addInitScript(() => { const start = Date.parse('2026-11-26T08:00:00+01:00'), end = start + 3600000, activeStart = Date.parse('2026-11-26T15:00:00+01:00'); localStorage.setItem('lifeos-live-v1', JSON.stringify({ version: 1, sessions: [{ id:'study', name:'University', status:'finished', createdAt:start, startAt:start, endAt:end, segments:[{start,end}] }, { id:'active', name:'Research', status:'running', createdAt:activeStart, startAt:activeStart, endAt:null, segments:[{start:activeStart,end:null}] }], events:[], schedule:[], todos:[] })); });
   try {
    await page.goto(origin + '/'); await page.waitForFunction(() => document.body.classList.contains('lo-ca-ready') && window.lifeosReadOnlyWorkspace);
    if (theme === 'light') await page.locator('#todayAPlus .ap-header button').click();
    const before = await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace())), checkpoint = await page.evaluate(() => localStorage.getItem('lifeos-v4-stage21-atomic'));
    await page.locator('#apTab1').click(); await page.locator('#apPage1 [data-ap-live-period="1"]').click();
    for (const width of [320, 360, 393, 412]) for (const font of ['', 'Arial, sans-serif', 'DejaVu Sans, sans-serif', 'monospace']) {
     await page.setViewportSize({ width, height: 780 }); await page.locator('#todayAPlus').evaluate((node, value) => node.style.fontFamily = value, font); await page.evaluate(() => window.scrollTo({ top: 0, behavior:'instant' }));
     await page.waitForFunction(() => { const timer = document.getElementById('lo86-timer'); return scrollY === 0 && timer && (getComputedStyle(timer).display === 'none' || getComputedStyle(timer).visibility === 'hidden'); });
     const metrics = await page.locator('#apPage1 .ap-v1-period-accounting').evaluate(node => {
      const nav = document.getElementById('lifeosNavigation').getBoundingClientRect(), legend = document.querySelector('#apPage1 .ap-v1-legend').firstElementChild.getBoundingClientRect();
      const luminance = value => value.match(/[\d.]+/g).slice(0,3).map(Number).map(x => { x /= 255; return x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }).reduce((sum,x,i) => sum + x * [.2126,.7152,.0722][i], 0);
      const contrast = (text, surface) => { const a = luminance(getComputedStyle(text).color), b = luminance(getComputedStyle(surface).backgroundColor); return (Math.max(a,b)+.05)/(Math.min(a,b)+.05); };
      const cells = [...node.querySelectorAll('.ap-grid > div')].map(cell => { const label = cell.querySelector('small'), value = cell.querySelector('strong'), a = label.getBoundingClientRect(), b = value.getBoundingClientRect(), c = cell.getBoundingClientRect(), style = getComputedStyle(label); return { text:label.textContent, font:parseFloat(style.fontSize), contrast:contrast(label,cell), cellWidth:c.width, labelWidth:a.width, labelHeight:a.height, lineHeight:parseFloat(style.lineHeight), clipped:label.scrollWidth>label.clientWidth+1 || label.scrollHeight>label.clientHeight+1 || value.scrollWidth>value.clientWidth+1, overlap:b.bottom>a.top+1, outside:a.left<c.left-1 || a.right>c.right+1 }; });
      const note = node.querySelector(':scope > small'), n = note.getBoundingClientRect(); return { cells, note:{font:parseFloat(getComputedStyle(note).fontSize),contrast:contrast(note,node),clipped:note.scrollWidth>note.clientWidth+1 || note.scrollHeight>note.clientHeight+1}, legendBottom:legend.bottom, navTop:nav.top, accountingBottom:n.bottom };
     });
     assert(metrics.cells.length === 4 && metrics.cells.every(cell => cell.font >= 12 && cell.contrast >= 4.5 && !cell.clipped && !cell.overlap && !cell.outside), 'All four accounting labels remain readable: ' + JSON.stringify({theme,width,font,metrics}));
     assert(metrics.note.font >= 12 && metrics.note.contrast >= 4.5 && !metrics.note.clipped, 'The accounting explanation stays readable: ' + JSON.stringify({theme,width,font,metrics}));
     if (width >= 393) assert(metrics.legendBottom <= metrics.navTop + 1, 'The first legend row stays visible in the reference-sized viewport: ' + JSON.stringify({theme,width,font,metrics}));
     assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    }
    await page.locator('#todayAPlus').evaluate(node => node.style.fontFamily = ''); await page.setViewportSize({width:393,height:780}); await page.evaluate(() => window.scrollTo({top:0,behavior:'instant'}));
    if (process.env.TODAY_ACCOUNTING_TEXT_CAPTURE) { fs.mkdirSync('docs/design/today/current',{recursive:true}); await page.screenshot({path:'docs/design/today/current/v1-accounting-text-'+theme+'.png'}); }
    assert.equal(await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace())), before); assert.equal(await page.evaluate(() => localStorage.getItem('lifeos-v4-stage21-atomic')), checkpoint); assert.deepEqual(errors, []);
   } finally { await context.close(); }
  }
  console.log('PASS: Timeline accounting text remains readable and clear in both themes and mobile viewports');
 } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
