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
      sessions: [active('study', 'Study with a long synthetic activity name', Date.parse('2026-11-26T15:00:00+01:00')),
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
    for (const [tab, id, dateSelector] of [[2,'apAgendaLiveDetails','[data-ap-agenda-date]'],[3,'apReviewLiveDetails','[data-ap-review-date]']]) {
      await page.locator('#apTab'+tab).click();await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));await waitVisibility(false);
      const summary=page.locator('#'+id+' > summary'),clock=summary.locator('[role="timer"]');
      assert.equal(await page.locator('#'+id).evaluate(node=>node.open),false,'A disclosure in another tab must not open this timer');
      assert((await summary.textContent()).includes('Study with a long synthetic activity name'),'The full activity name remains available to assistive technology');
      assert((await clock.getAttribute('aria-label')).includes('Study with a long synthetic activity name'));
      for(const theme of ['dark','light']){
        if(theme==='light')await page.locator('#todayAPlus .ap-header button').click();
        for(const size of [{width:320,height:600},{width:360,height:650},{width:393,height:460},{width:412,height:780}]){
          await page.setViewportSize(size);await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));await waitVisibility(false);
          for(const font of ['', 'Arial, sans-serif', 'monospace']){
          await page.locator('#todayAPlus').evaluate((node,value)=>node.style.fontFamily=value,font);
          const g=await summary.evaluate(node=>{
            const rect=element=>{const r=element.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height}},r=rect(node),heading=node.closest('.ap-v1-section-heading'),title=rect(heading.querySelector('h3')),clock=node.querySelector('[role="timer"]'),name=rect(node.querySelector('.ap-v1-section-live-name')),kicker=node.querySelector('.ap-v1-section-live-kicker'),hit=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2),style=getComputedStyle(node),l=value=>value.match(/[\d.]+/g).slice(0,3).map(Number).map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4}).reduce((n,x,i)=>n+x*[.2126,.7152,.0722][i],0),a=l(style.color),b=l(getComputedStyle(node.parentElement).backgroundColor),accent=l(getComputedStyle(kicker).color);
            const nameStyle=getComputedStyle(node.querySelector('.ap-v1-section-live-name')),canvas=document.createElement('canvas').getContext('2d');canvas.font=nameStyle.fontWeight+' '+nameStyle.fontSize+' '+nameStyle.fontFamily;return {summary:r,title,clock:rect(clock),name,kicker:rect(kicker),ordinaryNameWidth:Math.max(canvas.measureText('University').width,canvas.measureText('Gym session').width),clippedClock:clock.scrollWidth>clock.clientWidth+1,font:parseFloat(style.fontSize),contrast:(Math.max(a,b)+.05)/(Math.min(a,b)+.05),accentContrast:(Math.max(accent,b)+.05)/(Math.min(accent,b)+.05),hit:hit===node||node.contains(hit)};
          });
          const overlaps=(a,b)=>a.left<b.right-1&&a.right>b.left+1&&a.top<b.bottom-1&&a.bottom>b.top+1,inside=(a,b)=>a.left>=b.left-1&&a.right<=b.right+1&&a.top>=b.top-1&&a.bottom<=b.bottom+1;
          assert(g.summary.width>=44&&g.summary.height>=44&&g.summary.left>=0&&g.summary.right<=size.width+1&&!overlaps(g.title,g.summary)&&[g.kicker,g.name,g.clock].every(part=>inside(part,g.summary))&&!overlaps(g.kicker,g.name)&&!overlaps(g.kicker,g.clock)&&g.name.width>=12&&!overlaps(g.name,g.clock)&&!g.clippedClock&&g.font>=12&&g.contrast>=4.5&&g.accentContrast>=4.5&&g.hit,'The in-page timer remains readable and reachable: '+JSON.stringify({tab,theme,size,font,g}));
          if(tab===3&&size.width<=375)assert(g.title.right<=g.summary.left+1&&g.name.width>=g.ordinaryNameWidth,'Review keeps the live timer beside its heading with room for ordinary names: '+JSON.stringify({theme,size,font,g}));
          }
          await page.locator('#todayAPlus').evaluate(node=>node.style.fontFamily='');
          if(process.env.TODAY_NARROW_TIMER_CAPTURE&&size.width===320){fs.mkdirSync('docs/design/today/current',{recursive:true});await page.screenshot({path:'docs/design/today/current/v1-narrow-section-timer-'+tab+'-'+theme+'.png'})}
        }
        if(theme==='light')await page.locator('#todayAPlus .ap-header button').click();
      }
      await page.setViewportSize({width:393,height:780});await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));await waitVisibility(false);
      await summary.focus();await page.keyboard.press('Enter');assert.equal(await page.locator('#'+id).evaluate(node=>node.open),true);
      assert.equal(await page.locator('#'+id+' [data-ap-detail="active"]').count(),2,'Each concurrent activity remains inspectable');
      const expanded=await page.locator('#'+id).evaluate((node,sectionId)=>{const d=node.getBoundingClientRect(),next=node.closest('section').querySelector(sectionId==='apAgendaLiveDetails'?'.ap-v1-commitment-list':'.ap-grid').getBoundingClientRect();return {bottom:d.bottom,nextTop:next.top}},id);assert(expanded.bottom<=expanded.nextTop+1,'Expanding the timer reflows instead of covering content: '+JSON.stringify(expanded));
      await summary.focus();await page.locator('#apPage'+tab+' '+dateSelector).evaluate(node=>node.dispatchEvent(new Event('change',{bubbles:true})));await page.waitForFunction(id=>document.getElementById(id)?.open,id);assert.equal(await page.evaluate(()=>document.activeElement.id),id+'Summary','Refreshing preserves timer disclosure focus');
      await page.keyboard.press('Enter');assert.equal(await page.locator('#'+id).evaluate(node=>node.open),false);
      await page.evaluate(()=>window.scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'}));await waitVisibility(true);await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));await waitVisibility(false);
    }
    await page.locator('#apTab2').click();await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));await waitVisibility(false);
    await page.locator('#apAgendaLiveDetails > summary').click();await page.locator('#apAgendaLiveDetails [data-ap-live-action="timer-controls"]').click();await waitVisibility(true);
    await page.locator('#lo86-select').selectOption(timelineOther);await page.locator('#lo86-toggle').click();await waitVisibility(true);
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
    await timerButton.click();await page.locator('#lo86-select').selectOption(todayPrimary);await timerButton.click();
    await page.locator('#apTab0').click();
    await waitVisibility(false);
    await page.locator('#lifeosNavigation [data-view="tracking"]').click();
    await page.waitForSelector('#caMainClock', { state: 'visible' });
    const primary = await page.locator('#caLive .ca-primary [data-ca-id]').first().getAttribute('data-ca-id');
    const other = primary === 'study' ? 'work' : 'study';
    if (await page.locator('#lo86-select').inputValue() !== primary) {
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      await waitVisibility(true);
      await page.locator('#lo86-toggle').click();
      await page.locator('#lo86-select').selectOption(primary);
      await page.locator('#lo86-toggle').click();
      await page.evaluate(() => window.scrollTo(0, 0));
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
    await waitVisibility(false);
    assert.equal(await page.locator('#lo86-select').inputValue(), other, 'The selected concurrent session is retained');
    const otherInline=page.locator('#caLive .ca-mini-item').filter({has:page.locator('[data-ca-id="'+other+'"]')});
    const otherBounds=await otherInline.evaluate(node=>{const rect=node.getBoundingClientRect(),nav=document.querySelector('#lifeosNavigation').getBoundingClientRect();return {top:rect.top,bottom:rect.bottom,navTop:nav.top,clock:node.querySelector('time')?.textContent}});
    assert(otherBounds.top>=0&&otherBounds.bottom<=otherBounds.navTop&&otherBounds.clock,'A fully visible concurrent row supplies the selected clock without an overlapping duplicate');
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await waitVisibility(true);
    assert.equal(await page.locator('#lo86-select').inputValue(), other, 'The selected timer returns when its inline row is offscreen');
    await page.locator('#lo86-toggle').click();
    await page.locator('#lo86-select').selectOption(primary);
    assert(await visible(), 'Expanded controls remain visible until the user closes them');
    await page.locator('#lo86-toggle').click();
    await page.evaluate(() => window.scrollTo(0, 0));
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
    for(const [tab,id] of [[2,'apAgendaLiveDetails'],[3,'apReviewLiveDetails']]){
      await nightPage.locator('#apTab'+tab).click();await nightPage.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));await nightPage.locator('#lo86-timer').waitFor({state:'visible'});
      assert.notEqual(await nightPage.locator('#'+id+' [role="timer"]').innerText(),await nightPage.locator('#lo86-clock').innerText(),'Overnight activity retains both full-session and today-only durations');
    }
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
    const pausedContext=await browser.newContext({viewport:{width:320,height:600},isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'}),pausedPage=await pausedContext.newPage();
    try{
      await pausedPage.route('**/*',serve);await pausedPage.clock.install({time:fixed});await pausedPage.clock.setFixedTime(fixed);
      await pausedPage.addInitScript(()=>{const start=Date.parse('2026-11-26T15:00:00+01:00'),end=Date.parse('2026-11-26T15:10:00+01:00');localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,events:[],schedule:[],todos:[],sessions:[{id:'paused',name:'A long paused synthetic activity name',status:'paused',createdAt:start,startAt:start,endAt:null,segments:[{start,end}],precision:'measured'}]}))});
      await pausedPage.goto(origin+'/');await pausedPage.waitForFunction(()=>document.body.classList.contains('lo-ca-ready')&&window.lifeosReadOnlyWorkspace);
      const pausedBefore=JSON.stringify(await pausedPage.evaluate(()=>window.lifeosReadOnlyWorkspace().sessions));
      for(const theme of ['dark','light']){
        if(theme==='light')await pausedPage.locator('#todayAPlus .ap-header button').click();
        for(const [tab,id] of [[2,'apAgendaLiveDetails'],[3,'apReviewLiveDetails']]){
          await pausedPage.locator('#apTab'+tab).click();await pausedPage.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));await pausedPage.waitForFunction(()=>{const box=document.getElementById('lo86-timer');return box&&(getComputedStyle(box).visibility==='hidden'||getComputedStyle(box).display==='none')});
          const summary=pausedPage.locator('#'+id+'>summary');assert((await summary.innerText()).includes('PAUSED'));assert.equal(await summary.locator('[role="timer"]').innerText(),'00:10:00');const geometry=await summary.evaluate(node=>{const r=node.getBoundingClientRect(),title=node.closest('.ap-v1-section-heading').querySelector('h3').getBoundingClientRect(),clock=node.querySelector('[role="timer"]'),c=clock.getBoundingClientRect(),hit=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2);return {left:r.left,right:r.right,top:r.top,width:r.width,height:r.height,titleRight:title.right,titleBottom:title.bottom,nameWidth:node.querySelector('.ap-v1-section-live-name').getBoundingClientRect().width,clockRight:c.right,clippedClock:clock.scrollWidth>clock.clientWidth+1,hit:hit===node||node.contains(hit)}});assert(geometry.width>=44&&geometry.height>=44&&geometry.left>=0&&geometry.right<=320&&(geometry.titleRight<=geometry.left+1||geometry.titleBottom<=geometry.top+1)&&geometry.nameWidth>=12&&geometry.clockRight<=geometry.right&&!geometry.clippedClock&&geometry.hit,'Paused timer remains readable and reachable: '+JSON.stringify({theme,tab,geometry}));await summary.click();assert((await pausedPage.locator('#'+id+' .ap-v1-section-live-list').innerText()).includes('Paused'));await summary.click();
        }
      }
      assert.equal(JSON.stringify(await pausedPage.evaluate(()=>window.lifeosReadOnlyWorkspace().sessions)),pausedBefore,'Inspecting a paused timer never changes it');
      await pausedPage.locator('#apTab2').click();await pausedPage.locator('#apAgendaLiveDetails>summary').click();await pausedPage.locator('#apAgendaLiveDetails [data-ap-live-action="timer-controls"]').click();assert.equal(await pausedPage.locator('#lo86-timer [data-lo86="pause"]').innerText(),'Resume');await pausedPage.locator('#lo86-timer [data-lo86="pause"]').click();await pausedPage.waitForFunction(()=>window.lifeosReadOnlyWorkspace().sessions.find(x=>x.id==='paused')?.status==='running');await pausedPage.reload();await pausedPage.waitForFunction(()=>window.lifeosReadOnlyWorkspace?.().sessions.find(x=>x.id==='paused')?.status==='running');
    }finally{await pausedContext.close()}
    const manyContext=await browser.newContext({viewport:{width:320,height:460},isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'}),manyPage=await manyContext.newPage();
    try{
      await manyPage.route('**/*',serve);await manyPage.clock.install({time:fixed});await manyPage.clock.setFixedTime(fixed);
      await manyPage.addInitScript(()=>{const start=Date.parse('2026-11-26T15:00:00+01:00'),sessions=Array.from({length:18},(_,i)=>({id:'many-'+i,name:i?'Synthetic concurrent '+i:'A very long synthetic concurrent activity name',status:'running',createdAt:start,startAt:start,endAt:null,segments:[{start,end:null}],precision:'measured'}));localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,events:[],schedule:[],todos:[],sessions}))});
      await manyPage.goto(origin+'/');await manyPage.waitForFunction(()=>document.body.classList.contains('lo-ca-ready')&&window.lifeosReadOnlyWorkspace);const manyBefore=JSON.stringify(await manyPage.evaluate(()=>window.lifeosReadOnlyWorkspace().sessions));
      for(const theme of ['dark','light']){
        if(theme==='light')await manyPage.locator('#todayAPlus .ap-header button').click();await manyPage.locator('#apTab2').click();await manyPage.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
        const summary=manyPage.locator('#apAgendaLiveDetails>summary');assert((await summary.textContent()).includes('A very long synthetic concurrent activity name')&&(await summary.innerText()).includes('+17'));
        const geometry=await summary.evaluate(node=>{const r=node.getBoundingClientRect(),clock=node.querySelector('[role="timer"]'),c=clock.getBoundingClientRect();return{width:r.width,height:r.height,left:r.left,right:r.right,clockRight:c.right,clippedClock:clock.scrollWidth>clock.clientWidth+1}});assert(geometry.width>=44&&geometry.height>=44&&geometry.left>=0&&geometry.right<=320&&geometry.clockRight<=geometry.right&&!geometry.clippedClock,'Many concurrent timers must retain a readable summary: '+JSON.stringify({theme,geometry}));
        if(!(await manyPage.locator('#apAgendaLiveDetails').evaluate(node=>node.open)))await summary.click();const items=manyPage.locator('#apAgendaLiveDetails [data-ap-detail="active"]');assert.equal(await items.count(),18);const last=items.last();await last.evaluate(node=>node.scrollIntoView({block:'center',behavior:'instant'}));const target=await last.evaluate(node=>{const r=node.getBoundingClientRect(),hit=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2),nav=document.getElementById('lifeosNavigation').getBoundingClientRect();return{height:r.height,bottom:r.bottom,navTop:nav.top,hit:hit===node||node.contains(hit)}});assert(target.height>=44&&target.bottom<=target.navTop&&target.hit,'Every concurrent timer stays reachable above navigation: '+JSON.stringify({theme,target}));await last.click();assert((await manyPage.locator('#caDialogBody').innerText()).includes('Synthetic concurrent 17'));await manyPage.locator('#loCADialog [data-ca-close]').last().click();
      }
      assert.equal(JSON.stringify(await manyPage.evaluate(()=>window.lifeosReadOnlyWorkspace().sessions)),manyBefore,'Reviewing many concurrent timers does not change records');
    }finally{await manyContext.close()}
    assert.deepEqual(errors, []);
    console.log('PASS: Today and Track inline timers, floating fallback, concurrent and overnight sessions, reduced viewports');
  } finally { await context.close(); await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
