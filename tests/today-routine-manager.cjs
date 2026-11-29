'use strict';
// All records are synthetic and all browser requests are intercepted.
const { chromium } = require('playwright');
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const root = process.cwd(), origin = 'https://lifeos-today-aplus-preview.onrender.com';
const serve = route => {
  const request = route.request(), url = new URL(request.url()), file = path.resolve(root, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
  return url.origin === origin && request.method() === 'GET' && file.startsWith(root + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()
    ? route.fulfill({ path: file }) : route.fulfill({ status: 404, body: 'offline routine manager fixture' });
};

(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 393, height: 780 }, isMobile: true, hasTouch: true, timezoneId: 'Europe/Stockholm' });
  const page = await context.newPage(), errors = [], dialogs = [];
  try {
    page.on('pageerror', error => errors.push(error.message)); page.on('dialog', dialog => { dialogs.push(dialog.message()); return dialog.dismiss(); }); await page.route('**/*', serve);
    const fixed = new Date('2026-11-26T16:00:00+01:00'); await page.clock.install({ time: fixed }); await page.clock.setFixedTime(fixed);
    await page.addInitScript(() => {
      if (localStorage.getItem('routine-manager-fixture')) return;
      const t = value => Date.parse('2026-11-26T' + value + '+01:00'), a = t('08:00:00'), b = t('09:00:00');
      localStorage.setItem('lifeos-live-v1', JSON.stringify({ version: 1, sessions: [{ id: 'session', name: 'Synthetic lecture', status: 'finished', startAt: a, endAt: b, createdAt: a, segments: [{ start: a, end: b }] }], events: [{ id: 17, sessionId: 'session', type: 'LEGACY', time: a }], schedule: [{ id: 'other-plan', name: 'Synthetic appointment', status: 'planned', startAt: t('12:00:00'), endAt: t('13:00:00'), sessionId: null }], todos: [], idealRoutines: [{ id: 'existing', name: 'Synthetic morning', dayOfWeek: 4, start: '07:00', durationMinutes: 30 }] }));
      localStorage.setItem('routine-manager-fixture', '1');
    });
    await page.goto(origin + '/'); await page.waitForFunction(() => window.lifeosReadOnlyWorkspace && window.lifeosTrackOpenTodayRoutines && document.body.classList.contains('lo-ca-ready'));
    const workspace = () => page.evaluate(() => window.lifeosReadOnlyWorkspace());
    const original = await workspace();
    const open = async () => { await page.locator('#apTab2').click(); await page.getByRole('button', { name: 'Manage routines' }).click(); await page.locator('#caRoutineForm').waitFor({ state: 'visible' }); };
    const close = async () => { await page.locator('#loCADialog .ca-x').click(); await page.locator('#loCADialog').waitFor({ state: 'hidden' }); };
    await page.locator('#apTab2').click();await page.getByRole('button',{name:'Previous agenda day'}).click();await open();assert.equal(await page.locator('#caRoutineWeekday').inputValue(),'3','The selected Agenda date supplies the initial weekday');await close();await page.getByRole('button',{name:'Next agenda day'}).click();assert.deepEqual(await workspace(),original);
    for (const theme of ['dark', 'light']) {
      if (theme === 'light') await page.locator('#todayAPlus .ap-header button').click();
      await open(); assert.equal(await page.locator('#caRoutineWeekday').inputValue(), '4'); assert((await page.locator('#caRoutinePreferences').innerText()).includes('Synthetic morning'));
      assert((await page.locator('#caDialogBody').innerText()).includes('does not create a commitment'));
      for (const size of [{ width: 320, height: 600 }, { width: 393, height: 460 }, { width: 393, height: 780 }]) {
        await page.setViewportSize(size);
        for (const selector of ['#caRoutineName', '#caRoutineWeekday', '#caRoutineTime', '#caRoutineMinutes', '#caRoutineForm button[type="submit"]', '[data-ca-routine-tools]']) {
          const item = page.locator(selector); await item.scrollIntoViewIfNeeded();
          const geometry = await item.evaluate(node => { const r = node.getBoundingClientRect(), sheet = node.closest('.ca-sheet').getBoundingClientRect(), hit = document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2); return { width:r.width,height:r.height,top:r.top,bottom:r.bottom,sheetTop:sheet.top,sheetBottom:sheet.bottom,hit:hit===node||node.contains(hit) }; });
          assert(geometry.width>=44&&geometry.height>=44&&geometry.top>=geometry.sheetTop-1&&geometry.bottom<=geometry.sheetBottom+1&&geometry.hit,'Routine controls remain reachable: '+JSON.stringify({theme,size,selector,geometry}));
        }
        assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      }
      await page.setViewportSize({ width:393,height:780 }); await page.locator('#loCADialog .ca-sheet').evaluate(node => { node.scrollTop=0; });
      if (process.env.TODAY_ROUTINE_MANAGER_CAPTURE) { fs.mkdirSync('docs/design/today/current',{recursive:true}); await page.screenshot({path:'docs/design/today/current/v1-routine-manager-'+theme+'.png'}); }
      await close(); assert.deepEqual(await workspace(),original,'Opening the manager does not write records');
    }

    await open();
    await page.locator('#caRoutineName').fill('Synthetic evening reading'); await page.locator('#caRoutineTime').fill('17:15'); await page.locator('#caRoutineMinutes').fill('30');
    await page.keyboard.press('Escape'); const discard = page.getByRole('dialog',{name:'Discard unsaved changes?'}); await discard.waitFor({state:'visible'}); await discard.getByRole('button',{name:'Cancel — keep my data'}).click();
    assert.equal(await page.locator('#caRoutineName').inputValue(),'Synthetic evening reading'); assert.deepEqual(await workspace(),original);
    await page.locator('#caRoutineMinutes').fill('4'); await page.locator('#caRoutineForm button[type="submit"]').click(); assert(await page.locator('#caRoutineMinutes').evaluate(node=>node.validity.rangeUnderflow)); assert.deepEqual(await workspace(),original);
    await page.locator('#caRoutineMinutes').fill('30');
    await page.evaluate(()=>{window.__routineUUID=crypto.randomUUID;Object.defineProperty(crypto,'randomUUID',{configurable:true,value:()=> 'existing'})});
    try { await page.locator('#caRoutineForm button[type="submit"]').click(); assert((await page.locator('#caRoutineStatus').innerText()).includes('identifier')); }
    finally { await page.evaluate(()=>{Object.defineProperty(crypto,'randomUUID',{configurable:true,value:window.__routineUUID});delete window.__routineUUID}); }
    assert.deepEqual(await workspace(),original,'A generated identifier collision cannot overwrite an existing preference');

    await page.evaluate(()=>{window.__routineSetItem=Storage.prototype.setItem;Storage.prototype.setItem=function(key,value){if(key==='lifeos-v4-stage21-atomic')throw Error('synthetic checkpoint failure');return window.__routineSetItem.call(this,key,value)}});
    try { await page.locator('#caRoutineForm button[type="submit"]').click(); assert((await page.locator('#caRoutineStatus').innerText()).includes('not saved')); }
    finally { await page.evaluate(()=>{Storage.prototype.setItem=window.__routineSetItem;delete window.__routineSetItem}); }
    assert.deepEqual(await workspace(),original,'A failed checkpoint restores every saved record');
    await page.locator('#caRoutineForm button[type="submit"]').click(); await page.waitForFunction(()=>document.getElementById('caRoutineStatus')?.textContent.includes('Weekly preference saved'));
    let saved = await workspace(); assert.equal(saved.idealRoutines.length,2); assert.equal(saved.idealRoutines[1].name,'Synthetic evening reading'); assert.equal(saved.idealRoutines[1].start,'17:15'); assert.deepEqual(saved.sessions,original.sessions); assert.deepEqual(saved.schedule,original.schedule); assert.deepEqual(saved.events,original.events); assert.equal(await page.locator('#caRoutineName').inputValue(),'');
    const checkpoint=await page.evaluate(()=>JSON.parse(localStorage.getItem('lifeos-v4-stage21-atomic')));assert.equal(checkpoint.workspace.events[0].id,17,'An unrelated legacy event identifier is preserved');assert(checkpoint.journal.some(entry=>entry.snapshot.idealRoutines.some(r=>r.name==='Synthetic evening reading')),'The verified checkpoint retains the new preference and its pending snapshot');
    await close(); await page.reload(); await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace&&document.body.classList.contains('lo-ca-ready')); saved=await workspace(); assert.equal(saved.idealRoutines.length,2); assert.deepEqual(saved.sessions,original.sessions); assert.deepEqual(saved.schedule,original.schedule);

    await open(); assert((await page.locator('#caRoutinePreferences').innerText()).includes('Synthetic evening reading')); await page.locator('[data-ca-routine-tools]').click(); await page.locator('#idealRoutineForm').waitFor({state:'visible'});
    await page.locator('#idealReview').click(); const proposal=page.locator('#idealProposalList .schedule-entry').filter({hasText:'Synthetic evening reading'}).getByRole('button',{name:'Approve to LifeOS schedule'}); await proposal.click();
    let consent=page.getByRole('dialog',{name:'Add routine to plan?'}); await consent.waitFor({state:'visible'}); await consent.getByRole('button',{name:'Cancel — keep my data'}).click(); assert.deepEqual((await workspace()).schedule,original.schedule);
    await proposal.click(); consent=page.getByRole('dialog',{name:'Add routine to plan?'}); await consent.waitFor({state:'visible'}); await consent.getByRole('button',{name:'Add to plan'}).click();
    await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace().schedule.some(plan=>plan.name==='Synthetic evening reading')); saved=await workspace(); const plan=saved.schedule.find(x=>x.name==='Synthetic evening reading'); assert.equal(saved.schedule.length,2); assert.deepEqual(saved.sessions,original.sessions);
    await page.locator('#lifeosNavigation [data-view="dashboard"]').click(); await page.waitForFunction(()=>document.body.dataset.lifeosView==='dashboard'); await page.locator('#apTab2').click(); const check=page.locator('[data-ap-live-routine="'+plan.id+'"]'); await check.waitFor({state:'attached'}); assert(await check.isDisabled(),'A future routine cannot be confirmed prematurely');
    await page.clock.setFixedTime(new Date('2026-11-26T17:20:00+01:00')); await page.waitForFunction(id=>{const input=document.querySelector('[data-ap-live-routine="'+CSS.escape(id)+'"]');return input&&!input.disabled},plan.id,{timeout:10000}); await check.scrollIntoViewIfNeeded(); await check.check(); await page.waitForFunction(id=>window.lifeosReadOnlyWorkspace().schedule.find(x=>x.id===id)?.status==='completed',plan.id); assert.deepEqual((await workspace()).sessions,original.sessions,'Confirmation is not a tracked activity');

    await open(); await page.locator('#caRoutineName').fill('Synthetic uncertain save'); await page.locator('#caRoutineTime').fill('19:00'); await page.locator('#caRoutineMinutes').fill('25');
    await page.evaluate(()=>{window.__routineVerify=window.LifeOSPersistenceValidatorV70.same;window.LifeOSPersistenceValidatorV70.same=()=>false});
    try { await page.locator('#caRoutineForm button[type="submit"]').click(); await page.waitForFunction(()=>document.getElementById('caRoutineStatus')?.textContent.includes('could not be verified')); assert(await page.locator('#caRoutineForm button[type="submit"]').isDisabled(),'An uncertain checkpoint must not invite a duplicate retry'); }
    finally { await page.evaluate(()=>{window.LifeOSPersistenceValidatorV70.same=window.__routineVerify;delete window.__routineVerify}); }
    assert.equal((await workspace()).idealRoutines.filter(x=>x.name==='Synthetic uncertain save').length,1);assert(await page.locator('#lifeosRoutineSaveWarning').isVisible(),'Uncertain saves pause further local changes and provide a visible warning');
    await page.reload(); await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace&&document.body.classList.contains('lo-ca-ready')); saved=await workspace(); assert.equal(saved.idealRoutines.filter(x=>x.name==='Synthetic uncertain save').length,1); assert.equal(saved.schedule.find(x=>x.id===plan.id).status,'completed'); assert.deepEqual(saved.sessions,original.sessions);
    await open();await page.locator('#caRoutineName').fill('Synthetic post-commit exception');await page.locator('#caRoutineTime').fill('20:00');await page.locator('#caRoutineMinutes').fill('20');
    await page.evaluate(()=>{window.__routineAfterWrite=Storage.prototype.setItem;Storage.prototype.setItem=function(key,value){if(key==='lifeos-v4-stage21-atomic'){window.__routineAfterWrite.call(this,key,value);throw Error('Synthetic exception after primary commit')}return window.__routineAfterWrite.call(this,key,value)}});
    try{await page.locator('#caRoutineForm button[type="submit"]').click();await page.waitForFunction(()=>document.getElementById('caRoutineStatus')?.textContent.includes('could not be verified'));assert(await page.locator('#caRoutineForm button[type="submit"]').isDisabled());}
    finally{await page.evaluate(()=>{Storage.prototype.setItem=window.__routineAfterWrite;delete window.__routineAfterWrite});}
    const uncertain=await workspace(), uncertainCheckpoint=await page.evaluate(()=>JSON.parse(localStorage.getItem('lifeos-v4-stage21-atomic')));assert.equal(uncertain.idealRoutines.filter(x=>x.name==='Synthetic post-commit exception').length,1);assert(uncertainCheckpoint.workspace.idealRoutines.some(x=>x.name==='Synthetic post-commit exception'));assert(uncertainCheckpoint.journal.some(x=>x.snapshot.idealRoutines.some(r=>r.name==='Synthetic post-commit exception')),'The canonical checkpoint retains its pending snapshot');
    const blocked=await page.evaluate(()=>window.lifeosCreateIdealRoutinePreference({name:'Must stay blocked',dayOfWeek:4,start:'21:00',durationMinutes:20}));assert(!blocked.ok);assert.deepEqual(await workspace(),uncertain,'Further saves are blocked while a committed result is uncertain');
    await page.reload();await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace&&document.body.classList.contains('lo-ca-ready'));saved=await workspace();assert.equal(saved.idealRoutines.filter(x=>x.name==='Synthetic post-commit exception').length,1);assert(!saved.idealRoutines.some(x=>x.name==='Must stay blocked'));assert.deepEqual(saved.sessions,original.sessions);
    const invalidContext=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'}),invalid=await invalidContext.newPage();
    try{
      invalid.on('pageerror',error=>errors.push(error.message));await invalid.route('**/*',serve);await invalid.clock.install({time:fixed});await invalid.clock.setFixedTime(fixed);
      await invalid.addInitScript(()=>{localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions:[],events:[],schedule:[],todos:[],idealRoutines:{unexpected:'preserve this value'}}))});
      await invalid.goto(origin+'/');await invalid.waitForFunction(()=>window.lifeosReadOnlyWorkspace&&window.lifeosTrackOpenTodayRoutines&&document.body.classList.contains('lo-ca-ready'));const beforeInvalid=JSON.stringify((await invalid.evaluate(()=>window.lifeosReadOnlyWorkspace())).idealRoutines);
      for(const theme of ['dark','light']){if(theme==='light')await invalid.locator('#todayAPlus .ap-header button').click();await invalid.locator('#apTab2').click();await invalid.getByRole('button',{name:'Manage routines'}).click();assert(await invalid.locator('#caRoutineForm button[type="submit"]').isDisabled());assert((await invalid.locator('#caRoutinePreferences').innerText()).includes('recovery review'));await invalid.locator('#loCADialog .ca-x').click();assert.equal(JSON.stringify((await invalid.evaluate(()=>window.lifeosReadOnlyWorkspace())).idealRoutines),beforeInvalid)}
    }finally{await invalidContext.close()}
    assert.deepEqual(errors,[]); assert.deepEqual(dialogs,[]);
    console.log('PASS: Today routine preferences, draft protection, checkpoint safety, explicit scheduling and reload');
  } finally { await context.close(); await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1});
