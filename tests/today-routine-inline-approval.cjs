'use strict';
// All requests are intercepted and every record below is synthetic.
const { chromium } = require('playwright');
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const root = process.cwd(), origin = 'https://lifeos-today-aplus-preview.onrender.com';
const serve = route => {
  const req = route.request(), url = new URL(req.url()), file = path.resolve(root, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
  return url.origin === origin && req.method() === 'GET' && file.startsWith(root + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()
    ? route.fulfill({ path: file }) : route.fulfill({ status: 404, body: 'offline synthetic routine fixture' });
};
async function setup(browser, clock = '2026-11-26T16:00:00+01:00', clockChange = false) {
  const context = await browser.newContext({ viewport: { width: 393, height: 780 }, isMobile: true, hasTouch: true, timezoneId: 'Europe/Stockholm' });
  const page = await context.newPage(), errors = [], dialogs = [];
  page.on('pageerror', error => errors.push(error.message)); page.on('dialog', dialog => { dialogs.push(dialog.message()); return dialog.dismiss(); });
  await page.route('**/*', serve); const now = new Date(clock); await page.clock.install({ time: now }); await page.clock.setFixedTime(now);
  await page.addInitScript(({ clockChange }) => {
    if (localStorage.getItem('inline-routine-fixture')) return;
    const a = Date.parse('2026-11-26T08:00:00+01:00'), b = Date.parse('2026-11-26T09:00:00+01:00');
    const routines = clockChange ? [{ id: 'clock', name: 'Synthetic repeated hour', dayOfWeek: 0, start: '02:30', durationMinutes: 30 }] : [
      { id: 'evening', name: 'Synthetic evening reading', dayOfWeek: 4, start: '18:00', durationMinutes: 45 },
      { id: 'later', name: 'Synthetic later routine', dayOfWeek: 4, start: '20:00', durationMinutes: 30 },
      { id: 'late', name: 'Synthetic late routine', dayOfWeek: 4, start: '21:30', durationMinutes: 20 },
      { id: 'clash', name: 'Synthetic conflicting routine', dayOfWeek: 4, start: '12:30', durationMinutes: 45 },
      { id: 'duplicate', name: 'Synthetic duplicate one', dayOfWeek: 4, start: '10:00', durationMinutes: 20 },
      { id: 'duplicate', name: 'Synthetic duplicate two', dayOfWeek: 4, start: '11:00', durationMinutes: 20 }
    ];
    localStorage.setItem('lifeos-live-v1', JSON.stringify({ version: 1, sessions: clockChange ? [] : [{ id: 'history', name: 'Synthetic earlier activity', status: 'finished', createdAt: a, startAt: a, endAt: b, segments: [{ start: a, end: b }] }], events: clockChange ? [] : [{ id: 17, sessionId: 'history', type: 'LEGACY', time: a }], schedule: clockChange ? [] : [{ id: 'appointment', name: 'Synthetic appointment', status: 'planned', startAt: Date.parse('2026-11-26T12:00:00+01:00'), endAt: Date.parse('2026-11-26T13:00:00+01:00'), sessionId: null }], todos: [], idealRoutines: routines }));
    localStorage.setItem('inline-routine-fixture', '1');
  }, { clockChange });
  await page.goto(origin + '/'); await page.waitForFunction(() => window.lifeosReadOnlyWorkspace && window.lifeosTodayRenderRoutineSuggestions && document.body.classList.contains('lo-ca-ready'));
  const workspace = () => page.evaluate(() => window.lifeosReadOnlyWorkspace());
  const open = async () => { await page.locator('#apTab2').click(); await page.getByRole('button', { name: 'Manage routines' }).click(); await page.locator('#caRoutineSuggestions').waitFor({ state: 'visible' }); };
  const close = async () => { await page.locator('#loCADialog .ca-x').click(); await page.locator('#loCADialog').waitFor({ state: 'hidden' }); };
  const row = name => page.locator('#caRoutineSuggestions .schedule-entry').filter({ hasText: name });
  const approve = name => row(name).getByRole('button', { name: /^Review / });
  return { context, page, errors, dialogs, workspace, open, close, row, approve };
}
(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const x = await setup(browser), { page, workspace, open, close, row, approve } = x;
    try {
      const original = await workspace(); await page.locator('#apTab2').click();await page.getByRole('button',{name:'Next agenda day'}).click();await open();assert((await page.locator('#caRoutineSuggestions').innerText()).includes('No new suggestions'));assert.equal(await row('Synthetic evening reading').count(),0,'Suggestions follow the selected Agenda date');await close();await page.getByRole('button',{name:'Previous agenda day'}).click();await open();
      assert.deepEqual(await workspace(), original, 'Reviewing suggestions must not write records');
      assert((await page.locator('#caRoutineSuggestions').innerText()).includes('2 routine preferences need review'));
      assert.equal(await row('Synthetic duplicate').count(), 0, 'Ambiguous preferences cannot be approved');
      assert((await row('Synthetic conflicting routine').innerText()).includes('1 existing overlap'));
      await approve('Synthetic conflicting routine').click(); assert((await row('Synthetic conflicting routine').innerText()).includes('overlaps a scheduled item')); assert.deepEqual(await workspace(), original);
      const more=page.locator('#caRoutineSuggestions .ca-routine-more');assert(!(await row('Synthetic late routine').isVisible()));await more.locator('summary').focus();await page.keyboard.press('Enter');await page.waitForFunction(()=>document.querySelector('#caRoutineSuggestions .ca-routine-more summary')?.textContent.includes('Hide 1 more suggestion'));assert(await row('Synthetic late routine').isVisible());await more.locator('summary').focus();await page.keyboard.press('Enter');await page.waitForFunction(()=>document.querySelector('#caRoutineSuggestions .ca-routine-more summary')?.textContent.includes('Show 1 more suggestion'));assert.deepEqual(await workspace(),original,'Expanding suggestions is read-only');
      for (const theme of ['dark', 'light']) {
        if (theme === 'light') { await close(); await page.locator('#todayAPlus .ap-header button').click(); await open(); }
        for (const size of [{ width: 320, height: 600 }, { width: 393, height: 460 }, { width: 393, height: 780 }]) {
          await page.setViewportSize(size); const button = approve('Synthetic evening reading'); await button.scrollIntoViewIfNeeded();
          const g = await button.evaluate(node => { const r=node.getBoundingClientRect(), sheet=node.closest('.ca-sheet').getBoundingClientRect(), hit=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2), s=getComputedStyle(node), lum=v=>v.match(/[\d.]+/g).slice(0,3).map(Number).map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4}).reduce((n,x,i)=>n+x*[.2126,.7152,.0722][i],0),a=lum(s.color),b=lum(s.backgroundColor);return {width:r.width,height:r.height,top:r.top,bottom:r.bottom,sheetTop:sheet.top,sheetBottom:sheet.bottom,hit:hit===node||node.contains(hit),contrast:(Math.max(a,b)+.05)/(Math.min(a,b)+.05),clipped:node.scrollWidth>node.clientWidth+1||node.scrollHeight>node.clientHeight+1}; });
          assert(g.width>=44&&g.height>=44&&g.top>=g.sheetTop-1&&g.bottom<=g.sheetBottom+1&&g.hit&&g.contrast>=4.5&&!g.clipped,'The proposal remains reachable and readable: '+JSON.stringify({theme,size,g}));
          const label=await row('Synthetic evening reading').locator('span').evaluate(node=>{const style=getComputedStyle(node),lum=v=>v.match(/[\d.]+/g).slice(0,3).map(Number).map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4}).reduce((n,x,i)=>n+x*[.2126,.7152,.0722][i],0),a=lum(style.color),b=lum(getComputedStyle(node.parentElement).backgroundColor);return {font:parseFloat(style.fontSize),contrast:(Math.max(a,b)+.05)/(Math.min(a,b)+.05),clipped:node.scrollWidth>node.clientWidth+1||node.scrollHeight>node.clientHeight+1}});assert(label.font>=12&&label.contrast>=4.5&&!label.clipped,'The proposed name and time remain readable: '+JSON.stringify({theme,size,label}));
        }
        await page.setViewportSize({ width:393,height:780 }); await approve('Synthetic evening reading').scrollIntoViewIfNeeded();
        if (process.env.TODAY_ROUTINE_INLINE_CAPTURE) { fs.mkdirSync('docs/design/today/current',{recursive:true}); await page.screenshot({path:'docs/design/today/current/v1-routine-inline-'+theme+'.png'}); }
      }
      await page.locator('#caRoutineName').fill('Unsaved synthetic preference');await approve('Synthetic evening reading').click(); let consent=page.getByRole('dialog',{name:'Add routine to plan?'}); await consent.waitFor({state:'visible'});
      const consentText=await consent.innerText(),expectedStart=await page.evaluate(()=>new Date('2026-11-26T18:00:00+01:00').toLocaleString(undefined,{weekday:'short',year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}));assert(consentText.includes('does not record activity time')&&consentText.includes(expectedStart),'The approval identifies the complete local date and time'); assert.equal(await page.evaluate(()=>document.activeElement.textContent),'Cancel — keep my data');assert(await approve('Synthetic evening reading').isDisabled(),'A second approval cannot be submitted during confirmation');
      await consent.getByRole('button',{name:'Cancel — keep my data'}).click(); assert.deepEqual(await workspace(),original,'Declining keeps every record unchanged');assert.equal(await page.locator('#caRoutineName').inputValue(),'Unsaved synthetic preference','Reviewing another occurrence retains the draft');await page.locator('#caRoutineName').fill('');
      await approve('Synthetic evening reading').click(); consent=page.getByRole('dialog',{name:'Add routine to plan?'}); await consent.waitFor({state:'visible'});
      const changed=await page.evaluate(()=>window.lifeosSocialHabitBridge.reviewIdealChange({id:'evening',originalStart:'18:00',originalDuration:45,start:'18:15',durationMinutes:45}));assert(changed.ok,changed.error);
      await consent.getByRole('button',{name:'Add to plan'}).click();assert((await row('Synthetic evening reading').innerText()).includes('changed'));let current=await workspace();assert.deepEqual(current.sessions,original.sessions);assert.deepEqual(current.schedule,original.schedule);
      await close(); await open(); const revisedLabel=await page.evaluate(()=>new Date('2026-11-26T18:15:00+01:00').toLocaleString(undefined,{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}));assert((await row('Synthetic evening reading').innerText()).includes(revisedLabel),'Review shows the revised local time');
      await approve('Synthetic evening reading').click(); consent=page.getByRole('dialog',{name:'Add routine to plan?'}); await consent.waitFor({state:'visible'});
      const beforeFailure=await workspace();await page.evaluate(()=>{window.__routinePrimary=Storage.prototype.setItem;Storage.prototype.setItem=function(key,value){if(key==='lifeos-v4-stage21-atomic')throw Error('synthetic primary failure');return window.__routinePrimary.call(this,key,value)}});
      try{await consent.getByRole('button',{name:'Add to plan'}).click();await page.waitForFunction(()=>[...document.querySelectorAll('#caRoutineSuggestions .schedule-entry small[role="status"]')].some(n=>n.textContent.includes('could not be saved')))}finally{await page.evaluate(()=>{Storage.prototype.setItem=window.__routinePrimary;delete window.__routinePrimary})}
      assert.deepEqual(await workspace(),beforeFailure,'A rejected checkpoint retains existing records');
      await approve('Synthetic evening reading').click();consent=page.getByRole('dialog',{name:'Add routine to plan?'});await consent.waitFor({state:'visible'});await consent.getByRole('button',{name:'Add to plan'}).click();
      await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace().schedule.some(p=>p.idealProposalId));current=await workspace();const plan=current.schedule.find(p=>p.idealProposalId);assert.equal(plan.name,'Synthetic evening reading');assert.equal(plan.startAt,Date.parse('2026-11-26T18:15:00+01:00'));assert.deepEqual(current.sessions,original.sessions);assert.deepEqual(current.events,original.events);assert.equal(current.schedule.length,2);assert(await row('Synthetic evening reading').getByRole('button',{name:/^Added Synthetic evening reading on .* to plan$/}).isDisabled(),'A saved occurrence cannot be submitted twice');
      await close();await page.waitForFunction(id=>document.querySelector('[data-ap-live-routine="'+CSS.escape(id)+'"]'),plan.id);assert(await page.locator('[data-ap-live-routine="'+plan.id+'"]').isDisabled(),'Future confirmations remain disabled');
      await page.locator('#lifeosNavigation [data-view="schedule"]').click();await page.locator('#v136Workspace [data-v136-tab="calendar"]:visible').first().click();const calendarPlan=page.locator('#paCalendar [data-v137-id="'+plan.id+'"]').first();await calendarPlan.waitFor({state:'attached'});await calendarPlan.click();await page.waitForFunction(()=>document.getElementById('v137ActivityTitle')?.textContent==='Synthetic evening reading');await page.locator('#v137ActivityModal button[data-v137-close]').click();assert.deepEqual(await workspace(),current,'Inspecting the same occurrence in Plan is read-only');
      await page.reload();await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace&&document.body.classList.contains('lo-ca-ready'));current=await workspace();assert.equal(current.schedule.filter(p=>p.idealProposalId===plan.idealProposalId).length,1);assert.deepEqual(current.sessions,original.sessions);await page.locator('#lifeosNavigation [data-view="dashboard"]').click();await open();assert.equal(await row('Synthetic evening reading').count(),0,'An approved occurrence is not offered twice');
      assert.deepEqual(x.errors,[]);assert.deepEqual(x.dialogs,[]);
    } finally { await x.context.close(); }
    const y=await setup(browser);
    try{
      await y.open();const before=await y.workspace();await y.approve('Synthetic evening reading').click();let consent=y.page.getByRole('dialog',{name:'Add routine to plan?'});await consent.waitFor({state:'visible'});
      await y.page.evaluate(()=>{window.__afterWrite=Storage.prototype.setItem;Storage.prototype.setItem=function(key,value){if(key==='lifeos-v4-stage21-atomic'){window.__afterWrite.call(this,key,value);throw Error('synthetic post-commit failure')}return window.__afterWrite.call(this,key,value)}});
      try{await consent.getByRole('button',{name:'Add to plan'}).click();await y.page.waitForFunction(()=>[...document.querySelectorAll('#caRoutineSuggestions .schedule-entry small[role="status"]')].some(n=>n.textContent.includes('could not be verified')))}finally{await y.page.evaluate(()=>{Storage.prototype.setItem=window.__afterWrite;delete window.__afterWrite})}
      assert(await y.approve('Synthetic evening reading').isDisabled());assert(await y.page.locator('#lifeosRoutineSaveWarning').isVisible());const checkpoint=await y.page.evaluate(()=>JSON.parse(localStorage.getItem('lifeos-v4-stage21-atomic')));assert.equal(checkpoint.workspace.schedule.filter(p=>p.idealProposalId).length,1);assert(checkpoint.journal.some(entry=>entry.snapshot.schedule.some(p=>p.idealProposalId)),'The pending snapshot remains with the committed plan');
      await y.close();const warning=y.page.locator('#lifeosRoutineSaveWarning');const [download]=await Promise.all([y.page.waitForEvent('download'),warning.getByRole('button',{name:'Export recovery bundle'}).click()]);const bundle=JSON.parse(fs.readFileSync(await download.path(),'utf8'));assert(bundle.atomicCheckpoint.workspace.schedule.some(p=>p.idealProposalId),'The recovery export includes the uncertain committed plan');assert(bundle.atomicCheckpoint.journal.some(entry=>entry.snapshot.schedule.some(p=>p.idealProposalId)));await y.page.waitForFunction(()=>document.querySelector('#lifeosRoutineSaveWarning [role="status"]')?.textContent.includes('not verified'));
      await y.page.reload();await y.page.waitForFunction(()=>window.lifeosReadOnlyWorkspace&&document.body.classList.contains('lo-ca-ready'));const recovered=await y.workspace();assert.equal(recovered.schedule.filter(p=>p.idealProposalId).length,1);assert.deepEqual(recovered.sessions,before.sessions);assert.deepEqual(recovered.events,before.events);
      // The write-then-throw left the canonical checkpoint newer than the
      // compatibility copy. Reload must preserve both, not allow another
      // approval or silently choose which copy is authoritative.
      const savedCopies=await y.page.evaluate(()=>['lifeos-v4-stage21-atomic','lifeos-live-v1','lifeos-v4-stage11-outbox','lifeos-v4-sync-meta'].map(key=>localStorage.getItem(key)));
      assert(await y.page.evaluate(()=>window.lifeosRecoveryBlocked===true));assert((await y.page.locator('#lifeosRecoveryWarning').innerText()).includes('copies differ'));
      await y.open();await y.approve('Synthetic later routine').click();await y.page.waitForFunction(()=>[...document.querySelectorAll('#caRoutineSuggestions .schedule-entry small[role="status"]')].some(n=>n.textContent.includes('Resolve synchronization recovery')));
      assert.equal(await y.page.getByRole('dialog',{name:'Add routine to plan?'}).count(),0,'Divergent copies cannot open another approval');assert.deepEqual(await y.workspace(),recovered);assert.deepEqual(await y.page.evaluate(()=>['lifeos-v4-stage21-atomic','lifeos-live-v1','lifeos-v4-stage11-outbox','lifeos-v4-sync-meta'].map(key=>localStorage.getItem(key))),savedCopies,'A blocked approval preserves each saved copy byte for byte');assert.deepEqual(y.errors,[]);
    }finally{await y.context.close()}
    // A verifier failure at the shared preflight must reject before mutation,
    // preserve all recovery copies byte-for-byte and block further approvals.
    const preflight=await setup(browser);
    try{
      const before=await preflight.workspace();await preflight.open();await preflight.approve('Synthetic later routine').click();const consent=preflight.page.getByRole('dialog',{name:'Add routine to plan?'});await consent.waitFor({state:'visible'});
      const copies=await preflight.page.evaluate(()=>['lifeos-v4-stage21-atomic','lifeos-live-v1','lifeos-v4-stage11-outbox','lifeos-v4-sync-meta'].map(key=>localStorage.getItem(key)));
      await preflight.page.evaluate(()=>{window.__routineVerify=window.LifeOSPersistenceValidatorV70.same;window.LifeOSPersistenceValidatorV70.same=()=>false});
      try{await consent.getByRole('button',{name:'Add to plan'}).click();await preflight.page.waitForFunction(()=>[...document.querySelectorAll('#caRoutineSuggestions .schedule-entry small[role="status"]')].some(n=>n.textContent.includes('could not be saved')))}finally{await preflight.page.evaluate(()=>{window.LifeOSPersistenceValidatorV70.same=window.__routineVerify;delete window.__routineVerify})}
      assert.deepEqual(await preflight.workspace(),before,'Failed preflight must not change any record');assert.deepEqual(await preflight.page.evaluate(()=>['lifeos-v4-stage21-atomic','lifeos-live-v1','lifeos-v4-stage11-outbox','lifeos-v4-sync-meta'].map(key=>localStorage.getItem(key))),copies,'Failed preflight preserves recovery copies byte for byte');
      assert(await preflight.page.evaluate(()=>window.lifeosRecoveryBlocked===true));assert(await preflight.page.locator('#lifeosRecoveryWarning').isVisible());await preflight.approve('Synthetic later routine').click();await preflight.page.waitForFunction(()=>[...document.querySelectorAll('#caRoutineSuggestions .schedule-entry small[role="status"]')].some(n=>n.textContent.includes('Resolve synchronization recovery')));assert.equal(await preflight.page.getByRole('dialog',{name:'Add routine to plan?'}).count(),0);assert.deepEqual(preflight.errors,[]);
    }finally{await preflight.context.close()}
    // Independently fail read-back after the intended plan was written. The
    // pending snapshot must remain recoverable and retries must stay disabled.
    const verify=await setup(browser);
    try{
      const before=await verify.workspace();await verify.open();await verify.approve('Synthetic later routine').click();const consent=verify.page.getByRole('dialog',{name:'Add routine to plan?'});await consent.waitFor({state:'visible'});
      await verify.page.evaluate(()=>{
        window.__routineVerify=window.LifeOSPersistenceValidatorV70.same;window.__routineSetItem=Storage.prototype.setItem;window.__routineWritten=false;
        Storage.prototype.setItem=function(key,value){const result=window.__routineSetItem.call(this,key,value);if(key==='lifeos-v4-stage21-atomic'){const saved=JSON.parse(value);if(saved.workspace?.schedule?.some(plan=>plan.name==='Synthetic later routine'&&plan.idealProposalId))window.__routineWritten=true}return result};
        window.LifeOSPersistenceValidatorV70.same=function(...args){return window.__routineWritten?false:window.__routineVerify.apply(this,args)};
      });
      try{await consent.getByRole('button',{name:'Add to plan'}).click();await verify.page.waitForFunction(()=>[...document.querySelectorAll('#caRoutineSuggestions .schedule-entry small[role="status"]')].some(n=>n.textContent.includes('could not be verified')));assert(await verify.page.evaluate(()=>window.__routineWritten),'The intended checkpoint was written before verification was failed')}finally{await verify.page.evaluate(()=>{window.LifeOSPersistenceValidatorV70.same=window.__routineVerify;Storage.prototype.setItem=window.__routineSetItem;delete window.__routineVerify;delete window.__routineSetItem;delete window.__routineWritten})}
      assert(await verify.approve('Synthetic later routine').isDisabled());const checkpoint=await verify.page.evaluate(()=>JSON.parse(localStorage.getItem('lifeos-v4-stage21-atomic')));assert(checkpoint.journal.some(entry=>entry.snapshot.schedule.some(p=>p.name==='Synthetic later routine')),'The unverifiable write remains recoverable in the pending journal');await verify.page.reload();await verify.page.waitForFunction(()=>window.lifeosReadOnlyWorkspace&&document.body.classList.contains('lo-ca-ready'));const verified=await verify.workspace();assert.equal(verified.schedule.filter(p=>p.idealProposalId).length,1);assert(verified.schedule.some(p=>p.name==='Synthetic later routine'));assert.deepEqual(verified.sessions,before.sessions);assert.deepEqual(verified.events,before.events);assert.deepEqual(verify.errors,[]);
    }finally{await verify.context.close()}
    const compact=await setup(browser);
    try{
      const before=await compact.workspace(),changed=await compact.page.evaluate(()=>window.lifeosSocialHabitBridge.reviewIdealChange({id:'evening',originalStart:'18:00',originalDuration:45,start:'18:15',durationMinutes:45}));assert(changed.ok,changed.error);
      await compact.page.evaluate(()=>{const raw=JSON.parse(localStorage.getItem('lifeos-v4-stage21-atomic')),packed=window.LifeOSCompactRecovery.pack(raw.workspace,raw.journal,raw.meta);localStorage.setItem('lifeos-v4-stage21-atomic',JSON.stringify(packed))});await compact.page.reload();await compact.page.waitForFunction(()=>window.lifeosReadOnlyWorkspace&&document.body.classList.contains('lo-ca-ready'));
      await compact.open();await compact.approve('Synthetic evening reading').click();const confirmation=compact.page.getByRole('dialog',{name:'Add routine to plan?'});await confirmation.waitFor({state:'visible'});await confirmation.getByRole('button',{name:'Add to plan'}).click();await compact.page.waitForFunction(()=>window.lifeosReadOnlyWorkspace().schedule.some(p=>p.idealProposalId));
      const created=await compact.page.evaluate(()=>window.lifeosCreateIdealRoutinePreference({name:'Synthetic compact preference',dayOfWeek:5,start:'10:00',durationMinutes:25}));assert(created.ok,created.message);
      const stored=await compact.page.evaluate(()=>{const encoded=JSON.parse(localStorage.getItem('lifeos-v4-stage21-atomic'));return {format:encoded.format,unpacked:window.LifeOSCompactRecovery.unpack(encoded)}});assert.equal(stored.format,2);assert.equal(stored.unpacked.workspace.schedule.filter(p=>p.idealProposalId).length,1);assert(stored.unpacked.workspace.idealRoutines.some(r=>r.name==='Synthetic compact preference'));assert(stored.unpacked.journal.some(entry=>entry.snapshot.schedule.some(p=>p.idealProposalId)));assert(stored.unpacked.journal.some(entry=>entry.snapshot.idealRoutines.some(r=>r.name==='Synthetic compact preference')));assert.deepEqual(stored.unpacked.workspace.events,before.events,'Legacy event identifiers are retained in the verified compact checkpoint');assert.deepEqual(stored.unpacked.workspace.sessions,before.sessions);assert.deepEqual(compact.errors,[]);
    }finally{await compact.context.close()}
    const z=await setup(browser,'2026-10-25T00:00:00+02:00',true);
    try{const before=await z.workspace();await z.open();assert(await z.approve('Synthetic repeated hour').isDisabled());assert((await z.row('Synthetic repeated hour').innerText()).includes('occurs twice'));assert.deepEqual(await z.workspace(),before);assert.deepEqual(z.errors,[])}finally{await z.context.close()}
    console.log('PASS: in-Today routine review, explicit approval, conflicts, stale changes, uncertain checkpoints, DST and reload');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode=1; });
