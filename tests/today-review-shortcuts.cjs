'use strict';
// These navigation tests run entirely offline with disposable synthetic data.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = process.cwd();
const origin = 'https://lifeos-today-aplus-preview.onrender.com';

(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 393, height: 780 }, isMobile: true, hasTouch: true, timezoneId: 'Europe/Stockholm' });
  const page = await context.newPage();
  const errors = [];
  const dialogs = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('dialog', dialog => { dialogs.push(dialog.type()); dialog.dismiss(); });
  await page.route('**/*', route => {
    const request = route.request();
    const url = new URL(request.url());
    const file = path.resolve(root, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
    if (url.origin === origin && request.method() === 'GET' && file.startsWith(root + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()) return route.fulfill({ path: file });
    return route.fulfill({ status: 404, body: 'offline synthetic review fixture' });
  });
  const now = new Date('2026-11-26T16:00:00+01:00');
  await page.clock.install({ time: now });
  await page.clock.setFixedTime(now);
  await page.addInitScript(() => {
    const t = s => Date.parse('2026-11-26T' + s + '+01:00');
    const session = (id, name, start, end) => ({ id, name, status: end ? 'finished' : 'running', startAt: t(start), createdAt: t(start), endAt: end ? t(end) : null, segments: [{ start: t(start), end: end ? t(end) : null }], precision: 'measured' });
    const sessions = [session('study', 'Study', '10:00:00', '10:30:00'), session('unknown', 'Mystery', '11:00:00', '11:30:00'), session('live', 'Current session', '15:00:00', null)];
    localStorage.setItem('lifeos-live-v1', JSON.stringify({ version: 1, sessions, events: [], schedule: [], todos: [] }));
  });
  try {
    await page.goto(origin + '/');
    await page.waitForFunction(() => document.body.classList.contains('lo-ca-ready') && window.lifeosTodayAPlusSnapshot);
    const before = await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace()));
    const checkpoint = await page.evaluate(() => localStorage.getItem('lifeos-v4-stage21-atomic'));
    const todayReview = async () => {
      await page.locator('#lifeosNavigation [data-view="dashboard"]').click();
      await page.waitForFunction(() => document.body.dataset.lifeosView === 'dashboard');
      // Today deliberately refreshes its contents 100 ms after section navigation.
      await page.waitForTimeout(180);
      await page.locator('#apTab3').click();
      await page.locator('#apPage3 [data-ap-review-link="averages"]').waitFor({ state: 'visible' });
    };
    const expectTrackTab = async tab => {
      await page.waitForFunction(tab => document.body.dataset.lifeosView === 'tracking' && document.querySelector('#loTrackConceptA [data-ca-tab="' + tab + '"]')?.getAttribute('aria-selected') === 'true', tab);
    };
    for (const theme of ['dark', 'light']) {
      // The longest shortcut and its direction cue must stay together at phone
      // widths and common fallback fonts, with an unobscured full-size target.
      await todayReview();
      const classification=page.locator('#apPage3 [data-ap-review-link="classification"]');
      for(const width of [320,360,393,412]){
        await page.setViewportSize({width,height:780});
        for(const font of ['Arial','DejaVu Sans','Liberation Sans','monospace']){
          await classification.evaluate((node,font)=>node.style.setProperty('font-family',font,'important'),font);
          await classification.scrollIntoViewIfNeeded();
          const geometry=await classification.evaluate(node=>{const r=node.getBoundingClientRect(),hit=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2),range=document.createRange();range.selectNodeContents(node);return {lines:[...range.getClientRects()].filter(rect=>rect.width&&rect.height).length,width:r.width,height:r.height,hit:hit===node||node.contains(hit)}});
          assert(geometry.lines===1&&geometry.width>=44&&geometry.height>=44&&geometry.hit,'Classification shortcut text and arrow must remain on one reachable line: '+JSON.stringify({theme,width,font,geometry}));
        }
      }
      await classification.evaluate(node=>node.style.removeProperty('font-family'));
      if(process.env.TODAY_REVIEW_LABEL_CAPTURE){await page.setViewportSize({width:393,height:780});await classification.scrollIntoViewIfNeeded();fs.mkdirSync('docs/design/today/current',{recursive:true});await page.screenshot({path:'docs/design/today/current/v1-review-shortcut-label-'+theme+'.png'})}
      for (const size of [{ width: 393, height: 780 }, { width: 393, height: 460 }]) {
        await page.setViewportSize(size);
        await todayReview();
        const evidenceAction=page.locator('#apPage3 [data-ap-review-link="planning-evidence"]');assert((await evidenceAction.innerText()).includes('Open plan comparison'));assert(!(await page.locator('#apPage3').innerText()).includes('Insufficient confirmed plan-to-actual matches'),'Do not assert a data threshold that was not calculated');await evidenceAction.scrollIntoViewIfNeeded();const evidenceGeometry=await evidenceAction.evaluate(node=>{const r=node.getBoundingClientRect(),hit=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2);return {height:r.height,hit:hit===node||node.contains(hit)}});assert(evidenceGeometry.height>=44&&evidenceGeometry.hit,'Planning evidence action must be reachable: '+JSON.stringify({theme,size,evidenceGeometry}));await evidenceAction.click();await page.waitForFunction(()=>document.body.dataset.lifeosView==='schedule'&&document.querySelector('#v136Workspace [data-v136-tab="compare"]')?.getAttribute('aria-selected')==='true');await todayReview();
        for (const kind of ['averages', 'timer-limits', 'plan-compare', 'classification']) {
          const button = page.locator('#apPage3 [data-ap-review-link="' + kind + '"]');
          let target;
          for (let attempt = 0; attempt < 5; attempt++) {
            try {
              await button.scrollIntoViewIfNeeded();
              await button.focus();
              target = await button.evaluate(node => {
                const rect = node.getBoundingClientRect();
                const hit = document.elementFromPoint((rect.left + rect.right) / 2, (rect.top + rect.bottom) / 2);
                return { connected: node.isConnected, height: rect.height, focused: document.activeElement === node, hit: hit === node || node.contains(hit) };
              });
              if (target.connected) break;
            } catch (error) {
              if (!/not attached|detached/i.test(error.message) || attempt === 4) throw error;
            }
          }
          assert(target.connected && target.height >= 44 && target.focused && target.hit, 'Review shortcut is reachable: ' + JSON.stringify({ theme, size, kind, target }));
        }
        if (process.env.TODAY_REVIEW_SHORTCUT_CAPTURE && size.height === 780) {
          fs.mkdirSync('docs/design/today/current', { recursive: true });
          await page.screenshot({ path: 'docs/design/today/current/v1-review-shortcuts-' + theme + '.png' });
        }
        await page.locator('#apPage3 [data-ap-review-link="averages"]').click();
        await expectTrackTab('review');
        await page.waitForFunction(() => document.querySelector('#caReview [data-ca-review-period="week"]')?.getAttribute('aria-pressed') === 'true' && document.querySelector('#caReview [data-ca-review-group="activity"]')?.getAttribute('aria-pressed') === 'true');
        assert((await page.locator('#caReview').innerText()).includes('Average per session'));
        assert((await page.locator('#caReview').innerText()).includes('Study'));

        await todayReview();
        await page.locator('#apPage3 [data-ap-review-link="timer-limits"]').click();
        await expectTrackTab('live');
        await page.locator('#loCADialog').waitFor({ state: 'visible' });
        assert((await page.locator('#caDialogTitle').innerText()).includes('Timer settings'));
        assert(await page.locator('#caExpectedMinutes').isVisible());
        await page.locator('#loCADialog [data-ca-close]').last().click();

        await todayReview();
        await page.locator('#apPage3 [data-ap-review-link="classification"]').click();
        await expectTrackTab('review');
        await page.waitForFunction(() => document.querySelector('#caReview [data-ca-review-period="all"]')?.getAttribute('aria-pressed') === 'true' && document.querySelector('#caReview [data-ca-review-group="category"]')?.getAttribute('aria-pressed') === 'true');
        await page.locator('#caReview [data-ca-review-drill="Other / review"]').click();
        await expectTrackTab('history');
        assert.equal(await page.locator('#caHistory [data-ca-history-filter="category"]').inputValue(), 'Other / review');
        for (const selector of ['#caHistory details.ca-history-month', '#caHistory details.ca-history-week']) {
          const group = page.locator(selector).first();
          if (!(await group.evaluate(element => element.open))) await group.locator(':scope > summary').click();
        }
        const day = page.locator('#caHistory details[data-ca-day="2026-11-26"]');
        if (!(await day.evaluate(element => element.open))) await day.locator('summary').click();
        await day.locator('[data-ca-sheet="record"]').filter({ hasText: 'Mystery' }).click();
        assert((await page.locator('#caDialogBody').innerText()).includes('Mystery'));
        assert.equal(await page.locator('#caHistoryCategory').inputValue(), 'Other / review');
        await page.locator('#loCADialog [data-ca-close]').last().click();

        await todayReview();
        await page.locator('#apPage3 [data-ap-review-link="plan-compare"]').click();
        await page.waitForFunction(() => document.body.dataset.lifeosView === 'schedule' && document.querySelector('#v136Workspace [data-v136-tab="compare"]')?.getAttribute('aria-selected') === 'true');
        assert(await page.locator('#v136Workspace [data-v136-screen="compare"]').isVisible());
        assert((await page.locator('#v136Workspace [data-v136-screen="compare"]').innerText()).includes('Reality'));
        assert.equal(await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace())), before, theme + ' shortcut navigation must not alter any saved records');
        assert.equal(await page.evaluate(() => localStorage.getItem('lifeos-v4-stage21-atomic')), checkpoint, theme + ' shortcut navigation must not replace the recovery checkpoint');
      }
      if (theme === 'dark') {
        await todayReview();
        await page.locator('#todayAPlus .ap-header button').click();
      }
    }
    const populatedContext=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'});
    try{
      const populated=await populatedContext.newPage(),populatedErrors=[];populated.on('pageerror',error=>populatedErrors.push(error.message));await populated.route('**/*',route=>{const request=route.request(),url=new URL(request.url()),file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));return url.origin===origin&&request.method()==='GET'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:'offline synthetic evidence fixture'})});await populated.clock.install({time:now});await populated.clock.setFixedTime(now);
      await populated.addInitScript(()=>{const base=Date.parse('2026-11-26T08:00:00+01:00'),sessions=[],schedule=[];for(let i=0;i<3;i++){const start=base+i*3600000,end=start+30*60000;sessions.push({id:'s'+i,name:'Recorded project '+i,status:'finished',createdAt:start,startAt:start,endAt:end,segments:[{start,end}],precision:'measured'});schedule.push({id:'p'+i,name:'Planned project '+i,status:'completed',sessionId:'s'+i,startAt:start,endAt:end})}localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions,schedule,events:[],todos:[]}))});
      await populated.goto(origin+'/');await populated.waitForFunction(()=>document.body.classList.contains('lo-ca-ready')&&window.lifeosTodayAPlusSnapshot);const saved=await populated.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace()));await populated.locator('#apTab3').click();const action=populated.locator('#apPage3 [data-ap-review-link="planning-evidence"]');assert((await action.innerText()).includes('Open plan comparison'));assert(!(await populated.locator('#apPage3').innerText()).includes('Insufficient confirmed plan-to-actual matches'));await action.click();await populated.waitForFunction(()=>document.body.dataset.lifeosView==='schedule'&&document.querySelector('#v136Workspace [data-v136-tab="compare"]')?.getAttribute('aria-selected')==='true');assert((await populated.locator('#v136Workspace [data-v136-screen="compare"]').innerText()).includes('Reality'));assert.equal(await populated.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),saved,'Reviewing existing plan evidence is read-only');assert.deepEqual(populatedErrors,[]);
    }finally{await populatedContext.close()}
    assert.deepEqual(errors, []);
    assert.deepEqual(dialogs, []);
    console.log('PASS: Review shortcuts reach their matching existing tools without changing synthetic records in both themes and viewport heights');
  } finally {
    await context.close();
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
