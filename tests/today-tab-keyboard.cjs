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
          for(const size of [{width:320,height:600},{width:393,height:460},{width:412,height:780}]){
            await page.setViewportSize(size);
            for(let selected=0;selected<4;selected++){
              await page.locator('#apTab'+selected).click();
              const tabs=await list.locator('[role="tab"]').evaluateAll(nodes=>nodes.map(node=>{const s=getComputedStyle(node),r=node.getBoundingClientRect(),rail=getComputedStyle(node.closest('.ap-tabs')),lum=value=>value.match(/[\d.]+/g).slice(0,3).map(Number).map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4}).reduce((n,x,i)=>n+x*[.2126,.7152,.0722][i],0),fg=lum(s.color),bg=lum(s.backgroundColor==='rgba(0, 0, 0, 0)'?rail.backgroundColor:s.backgroundColor);return {name:node.textContent,selected:node.getAttribute('aria-selected'),width:r.width,height:r.height,left:r.left,right:r.right,font:parseFloat(s.fontSize),radius:parseFloat(s.borderTopLeftRadius),clipped:node.scrollWidth>node.clientWidth+1||node.scrollHeight>node.clientHeight+1,contrast:(Math.max(fg,bg)+.05)/(Math.min(fg,bg)+.05)}}));
              assert(tabs.length===4&&tabs.every((tab,i)=>tab.selected===String(i===selected)&&tab.width>=44&&tab.height>=44&&tab.left>=0&&tab.right<=size.width+1&&tab.font>=12&&tab.radius>=20&&!tab.clipped&&tab.contrast>=4.5),'Each selected and unselected Today tab remains readable and touch accessible: '+JSON.stringify({theme,size,selected,tabs}));
            }
          }
          await page.setViewportSize({width:393,height:780});
          await page.locator('#apTab0').click(); await page.locator('#apTab0').focus(); await expectTab(0);
          await page.keyboard.press('ArrowRight'); await expectTab(1);
          const focus=await page.locator('#apTab1').evaluate(node=>{const s=getComputedStyle(node),lum=value=>value.match(/[\d.]+/g).slice(0,3).map(Number).map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4}).reduce((n,x,i)=>n+x*[.2126,.7152,.0722][i],0),a=lum(s.outlineColor),b=lum(s.backgroundColor);return {style:s.outlineStyle,width:parseFloat(s.outlineWidth),offset:parseFloat(s.outlineOffset),contrast:(Math.max(a,b)+.05)/(Math.min(a,b)+.05)}});assert(focus.style!=='none'&&focus.width>=2&&focus.contrast>=3,'The keyboard focus ring remains distinct from the selected tab: '+JSON.stringify({theme,focus}));
          if(populated&&process.env.TODAY_TABS_FOCUS_CAPTURE){fs.mkdirSync('docs/design/today/current',{recursive:true});await page.screenshot({path:'docs/design/today/current/v1-tabs-focus-'+theme+'.png'})}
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
