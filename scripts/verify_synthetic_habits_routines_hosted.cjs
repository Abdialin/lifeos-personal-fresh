'use strict';
// Only the dedicated synthetic service or a disposable loopback rehearsal.
// All non-GET API writes are blocked; all fixtures and edits are browser-local.
const { chromium } = require('playwright');
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const hosted = 'https://lifeos-synthetic-testing-preview.onrender.com';
const origin = process.env.LIFEOS_SYNTHETIC_TEST_ORIGIN || hosted, parsed = new URL(origin);
if (origin !== hosted && !(parsed.protocol === 'http:' && parsed.hostname === '127.0.0.1' && parsed.port && parsed.pathname === '/' && !parsed.search && !parsed.hash)) throw Error('Only the synthetic service or an explicit loopback rehearsal is allowed');
const credentials = JSON.parse(fs.readFileSync(process.env.LIFEOS_SYNTHETIC_CREDENTIALS_FILE || (() => { throw Error('Set LIFEOS_SYNTHETIC_CREDENTIALS_FILE'); })(), 'utf8'));
const output = process.env.LIFEOS_SYNTHETIC_EVIDENCE_DIR || path.join(require('node:os').tmpdir(), 'lifeos-hosted-habits-evidence');
fs.mkdirSync(output, { recursive: true });
(async () => {
 const browser = await chromium.launch({ headless: true, proxy: origin === hosted && process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY } : undefined });
 try {
  for (const theme of ['dark', 'light']) for (const mode of ['populated', 'empty']) {
   const context = await browser.newContext({ viewport: { width: 393, height: 780 }, isMobile: true, hasTouch: true, timezoneId: 'Europe/Stockholm', ignoreHTTPSErrors: origin === hosted });
   const page = await context.newPage(), errors = [];
   try {
    page.setDefaultTimeout(15000); page.on('pageerror', e => errors.push(e.message));
    await context.route('**/*', route => { const req=route.request(), url=new URL(req.url()); return url.origin !== origin || url.pathname.startsWith('/api/') && req.method() !== 'GET' ? route.abort() : route.continue(); });
    const fixed = new Date('2026-11-26T16:00:00+01:00'); await page.clock.install({ time: fixed }); await page.clock.setFixedTime(fixed);
    await page.addInitScript(({ mode }) => {
     if (localStorage.getItem('synthetic-habit-routine-fixture')) return;
     const t = s => Date.parse('2026-11-26T' + s + ':00+01:00'), populated = mode === 'populated';
     const session = { id:'active', name:'Synthetic running timer', status:'running', startAt:t('15:00'), endAt:null, segments:[{ start:t('15:00'), end:null }] };
     const plan = { id:'routine-1', name:'Synthetic morning routine', status:'planned', startAt:t('09:00'), endAt:t('10:00'), idealProposalId:'synthetic-approved', sessionId:null };
     localStorage.setItem('lifeos-live-v1', JSON.stringify({ version:1, sessions:populated?[session]:[], events:[], schedule:populated?[plan]:[], todos:[{id:'keep-task',name:'Synthetic unrelated task'}], goals:[], personalLogs:populated?[{id:'recovery-1',date:'2026-11-26',category:'Recovery',minutes:20,notes:'Synthetic stretching',precision:'measured'}]:[], idealRoutines:populated?[{id:'preference-1',name:'Synthetic morning routine',dayOfWeek:4,start:'09:00',durationMinutes:60}]:[], habitDefinitions:populated?[{id:'habit-1',title:'Synthetic reading',category:'Reading',startDate:'2026-11-20',everyDays:1}]:[], habitChecks:[] }));
     localStorage.setItem('synthetic-habit-routine-fixture','1');
    }, { mode });
    assert.equal((await context.request.get(origin + '/healthz')).status(), 200);
    await page.goto(origin + '/login', { waitUntil:'domcontentloaded', timeout:90000 });
    assert.match(await page.locator('body').innerText(), /Do not enter your personal LifeOS credentials/i);
    await page.locator('#username').fill(credentials.username); await page.locator('#password').fill(credentials.password);
    await page.getByRole('button', { name:'Sign in securely' }).click();
    await page.waitForFunction(() => document.body?.dataset.lifeosView && window.lifeosReadOnlyWorkspace && window.LifeOSMyLifeHubV1?.recoveryEvidence && window.lifeosRoutineTemplateState, null, { timeout:45000 });
    await page.clock.runFor(2500);
    assert.match(await page.locator('#lifeos-synthetic-banner').innerText(), /Synthetic test data only/);
    assert(await page.locator('input[type="file"]').evaluateAll(nodes => nodes.every(n => n.disabled)));
    for (const asset of ['personal_my_life_hub_v1.js','routine_templates_v1.js','routine_checklists_v1.js','personal_habit_lifecycle_v1.js']) assert.equal((await context.request.get(origin+'/'+asset)).status(), 200, asset);
    const server = async () => { const r=await context.request.get(origin+'/api/state',{headers:{'X-LifeOS-Token':credentials.token}}); assert.equal(r.status(),200); return r.json(); };
    const beforeServer=await server(), read=()=>page.evaluate(()=>window.lifeosReadOnlyWorkspace()), before=await read();
    await page.locator('#lifeosNavigation [data-view="life"]').click(); const hub=page.locator('#mlv1-hub');
    if(theme==='light'){await hub.locator('.mlv1-menu summary').click();await hub.locator('[data-ml-action="theme"]').click();assert.equal(await page.locator('html').getAttribute('data-lifeos-theme'),'light');}
    await hub.locator('[data-ml-open="routines"]').click();const view=page.locator('#mlv1-routines');await view.waitFor({state:'visible'});
    if(mode==='populated') { assert.match(await view.innerText(),/Synthetic morning routine/); assert.match(await view.locator('.mlr-summary').innerText(),/0 of 1 manually confirmed/i); }
    else assert.match(await view.innerText(),/No approved routine plans today/i);
    await page.screenshot({path:path.join(output,'routines-'+theme+'-'+mode+'.png')});
    await view.locator('[data-ml-rt-tab="schedule"]').click(); if(mode==='populated') assert.match(await view.innerText(),/Synthetic morning routine/);
    await view.locator('[data-ml-rt-tab="templates"]').click(); assert(await view.locator('[data-ml-rt-template-create]').isVisible());
    if(mode==='populated'){
     await view.locator('[data-ml-rt-template-create]').click(); await view.locator('[data-ml-rt-template-field="name"]').fill('Synthetic evening');
     await view.locator('[data-ml-rt-template-field="steps"]').fill('Read\nRest');await view.locator('[data-ml-rt-template-save]').click();
     await page.waitForFunction(()=>window.lifeosRoutineTemplateState()?.templates?.some(row=>row.name==='Synthetic evening'));
     await view.locator('[data-ml-rt-tab="today"]').click();await view.locator('[data-ml-rt-toggle="routine-1"]').click();
     await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace().schedule.find(row=>row.id==='routine-1')?.status==='completed');
     assert.deepEqual((await read()).sessions,before.sessions,'Routine confirmation must preserve running timer');
    } else await view.locator('[data-ml-rt-tab="today"]').click();
    await view.getByRole('button',{name:/sleep & recovery/i}).click();await view.getByRole('button',{name:'Recovery',exact:true}).click();
    assert.match(await view.innerText(),mode==='populated'?/Synthetic stretching/:/Recovery data unavailable/i);
    await page.screenshot({path:path.join(output,'recovery-'+theme+'-'+mode+'.png')});
    await page.locator('#mlv1-app [data-ml-back]').click();await hub.locator('[data-ml-open="habits"]').click();const habits=page.locator('#lo32HabitHub');await habits.waitFor({state:'visible'});
    assert.match(await habits.innerText(),mode==='populated'?/Synthetic reading/:/No habits created yet/i);
    await page.screenshot({path:path.join(output,'habits-'+theme+'-'+mode+'.png')});
    if(mode==='populated') { await habits.locator('[data-lo32-check="habit-1"]').click();await page.waitForFunction(()=>window.lifeosSocialHabitBridge.read().habitChecks.some(row=>row.habitId==='habit-1'&&row.done===true)); }
    const after=await read();assert.deepEqual(after.sessions,before.sessions);assert.deepEqual(after.todos,before.todos);
    await page.reload({waitUntil:'domcontentloaded',timeout:90000});await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace&&window.lifeosRoutineTemplateState,null,{timeout:45000});
    if(mode==='populated') { assert.equal((await read()).schedule.find(row=>row.id==='routine-1').status,'completed');assert((await page.evaluate(()=>window.lifeosSocialHabitBridge.read())).habitChecks.some(row=>row.habitId==='habit-1'&&row.done));assert((await page.evaluate(()=>window.lifeosRoutineTemplateState())).templates.some(row=>row.name==='Synthetic evening')); }
    assert.deepEqual(await server(),beforeServer,'Synthetic server state must remain unchanged');assert.deepEqual(errors,[]);
   } finally { await context.close(); }
  }
  console.log('PASS: synthetic hosted Habits, Routines, templates, recovery, reload and unchanged server state in both themes');
 } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1});
