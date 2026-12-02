'use strict';

// Exercise only the local, reviewed restore flow in a disposable browser.
// Every request is intercepted; no Render service or account is contacted.
const { chromium } = require('playwright');
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const root = process.cwd(), origin = 'https://lifeos-today-aplus-preview.onrender.com';
const serve = route => {
  const request = route.request(), url = new URL(request.url());
  const file = path.resolve(root, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
  if (url.origin === origin && request.method() === 'GET' && file.startsWith(root + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()) return route.fulfill({ path: file });
  return route.fulfill({ status: 404, body: 'offline synthetic recovery fixture' });
};

(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 393, height: 780 }, isMobile: true, hasTouch: true, acceptDownloads: true });
  const page = await context.newPage(), errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('dialog', dialog => dialog.accept());
  await page.route('**/*', serve);
  await page.addInitScript(() => {
    if (localStorage.getItem('synthetic-recovery-task-fixture')) return;
    const localDay=new Date();localDay.setHours(12,0,0,0);const start=localDay.getTime();
    localStorage.setItem('lifeos-live-v1', JSON.stringify({ version: 1, sessions: [], events: [], schedule: [{id:'synthetic-review-plan',name:'Synthetic recovery plan',status:'planned',startAt:start,endAt:start+3600000,sessionId:null}],
      todos: [{ id: 'synthetic-review-task', name: 'Synthetic review task', due: '2026-11-26', done: 'unknown', completedAt: null }] }));
    localStorage.setItem('synthetic-recovery-task-fixture', '1');
  });
  const read = () => page.evaluate(() => window.lifeosReadOnlyWorkspace());
  const checkpoint = () => page.evaluate(() => localStorage.getItem('lifeos-v4-stage21-atomic'));
  const nav = view => page.locator('#lifeosNavigation [data-view="' + view + '"]').click();
  async function finished(name) {
    await nav('tracking');
    await page.locator('#caLive [data-ca-quick-start="' + name + '"]').click();
    await page.waitForFunction(n => window.lifeosReadOnlyWorkspace().sessions.some(s => s.name === n && s.status === 'running'), name);
    const session = (await read()).sessions.find(s => s.name === name && s.status === 'running');
    const button = page.locator('#caLive [data-ca-act="finish"][data-ca-id="' + session.id + '"]');
    await button.click(); await button.click();
    await page.waitForFunction(id => window.lifeosReadOnlyWorkspace().sessions.some(s => s.id === id && s.status === 'finished'), session.id);
    if (await page.locator('#activityDetailsModal').isVisible()) await page.locator('#loDetailSkip').click();
    return (await read()).sessions.find(s => s.id === session.id);
  }
  async function recovery() {
    await nav('schedule');
    await page.locator('[data-v136-tab="overview"]:visible').first().click();
    await page.waitForSelector('#lifeosPlanOverview[data-ready="true"]');
    await page.locator('.pov-settings summary').click();
    await page.locator('[data-pov-settings]').click();
    await page.waitForFunction(() => document.body.dataset.lifeosView === 'settings');
    const cloud = page.locator('#cloudSyncPanel');
    if (await cloud.locator('.lo-advanced-toggle').getAttribute('aria-expanded') === 'false') await cloud.locator('.lo-advanced-toggle').click();
    if (!(await page.locator('#recoveryTools').evaluate(el => el.open))) await page.locator('#recoveryTools > summary').click();
    await page.locator('#lifeosV150File').waitFor({ state: 'visible' });
  }
  try {
    await page.goto(origin + '/'); await page.waitForFunction(() => document.body.classList.contains('lo-ca-ready'));
    await nav('schedule'); await page.waitForSelector('#lifeosPlanOverview[data-ready="true"]');
    await page.locator('[data-v136-tab="tasks"]:visible').first().click();
    await page.locator('#paTasks [data-pa-task-edit="synthetic-review-task"]').first().click();
    await page.locator('#paTaskSheet [data-task-status="open"]').click();
    const taskConsent = page.getByRole('dialog', { name: 'Resolve task completion?' });
    await taskConsent.getByRole('button', { name: 'Confirm open' }).click();
    await page.locator('#paTaskSheet').waitFor({ state: 'detached' });
    const reviewedTask = (await read()).todos.find(t => t.id === 'synthetic-review-task');
    assert.equal(reviewedTask.completionStatusReviewV1[0].previousDone, 'unknown');
    await page.locator('[data-v136-tab="calendar"]:visible').first().click();await page.waitForSelector('#v137ActivityModal',{state:'attached'});
    await page.locator('#paCalendar .pa-list summary').click();await page.locator('#paCalendar .pa-list [data-v137-id="synthetic-review-plan"]').click();
    const planModal=page.locator('#v137ActivityModal');await planModal.locator('[data-v137-action="edit"]').click();await planModal.locator('#v137PlanEdit [name="name"]').fill('Reviewed synthetic recovery plan');await planModal.locator('[data-v137-action="edit-review"]').click();await page.getByRole('dialog',{name:'Save plan changes?'}).getByRole('button',{name:'Save plan changes',exact:true}).click();await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace().schedule.find(p=>p.id==='synthetic-review-plan')?.planEditAuditV1?.length===1);const reviewedPlan=(await read()).schedule.find(p=>p.id==='synthetic-review-plan');assert.equal(reviewedPlan.planEditAuditV1[0].originalPlan.name,'Synthetic recovery plan');await planModal.locator('[data-v137-close]').last().click();
    const original = await finished('Work');
    const day = await page.evaluate(() => new Date().toLocaleDateString('sv-SE'));
    const marked = await page.evaluate(day => window.lifeosSetDayReviewed(day, null, false), day);
    assert.equal(marked.ok, true, 'The synthetic reviewed-day marker uses the normal checkpoint');
    const localMarker = (await read()).dailyReviewEventsV1[0];
    await recovery();
    await page.evaluate(() => {
      sessionStorage.setItem('lifeos-private-sync-token-tab-v1', 'synthetic-secret-not-real');
      document.querySelector('#syncToken').value = 'synthetic-secret-not-real';
    });
    const downloadPromise = page.waitForEvent('download');
    await page.locator('#lifeosV150Backup').click();
    const download = await downloadPromise;
    const backup = JSON.parse(fs.readFileSync(await download.path(), 'utf8'));
    assert.equal(backup.format, 'lifeos-recovery-v1');
    assert(backup.atomicCheckpoint.workspace.sessions.some(s => s.id === original.id));
    assert.deepEqual(backup.atomicCheckpoint.workspace.todos.find(t => t.id === reviewedTask.id), reviewedTask, 'Recovery export retains the task review history');
    assert.deepEqual(backup.atomicCheckpoint.workspace.schedule.find(p => p.id === reviewedPlan.id), reviewedPlan, 'Recovery export retains the plan edit history');
    assert(!JSON.stringify(backup).includes('synthetic-secret-not-real'), 'Recovery export excludes the sync token');

    const incoming = structuredClone(backup.workspace);
    const t = original.startAt - 7200000;
    const completed = { id: 'synthetic-backup-finished', name: 'Earlier backup activity', status: 'finished', startAt: t, endAt: t + 60000, segments: [{ start: t, end: t + 60000 }] };
    const running = { id: 'synthetic-backup-running', name: 'Interrupted backup timer', status: 'running', startAt: t + 120000, endAt: null, segments: [{ start: t + 120000, end: null }] };
    incoming.sessions = [{ ...original, name: 'Older backup version' }, completed, running];
    const backupMarker = { id: 'synthetic-backup-review', date: '2020-01-01', action: 'review', previousId: null, at: 1577836800000 };
    incoming.dailyReviewEventsV1 = [...incoming.dailyReviewEventsV1, backupMarker];
    const upload = { name: 'synthetic-recovery.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ format: 'lifeos-recovery-v1', workspace: incoming })) };
    const beforeReview = await checkpoint();
    await page.locator('#lifeosV150File').setInputFiles({ name: 'invalid.json', mimeType: 'application/json', buffer: Buffer.from('{broken') });
    await page.waitForFunction(() => document.querySelector('#lifeosV150Preview')?.textContent.includes('Cannot prepare restoration'));
    assert.equal(await checkpoint(), beforeReview, 'An invalid file does not change local data');
    const legacy = structuredClone(incoming); delete legacy.dailyReviewEventsV1;
    await page.locator('#lifeosV150File').setInputFiles({ name: 'synthetic-legacy.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(legacy)) });
    await page.waitForFunction(() => /After safe merge|Cannot prepare restoration/.test(document.querySelector('#lifeosV150Preview')?.textContent || ''));
    assert((await page.locator('#lifeosV150Preview').innerText()).includes('After safe merge'), 'Older backups without review markers remain supported');
    assert.equal(await checkpoint(), beforeReview, 'Reviewing an old backup makes no changes');
    const oldTask = structuredClone(incoming); delete oldTask.todos.find(t => t.id === reviewedTask.id).completionStatusReviewV1;
    await page.locator('#lifeosV150File').setInputFiles({ name: 'synthetic-old-task.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(oldTask)) });
    await page.waitForFunction(() => /After safe merge|Cannot prepare restoration/.test(document.querySelector('#lifeosV150Preview')?.textContent || ''));
    assert((await page.locator('#lifeosV150Preview').innerText()).includes('After safe merge'), 'An older task without review history can be merged while retaining the current history');
    const conflictingTask = structuredClone(incoming); conflictingTask.todos.find(t => t.id === reviewedTask.id).completionStatusReviewV1[0].previousDone = 'different';
    await page.locator('#lifeosV150File').setInputFiles({ name: 'synthetic-task-conflict.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(conflictingTask)) });
    await page.waitForFunction(() => document.querySelector('#lifeosV150Preview')?.textContent.includes('Task review history differs'));
    assert.equal(await checkpoint(), beforeReview, 'Conflicting task review history cannot be silently replaced');
    const newerTask = structuredClone(incoming); newerTask.todos.find(t => t.id === reviewedTask.id).completionStatusReviewV1.push({ action: 'mark-open', reviewedAt: Date.now(), previousDone: null });
    await page.locator('#lifeosV150File').setInputFiles({ name: 'synthetic-task-newer.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(newerTask)) });
    await page.waitForFunction(() => document.querySelector('#lifeosV150Preview')?.textContent.includes('Task review history differs'));
    assert.equal(await checkpoint(), beforeReview, 'A newer backup audit cannot be silently discarded');
    const duplicateTask = structuredClone(incoming); duplicateTask.todos.push(structuredClone(reviewedTask));
    await page.locator('#lifeosV150File').setInputFiles({ name: 'synthetic-task-duplicate.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(duplicateTask)) });
    await page.waitForFunction(() => document.querySelector('#lifeosV150Preview')?.textContent.includes('Task review history has duplicate identifiers'));
    assert.equal(await checkpoint(), beforeReview, 'Duplicate reviewed tasks cannot be silently merged');
    const oldPlan=structuredClone(incoming);delete oldPlan.schedule.find(p=>p.id===reviewedPlan.id).planEditAuditV1;
    await page.locator('#lifeosV150File').setInputFiles({name:'synthetic-old-plan.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(oldPlan))});
    await page.waitForFunction(()=>/After safe merge|Cannot prepare restoration/.test(document.querySelector('#lifeosV150Preview')?.textContent||''));assert((await page.locator('#lifeosV150Preview').innerText()).includes('After safe merge'),'An older plan copy can be reviewed without losing current edit history');
    const conflictingPlan=structuredClone(incoming);conflictingPlan.schedule.find(p=>p.id===reviewedPlan.id).planEditAuditV1[0].originalPlan.name='Different prior plan';
    await page.locator('#lifeosV150File').setInputFiles({name:'synthetic-plan-conflict.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(conflictingPlan))});await page.waitForFunction(()=>document.querySelector('#lifeosV150Preview')?.textContent.includes('Plan edit history differs'));assert.equal(await checkpoint(),beforeReview,'Divergent plan edit history cannot be silently overwritten');
    const newerPlan=structuredClone(incoming);newerPlan.schedule.find(p=>p.id===reviewedPlan.id).planEditAuditV1.push({action:'edit',at:Date.now(),originalPlan:{id:reviewedPlan.id}});
    await page.locator('#lifeosV150File').setInputFiles({name:'synthetic-plan-newer.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(newerPlan))});await page.waitForFunction(()=>document.querySelector('#lifeosV150Preview')?.textContent.includes('Plan edit history differs'));assert.equal(await checkpoint(),beforeReview,'A newer backup plan audit cannot be silently discarded');
    const duplicatePlan=structuredClone(incoming);duplicatePlan.schedule.push(structuredClone(reviewedPlan));await page.locator('#lifeosV150File').setInputFiles({name:'synthetic-plan-duplicate.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(duplicatePlan))});await page.waitForFunction(()=>document.querySelector('#lifeosV150Preview')?.textContent.includes('Plan edit history has duplicate identifiers'));assert.equal(await checkpoint(),beforeReview,'Duplicate audited plans cannot be silently merged');
    const conflict = structuredClone(incoming); conflict.dailyReviewEventsV1 = [{ ...localMarker, action: 'reopen' }];
    await page.locator('#lifeosV150File').setInputFiles({ name: 'synthetic-conflict.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(conflict)) });
    await page.waitForFunction(() => document.querySelector('#lifeosV150Preview')?.textContent.includes('Reviewed-day history differs'));
    assert.equal(await checkpoint(), beforeReview, 'Conflicting immutable markers cannot overwrite either backup');
    const branched = structuredClone(incoming); branched.dailyReviewEventsV1.push({ id: 'synthetic-other-review', date: day, action: 'review', previousId: null, at: Date.now() });
    await page.locator('#lifeosV150File').setInputFiles({ name: 'synthetic-branch.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(branched)) });
    await page.waitForFunction(() => document.querySelector('#lifeosV150Preview')?.textContent.includes('conflicting or unreadable entries'));
    assert.equal(await checkpoint(), beforeReview, 'Divergent review chains are disclosed without modifying the workspace');
    await page.locator('#lifeosV150File').setInputFiles(upload);
    await page.waitForFunction(() => /After safe merge|Cannot prepare restoration/.test(document.querySelector('#lifeosV150Preview')?.textContent || ''));
    assert((await page.locator('#lifeosV150Preview').innerText()).includes('After safe merge'), await page.locator('#lifeosV150Preview').innerText());
    assert((await page.locator('#lifeosV150Preview').innerText()).includes('2 day-review updates'), 'The reviewed recovery preview discloses review history');
    assert.equal(await checkpoint(), beforeReview, 'Reviewing a file never writes the checkpoint');
    await page.locator('#lifeosV150Commit').click();
    assert((await page.locator('#lifeosV150Preview').innerText()).includes('backup first'));
    assert.equal(await checkpoint(), beforeReview, 'Restore requires a confirmed current backup');

    const later = await finished('Sleep');
    await recovery();
    const afterLocalChange = await checkpoint();
    const laterDownloadPromise = page.waitForEvent('download');
    await page.locator('#lifeosV150Backup').click();
    const laterBackup = JSON.parse(fs.readFileSync(await (await laterDownloadPromise).path(), 'utf8'));
    assert(laterBackup.atomicCheckpoint.workspace.sessions.some(s => s.id === later.id), 'Export the current browser state after it changes');
    await page.locator('#lifeosV150ConfirmBackup').check();
    await page.locator('#lifeosV150Commit').click();
    assert((await page.locator('#lifeosV150Preview').innerText()).includes('changed since preview'));
    assert.equal(await checkpoint(), afterLocalChange, 'Stale review must not overwrite newer local records');

    await page.locator('#lifeosV150File').setInputFiles(upload);
    await page.waitForFunction(() => document.querySelector('#lifeosV150Preview')?.textContent.includes('After safe merge'));
    await page.locator('#lifeosV150ConfirmBackup').check();
    await page.locator('#lifeosV150Commit').click();
    await page.waitForFunction(() => document.querySelector('#lifeosV150Preview')?.textContent.includes('RESTORED AND VERIFIED LOCALLY'));
    const restored = await read();
    assert.deepEqual(restored.sessions.find(s => s.id === original.id), original, 'The current version wins over an older backup with the same ID');
    assert.deepEqual(restored.sessions.find(s => s.id === later.id), later, 'Newer local activity survives the merge');
    assert.deepEqual(restored.sessions.find(s => s.id === completed.id), completed, 'A backup-only activity is restored');
    assert(restored.dailyReviewEventsV1.some(row => row.id === localMarker.id), 'The local review marker survives recovery');
    assert(restored.dailyReviewEventsV1.some(row => row.id === backupMarker.id), 'The backup-only review marker survives recovery');
    assert.deepEqual(restored.todos.find(t => t.id === reviewedTask.id), reviewedTask, 'The task review and original value survive reviewed recovery');
    assert.deepEqual(restored.schedule.find(p => p.id === reviewedPlan.id), reviewedPlan, 'The plan edit and its original value survive reviewed recovery');
    const interrupted = restored.sessions.find(s => s.id === running.id);
    assert.equal(interrupted.status, 'paused'); assert.equal(interrupted.segments[0].end, interrupted.segments[0].start);
    assert.equal(interrupted.needsDurationReview, true, 'Interrupted backup timers do not silently accumulate elapsed time');
    await page.reload(); await page.waitForFunction(() => window.lifeosReadOnlyWorkspace);
    assert.deepEqual((await read()).sessions, restored.sessions, 'The reviewed merge survives reload');
    assert.deepEqual((await read()).dailyReviewEventsV1, restored.dailyReviewEventsV1, 'Both review histories survive reload');
    assert.deepEqual((await read()).todos.find(t => t.id === reviewedTask.id), reviewedTask, 'Task review history survives reload');
    assert.deepEqual((await read()).schedule.find(p => p.id === reviewedPlan.id), reviewedPlan, 'Plan edit history survives reload');
    assert.deepEqual(errors, []);
    console.log('PASS: accessible local recovery export, stale-review refusal, safe merge and reload');
  } finally { await context.close(); await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
