'use strict';
// Synthetic sessions and an intercepted read-only snapshot: no hosted data.
const { chromium } = require('playwright');
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const root = process.cwd(), origin = 'https://lifeos-today-aplus-preview.onrender.com';
const serve = route => {
  const req = route.request(), url = new URL(req.url()), file = path.resolve(root, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
  return url.origin === origin && req.method() === 'GET' && file.startsWith(root + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()
    ? route.fulfill({ path: file }) : route.fulfill({ status: 404, body: 'offline synthetic overlap fixture' });
};
(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    for (const scenario of ['mixed', 'short']) {
      const context = await browser.newContext({ viewport: { width: 393, height: 780 }, isMobile: true, hasTouch: true, timezoneId: 'Europe/Stockholm' });
      const page = await context.newPage(), errors = [];
      try {
        page.on('pageerror', error => errors.push(error.message)); await page.route('**/*', serve);
        const fixed = new Date('2026-11-26T16:00:00+01:00'); await page.clock.install({ time: fixed }); await page.clock.setFixedTime(fixed);
        await page.addInitScript(kind => {
          const t = time => Date.parse('2026-11-26T' + time + '+01:00');
          const session = (id, name, a, b) => ({ id, name, status: 'finished', createdAt: t(a), startAt: t(a), endAt: t(b), segments: [{ start: t(a), end: t(b) }], precision: 'measured' });
          const sessions = kind === 'mixed'
            ? [session('a','First synthetic activity','08:00:00','08:10:00'),session('b','First partner','08:05:00','08:15:00'),session('c','Second synthetic activity','10:00:00','10:03:00'),session('d','Second partner','10:01:00','10:04:00'),session('e','Brief activity','11:00:00','11:00:30'),session('f','Brief partner','11:00:00','11:00:30')]
            : [session('a','First synthetic activity','08:00:00','08:00:30'),session('b','First partner','08:00:00','08:00:30')];
          localStorage.setItem('lifeos-live-v1', JSON.stringify({ version: 1, sessions, events: [], schedule: [], todos: [] }));
        }, scenario);
        await page.goto(origin + '/'); await page.waitForFunction(() => document.body.classList.contains('lo-ca-ready') && window.lifeosTodayAPlusSnapshot);
        const original = await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace())), before = await page.evaluate(() => localStorage.getItem('lifeos-live-v1')), checkpoint = await page.evaluate(() => localStorage.getItem('lifeos-v4-stage21-atomic'));
        const expected = scenario === 'mixed' ? 450000 : 30000;
        assert.equal((await page.evaluate(() => window.lifeosTodayAPlusSnapshot())).metrics.overlap, expected);
        await page.evaluate(() => { const workspace = window.lifeosReadOnlyWorkspace(); workspace.sessions.push({ ...workspace.sessions.find(s => s.id === 'a'), name: 'Duplicate synthetic identity' }); window.__overlapOriginalRead = window.lifeosReadOnlyWorkspace; window.lifeosReadOnlyWorkspace = () => structuredClone(workspace); });
        await page.locator('#apTab3').click(); await page.locator('[data-ap-review-shift="-1"]').click(); await page.locator('[data-ap-review-shift="1"]').click();
        const review = page.locator('#apPage3');
        assert.equal(await review.locator('.ap-v250-overlap [data-ap-key="a"]').count(), 0, 'An ambiguous identity must not receive an individual overlap action');
        if (scenario === 'mixed') {
          const identity = review.locator('.ap-v1-review-overlap-identity');
          assert((await identity.innerText()).includes('overlapping'), 'Explain why some overlap details need review');
          const pair = review.locator('.ap-v250-overlap');
          assert.equal(await pair.count(), 1, 'The separate unambiguous pair is still reviewable');
          assert((await pair.innerText()).includes('2m concurrent'));
          assert.deepEqual(await pair.locator('[data-ap-detail="record"]').evaluateAll(nodes => nodes.map(node => node.dataset.apKey).sort()), ['c','d']);
          for (const theme of ['dark','light']) {
            if (theme === 'light') await page.locator('#todayAPlus .ap-header button').click();
            for (const size of [{width:320,height:600},{width:393,height:460},{width:393,height:780}]) {
              await page.setViewportSize(size); await identity.evaluate(node => node.scrollIntoView({block:'center',behavior:'instant'}));
              const layout = await identity.evaluate(node => { const r=node.getBoundingClientRect(),style=getComputedStyle(node),background=getComputedStyle(node.closest('.ap-card')).backgroundColor,l=v=>v.match(/[\d.]+/g).slice(0,3).map(Number).map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4}).reduce((n,x,i)=>n+x*[.2126,.7152,.0722][i],0),a=l(style.color),b=l(background);return {font:parseFloat(style.fontSize),contrast:(Math.max(a,b)+.05)/(Math.min(a,b)+.05),clipped:node.scrollWidth>node.clientWidth+1||r.left<0||r.right>innerWidth+1}; });
              assert(layout.font >= 12 && layout.contrast >= 4.5 && !layout.clipped, 'Overlap warning remains readable: '+JSON.stringify({theme,size,layout}));
            }
            await page.setViewportSize({width:393,height:780}); await identity.evaluate(node => node.scrollIntoView({block:'center',behavior:'instant'}));
            if (process.env.TODAY_OVERLAP_IDENTITY_CAPTURE) { fs.mkdirSync('docs/design/today/current',{recursive:true}); await page.screenshot({path:'docs/design/today/current/v1-review-overlap-identity-'+theme+'.png'}); }
          }
          await page.evaluate(()=>window.lifeosTrackOpenTodayItem('record','a',Date.parse('2026-11-26T08:00:00+01:00')));assert((await page.locator('#caDialogBody').innerText()).includes('shared identifier'),'A stale direct selection is checked against the current read-only workspace');assert(!(await page.locator('#caDialogBody').innerText()).includes('First synthetic activity'));await page.locator('#loCADialog [data-ca-close]').last().click();
          const recorded=review.locator('.ap-v1-review-recorded');await recorded.locator('summary').click();
          for(const theme of ['light','dark']){
            if(theme==='dark')await page.evaluate(()=>document.querySelector('.lifeos-theme-toggle').click());
            await recorded.locator('[data-ap-key="b"]').click();await page.locator('[data-ca-today-tab="overlap"]').click();assert.equal(await page.locator('#caDialogBody [data-ca-today-id="a"]').count(),0,'Activity details must not link a concurrent activity with an ambiguous identity');const note=page.locator('#caDialogBody [data-ca-today-panel="overlap"] .ca-editor-footnote');assert((await note.innerText()).includes('identifiers need review'));
            for(const size of [{width:320,height:600},{width:393,height:460},{width:393,height:780}]){await page.setViewportSize(size);await note.scrollIntoViewIfNeeded();const style=await note.evaluate(node=>{const s=getComputedStyle(node),bg=getComputedStyle(node.closest('.ca-sheet')).backgroundColor,lum=v=>v.match(/[\d.]+/g).slice(0,3).map(Number).map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4}).reduce((n,x,i)=>n+x*[.2126,.7152,.0722][i],0),a=lum(s.color),b=lum(bg);return {font:parseFloat(s.fontSize),contrast:(Math.max(a,b)+.05)/(Math.min(a,b)+.05),clipped:node.scrollWidth>node.clientWidth+1||node.scrollHeight>node.clientHeight+1}});assert(style.font>=12&&style.contrast>=4.5&&!style.clipped,'The details warning remains legible: '+JSON.stringify({theme,size,style}))}
            if(process.env.TODAY_OVERLAP_IDENTITY_CAPTURE){await page.setViewportSize({width:393,height:780});fs.mkdirSync('docs/design/today/current',{recursive:true});await page.screenshot({path:'docs/design/today/current/v1-detail-overlap-identity-'+theme+'.png'})}
            await page.locator('#loCADialog [data-ca-close]').last().click();
          }
          await pair.locator('[data-ap-key="c"]').click();assert((await page.locator('#caDialogBody').innerText()).includes('Second synthetic activity'));await page.locator('[data-ca-today-tab="overlap"]').click();assert((await page.locator('#caDialogBody [data-ca-today-id="d"]').innerText()).includes('2m'));await page.locator('#caDialogBody [data-ca-today-id="d"]').click();assert((await page.locator('#caDialogBody').innerText()).includes('Second partner'));await page.locator('#loCADialog [data-ca-close]').last().click();
          await page.evaluate(() => { const w=window.__overlapOriginalRead(); w.sessions=w.sessions.filter(s=>s.id!=='a'); window.lifeosReadOnlyWorkspace=()=>structuredClone(w); }); await page.locator('[data-ap-review-shift="-1"]').click(); await page.locator('[data-ap-review-shift="1"]').click();
          assert.equal(await review.locator('.ap-v250-overlap [data-ap-key="a"]').count(),0,'A missing source is also unsafe');
          assert.equal(await review.locator('.ap-v1-review-overlap-identity').count(),1);
        } else {
          assert.equal(await review.locator('.ap-v1-review-overlap-identity').count(),0,'An isolated sub-minute overlap does not produce a warning');
          assert.equal(await review.locator('.ap-v250-overlap').count(),0);
        }
        assert.equal((await page.evaluate(() => window.lifeosTodayAPlusSnapshot())).metrics.overlap, expected, 'Raw additional overlap remains unchanged');
        assert.equal(await page.evaluate(() => localStorage.getItem('lifeos-live-v1')), before); assert.equal(await page.evaluate(() => localStorage.getItem('lifeos-v4-stage21-atomic')), checkpoint);
        await page.evaluate(() => { window.lifeosReadOnlyWorkspace=window.__overlapOriginalRead; delete window.__overlapOriginalRead; }); await page.locator('[data-ap-review-shift="-1"]').click(); await page.locator('[data-ap-review-shift="1"]').click();
        assert.equal(await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace())), original);
        if (scenario === 'mixed') assert.equal(await review.locator('.ap-v250-overlap [data-ap-key="a"]').count(),1,'A unique source remains individually accessible again');
        assert.deepEqual(errors, []);
      } finally { await context.close(); }
    }
    for(const status of ['running','paused']){
      const context=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'}),page=await context.newPage(),errors=[];
      try{
        page.on('pageerror',error=>errors.push(error.message));await page.route('**/*',serve);const fixed=new Date('2026-11-26T16:00:00+01:00');await page.clock.install({time:fixed});await page.clock.setFixedTime(fixed);
        await page.addInitScript(state=>{const t=value=>Date.parse('2026-11-26T'+value+'+01:00'),a=t('15:10:00'),b=t('15:20:00'),start=t('15:00:00'),end=state==='paused'?t('15:30:00'):null;localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,events:[],schedule:[],todos:[],sessions:[{id:'a',name:'Concurrent synthetic activity',status:'finished',createdAt:a,startAt:a,endAt:b,segments:[{start:a,end:b}]},{id:'b',name:'Active synthetic activity',status:state,createdAt:start,startAt:start,endAt:null,segments:[{start,end}]}]}))},status);
        await page.goto(origin+'/');await page.waitForFunction(()=>document.body.classList.contains('lo-ca-ready')&&window.lifeosTodayAPlusSnapshot);const before=await page.evaluate(()=>localStorage.getItem('lifeos-live-v1')),expected=(await page.evaluate(()=>window.lifeosTodayAPlusSnapshot())).metrics.overlap;assert.equal(expected,600000);
        await page.evaluate(()=>{const read=window.lifeosReadOnlyWorkspace,w=read();w.sessions.push({...w.sessions.find(s=>s.id==='a'),name:'Duplicate synthetic identity'});window.__overlapOriginalRead=read;window.lifeosReadOnlyWorkspace=()=>structuredClone(w)});await page.evaluate(()=>window.lifeosTrackOpenTodayItem('active','b',Date.now()));await page.locator('[data-ca-today-tab="overlap"]').click();assert.equal(await page.locator('#caDialogBody [data-ca-today-id="a"]').count(),0);assert((await page.locator('#caDialogBody [data-ca-today-panel="overlap"]').innerText()).includes('identifiers need review'));await page.locator('#loCADialog [data-ca-close]').last().click();
        await page.evaluate(()=>{window.lifeosReadOnlyWorkspace=window.__overlapOriginalRead;delete window.__overlapOriginalRead});await page.evaluate(()=>window.lifeosTrackOpenTodayItem('active','b',Date.now()));await page.locator('[data-ca-today-tab="overlap"]').click();assert((await page.locator('#caDialogBody [data-ca-today-id="a"]').innerText()).includes('10m'),'Restoring the unique source restores the active-session link');assert.equal((await page.evaluate(()=>window.lifeosTodayAPlusSnapshot())).metrics.overlap,expected);assert.equal(await page.evaluate(()=>localStorage.getItem('lifeos-live-v1')),before);assert.deepEqual(errors,[]);
      }finally{await context.close()}
    }
    // Concurrent planned entries have the same identity constraints.
    {
      const context=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'}),page=await context.newPage(),errors=[];
      try{
        page.on('pageerror',error=>errors.push(error.message));await page.route('**/*',serve);const fixed=new Date('2026-11-26T16:00:00+01:00');await page.clock.install({time:fixed});await page.clock.setFixedTime(fixed);
        await page.addInitScript(()=>{const t=value=>Date.parse('2026-11-26T'+value+'+01:00'),plan=(id,name,start,end)=>({id,name,startAt:t(start),endAt:t(end),status:'planned',sessionId:null});localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,events:[],sessions:[],todos:[],schedule:[plan('p1','Original appointment','12:00:00','13:00:00'),plan('p2','Ambiguous appointment','12:15:00','12:45:00'),plan('p3','Unique appointment','12:30:00','12:50:00')]}))});
        await page.goto(origin+'/');await page.waitForFunction(()=>document.body.classList.contains('lo-ca-ready')&&window.lifeosTodayAPlusSnapshot);const before=await page.evaluate(()=>localStorage.getItem('lifeos-live-v1'));await page.evaluate(()=>{const read=window.lifeosReadOnlyWorkspace,w=read();w.schedule.push({...w.schedule.find(p=>p.id==='p2'),name:'Duplicate appointment'});window.lifeosReadOnlyWorkspace=()=>structuredClone(w)});
        await page.evaluate(()=>window.lifeosTrackOpenTodayItem('plan','p1',Date.parse('2026-11-26T12:00:00+01:00')));await page.locator('[data-ca-today-tab="overlap"]').click();assert.equal(await page.locator('#caDialogBody [data-ca-today-id="p2"]').count(),0,'An ambiguous concurrent plan must not be an action');assert((await page.locator('#caDialogBody [data-ca-today-panel="overlap"]').innerText()).includes('Identifier needs review'));assert((await page.locator('#caDialogBody [data-ca-today-id="p3"]').innerText()).includes('20m'));await page.locator('#caDialogBody [data-ca-today-id="p3"]').click();assert((await page.locator('#caDialogBody').innerText()).includes('Unique appointment'));assert.equal(await page.evaluate(()=>localStorage.getItem('lifeos-live-v1')),before);assert.deepEqual(errors,[]);
      }finally{await context.close()}
    }
    // A missing identifier must never compare equal to the literal string "null".
    // Inject an invalid read-only view without changing the saved fixture.
    {
      const context=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'}),page=await context.newPage(),errors=[];
      try{
        page.on('pageerror',error=>errors.push(error.message));await page.route('**/*',serve);const fixed=new Date('2026-11-26T16:00:00+01:00');await page.clock.install({time:fixed});await page.clock.setFixedTime(fixed);
        await page.addInitScript(()=>{const start=Date.parse('2026-11-26T08:00:00+01:00'),end=start+600000;localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,events:[],schedule:[],todos:[],sessions:[{id:'null',name:'Original literal identifier',status:'finished',createdAt:start,startAt:start,endAt:end,segments:[{start,end}],notes:'Original synthetic note',activityDetailsV252:{category:'Sleep'}}]}))});
        await page.goto(origin+'/');await page.waitForFunction(()=>document.body.classList.contains('lo-ca-ready')&&window.lifeosTodayAPlusSnapshot);const before=await page.evaluate(()=>localStorage.getItem('lifeos-live-v1'));
        await page.evaluate(()=>{const read=window.lifeosReadOnlyWorkspace,snapshot=window.lifeosTodayAPlusSnapshot,start=Date.parse('2026-11-26T08:00:00+01:00'),decoy={id:null,name:'Missing identifier decoy',status:'finished',createdAt:start,startAt:start,endAt:start+120000,segments:[{start,end:start+120000}],notes:'Wrong synthetic note',activityDetailsV252:{category:'Nutrition'}};window.lifeosReadOnlyWorkspace=()=>{const w=read();w.sessions.unshift(decoy);return w};window.lifeosTodayAPlusSnapshot=(...args)=>{const day=snapshot(...args);if(day.start<=start&&day.end>start)day.recorded.unshift({id:null,name:decoy.name,a:start,b:start+120000,category:'Nutrition',status:'finished'});return day}});
        await page.evaluate(()=>window.lifeosTrackOpenTodayItem('record','null',Date.parse('2026-11-26T08:00:00+01:00')));assert((await page.locator('#caDialogBody').innerText()).includes('Original literal identifier'),'A missing ID must not select a different interval');await page.locator('[data-ca-today-tab="notes"]').click();const note=await page.locator('#caDialogBody [data-ca-today-panel="notes"]').innerText();assert(note.includes('Original synthetic note')&&!note.includes('Wrong synthetic note'),'The full source record must match the literal identifier');await page.locator('[data-ca-today-tab="overlap"]').click();assert((await page.locator('#caDialogBody [data-ca-today-panel="overlap"]').innerText()).includes('identifiers need review'),'The separate missing-ID overlap is not treated as the same activity');await page.locator('#loCADialog [data-ca-close]').last().click();
        await page.locator('#lifeosNavigation [data-view="tracking"]').click();await page.locator('[data-ca-tab="history"]').click();const day=page.locator('#caHistory details[data-ca-day="2026-11-26"]');if(!(await day.evaluate(node=>node.open)))await day.locator('summary').click();await day.locator('[data-ca-sheet="record"][data-ca-id="null"]').click();assert.equal(await page.locator('[data-ca-record-full]').innerText(),'10m','Track History must use the same uniquely identified source record');assert.equal(await page.locator('[data-ca-record-category]').innerText(),'Sleep');assert.equal(await page.locator('#loCADialog .ca-history-related').count(),0,'A missing-ID concurrent record is not linked to the literal identifier');assert((await page.locator('#caDialogBody').innerText()).includes('Missing identifier decoy'));assert.equal(await page.evaluate(()=>localStorage.getItem('lifeos-live-v1')),before);assert.deepEqual(errors,[]);
      }finally{await context.close()}
    }
    console.log('PASS: ambiguous overlap links are withheld without losing raw time, safe pairs or sub-minute suppression');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
