'use strict';
const { chromium } = require('playwright');
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const root = process.cwd(), origin = 'https://lifeos-today-aplus-preview.onrender.com';
const serve = route => {
  const req = route.request(), url = new URL(req.url());
  const file = path.resolve(root, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
  if (url.origin === origin && req.method() === 'GET' && file.startsWith(root + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()) return route.fulfill({ path: file });
  return route.fulfill({ status: 404, body: 'isolated synthetic timer fixture' });
};
(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 393, height: 780 }, isMobile: true, hasTouch: true, timezoneId: 'Europe/Stockholm' });
  const page = await context.newPage(), errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', serve);
  const fixed = new Date('2026-11-26T16:00:00+01:00');
  await page.clock.install({ time: fixed });
  await page.clock.setFixedTime(fixed);
  await page.addInitScript(() => {
    const active = (id, name, start) => ({ id, name, status: 'running', startAt: start, createdAt: start, endAt: null,
      segments: [{ start, end: null }], precision: 'measured', notes: '' });
    localStorage.setItem('lifeos-live-v1', JSON.stringify({ version: 1, events: [], schedule: [], todos: [],
      habitDefinitions: [{ id: 'habit-1', title: 'Read', everyDays: 1, startDate: '2026-11-20' }], habitChecks: [],
      sessions: [active('study', 'Study', Date.parse('2026-11-26T15:00:00+01:00')),
        active('work', 'Work project', Date.parse('2026-11-26T15:15:00+01:00'))] }));
  });
  const visible = () => page.locator('#lo86-timer').isVisible();
  const waitVisibility = value => page.waitForFunction(expected => {
    const box = document.querySelector('#lo86-timer');
    return !!box && (getComputedStyle(box).visibility !== 'hidden' && getComputedStyle(box).display !== 'none') === expected;
  }, value);
  const capture = async name => {
    if (!process.env.TRACK_INLINE_CAPTURE) return;
    const dir = 'docs/design/track/current'; fs.mkdirSync(dir, { recursive: true });
    await page.screenshot({ path: path.join(dir, 'v1-inline-timer-' + name + '.png') });
  };
  try {
    await page.goto(origin + '/');
    await page.waitForFunction(() => document.body.classList.contains('lo-ca-ready'));
    const before = await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace().sessions));
    const todayPrimary = await page.locator('#apPage0 .ap-v1-live-row [data-ap-live-clock]').getAttribute('data-ap-live-clock');
    if (await page.locator('#lo86-select').inputValue() !== todayPrimary) {
      await page.locator('#lo86-toggle').click();
      await page.locator('#lo86-select').selectOption(todayPrimary);
      await page.locator('#lo86-toggle').click();
    }
    await waitVisibility(false);
    await page.locator('#apTab1').click();
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await waitVisibility(false);
    assert(await page.locator('#apTimelineLiveDetails > summary').isVisible(), 'Timeline supplies the matching in-page clock');
    if (process.env.TODAY_TIMELINE_INLINE_CAPTURE) {
      fs.mkdirSync('docs/design/today/current', { recursive: true });
      await page.screenshot({ path: 'docs/design/today/current/v1-timeline-inline-dark.png' });
      await page.locator('#todayAPlus .ap-header button').click();
      await page.screenshot({ path: 'docs/design/today/current/v1-timeline-inline-light.png' });
      await page.locator('#todayAPlus .ap-header button').click();
    }
    await page.locator('#apTimelineLiveDetails > summary').click();
    await page.locator('#apTimelineLiveDetails [data-ap-live-action="timer-controls"]').click();
    await waitVisibility(true);
    assert.equal(await page.locator('#lo86-toggle').getAttribute('aria-expanded'), 'true', 'The compact Timeline still opens the complete timer controls');
    assert.equal(await page.locator('#lo86-toggle').getAttribute('aria-label'), 'Hide timer controls');
    const timelineOther = todayPrimary === 'study' ? 'work' : 'study';
    await page.locator('#lo86-select').selectOption(timelineOther);
    await page.locator('#lo86-toggle').click(); await waitVisibility(true);
    assert.equal(await page.locator('#lo86-toggle').getAttribute('aria-label'), 'Show timer controls');
    assert.equal(await page.locator('#lo86-select').inputValue(), timelineOther, 'A different concurrent timer must remain visible');
    await page.locator('#lo86-toggle').click(); await page.locator('#lo86-select').selectOption(todayPrimary);
    await page.locator('#lo86-toggle').click(); await waitVisibility(false);
    await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
    await waitVisibility(true);
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await waitVisibility(false);
    await page.locator('#apPage1 [data-ap-live-date="-1"]').click(); await waitVisibility(true);
    await page.locator('#apPage1 [data-ap-live-date="1"]').click(); await waitVisibility(false);
    await page.locator('#apTab2').click();
    await waitVisibility(true);
    const timer = page.locator('#lo86-timer'), timerButton = page.locator('#lo86-toggle');
    const selectedName = (await page.locator('#lo86-select').inputValue()) === 'study' ? 'Study' : 'Work project';
    assert((await timer.getAttribute('aria-label')).includes(selectedName), 'The collapsed timer must identify its selected activity to assistive technology');
    const footprint = await timer.boundingBox(), control = await timerButton.boundingBox();
    assert(footprint.width <= 393 && footprint.height <= 64, 'The Today timer occupies a compact dedicated row');
    assert.equal(await timer.evaluate(el => getComputedStyle(el).position), 'sticky', 'The Today timer should not float over bottom actions');
    assert(control.width >= 44 && control.height >= 44, 'The timer control needs a usable touch target');
    await page.locator('#apPage2 [data-ap-live-habit="habit-1"]').check();
    assert(await page.locator('#apPage2 [data-ap-live-habit="habit-1"]').isChecked(), 'Agenda controls remain usable with a timer visible');
    if (process.env.TODAY_COMPACT_TIMER_CAPTURE) {
      fs.mkdirSync('docs/design/today/current', { recursive: true });
      await page.screenshot({ path: 'docs/design/today/current/release-compact-timer-dark.png' });
      await page.locator('#todayAPlus .ap-header button').click();
      await page.screenshot({ path: 'docs/design/today/current/release-compact-timer-light.png' });
      await page.locator('#todayAPlus .ap-header button').click();
    }
    await timerButton.click();
    assert.equal(await timerButton.getAttribute('aria-expanded'), 'true');
    assert(await page.locator('#lo86-name').isVisible(), 'Expanded timer controls show the selected activity name');
    await timerButton.click();
    for (const size of [{ width: 360, height: 650 }, { width: 393, height: 460 }, { width: 412, height: 780 }]) {
      await page.setViewportSize(size);
      await page.waitForTimeout(300);
      const compact = await timer.boundingBox(), toggle = await timerButton.boundingBox();
      const viewport = await page.evaluate(() => ({ height: window.visualViewport.height, top: window.visualViewport.offsetTop }));
      assert(compact.width <= size.width && compact.height <= 64, 'Today timer remains a compact row at ' + JSON.stringify(size));
      assert(toggle.width >= 44 && toggle.height >= 44, 'Today timer remains touch accessible at ' + JSON.stringify(size));
      assert(compact.y + compact.height <= viewport.top + viewport.height + 1, 'Today timer remains within the viewport at ' + JSON.stringify(size));
    }
    await page.setViewportSize({ width: 393, height: 780 });
    await page.locator('#apTab0').click();
    await waitVisibility(false);
    await page.locator('#lifeosNavigation [data-view="tracking"]').click();
    await page.waitForSelector('#caMainClock', { state: 'visible' });
    const primary = await page.locator('#caLive .ca-primary [data-ca-id]').first().getAttribute('data-ca-id');
    const other = primary === 'study' ? 'work' : 'study';
    if (await page.locator('#lo86-select').inputValue() !== primary) {
      await page.locator('#lo86-toggle').click();
      await page.locator('#lo86-select').selectOption(primary);
      await page.locator('#lo86-toggle').click();
    }
    await waitVisibility(false);
    assert(!(await visible()), 'Do not cover Track controls with the duplicate of the visible in-page timer');
    assert.equal(await page.locator('#lo32ActiveTimer').evaluate(el => getComputedStyle(el).display), 'none', 'The legacy floating timer must not appear as a second overlay');
    await capture('live');
    await page.locator('#caLive .ca-live-quick-grid [data-ca-sheet="start"]').click();
    assert(await page.locator('#loCADialog').isVisible(), 'The More quick-start control remains reachable');
    await page.locator('#loCADialog [data-ca-close]').last().click();
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await waitVisibility(true);
    await capture('scrolled');
    await page.locator('#lo86-toggle').click();
    await page.locator('#lo86-select').selectOption(other);
    await page.evaluate(() => window.scrollTo(0, 0));
    await waitVisibility(true);
    await page.locator('#lo86-toggle').click();
    await waitVisibility(true);
    assert.equal(await page.locator('#lo86-select').inputValue(), other, 'A different selected session remains visible even when the first is on the page');
    await page.locator('#lo86-toggle').click();
    await page.locator('#lo86-select').selectOption(primary);
    assert(await visible(), 'Expanded controls remain visible until the user closes them');
    await page.locator('#lo86-toggle').click();
    await waitVisibility(false);
    await page.locator('[data-ca-tab="history"]').click();
    await waitVisibility(true);
    await page.locator('[data-ca-tab="live"]').click();
    await page.evaluate(() => window.scrollTo(0, 0));
    await waitVisibility(false);
    await page.evaluate(() => document.querySelector('.lifeos-theme-toggle').click());
    await capture('live-light');
    for (const size of [{ width: 360, height: 650 }, { width: 393, height: 460 }, { width: 412, height: 780 }]) {
      await page.setViewportSize(size);
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForTimeout(250);
      const inlineVisible = await page.evaluate(() => {
        const row = document.querySelector('#caLive .ca-live-primary-row').getBoundingClientRect();
        const nav = document.querySelector('#lifeosNavigation'), viewport = window.visualViewport;
        const top = viewport?.offsetTop || 0, viewportBottom = top + (viewport?.height || innerHeight);
        const bottom = getComputedStyle(nav).position === 'fixed' ? Math.min(viewportBottom, nav.getBoundingClientRect().top) : viewportBottom;
        return row.top >= top && row.bottom <= bottom;
      });
      await waitVisibility(!inlineVisible);
      assert.equal(await visible(), !inlineVisible, 'Timer visibility follows the actual inline clock at ' + JSON.stringify(size));
    }
    assert.equal(await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace().sessions)), before, 'Visibility changes must not edit timers');
    const overnight = await browser.newContext({ viewport: { width: 393, height: 780 }, isMobile: true, hasTouch: true, timezoneId: 'Europe/Stockholm' });
    const nightPage = await overnight.newPage();
    await nightPage.route('**/*', serve);
    await nightPage.clock.install({ time: fixed }); await nightPage.clock.setFixedTime(fixed);
    await nightPage.addInitScript(() => {
      const start = Date.parse('2026-11-25T23:30:00+01:00');
      localStorage.setItem('lifeos-live-v1', JSON.stringify({ version: 1, events: [], schedule: [], todos: [],
        sessions: [{ id: 'overnight', name: 'Overnight work', status: 'running', createdAt: start, startAt: start,
          endAt: null, segments: [{ start, end: null }], precision: 'measured', notes: '' }] }));
    });
    await nightPage.goto(origin + '/'); await nightPage.waitForFunction(() => document.body.classList.contains('lo-ca-ready') && window.lifeosReadOnlyWorkspace);
    assert(await nightPage.locator('#lo86-timer').isVisible(), 'Keep today\'s elapsed portion visible for an overnight activity');
    assert.equal(await nightPage.locator('#lo86-day-label').count(),1,'The floating clock identifies its day-only duration');assert.equal(await nightPage.locator('#lo86-day-label').innerText(),'Today');assert.equal(await nightPage.locator('#lo86-clock').getAttribute('aria-label'),'Active time recorded today');
    const nightBefore=JSON.stringify(await nightPage.evaluate(()=>window.lifeosReadOnlyWorkspace().sessions));
    for(const theme of ['dark','light']){
      if(theme==='light')await nightPage.locator('#todayAPlus .ap-header button').click();
      for(const size of [{width:320,height:600},{width:393,height:460},{width:393,height:780},{width:412,height:780}]){
        await nightPage.setViewportSize(size);const geometry=await nightPage.locator('#lo86-timer').evaluate(box=>{const label=box.querySelector('#lo86-day-label'),clock=box.querySelector('#lo86-clock'),toggle=box.querySelector('#lo86-toggle'),a=label.getBoundingClientRect(),b=clock.getBoundingClientRect(),c=toggle.getBoundingClientRect(),hit=document.elementFromPoint((c.left+c.right)/2,(c.top+c.bottom)/2),style=getComputedStyle(label),lum=v=>v.match(/[\d.]+/g).slice(0,3).map(Number).map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4}).reduce((n,x,i)=>n+x*[.2126,.7152,.0722][i],0),fg=lum(style.color),bg=lum(getComputedStyle(box).backgroundColor);return {font:parseFloat(style.fontSize),contrast:(Math.max(fg,bg)+.05)/(Math.min(fg,bg)+.05),clipped:label.scrollWidth>label.clientWidth+1||clock.scrollWidth>clock.clientWidth+1,overlap:a.right>b.left+1||b.right>c.left+1,width:c.width,height:c.height,hit:hit===toggle||toggle.contains(hit)}});assert(geometry.font>=12&&geometry.contrast>=4.5&&!geometry.clipped&&!geometry.overlap&&geometry.width>=44&&geometry.height>=44&&geometry.hit,'Today\'s floating clock is labelled, readable and operable: '+JSON.stringify({theme,size,geometry}));
      }
      if(process.env.TODAY_OVERNIGHT_TIMER_CAPTURE){fs.mkdirSync('docs/design/today/current',{recursive:true});await nightPage.setViewportSize({width:393,height:780});await nightPage.screenshot({path:'docs/design/today/current/v1-overnight-timer-'+theme+'.png'})}
    }
    assert.equal(JSON.stringify(await nightPage.evaluate(()=>window.lifeosReadOnlyWorkspace().sessions)),nightBefore,'Label and theme inspection do not alter the overnight session');
    await nightPage.locator('#apTab1').click();
    assert(await nightPage.locator('#lo86-timer').isVisible(), 'Timeline retains a distinct day-portion clock for overnight activity');
    await nightPage.locator('#lifeosNavigation [data-view="tracking"]').click();
    await nightPage.locator('#caMainClock').waitFor({ state: 'visible' });
    assert(await nightPage.locator('#lo86-timer').isVisible(), 'Track must also retain the distinct overnight day-portion clock');
    assert.notEqual(await nightPage.locator('#caMainClock').innerText(), await nightPage.locator('#lo86-clock').innerText());
    for(const theme of ['light','dark']){
      if(theme==='dark'){await nightPage.locator('#lifeosNavigation [data-view="dashboard"]').click();await nightPage.locator('#todayAPlus .ap-header button').click()}
      for(const view of ['goals','analytics','life','tracking']){
        await nightPage.locator('#lifeosNavigation [data-view="'+view+'"]').click();await nightPage.waitForFunction(view=>document.body.dataset.lifeosView===view,view);await nightPage.locator('#lo86-timer').waitFor({state:'visible'});
        for(const width of [320,393]){await nightPage.setViewportSize({width,height:650});const result=await nightPage.locator('#lo86-timer').evaluate(box=>{const name=box.querySelector('#lo86-name'),label=box.querySelector('#lo86-day-label'),clock=box.querySelector('#lo86-clock'),toggle=box.querySelector('#lo86-toggle'),n=name.getBoundingClientRect(),a=label.getBoundingClientRect(),b=clock.getBoundingClientRect(),c=toggle.getBoundingClientRect(),outer=box.getBoundingClientRect(),hit=document.elementFromPoint((c.left+c.right)/2,(c.top+c.bottom)/2),style=getComputedStyle(label),lum=v=>v.match(/[\d.]+/g).slice(0,3).map(Number).map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4}).reduce((n,x,i)=>n+x*[.2126,.7152,.0722][i],0),fg=lum(style.color),bg=lum(getComputedStyle(box).backgroundColor);return {nameWidth:n.width,accessibleName:box.getAttribute('aria-label'),font:parseFloat(style.fontSize),contrast:(Math.max(fg,bg)+.05)/(Math.min(fg,bg)+.05),clipped:label.scrollWidth>label.clientWidth+1||clock.scrollWidth>clock.clientWidth+1,overlap:n.right>a.left+1||a.right>b.left+1||b.right>c.left+1,outside:outer.left<0||outer.right>innerWidth+1,width:c.width,height:c.height,hit:hit===toggle||toggle.contains(hit)}});assert(result.accessibleName.includes('Overnight work')&&result.font>=12&&result.contrast>=4.5&&!result.clipped&&!result.overlap&&!result.outside&&result.width>=44&&result.height>=44&&result.hit,'The day label and timer stay readable across sections: '+JSON.stringify({theme,view,width,result}))}
      }
    }
    assert.equal(JSON.stringify(await nightPage.evaluate(()=>window.lifeosReadOnlyWorkspace().sessions)),nightBefore,'Navigating with the day label does not alter the overnight session');
    await overnight.close();
    assert.deepEqual(errors, []);
    console.log('PASS: Today and Track inline timers, floating fallback, concurrent and overnight sessions, reduced viewports');
  } finally { await context.close(); await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
