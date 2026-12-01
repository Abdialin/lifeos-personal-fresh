'use strict';
// Offline synthetic records only. Verify compact Today controls and sticky timer geometry.
const { chromium } = require('playwright');
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const root = process.cwd(), origin = 'https://lifeos-today-aplus-preview.onrender.com';
(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 393, height: 780 }, isMobile: true, hasTouch: true, timezoneId: 'Europe/Stockholm' });
  const page = await context.newPage(), errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', route => {
    const req = route.request(), url = new URL(req.url()), file = path.resolve(root, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
    if (url.origin === origin && req.method() === 'GET' && file.startsWith(root + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()) return route.fulfill({ path: file });
    return route.fulfill({ status: 404, body: 'offline Today header fixture' });
  });
  const fixed = new Date('2026-11-26T16:00:00+01:00');
  await page.clock.install({ time: fixed }); await page.clock.setFixedTime(fixed);
  await page.addInitScript(() => {
    const t = s => Date.parse('2026-11-26T' + s + '+01:00');
    const sessions = [{ id: 'one', name: 'Long research session', status: 'running', createdAt: t('15:00:00'), startAt: t('15:00:00'), endAt: null, segments: [{start:t('15:00:00'),end:null}], precision: 'measured' }];
    localStorage.setItem('lifeos-live-v1', JSON.stringify({version:1,sessions,events:[],schedule:[],todos:[]}));
  });
  try {
    await page.goto(origin + '/'); await page.waitForFunction(() => document.body.classList.contains('lo-ca-ready') && window.lifeosTodayAPlusSnapshot);
    const before = await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace()));
    const checkpoint = await page.evaluate(() => localStorage.getItem('lifeos-v4-stage21-atomic'));
    for (const theme of ['dark','light']) {
      for (const size of [{width:320,height:568},{width:360,height:650},{width:393,height:460},{width:412,height:780}]) {
        await page.setViewportSize(size);
        for (let tab=0; tab<4; tab++) {
          await page.locator('#apTab'+tab).click(); await page.evaluate(() => window.scrollTo(0,0));
          await page.waitForTimeout(220); // timer visibility settles after a Today tab change
          const data = await page.evaluate(() => {
            const selectors=['#todayAPlus .ap-header button','header.top .ap-notifications','header.top .ap-compact-brand button[aria-expanded]'];
            const controls=selectors.map(selector=>{
              const node=document.querySelector(selector),r=node.getBoundingClientRect();
              const hit=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2);
              const style=getComputedStyle(node),surface=getComputedStyle(document.getElementById('todayAPlus')).backgroundColor;
              const rgb=value=>value.match(/[\d.]+/g).slice(0,3).map(Number),lum=value=>rgb(value).map(x=>x/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4).reduce((sum,x,index)=>sum+x*[.2126,.7152,.0722][index],0),a=lum(style.color),b=lum(surface);
              const icon=getComputedStyle(node,'::before');
              return {selector,left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height,hit:hit===node||node.contains(hit),background:style.backgroundColor,contrast:(Math.max(a,b)+.05)/(Math.min(a,b)+.05),iconWidth:parseFloat(icon.width),iconHeight:parseFloat(icon.height),mask:icon.maskImage||icon.webkitMaskImage};
            });
            const timer=document.getElementById('lo86-timer'),tr=timer.getBoundingClientRect();
            return {controls,timer:{visible:getComputedStyle(timer).display!=='none'&&!timer.hidden,left:tr.left,right:tr.right,top:tr.top,bottom:tr.bottom},scrollWidth:document.documentElement.scrollWidth,viewport:innerWidth};
          });
          for(const c of data.controls) assert(c.width>=44&&c.height>=44&&c.left>=0&&c.right<=size.width&&c.top>=0&&c.bottom<=size.height&&c.hit,'Header action inaccessible: '+JSON.stringify({theme,size,tab,c,data}));
          for(const c of data.controls) assert(c.background==='rgba(0, 0, 0, 0)'&&c.contrast>=3,'Quiet header icons must remain visible on their surface: '+JSON.stringify({theme,size,tab,c}));
          assert(data.controls[0].iconWidth>=20&&data.controls[0].iconHeight>=20&&data.controls[0].mask.includes('data:image/svg+xml'),'The theme action has a full-size, visible icon: '+JSON.stringify({theme,size,tab,control:data.controls[0]}));
          for(let i=0;i<data.controls.length;i++) for(let j=i+1;j<data.controls.length;j++) assert(data.controls[i].right<=data.controls[j].left+1 || data.controls[j].right<=data.controls[i].left+1,'Header actions must not overlap: '+JSON.stringify({theme,size,tab,data}));
          if(data.timer.visible) for(const c of data.controls) assert(c.top>=data.timer.bottom-1 || c.bottom<=data.timer.top+1,'Timer must not cover a header action: '+JSON.stringify({theme,size,tab,data}));
          assert(data.scrollWidth<=data.viewport+2,'Compact header must not cause horizontal overflow: '+JSON.stringify({theme,size,tab,data}));
          if(tab===0){const links=await page.locator('#apPage0 .ap-v1-progress-card>.ap-link').evaluateAll(nodes=>nodes.map(node=>({text:node.textContent,clipped:node.scrollWidth>node.clientWidth+1})));assert(links.length===2&&links.every(x=>!x.clipped),'Overview links must not be clipped or wrap: '+JSON.stringify({theme,size,links}));}
        }
      }
      await page.locator('#apTab0').click(); await page.evaluate(() => window.scrollTo(0,0)); await page.waitForTimeout(220);
      await page.locator('header.top .ap-notifications').click();
      await page.locator('#apNotificationCenter[open]').waitFor({state:'visible'});
      await page.locator('#apNotificationCenter').getByRole('button',{name:'Close'}).click();
      for(const size of [{width:320,height:568},{width:393,height:460}]){
        await page.setViewportSize(size);await page.evaluate(()=>window.scrollTo(0,0));
        const toggle=page.locator('header.top .ap-compact-brand button[aria-expanded]');await toggle.click();
        assert.equal(await toggle.getAttribute('aria-expanded'),'true');assert(await page.locator('#lifeosHeaderActionsV274').isVisible());
        for(const action of await page.locator('#lifeosHeaderActionsV274 button').all()){
          await action.scrollIntoViewIfNeeded();const position=await action.evaluate(node=>{const r=node.getBoundingClientRect(),hit=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2),nav=document.getElementById('lifeosNavigation').getBoundingClientRect();return {id:node.id,html:node.outerHTML.slice(0,180),minHeight:getComputedStyle(node).minHeight,height:r.height,hit:hit===node||node.contains(hit),bottom:r.bottom,navTop:nav.top}});
          assert(position.height>=44&&position.hit&&position.bottom<=position.navTop+1,'Settings action remains reachable: '+JSON.stringify({theme,size,position}));
        }
        await toggle.scrollIntoViewIfNeeded();await toggle.click();assert.equal(await toggle.getAttribute('aria-expanded'),'false');
      }
      if(theme==='dark') { await page.locator('#todayAPlus .ap-header button').click(); assert.equal(await page.locator('html').getAttribute('data-lifeos-theme'),'light'); }
    }
    assert.equal(await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace())),before);
    assert.equal(await page.evaluate(() => localStorage.getItem('lifeos-v4-stage21-atomic')),checkpoint);
    assert.deepEqual(errors,[]);
    console.log('PASS: compact Today header, timer clearance, settings, notifications and themes across mobile viewports');
  } finally { await context.close(); await browser.close(); }
})().catch(error => {console.error(error);process.exitCode=1});
