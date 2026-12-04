'use strict';
// Isolated browser fixture. It uses intercepted assets and synthetic records only.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const root = process.cwd(), origin = 'https://lifeos-today-aplus-preview.onrender.com';
const serve = route => {
  const request = route.request(), url = new URL(request.url());
  const file = path.resolve(root, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
  return url.origin === origin && request.method() === 'GET' && file.startsWith(root + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()
    ? route.fulfill({ path: file }) : route.fulfill({ status: 404, body: 'isolated fixture' });
};
(async () => {
  const browser = await chromium.launch({ headless: true });
  async function setup(theme = 'dark') {
    const context = await browser.newContext({ viewport: { width: 393, height: 780 }, isMobile: true, hasTouch: true, timezoneId: 'Europe/Stockholm' });
    const page = await context.newPage(), errors = [];
    page.on('pageerror', error => errors.push(error.message)); await page.route('**/*', serve);
    const fixed = new Date('2026-11-26T16:00:00+01:00'); await page.clock.install({ time: fixed }); await page.clock.setFixedTime(fixed);
    await page.addInitScript(() => {
      const habit = { id:'h1', title:'Study habit', category:'Learning', everyDays:1, startDate:'2026-11-20', matchText:'Study', targetMode:'completion', autoComplete:false, customValue:{ retain:'untouched' } };
      const history = { id:'history', habitId:'h1', date:'2026-11-25', done:true, checkSource:'manual', note:'Preserve history' };
      localStorage.setItem('lifeos-live-v1', JSON.stringify({ version:1, sessions:[], events:[], schedule:[], todos:[{ id:'keep-task', name:'Keep task' }], habitDefinitions:[habit], habitChecks:[history], personalLogs:[], workouts:[] }));
    });
    await page.goto(origin + '/');
    await page.waitForFunction(() => document.body.classList.contains('lo-ca-ready') && window.lifeosSocialHabitBridge?.read && document.querySelector('#lo32HabitHub'));
    if(theme === 'light') await page.locator('#todayAPlus .ap-header button').first().click();
    await page.locator('#apTab2').click(); await page.locator('#apPage2 [data-ap-live-quick="habits"]').first().click();
    const hub = page.locator('#lo32HabitHub'); await hub.waitFor({ state:'visible' }); await page.clock.runFor(200); await hub.locator('.lo32-habit-details > summary').first().click();
    await page.evaluate(() => { window.__habitAlerts = []; window.alert = text => window.__habitAlerts.push(String(text)); });
    return { context, page, hub, errors };
  }
  try {
    for (const theme of ['dark','light']) {
      const x = await setup(theme);
      try {
        const original = await x.page.evaluate(() => window.lifeosReadOnlyWorkspace());
        await x.page.evaluate(() => { window.confirm = () => { const b=window.lifeosSocialHabitBridge, item=b.read().habitDefinitions[0]; b.mutate('habitDefinitions','upsert',{...item,title:'Changed while reviewing'}); return true; }; });
        await x.hub.locator('[data-lo32-remove="h1"]').click();
        const after = await x.page.evaluate(() => window.lifeosReadOnlyWorkspace());
        assert.equal(after.habitDefinitions.length, 1, 'A changed habit must not be deleted after the confirmation opened');
        assert.equal(after.habitDefinitions[0].title, 'Changed while reviewing');
        assert.deepEqual(after.habitChecks, original.habitChecks, 'Existing habit history is retained');
        assert.deepEqual(after.todos, original.todos); assert.deepEqual(after.sessions, original.sessions);
        assert((await x.page.evaluate(() => window.__habitAlerts)).some(message => /changed|review/i.test(message)), 'The user must be told why the deletion was refused');
        await x.page.reload(); await x.page.waitForFunction(() => window.lifeosSocialHabitBridge?.read()?.habitDefinitions.length === 1);
        assert.equal((await x.page.evaluate(() => window.lifeosSocialHabitBridge.read().habitDefinitions[0].title)), 'Changed while reviewing');
        assert.deepEqual(x.errors, []);
      } finally { await x.context.close(); }
    }
    {
      const x = await setup();
      try {
        const result=await x.page.evaluate(() => {
          const b=window.lifeosSocialHabitBridge,button=document.querySelector('#lo32HabitHub [data-lo32-check="h1"]');
          const label=button.textContent,inserted=b.mutate('habitChecks','upsert',{id:'today-check',habitId:'h1',date:'2026-11-26',done:true,checkSource:'manual'});
          const before=JSON.parse(JSON.stringify(b.read().habitChecks)); button.click();
          return {label,inserted,before,after:JSON.parse(JSON.stringify(b.read().habitChecks)),alerts:window.__habitAlerts};
        });
        assert(result.inserted && /Mark completed/.test(result.label),'The fixture must click the earlier uncompleted state');
        assert.deepEqual(result.after,result.before,'A stale completion control must not undo a newer check');
        assert(result.alerts.some(message => /changed|review/i.test(message)),'A stale completion action explains why it was refused');
        assert.deepEqual(x.errors,[]);
      } finally { await x.context.close(); }
    }
    for (const theme of ['dark','light']) {
      const x = await setup(theme);
      try {
        const before=await x.page.evaluate(() => window.lifeosReadOnlyWorkspace());
        await x.page.evaluate(() => { window.confirm=()=>false; });
        await x.hub.locator('[data-lo32-remove="h1"]').click();
        assert.deepEqual(await x.page.evaluate(() => window.lifeosReadOnlyWorkspace()),before,'Cancel retains the habit and all other records');
        await x.page.evaluate(() => { window.confirm=()=>true; });
        await x.hub.locator('[data-lo32-remove="h1"]').click();
        let after=await x.page.evaluate(() => window.lifeosReadOnlyWorkspace());
        assert.equal(after.habitDefinitions.length,0,'Explicit deletion removes the reviewed definition');
        assert.deepEqual(after.habitChecks,before.habitChecks,'Completion history remains saved after deletion');
        assert.deepEqual(after.sessions,before.sessions); assert.deepEqual(after.todos,before.todos);
        await x.page.reload(); await x.page.waitForFunction(() => window.lifeosSocialHabitBridge?.read()?.habitDefinitions.length===0);
        after=await x.page.evaluate(() => window.lifeosReadOnlyWorkspace());
        assert.deepEqual(after.habitChecks,before.habitChecks); assert.deepEqual(after.todos,before.todos); assert.deepEqual(x.errors,[]);
      } finally { await x.context.close(); }
    }
    for (const mode of ['write-failed','validator-unavailable','uncertain']) {
      const x=await setup();
      try {
        const before=await x.page.evaluate(() => window.lifeosReadOnlyWorkspace());
        await x.page.evaluate(mode => {
          window.confirm=()=>true;
          if(mode==='write-failed') {const set=Storage.prototype.setItem;Storage.prototype.setItem=function(key,value){if(key==='lifeos-v4-stage21-atomic')throw new Error('synthetic failed write');return set.call(this,key,value)};}
          if(mode==='validator-unavailable') window.LifeOSPersistenceValidatorV70.same=undefined;
          if(mode==='uncertain') window.LifeOSPersistenceValidatorV70.same=()=>false;
        },mode);
        await x.hub.locator('[data-lo32-remove="h1"]').click();
        const state=await x.page.evaluate(() => ({workspace:window.lifeosReadOnlyWorkspace(),alerts:window.__habitAlerts,paused:!!window.lifeosTrackingCheckpointUnverified}));
        assert.deepEqual(state.workspace.habitChecks,before.habitChecks,mode+' must preserve completion history');
        assert.deepEqual(state.workspace.todos,before.todos); assert.deepEqual(state.workspace.sessions,before.sessions);
        assert(state.alerts.length,mode+' must be explained to the user');
        if(mode==='uncertain') {
          assert(state.paused,'An uncertain committed checkpoint must pause saving and sync');
          assert(state.alerts.some(text=>/could not be verified/i.test(text)));
        } else {
          assert.deepEqual(state.workspace.habitDefinitions,before.habitDefinitions,mode+' must not remove the definition');
          assert(!state.paused,mode+' is known not to have written a checkpoint');
        }
        assert.deepEqual(x.errors,[]);
      } finally {await x.context.close();}
    }
    console.log('PASS: guarded habit definition and completion actions, storage outcomes, reload and history');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
