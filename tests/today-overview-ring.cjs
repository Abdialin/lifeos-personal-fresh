'use strict';
// Synthetic local data only: requests are intercepted before reaching the network.
const { chromium } = require('playwright');
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const root = process.cwd(), origin = 'https://lifeos-today-aplus-preview.onrender.com';
const serve = route => {
  const request = route.request(), url = new URL(request.url());
  const file = path.resolve(root, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
  return url.origin === origin && request.method() === 'GET' && file.startsWith(root + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()
    ? route.fulfill({ path: file }) : route.fulfill({ status: 404, body: 'offline synthetic fixture' });
};

(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    for (const [scenario, expected] of [['empty', '0m'], ['early', '0m'], ['late', '0m'], ['late-long', '0m'], ['minute', '1m'], ['hour', '1h'], ['mixed', '14h 20m'], ['high', '1120h']]) {
      const context = await browser.newContext({ viewport: { width: 393, height: 780 }, isMobile: true, hasTouch: true, timezoneId: 'Europe/Stockholm' });
      const page = await context.newPage(), errors = [];
      try {
        page.on('pageerror', error => errors.push(error.message)); await page.route('**/*', serve);
        const fixed = new Date(scenario === 'early' ? '2026-11-26T00:00:01+01:00' : scenario === 'late' ? '2026-11-26T23:59:59+01:00' : scenario === 'late-long' ? '2026-11-26T23:58:00+01:00' : '2026-11-26T16:00:00+01:00'); await page.clock.install({ time: fixed }); await page.clock.setFixedTime(fixed);
        await page.addInitScript(kind => {
          const time = value => Date.parse('2026-11-26T' + value + '+01:00');
          const entry = (id, start, end) => ({ id, name: 'Synthetic study ' + id, category: 'University', status: 'finished', createdAt: time(start), startAt: time(start), endAt: time(end), segments: [{ start: time(start), end: time(end) }] });
          const sessions = ['empty','early','late','late-long'].includes(kind) ? [] : kind === 'minute' ? [entry('one', '15:59:00', '16:00:00')] : kind === 'hour' ? [entry('one', '15:00:00', '16:00:00')] : kind === 'mixed' ? [entry('one', '00:00:00', '14:20:00')] : Array.from({ length: 70 }, (_, i) => entry(String(i), '00:00:00', '16:00:00'));
          localStorage.setItem('lifeos-live-v1', JSON.stringify({ version: 1, sessions, events: [], schedule: [], todos: [] }));
        }, scenario);
        await page.goto(origin + '/'); await page.waitForFunction(() => document.body.classList.contains('lo-ca-ready') && window.lifeosTodayAPlusSnapshot);
        const before = await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace()));
        for (const theme of ['dark', 'light']) {
          if (theme === 'light') await page.locator('#todayAPlus .ap-header button').click();
          const ring = page.locator('#apPage0 .ap-v1-distribution-ring'), svg = ring.locator('svg');
          assert((await svg.getAttribute('aria-label')).endsWith(expected), 'The accessible recorded total must be exact for the displayed rounding');
          assert((await page.locator('#apPage0 .ap-v1-distribution').getAttribute('aria-label')).includes('Recorded time '+expected+'.'), 'The button name includes the recorded total for screen-reader users');
          assert.equal(await page.locator('#apPage0 .ap-v1-day-summary .ap-v1-sr-only').textContent(),'Remaining','The complete remaining-time label remains available to assistive technology');
          for (const size of [{ width: 320, height: 600 }, { width: 360, height: 650 }, { width: 393, height: 460 }, { width: 393, height: 780 }, { width: 412, height: 780 }]) {
            await page.setViewportSize(size);
            for (const font of ['', 'Arial, sans-serif', 'sans-serif', 'serif', 'monospace', 'DejaVu Sans, sans-serif', 'Liberation Sans, sans-serif']) {
              await page.locator('#todayAPlus').evaluate((node, value) => { node.style.fontFamily = value; }, font);
              const state = await ring.evaluate(node => {
                const svg = node.querySelector('svg'), circle = svg.querySelector('circle'), bounds = svg.getBoundingClientRect(), caption = node.querySelector('small').getBoundingClientRect();
                const scale = bounds.width / 100, cx = bounds.left + 50 * scale, cy = bounds.top + 50 * scale, inner = (Number(circle.getAttribute('r')) - Number(circle.getAttribute('stroke-width')) / 2) * scale;
                const l = value => value.match(/[\d.]+/g).slice(0,3).map(Number).map(x=>x/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4).reduce((n,x,i)=>n+x*[.2126,.7152,.0722][i],0), bg=l(getComputedStyle(node.closest('.ap-card')).backgroundColor);
                const text = [...svg.querySelectorAll('text')].map(item => {
                  const b = item.getBoundingClientRect(), style=getComputedStyle(item), font = parseFloat(style.fontSize) * scale, fg=l(style.fill);
                  return { text: item.textContent, font, contrast:(Math.max(fg,bg)+.05)/(Math.min(fg,bg)+.05), outside: [[b.left,b.top],[b.left,b.bottom],[b.right,b.top],[b.right,b.bottom]].some(([x,y]) => Math.hypot(x-cx,y-cy) > inner + 1) };
                });
                const style = getComputedStyle(node.querySelector('small')), a=l(style.color), b=bg;
                const fallback = node.querySelector('.ap-v1-distribution-total');
                return { text, captionFont: parseFloat(style.fontSize), captionClipped: caption.top < bounds.bottom - 1, contrast: (Math.max(a,b)+.05)/(Math.min(a,b)+.05), fallback: fallback?.textContent, fallbackClipped: fallback && (fallback.scrollWidth > fallback.clientWidth + 1 || fallback.scrollHeight > fallback.clientHeight + 1), horizontalOverflow: document.documentElement.scrollWidth > innerWidth + 1 };
              });
              assert(state.text.every(item => item.font >= 12 && item.contrast >= 4.5 && !item.outside) && state.captionFont >= 12 && !state.captionClipped && state.contrast >= 4.5 && !state.fallbackClipped && !state.horizontalOverflow, 'Recorded total remains readable within its chart: ' + JSON.stringify({ scenario, theme, size, font, state }));
              if (scenario === 'high') assert.equal(state.fallback, expected, 'Large totals remain visible outside the ring');
              else { assert.equal(state.fallback, undefined); assert.equal(state.text.map(item => item.text).join(' '), expected); }
              const day = await page.locator('#apPage0 .ap-v1-day-summary').evaluate(node => {
                const indicator=node.querySelector('.ap-v1-day-indicator'),svg=indicator.querySelector('svg'),circle=svg.querySelector('circle'),box=svg.getBoundingClientRect(),value=svg.querySelector('text'),text=value.getBoundingClientRect(),scale=box.width/120,cx=box.left+60*scale,cy=box.top+60*scale,inner=(Number(circle.getAttribute('r'))-Number(circle.getAttribute('stroke-width'))/2)*scale,caption=indicator.querySelector('small'),metrics=node.querySelector(':scope > div'),parent=node.getBoundingClientRect(),a=indicator.getBoundingClientRect(),b=metrics.getBoundingClientRect();
                const l=v=>v.match(/[\d.]+/g).slice(0,3).map(Number).map(x=>x/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4).reduce((n,x,i)=>n+x*[.2126,.7152,.0722][i],0),bg=l(getComputedStyle(node.closest('.ap-card')).backgroundColor),contrast=v=>{const fg=l(v);return (Math.max(fg,bg)+.05)/(Math.min(fg,bg)+.05)};
                return {font:parseFloat(getComputedStyle(value).fontSize)*scale,contrast:contrast(getComputedStyle(value).fill),outside:[[text.left,text.top],[text.left,text.bottom],[text.right,text.top],[text.right,text.bottom]].some(([x,y])=>Math.hypot(x-cx,y-cy)>inner+1),captionFont:parseFloat(getComputedStyle(caption).fontSize),captionContrast:contrast(getComputedStyle(caption).color),captionClipped:caption.scrollWidth>caption.clientWidth+1||caption.scrollHeight>caption.clientHeight+1,overlap:a.right>b.left+1,overflow:a.left<parent.left-1||b.right>parent.right+1,metrics:[...metrics.querySelectorAll('strong,small')].map(item=>({font:parseFloat(getComputedStyle(item).fontSize),clipped:item.scrollWidth>item.clientWidth+1||item.scrollHeight>item.clientHeight+1,contrast:contrast(getComputedStyle(item).color)})),labels:[...metrics.querySelectorAll('small')].map(item=>{const visible=[...item.querySelectorAll('.ap-v1-day-remaining-wide,.ap-v1-day-remaining-narrow')].find(x=>getComputedStyle(x).display!=='none')||item,range=document.createRange();range.selectNodeContents(visible);return {text:visible.innerText,lines:range.getClientRects().length}})};
              });
              assert(day.font>=12&&day.contrast>=4.5&&!day.outside&&day.captionFont>=12&&day.captionContrast>=4.5&&!day.captionClipped&&!day.overlap&&!day.overflow&&day.metrics.every(item=>item.font>=12&&!item.clipped&&item.contrast>=4.5),'Day progress remains legible: '+JSON.stringify({scenario,theme,size,font,day}));
              assert(day.labels.every(label=>label.lines===1),'Elapsed and remaining labels are not split across lines: '+JSON.stringify({scenario,theme,size,font,day}));
              assert.equal(day.labels[1].text,size.width<=375?'Left':'Remaining');
              const icons=await page.locator('#apPage0 .ap-v1-day-metric-value').evaluateAll(nodes=>nodes.map(node=>{const icon=node.querySelector('svg'),value=node.querySelector('strong'),a=icon.getBoundingClientRect(),b=value.getBoundingClientRect(),style=getComputedStyle(icon),rgb=color=>color.match(/[\d.]+/g).slice(0,3).map(Number).map(x=>x/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4).reduce((n,x,i)=>n+x*[.2126,.7152,.0722][i],0),fg=rgb(style.stroke),bg=rgb(getComputedStyle(node.closest('.ap-card')).backgroundColor);return {visible:style.display!=='none',hidden:icon.getAttribute('aria-hidden'),width:a.width,height:a.height,ordered:a.right<=b.left+1,contrast:(Math.max(fg,bg)+.05)/(Math.min(fg,bg)+.05)}}));
              assert(icons.length===2&&icons.every(icon=>icon.hidden==='true'&&icon.visible===(size.width>389)&&(!icon.visible||icon.width>=14&&icon.height>=14&&icon.ordered&&icon.contrast>=3)),'Day-time icons should not crowd the readable values: '+JSON.stringify({scenario,theme,size,font,icons}));
              if(scenario==='mixed'&&size.width===393&&size.height===780&&!font&&process.env.TODAY_OVERVIEW_METRIC_ICONS_CAPTURE){await page.waitForFunction(()=>{const nav=document.getElementById('lifeosNavigation')?.getBoundingClientRect(),v=window.visualViewport;return nav&&v&&Math.abs(nav.bottom-(v.offsetTop+v.height))<2});fs.mkdirSync('docs/design/today/current',{recursive:true});await page.screenshot({path:'docs/design/today/current/v1-overview-day-metrics-'+theme+'.png'})}
              if (scenario==='late' && size.width===320 && size.height===600 && !font && process.env.TODAY_OVERVIEW_MIDNIGHT_CAPTURE) {
                fs.mkdirSync('docs/design/today/current',{recursive:true});
                await page.screenshot({path:'docs/design/today/current/v1-overview-midnight-'+theme+'-320.png'});
              }
            }
          }
          await page.locator('#todayAPlus').evaluate(node => { node.style.fontFamily = ''; });
          await page.setViewportSize({ width: 393, height: 780 });
        }
        assert.equal(await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace())), before, 'Reading the chart must not alter records');
        assert.deepEqual(errors, []);
      } finally { await context.close(); }
    }
    console.log('PASS: Overview recorded-time ring stays readable for empty, ordinary and high-overlap totals in both themes and narrow viewports');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
