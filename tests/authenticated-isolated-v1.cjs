'use strict';

// End-to-end test of the real login, sync endpoint and application UI. All
// credentials and records belong to a short-lived local server and database.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const captureDir = process.env.AUTH_V1_CAPTURE_DIR;
const fixed = new Date('2026-11-26T16:00:00+01:00');
const username = 'isolated-' + crypto.randomBytes(8).toString('hex');
const password = crypto.randomBytes(24).toString('base64url');
const token = crypto.randomBytes(32).toString('base64url');

async function freePort() {
  const server = net.createServer();
  await new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  return port;
}

function fixture() {
  // Explicit offsets make the synthetic data independent of the test host's timezone.
  const t = text => Date.parse(text + '+01:00');
  const session = (id, name, segments, category) => ({
    id, name, status: 'finished', createdAt: segments[0][0], startAt: segments[0][0],
    endAt: segments.at(-1)[1], segments: segments.map(([start, end]) => ({ start, end })),
    precision: 'measured', notes: '', activityDetailsV252: { category }
  });
  const sessions = [
    session('fixture-sleep', 'Sleep', [[t('2026-11-25T23:30:00'), t('2026-11-26T07:00:00')]], 'Sleep'),
    session('fixture-study', 'University study', [[t('2026-11-26T09:00:00'), t('2026-11-26T10:00:00')], [t('2026-11-26T10:30:00'), t('2026-11-26T11:00:00')]], 'University'),
    session('fixture-work', 'Work project', [[t('2026-11-26T09:30:00'), t('2026-11-26T10:30:00')]], 'Work & business'),
    session('fixture-prayer', 'Prayer', [[t('2026-11-26T12:00:00'), t('2026-11-26T12:15:00')]], 'Prayer'),
    session('fixture-lunch', 'Lunch', [[t('2026-11-26T12:30:00'), t('2026-11-26T13:00:00')]], 'Nutrition'),
    session('fixture-gym', 'Gym', [[t('2026-11-25T18:00:00'), t('2026-11-25T19:00:00')]], 'Fitness')
  ];
  const liveStart = t('2026-11-26T15:30:00');
  sessions.push({ id: 'fixture-live', name: 'Reading', status: 'running', createdAt: liveStart,
    startAt: liveStart, endAt: null, segments: [{ start: liveStart, end: null }],
    precision: 'measured', notes: '' });
  for (let day = 1; day <= 21; day++) {
    const date = new Date(Date.parse('2026-11-26T08:00:00Z') - day * 86400000).toISOString().slice(0, 10);
    sessions.push(session('fixture-history-' + day, 'University study', [[t(date + 'T09:00:00'), t(date + 'T10:00:00')]], 'University'));
  }
  const plan = (id, name, start, end, extra = {}) => ({ id, name, startAt: t(start), endAt: t(end),
    createdAt: t('2026-11-23T08:00:00'), status: 'planned', sessionId: null, reminder: false, notes: '', ...extra });
  const schedule = [
    plan('fixture-linked', 'University study', '2026-11-26T09:00:00', '2026-11-26T10:00:00', { status: 'started', sessionId: 'fixture-study' }),
    plan('fixture-unverified', 'Earlier synthetic appointment', '2026-11-25T10:00:00', '2026-11-25T11:00:00'),
    plan('fixture-prior-routine', 'Earlier synthetic routine', '2026-11-25T07:15:00', '2026-11-25T07:30:00', { idealProposalId: 'approved-fixture-2026-11-25' }),
    plan('fixture-approved-routine', 'Morning routine', '2026-11-26T07:15:00', '2026-11-26T07:30:00', { idealProposalId: 'approved-fixture-2026-11-26' }),
    plan('fixture-gym-plan', 'Gym session', '2026-11-26T18:00:00', '2026-11-26T19:00:00'),
    plan('fixture-meeting', 'Project meeting', '2026-11-26T18:30:00', '2026-11-26T19:30:00'),
    plan('fixture-lecture', 'University lecture', '2026-11-27T09:00:00', '2026-11-27T10:30:00'),
    plan('fixture-family', 'Family time', '2026-11-28T18:00:00', '2026-11-28T19:00:00'),
    plan('fixture-series-a', 'Synthetic weekly series', '2026-12-01T20:00:00', '2026-12-01T21:00:00', { seriesId: 'fixture-series', seriesFrequency: 'weekly' }),
    plan('fixture-series-b', 'Synthetic weekly series', '2026-12-08T20:00:00', '2026-12-08T21:00:00', { seriesId: 'fixture-series', seriesFrequency: 'weekly' })
  ];
  const todos = [
    { id: 'fixture-task', name: 'Prepare assignment', due: '2026-11-26', priority: 'high', done: false },
    { id: 'fixture-done', name: 'Review priorities', due: '2026-11-26', priority: 'normal', done: true, completedAt: t('2026-11-26T12:00:00') },
    { id: 'fixture-overdue', name: 'Overdue report', due: '2026-11-25', priority: 'high', done: false },
    { id: 'fixture-upcoming', name: 'Lecture notes', due: '2026-11-27', priority: 'normal', done: false },
    { id: 'fixture-task-unknown', name: 'Synthetic task requiring review', due: '2026-01-03', done: 'unknown', completedAt: 'unknown', notes: 'Keep this synthetic note' }
  ];
  const goals = [
    { id: 'fixture-goal-gym', name: 'Gym three times weekly', category: 'fitness', target: 3, unit: 'sessions' },
    { id: 'fixture-goal-study', name: 'Study eight hours', category: 'sessions', match: 'study', target: 8, unit: 'hours' }
  ];
  const idealRoutines = [{ id: 'fixture-ideal', name: 'University study', dayOfWeek: 4, start: '09:00', durationMinutes: 90 }];
  const habitDefinitions = [{ id: 'fixture-habit', title: 'Read', everyDays: 1, startDate: '2026-11-23' }];
  const habitChecks = [{ id: 'fixture-habit-check', habitId: 'fixture-habit', date: '2026-11-26', done: true,
    checkSource: 'manual', createdAt: t('2026-11-26T08:00:00') }];
  const workouts = [{ id: 'fixture-workout', date: '2026-11-25', type: 'Strength training', minutes: 60,
    details: 'Synthetic fixture', sessionId: 'fixture-gym', createdAt: t('2026-11-25T19:05:00') }];
  const meals = [{ id: 'fixture-meal', date: '2026-11-26', name: 'Lunch', sessionId: 'fixture-lunch',
    mealTime: '12:30', mealCategory: 'lunch', calories: 650, proteinGrams: 35, carbsGrams: 75,
    fatGrams: 20, description: 'Synthetic fixture', createdAt: t('2026-11-26T13:00:00') }];
  const personalLogs = [{ id: 'fixture-routine', date: '2026-11-26', category: 'Quran', minutes: 20,
    quantity: null, unit: '', notes: '', precision: 'measured', source: 'manual', createdAt: '2026-11-26T13:30:00+01:00' }];
  return { version: 1, sessions, events: [], schedule, todos, goals, idealRoutines, habitDefinitions,
    habitChecks, workouts, meals, personalLogs };
}

async function main() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lifeos-auth-v1-'));
  const port = await freePort();
  const origin = `http://127.0.0.1:${port}`;
  const env = { PATH: process.env.PATH, LANG: process.env.LANG || 'C.UTF-8', PYTHONUNBUFFERED: '1', PYTHONDONTWRITEBYTECODE: '1',
    TZ: 'Europe/Stockholm', PORT: String(port), LIFEOS_DB: path.join(dir, 'disposable.sqlite3'),
    LIFEOS_DATABASE_URL: '', LIFEOS_ACCOUNT_API_ENABLED: '0', LIFEOS_USERNAME: username,
    LIFEOS_PASSWORD: password, LIFEOS_TOKEN: token };
  const server = spawn('python3', [path.join(root, 'server.py')], { cwd: root, env, stdio: 'ignore' });
  let browser;
  try {
    for (let attempt = 0; attempt < 80; attempt++) {
      if (server.exitCode !== null) throw Error('Disposable server exited before becoming ready');
      try { if ((await fetch(origin + '/healthz')).ok) break; } catch (_) {}
      if (attempt === 79) throw Error('Disposable server did not become ready');
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({ viewport: { width: 393, height: 780 }, isMobile: true,
      hasTouch: true, timezoneId: 'Europe/Stockholm' });
    // Local requests reach the actual server; block all other network requests.
    await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    const page = await context.newPage();
    // Keep this fresh-device fixture isolated from optional synthetic samples.
    await page.addInitScript(() => localStorage.setItem('lifeos-synthetic-fixture-seed-guard', '1'));
    const errors = [], syncReplies = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('response', response => {
      const url = new URL(response.url());
      if (url.origin === origin && (url.pathname === '/api/state' || url.pathname === '/api/calendar/commit')) {
        syncReplies.push({ path: url.pathname, method: response.request().method(), status: response.status() });
        if (syncReplies.length > 30) syncReplies.shift();
      }
    });
    page.on('dialog', dialog => dialog.accept());
    await page.clock.install({ time: fixed });
    await page.clock.setFixedTime(fixed);
    // Preserve a bounded, synthetic navigation trace only if a subsection
    // settles on an unexpected view. Do not collect activity names or data.
    await page.addInitScript(() => document.addEventListener('DOMContentLoaded', () => {
      const trace = window.__lifeNavigationTrace = [], add = entry => { trace.push(entry); if (trace.length > 60) trace.shift(); };
      document.addEventListener('click', event => { const tab = event.target.closest?.('#loLifeSectionTabs [data-lo-life-section]'); if (tab) add({ event: 'click', tab: tab.dataset.loLifeSection, section: document.body.dataset.loLifeSection }); }, true);
      new MutationObserver(records => { for (const record of records) add({ event: record.attributeName, from: record.oldValue, section: document.body.dataset.loLifeSection, view: document.body.dataset.lifeosView }); }).observe(document.body, { attributes: true, attributeOldValue: true, attributeFilter: ['data-lo-life-section', 'data-lifeos-view'] });
    }, { once: true }));

    const unauthorized = await context.request.get(origin + '/api/state', { maxRedirects: 0 });
    assert([302, 303, 401, 403].includes(unauthorized.status()), 'Workspace API must require sign-in');
    await page.goto(origin + '/login');
    await page.locator('#username').fill(username);
    await page.locator('#password').fill('incorrect password');
    await page.getByRole('button', { name: 'Sign in securely' }).click();
    assert(await page.getByRole('alert').isVisible(), 'Incorrect login should be rejected');
    await page.locator('#username').fill(username);
    await page.locator('#password').fill(password);
    await page.getByRole('button', { name: 'Sign in securely' }).click();
    await page.waitForFunction(() => document.body?.classList.contains('lo-ca-ready'));
    const summaryAsset = await context.request.get(origin + '/lifeos_daily_review_v1.js');
    assert.equal(summaryAsset.status(), 200, 'The real server must serve the Daily Summary module');
    assert.match(summaryAsset.headers()['content-type'], /application\/javascript/);
    assert.equal(await page.evaluate(() => typeof window.LifeOSDailyReviewV1?.compare), 'function', 'The summary module must execute in the authenticated application');
    assert.equal((await context.request.get(origin + '/api/state')).status(), 401, 'Sync must also require its token');

    // Recreate the one initialization-only operation left by older builds so
    // this test continues to cover reviewed fresh-device adoption. Current
    // builds must not create the illustrative nutrition targets on their own.
    assert.equal(await page.evaluate(() => localStorage.getItem('lifeos-v4-stage21-atomic')), null, 'A fresh app does not silently create a nutrition checkpoint');
    const legacyInitialization = await page.evaluate(() => window.lifeosNutritionV25.saveSettings({
      meals: 3, calories: 2100, protein: 110, carbs: 260, fat: 70, waterMl: 2100,
      exampleComparisonInitialized: true, exampleComparisonPreset: 'illustrative-six-week-preview'
    }));
    assert(legacyInitialization, 'A synthetic legacy initialization fixture must be saved');
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('lifeos-v4-stage21-atomic')).journal.length), 1);

    // Seed through the same authenticated API as cloud sync. This database is
    // unique to this process; it cannot contain or replace an existing account.
    const headers = { 'X-LifeOS-Token': token };
    const seeded = await context.request.put(origin + '/api/state', { headers, data: { revision: 0, data: fixture() } });
    assert.equal(seeded.status(), 200, 'Synthetic fixture must be saved by the real server');
    assert.equal((await seeded.json()).revision, 1);
    await page.locator('#lifeosNavigation [data-view="schedule"]').click();
    await page.waitForSelector('#lifeosPlanOverview[data-ready="true"]');
    await page.locator('.pov-settings summary').click();
    await page.locator('[data-pov-settings]').click();
    await page.waitForFunction(() => document.body.dataset.lifeosView === 'settings');
    const cloud = page.locator('#cloudSyncPanel');
    if (await cloud.locator('.lo-advanced-toggle').getAttribute('aria-expanded') === 'false') await cloud.locator('.lo-advanced-toggle').click();
    await page.locator('#syncToken').fill(token);
    await page.locator('#connectSync').click();
    // A legacy initialization-only journal is not overwritten by normal load;
    // exercise the existing explicitly reviewed fresh-device recovery path.
    await page.waitForFunction(() => document.querySelector('#syncStatus')?.textContent.includes('queue has no trusted base revision'));
    const downloads = [];
    page.on('download', download => downloads.push(download));
    await page.locator('#lo234-review').click();
    await page.waitForFunction(() => !document.querySelector('#lo234-adopt-button')?.disabled);
    assert.equal(downloads.length, 2, 'Both temporary recovery copies must be exported');
    const backups = [];
    for (let i = 0; i < downloads.length; i++) {
      const backup = path.join(dir, 'recovery-' + i + '.json');
      await downloads[i].saveAs(backup);
      backups.push(JSON.parse(fs.readFileSync(backup, 'utf8')));
    }
    assert(backups.some(copy => copy.sessions?.some(s => s.id === 'fixture-study')), 'Verify the synthetic server backup');
    assert(backups.some(copy => copy.exportType === 'lifeos-v234-local-recovery'), 'Verify the synthetic local recovery backup');
    await page.locator('#lo234-adopt-button').click();
    await page.locator('#lo239-backups').check();
    await page.locator('#lo239-phrase').fill('RESTORE SERVER');
    await page.locator('#lo239-approve').click();
    await page.waitForFunction(() => document.querySelector('#syncStatus')?.textContent.includes('Server history restored locally'));
    await page.locator('#connectSync').click();
    await page.waitForFunction(() => document.querySelector('#syncStatus')?.textContent.includes('server has saved data'));
    await page.locator('#pullSync').click();
    await page.waitForFunction(() => document.querySelector('#syncStatus')?.textContent.includes('Loaded from server'));
    await page.waitForFunction(() => window.lifeosReadOnlyWorkspace?.().sessions.some(x => x.id === 'fixture-study'));

    async function nav(view) {
      await page.locator('#lifeosNavigation [data-view="' + view + '"]').click();
      await page.waitForFunction(value => document.body.dataset.lifeosView === value, view);
      await page.waitForTimeout(250);
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), view + ' must not overflow horizontally');
    }
    // A new goal and its initial milestones must reach the disposable server
    // together, without altering the pre-existing synthetic activity history.
    const beforeGoalMilestones = await page.evaluate(() => window.lifeosReadOnlyWorkspace());
    await nav('goals'); await page.locator('#gv161-app [data-v161-add]').first().click();
    const goalForm = page.locator('#goalForm'); await goalForm.waitFor({state:'visible'});
    await goalForm.locator('#goalName').fill('Synthetic goal with milestones');
    await goalForm.locator('#goalCategory').selectOption('sessions'); await goalForm.locator('#goalMatch').fill('University study');
    await goalForm.locator('#goalUnit').selectOption('hours'); await goalForm.locator('#goalTarget').fill('3');
    await goalForm.locator('#goalScheduleFields').getByRole('radio',{name:'Weekly'}).check(); await goalForm.locator('#goalScheduleAnchor').fill('2026-11-23');
    await goalForm.getByRole('button',{name:'Add milestone'}).click();
    await goalForm.locator('[data-goal-draft-name]').fill('One recorded hour'); await goalForm.locator('[data-goal-draft-threshold]').fill('1');
    await goalForm.locator('#goalSubmitButton').click();
    await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace().goals.some(g=>g.name==='Synthetic goal with milestones'));
    const afterGoalMilestones = await page.evaluate(()=>window.lifeosReadOnlyWorkspace());
    const syncedGoal = afterGoalMilestones.goals.find(g=>g.name==='Synthetic goal with milestones');
    assert.equal(syncedGoal.goalMilestonesV1.length,1); assert.equal(syncedGoal.goalMilestoneHistoryV1.length,1); assert.deepEqual(syncedGoal.goalScheduleV1,{mode:'weekly',anchor:'2026-11-23'});
    assert.deepEqual(afterGoalMilestones.sessions,beforeGoalMilestones.sessions,'Saving a goal and milestones preserves activity history');
    await page.locator('#gv161-app [data-gv163-close]').click();
    let remoteGoal;const goalDeadline=Date.now()+15000;
    while(Date.now()<goalDeadline){const remote=await(await context.request.get(origin+'/api/state',{headers})).json();remoteGoal=remote.data?.goals?.find(g=>g.id===syncedGoal.id);if(remoteGoal?.goalMilestoneHistoryV1?.length===1)break;await new Promise(resolve=>setTimeout(resolve,200))}
    assert.deepEqual(remoteGoal,syncedGoal,'The goal and milestone audit reach the isolated server in the same workspace');
    await page.waitForFunction(()=>{const state=window.lifeosCloudStatusV47?.();return state?.connected&&!state.uploading&&!state.dirty&&state.queuedOperations===0},null,{timeout:20000});
    // Reload a separate tab so the existing connected test session remains
    // connected: without an explicit tab-token preference a reload does not
    // automatically reconnect the current sync session.
    const reloadTab=await context.newPage();reloadTab.on('pageerror',error=>errors.push(error.message));
    try{await reloadTab.clock.install({time:fixed});await reloadTab.clock.setFixedTime(fixed);await reloadTab.goto(origin+'/');await reloadTab.waitForFunction(id=>window.lifeosReadOnlyWorkspace?.().goals?.some(g=>g.id===id),syncedGoal.id);await reloadTab.reload();await reloadTab.waitForFunction(id=>window.lifeosReadOnlyWorkspace?.().goals?.some(g=>g.id===id),syncedGoal.id);assert.deepEqual((await reloadTab.evaluate(()=>window.lifeosReadOnlyWorkspace())).goals.find(g=>g.id===syncedGoal.id),syncedGoal,'The synced goal and milestones survive reload');}finally{await reloadTab.close()}
    assert.equal(await page.evaluate(()=>window.lifeosCloudStatusV47?.().connected),true,'The original test session remains connected');
    // The existing-goal editor may manage milestones without losing a separate
    // unsaved goal draft; both reviewed changes must reach the disposable server.
    await page.clock.setFixedTime(new Date(fixed.getTime()+1000));
    const goalCard=page.locator('#gv161-overview .gv161-card').filter({has:page.getByRole('heading',{name:'Synthetic goal with milestones',exact:true})});
    await goalCard.locator('[data-v161-detail]').click();await goalCard.getByRole('button',{name:'Edit goal and counting rule'}).click();
    await goalForm.locator('#goalName').fill('Synthetic revised goal');await goalForm.locator('#goalScheduleFields').getByRole('radio',{name:'Custom'}).check();await goalForm.locator('#goalScheduleDays').fill('3');await goalForm.locator('#goalScheduleAnchor').fill('2026-11-22');await goalForm.locator('#goalManageSavedMilestones').click();
    const milestoneDialog=page.getByRole('dialog',{name:'Milestones'});await milestoneDialog.locator('#gv-ms-title').fill('Synthetic manual review');await milestoneDialog.getByRole('button',{name:'Add milestone'}).click();
    await page.waitForFunction(id=>window.lifeosReadOnlyWorkspace().goals.find(g=>g.id===id)?.goalMilestonesV1?.length===2,syncedGoal.id);
    await page.waitForFunction(()=>{const state=window.lifeosCloudStatusV47?.();return state?.connected&&!state.uploading&&!state.dirty&&state.queuedOperations===0},null,{timeout:20000});
    await milestoneDialog.getByRole('button',{name:'Close milestones'}).click();assert.equal(await goalForm.locator('#goalName').inputValue(),'Synthetic revised goal');
    await goalForm.locator('#goalSubmitButton').click();await page.getByRole('dialog',{name:'Save goal changes?'}).getByRole('button',{name:'Save goal changes',exact:true}).click();
    await page.waitForFunction(id=>window.lifeosReadOnlyWorkspace().goals.find(g=>g.id===id)?.name==='Synthetic revised goal',syncedGoal.id);
    const revisedGoal=(await page.evaluate(()=>window.lifeosReadOnlyWorkspace())).goals.find(g=>g.id===syncedGoal.id);assert.equal(revisedGoal.goalMilestoneHistoryV1.length,2);assert.deepEqual(revisedGoal.goalScheduleV1,{mode:'custom',anchor:'2026-11-22',days:3});assert.deepEqual(revisedGoal.goalScheduleHistoryV1[0].before,syncedGoal.goalScheduleV1);assert.deepEqual(revisedGoal.goalScheduleHistoryV1[0].after,revisedGoal.goalScheduleV1);assert.deepEqual((await page.evaluate(()=>window.lifeosReadOnlyWorkspace())).sessions,beforeGoalMilestones.sessions);
    let revisedRemote;const revisedDeadline=Date.now()+15000;while(Date.now()<revisedDeadline){const remote=await(await context.request.get(origin+'/api/state',{headers})).json();revisedRemote=remote.data?.goals?.find(g=>g.id===syncedGoal.id);if(revisedRemote?.name==='Synthetic revised goal')break;await new Promise(resolve=>setTimeout(resolve,200))}assert.deepEqual(revisedRemote,revisedGoal,'The separately reviewed milestone and goal edit reach the isolated server');
    await page.waitForFunction(()=>{const state=window.lifeosCloudStatusV47?.();return state?.connected&&!state.uploading&&!state.dirty&&state.queuedOperations===0},null,{timeout:20000});await page.locator('#gv161-app [data-gv163-close]').click();
    // Archived goals can be edited without reactivation or lost history.
    await page.clock.setFixedTime(new Date(fixed.getTime()+2000));const revisedCard=page.locator('#gv161-overview .gv161-card').filter({has:page.getByRole('heading',{name:'Synthetic revised goal',exact:true})});if(!await revisedCard.locator('.gv161-expand').count())await revisedCard.locator('[data-v161-detail]').click();await revisedCard.getByRole('button',{name:'Archive goal for Synthetic revised goal'}).click();await page.getByRole('dialog',{name:'Archive goal?'}).getByRole('button',{name:'Archive goal',exact:true}).click();await page.waitForFunction(id=>window.lifeosReadOnlyWorkspace().goals.find(g=>g.id===id)?.status==='archived',syncedGoal.id);await page.waitForFunction(()=>{const state=window.lifeosCloudStatusV47?.();return state?.connected&&!state.uploading&&!state.dirty&&state.queuedOperations===0},null,{timeout:20000});
    await page.clock.setFixedTime(new Date(fixed.getTime()+3000));await page.locator('#gv161-app nav [data-v161-tab="history"]').click();await page.getByRole('button',{name:'Edit archived goal Synthetic revised goal'}).click();await goalForm.locator('#goalTarget').fill('4');await goalForm.locator('#goalSubmitButton').click();await page.getByRole('dialog',{name:'Save goal changes?'}).getByRole('button',{name:'Save goal changes',exact:true}).click();await page.waitForFunction(id=>window.lifeosReadOnlyWorkspace().goals.find(g=>g.id===id)?.target===4,syncedGoal.id);const archivedGoal=(await page.evaluate(()=>window.lifeosReadOnlyWorkspace())).goals.find(g=>g.id===syncedGoal.id);assert.equal(archivedGoal.status,'archived');assert.equal(archivedGoal.goalDefinitionHistoryV1.length,2);assert.deepEqual(archivedGoal.goalMilestoneHistoryV1,revisedGoal.goalMilestoneHistoryV1);assert.deepEqual(archivedGoal.goalScheduleHistoryV1,revisedGoal.goalScheduleHistoryV1);assert.deepEqual((await page.evaluate(()=>window.lifeosReadOnlyWorkspace())).sessions,beforeGoalMilestones.sessions);
    let archivedRemote;const archivedDeadline=Date.now()+15000;while(Date.now()<archivedDeadline){const remote=await(await context.request.get(origin+'/api/state',{headers})).json();archivedRemote=remote.data?.goals?.find(g=>g.id===syncedGoal.id);if(archivedRemote?.target===4)break;await new Promise(resolve=>setTimeout(resolve,200))}assert.deepEqual(archivedRemote,archivedGoal,'The inactive edit and earlier goal history reach the isolated server');await page.waitForFunction(()=>{const state=window.lifeosCloudStatusV47?.();return state?.connected&&!state.uploading&&!state.dirty&&state.queuedOperations===0},null,{timeout:20000});await page.locator('#gv161-app [data-gv163-close]').click();
    // A future custom period and its threshold remain upcoming in a synced workspace.
    await page.locator('#gv161-app [data-v161-add]').first().click();await goalForm.locator('#goalName').fill('Synthetic future goal');await goalForm.locator('#goalCategory').selectOption('sessions');await goalForm.locator('#goalMatch').fill('University study');await goalForm.locator('#goalUnit').selectOption('hours');await goalForm.locator('#goalTarget').fill('2');await goalForm.locator('#goalPeriod').selectOption('custom');await goalForm.locator('#goalCustomDays').fill('3');await goalForm.locator('#goalCustomAnchor').fill('2026-11-29');await goalForm.getByRole('button',{name:'Add milestone'}).click();await goalForm.locator('[data-goal-draft-name]').fill('First hour');await goalForm.locator('[data-goal-draft-threshold]').fill('1');await goalForm.locator('#goalSubmitButton').click();await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace().goals.some(g=>g.name==='Synthetic future goal'));const futureWorkspace=await page.evaluate(()=>window.lifeosReadOnlyWorkspace()),futureGoal=futureWorkspace.goals.find(g=>g.name==='Synthetic future goal');assert.equal(await page.evaluate(id=>{const w=window.lifeosReadOnlyWorkspace(),e=window.LifeOSGoalEvidenceV175;return e.assessGoal(e.rows(w).find(r=>r.g.id===id)).code},futureGoal.id),'not_started');assert.deepEqual(futureWorkspace.sessions,beforeGoalMilestones.sessions);
    let futureRemote;const futureDeadline=Date.now()+15000;while(Date.now()<futureDeadline){const remote=await(await context.request.get(origin+'/api/state',{headers})).json();futureRemote=remote.data?.goals?.find(g=>g.id===futureGoal.id);if(futureRemote)break;await new Promise(resolve=>setTimeout(resolve,200))}assert.deepEqual(futureRemote,futureGoal,'The future goal and threshold reach the disposable server together');await page.waitForFunction(()=>{const state=window.lifeosCloudStatusV47?.();return state?.connected&&!state.uploading&&!state.dirty&&state.queuedOperations===0},null,{timeout:20000});await page.locator('#gv161-app [data-gv163-close]').click();
    // Delete only the disposable future goal from its own editor and verify sync.
    await page.locator('#gv161-app nav [data-v161-tab="overview"]').click();
    const futureCard=page.locator('#gv161-overview .gv161-card').filter({has:page.getByRole('heading',{name:'Synthetic future goal',exact:true})});await futureCard.locator('[data-v161-detail]').click();await futureCard.getByRole('button',{name:'Edit goal and counting rule'}).click();
    await goalForm.getByRole('button',{name:'Delete goal',exact:true}).click();await page.getByRole('dialog',{name:'Delete goal?'}).getByRole('button',{name:'Delete goal',exact:true}).click();await page.waitForFunction(id=>!window.lifeosReadOnlyWorkspace().goals.some(g=>g.id===id),futureGoal.id);const afterDirectDelete=await page.evaluate(()=>window.lifeosReadOnlyWorkspace());assert.deepEqual(afterDirectDelete.sessions,futureWorkspace.sessions);assert(afterDirectDelete.goals.some(g=>g.id===syncedGoal.id),'Deleting one goal preserves other goal history');
    let remoteAfterDelete;const deleteDeadline=Date.now()+15000;while(Date.now()<deleteDeadline){const remote=await(await context.request.get(origin+'/api/state',{headers})).json();remoteAfterDelete=remote.data;if(Array.isArray(remoteAfterDelete?.goals)&&!remoteAfterDelete.goals.some(g=>g.id===futureGoal.id))break;await new Promise(resolve=>setTimeout(resolve,200))}assert(Array.isArray(remoteAfterDelete?.goals)&&!remoteAfterDelete.goals.some(g=>g.id===futureGoal.id),'Direct deletion reaches the disposable server');assert.deepEqual(remoteAfterDelete.sessions,futureWorkspace.sessions);await page.waitForFunction(()=>{const state=window.lifeosCloudStatusV47?.();return state?.connected&&!state.uploading&&!state.dirty&&state.queuedOperations===0},null,{timeout:20000});
    const deleteReload=await context.newPage();deleteReload.on('pageerror',error=>errors.push(error.message));try{await deleteReload.clock.install({time:fixed});await deleteReload.clock.setFixedTime(fixed);await deleteReload.goto(origin+'/');await deleteReload.waitForFunction(id=>window.lifeosReadOnlyWorkspace?.().goals?.some(g=>g.id===id),syncedGoal.id);await deleteReload.reload();await deleteReload.waitForFunction(id=>window.lifeosReadOnlyWorkspace?.().goals?.some(g=>g.id===id),syncedGoal.id);const restored=await deleteReload.evaluate(()=>window.lifeosReadOnlyWorkspace());assert(!restored.goals.some(g=>g.id===futureGoal.id));assert.deepEqual(restored.sessions,futureWorkspace.sessions)}finally{await deleteReload.close()}
    // Resolve only the explicitly reviewed synthetic task, then verify the
    // guarded write and its original values reach the disposable server.
    const beforeTaskReview = await page.evaluate(() => window.lifeosReadOnlyWorkspace());
    await nav('schedule'); await page.waitForSelector('#lifeosPlanOverview[data-ready="true"]');
    await page.locator('#v136Workspace [data-v136-tab="tasks"]:visible').first().click();
    await page.locator('#paTasks [data-pa-task-edit="fixture-task-unknown"]').first().click();
    await page.locator('#paTaskSheet [data-task-status="open"]').click();
    await page.getByRole('dialog', { name: 'Resolve task completion?' }).getByRole('button', { name: 'Confirm open' }).click();
    await page.locator('#paTaskSheet').waitFor({ state: 'detached' });
    const afterTaskReview = await page.evaluate(() => window.lifeosReadOnlyWorkspace());
    const reviewedTask = afterTaskReview.todos.find(t => t.id === 'fixture-task-unknown');
    assert.equal(reviewedTask.done, false); assert.equal(reviewedTask.completedAt, null);
    assert.equal(reviewedTask.completionStatusReviewV1[0].previousDone, 'unknown');
    assert.equal(reviewedTask.completionStatusReviewV1[0].previousCompletedAt, 'unknown');
    assert.deepEqual(afterTaskReview.todos.filter(t => t.id !== reviewedTask.id), beforeTaskReview.todos.filter(t => t.id !== reviewedTask.id));
    assert.deepEqual(afterTaskReview.sessions, beforeTaskReview.sessions);
    let reviewRemote; const reviewDeadline = Date.now() + 15000;
    while (Date.now() < reviewDeadline) {
      reviewRemote = await (await context.request.get(origin + '/api/state', { headers })).json();
      if (reviewRemote.data?.todos?.find(t => t.id === reviewedTask.id)?.completionStatusReviewV1?.length === 1) break;
      await new Promise(resolve => setTimeout(resolve, 200));
    }
    assert.deepEqual(reviewRemote.data?.todos?.find(t => t.id === reviewedTask.id), reviewedTask, 'Reviewed status and its prior values reach the isolated server');
    await page.waitForFunction(()=>{const state=window.lifeosCloudStatusV47?.();return state?.connected&&!state.uploading&&!state.dirty&&state.queuedOperations===0},null,{timeout:20000});
    // A finite task series must synchronize once without changing unrelated
    // synthetic tasks, activity history or planned commitments.
    const beforeTaskSeries=await page.evaluate(()=>window.lifeosReadOnlyWorkspace());
    await page.locator('[data-v136-action="new"]:visible').first().click();const taskSeriesSheet=page.locator('#paTaskSheet');
    await taskSeriesSheet.locator('[name="name"]').fill('Synthetic daily task');await taskSeriesSheet.locator('[name="timingType"]').selectOption('day');await taskSeriesSheet.locator('[name="due"]').fill('2026-11-27');await taskSeriesSheet.locator('[name="repeatFrequency"]').selectOption('daily');await taskSeriesSheet.locator('[name="repeatUntil"]').fill('2026-11-29');await taskSeriesSheet.locator('[data-task-series-preview]').click();await taskSeriesSheet.locator('form [type="submit"]').click();await page.getByRole('dialog',{name:'Add repeated tasks?'}).getByRole('button',{name:'Add tasks',exact:true}).click();await taskSeriesSheet.waitFor({state:'detached'});
    const afterTaskSeries=await page.evaluate(()=>window.lifeosReadOnlyWorkspace()),newTaskSeries=afterTaskSeries.todos.filter(t=>t.name==='Synthetic daily task');assert.equal(newTaskSeries.length,3);assert.deepEqual(newTaskSeries.map(t=>t.due),['2026-11-27','2026-11-28','2026-11-29']);assert.deepEqual(afterTaskSeries.todos.filter(t=>t.name!=='Synthetic daily task'),beforeTaskSeries.todos);assert.deepEqual(afterTaskSeries.sessions,beforeTaskSeries.sessions);assert.deepEqual(afterTaskSeries.schedule,beforeTaskSeries.schedule);
    let taskSeriesRemote;const taskSeriesDeadline=Date.now()+15000;while(Date.now()<taskSeriesDeadline){taskSeriesRemote=await(await context.request.get(origin+'/api/state',{headers})).json();if(taskSeriesRemote.data?.todos?.filter(t=>t.name==='Synthetic daily task').length===3)break;await new Promise(resolve=>setTimeout(resolve,200))}assert.deepEqual(taskSeriesRemote.data?.todos?.filter(t=>t.name==='Synthetic daily task'),newTaskSeries,'All independently identified repeated tasks reach the disposable server exactly once');
    await page.waitForFunction(()=>{const state=window.lifeosCloudStatusV47?.();return state?.connected&&!state.uploading&&!state.dirty&&state.queuedOperations===0},null,{timeout:20000});
    const beforePlanEdit=await page.evaluate(()=>window.lifeosReadOnlyWorkspace());
    await page.locator('#v136Workspace [data-v136-tab="calendar"]:visible').first().click();await page.waitForSelector('#v137ActivityModal',{state:'attached'});
    const calendarItems=page.locator('#paCalendar .pa-list');await calendarItems.locator('summary').click();await calendarItems.locator('[data-v137-id="fixture-family"]').click();
    const planModal=page.locator('#v137ActivityModal');await planModal.locator('[data-v137-action="edit"]').click();await planModal.locator('#v137PlanEdit [name="start"]').fill('2026-11-28T19:00');await planModal.locator('#v137PlanEdit [name="end"]').fill('2026-11-28T20:00');await planModal.locator('#v137PlanEdit [name="notes"]').fill('Synthetic reviewed plan');await planModal.locator('[data-v137-action="edit-review"]').click();await page.getByRole('dialog',{name:'Save plan changes?'}).getByRole('button',{name:'Save plan changes',exact:true}).click();await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace().schedule.find(p=>p.id==='fixture-family')?.planEditAuditV1?.length===1);const afterPlanEdit=await page.evaluate(()=>window.lifeosReadOnlyWorkspace()),reviewedPlan=afterPlanEdit.schedule.find(p=>p.id==='fixture-family');
    assert.equal(reviewedPlan.startAt,Date.parse('2026-11-28T19:00:00+01:00'));assert.equal(reviewedPlan.notes,'Synthetic reviewed plan');assert.deepEqual(reviewedPlan.planEditAuditV1[0].originalPlan,beforePlanEdit.schedule.find(p=>p.id==='fixture-family'));assert.deepEqual(afterPlanEdit.sessions,beforePlanEdit.sessions);assert.deepEqual(afterPlanEdit.schedule.filter(p=>p.id!=='fixture-family'),beforePlanEdit.schedule.filter(p=>p.id!=='fixture-family'));
    let planRemote;const planDeadline=Date.now()+15000;while(Date.now()<planDeadline){planRemote=await(await context.request.get(origin+'/api/state',{headers})).json();if(planRemote.data?.schedule?.find(p=>p.id==='fixture-family')?.planEditAuditV1?.length===1)break;await new Promise(resolve=>setTimeout(resolve,200))}assert.deepEqual(planRemote.data?.schedule?.find(p=>p.id==='fixture-family'),reviewedPlan,'The reviewed edit and its previous values reach the disposable server');await planModal.locator('[data-v137-close]').last().click();
    await page.waitForFunction(()=>{const state=window.lifeosCloudStatusV47?.();return state?.connected&&!state.uploading&&!state.dirty&&state.queuedOperations===0},null,{timeout:20000});
    const beforeSeriesEdit=await page.evaluate(()=>window.lifeosReadOnlyWorkspace());await page.evaluate(()=>window.LifeOSPlanConcept.selectDate(Date.parse('2026-12-01T12:00:00+01:00')));await page.locator('#paCalendar .pa-list summary').click();await page.locator('#paCalendar .pa-list [data-v137-id="fixture-series-a"]').click();await planModal.locator('[data-v137-action="series-edit"]').click();await planModal.locator('#v137SeriesEdit [name="name"]').fill('Reviewed synthetic weekly series');await planModal.locator('[data-v137-action="series-preview"]').click();await planModal.locator('[data-v137-action="series-review"]').click();await page.getByRole('dialog',{name:'Save future series changes?'}).getByRole('button',{name:'Save series changes',exact:true}).click();await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace().schedule.filter(p=>p.seriesId==='fixture-series'&&p.planEditAuditV1?.at(-1)?.action==='series-edit').length===2);const afterSeriesEdit=await page.evaluate(()=>window.lifeosReadOnlyWorkspace()),reviewedSeries=afterSeriesEdit.schedule.filter(p=>p.seriesId==='fixture-series');assert.deepEqual(afterSeriesEdit.sessions,beforeSeriesEdit.sessions);assert.deepEqual(afterSeriesEdit.schedule.filter(p=>p.seriesId!=='fixture-series'),beforeSeriesEdit.schedule.filter(p=>p.seriesId!=='fixture-series'));for(const p of reviewedSeries){assert.equal(p.name,'Reviewed synthetic weekly series');assert.deepEqual(p.planEditAuditV1[0].originalPlan,beforeSeriesEdit.schedule.find(x=>x.id===p.id))}
    let seriesRemote;const seriesDeadline=Date.now()+15000;while(Date.now()<seriesDeadline){seriesRemote=await(await context.request.get(origin+'/api/state',{headers})).json();if(seriesRemote.data?.schedule?.filter(p=>p.seriesId==='fixture-series'&&p.planEditAuditV1?.at(-1)?.action==='series-edit').length===2)break;await new Promise(resolve=>setTimeout(resolve,200))}assert.deepEqual(seriesRemote.data?.schedule?.filter(p=>p.seriesId==='fixture-series'),reviewedSeries,'Both reviewed future plans and their prior values reach the disposable server');await planModal.locator('[data-v137-close]').last().click();await page.evaluate(()=>window.LifeOSPlanConcept.selectDate(Date.parse('2026-11-26T12:00:00+01:00')));await page.locator('#paCalendar [data-pa-range="week"]').click();
    // Private notes use the separate device store, not the synced activity
    // workspace. Verify the actual authenticated server remains unchanged.
    const beforeNoteWorkspace = await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace()));
    const beforeNoteRemote = await (await context.request.get(origin + '/api/state', { headers })).json();
    await nav('dashboard');
    await page.locator('#apTab0').click();
    await page.locator('[data-ap-quick-open="glance"]').click();
    await page.locator('#apPage0 [data-ap-live-quick="note"]').click();
    await page.waitForFunction(() => document.body.dataset.lifeosView === 'life' && document.body.dataset.loLifeSection === 'routines');
    await page.locator('#l170-note').fill('Synthetic device-only note');
    await page.locator('#l170-note-add').click();
    await page.locator('#l170-note-msg').getByText(/saved on this device/).waitFor();
    assert.equal(await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace())), beforeNoteWorkspace, 'A private note does not modify activity records');
    const afterNoteRemote = await (await context.request.get(origin + '/api/state', { headers })).json();
    assert.deepEqual(afterNoteRemote, beforeNoteRemote, 'A device-only note does not modify or sync to the server');
    await nav('dashboard');
    await page.locator('#apQuickHeading').waitFor({ state: 'visible' });
    await page.locator('[data-ap-quick-back]').click();
    await page.locator('#apTab0').waitFor({ state: 'visible' });
    async function capture(name) {
      if (!captureDir) return;
      fs.mkdirSync(captureDir, { recursive: true });
      // Subsection handlers may start a smooth scroll after a tab click.
      if (name.startsWith('my-life-')) await page.waitForTimeout(500);
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
      await page.waitForTimeout(120);
      await page.screenshot({ path: path.join(captureDir, name + '.png') });
    }
    async function sections(theme) {
      await nav('dashboard');
      await page.waitForFunction(value => document.getElementById('todayAPlus').classList.contains('ap-light') === (value === 'light'), theme);
      for (const [index, name] of ['overview', 'timeline', 'agenda', 'review'].entries()) {
        await page.locator('#apTab' + index).click();
        await capture('today-' + name + '-' + theme);
      }
      await nav('tracking');
      for (const name of ['live', 'history', 'review']) {
        await page.locator('[data-ca-tab="' + name + '"]').click();
        await capture('track-' + name + '-' + theme);
      }
      await nav('schedule');
      await page.waitForSelector('#lifeosPlanOverview[data-ready="true"]', { state: 'attached' });
      for (const name of ['overview', 'calendar', 'tasks', 'compare', 'improve']) {
        await page.locator('#v136Workspace [data-v136-tab="' + name + '"]:visible').first().click();
        await capture('plan-' + name + '-' + theme);
      }
      await nav('goals');
      for (const name of ['overview', 'improve', 'history']) {
        await page.locator('#gv161-app [role="tab"][data-v161-tab="' + name + '"]').click();
        await capture('goals-' + name + '-' + theme);
      }
      await nav('analytics');
      await capture('insights-overview-' + theme);
      await nav('life');
      await capture('my-life-hub-' + theme);
      await page.locator('#mlv1-hub [data-ml-open="overview"]').click();
      await capture('my-life-overview-v1-' + theme);
      await page.locator('#mlv1-overview [data-ml-detail]').click();
      for (const name of ['overview', 'routines', 'fitness', 'nutrition', 'friends']) {
        await page.locator('#loLifeSectionTabs [data-lo-life-section="' + name + '"]').click();
        try { await page.waitForFunction(value => document.body.dataset.loLifeSection === value, name); }
        catch (error) {
          const state = await page.evaluate(() => ({ view: document.body.dataset.lifeosView, section: document.body.dataset.loLifeSection, trace: window.__lifeNavigationTrace,
            tabs: [...document.querySelectorAll('#loLifeSectionTabs [data-lo-life-section]')].map(tab => ({ name: tab.dataset.loLifeSection,
              pressed: tab.getAttribute('aria-pressed'), selected: tab.getAttribute('aria-selected'), hidden: tab.hidden })) }));
          console.error('My Life navigation did not settle:', JSON.stringify({ theme, requested: name, state, pageErrors: errors }));
          throw error;
        }
        if (name !== 'overview') {
          const visible = await page.locator('#lo182-life-hub').isVisible();
          if (visible) console.error('My Life overview unexpectedly visible:', JSON.stringify(await page.evaluate(({ theme, requested }) => {
            const hub = document.getElementById('lo182-life-hub');
            return { theme, requested, view: document.body.dataset.lifeosView, section: document.body.dataset.loLifeSection,
              display: hub && getComputedStyle(hub).display, hidden: hub?.hidden,
              tabs: [...document.querySelectorAll('#loLifeSectionTabs [data-lo-life-section]')].map(tab => ({ name: tab.dataset.loLifeSection, pressed: tab.getAttribute('aria-pressed'), selected: tab.getAttribute('aria-selected') })), trace: window.__lifeNavigationTrace };
          }, { theme, requested: name })));
          assert(!visible, 'The My Life overview must be hidden outside its subsection');
        }
        if (name === 'friends') await page.locator('#lo197-challenges').waitFor({ state: 'visible' });
        if (name === 'routines') {
          await page.locator('#lo170-notes').waitFor({ state: 'attached' });
          await page.waitForFunction(() => document.getElementById('personalLogList')?.textContent.includes('Quran'));
        }
        await capture('my-life-' + name + '-' + theme);
      }
    }

    await sections('dark');
    await page.locator('#mlv1-subbar .mlv1-menu summary').click();
    await page.locator('#mlv1-subbar [data-ml-action="theme"]').click();
    assert.equal(await page.locator('html').getAttribute('data-lifeos-theme'), 'light');
    await sections('light');

    // Exercise the actual summary module served by the temporary server.
    const beforeSummary = await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace()));
    await nav('dashboard');
    await page.locator('#apTab3').click();
    await page.locator('[data-ap-review-shift="-1"]').click();
    await page.locator('[data-ap-summary-open]').click();
    assert((await page.locator('#apPage3').innerText()).includes('days with recordings'), 'The served module compares the selected day against recorded history');
    assert(await page.locator('.ap-v1-daily-row').count() > 0, 'The real-server summary includes calculated comparison rows');
    await page.locator('[data-ap-summary-back]').click();
    await page.locator('[data-ap-review-shift="1"]').click();
    assert.equal(await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace())), beforeSummary, 'Viewing the real-server summary leaves records unchanged');

    // Exercise the actual timeline detail and partial-gap workflow using the
    // data that was restored from the temporary server.
    await nav('dashboard');
    await page.locator('#apTab1').click();
    await page.locator('[data-ap-live-period="1"]').click();
    await page.locator('svg [data-ap-detail="record"][data-ap-key="fixture-study"]').first().click();
    const details = await page.locator('#caDialogBody').innerText();
    assert(details.includes('University study') && details.includes('University'));
    await page.locator('#caDialogBody [data-ca-today-tab="overlap"]').click();
    assert((await page.locator('#caDialogBody').innerText()).includes('Work project'), 'The overlapping record remains accessible');
    await page.locator('#loCADialog [data-ca-close]').last().click();
    await page.locator('[data-ap-live-period="2"]').click();
    const beforeGap = await page.evaluate(() => window.lifeosTodayAPlusSnapshot());
    const a = Date.parse('2026-11-26T14:00:00+01:00'), b = a + 30 * 60000;
    const gap = beforeGap.gaps.find(item => item.a <= a && item.b >= b);
    assert(gap, 'Fixture must have an unlogged interval for partial recording');
    await page.locator('svg [data-ap-detail="gap"][data-ap-key="' + gap.a + ':' + gap.b + '"]').click();
    await page.locator('#loCADialog [data-ca-gap]').click();
    if (await page.locator('#caGapAdvanced').count()) await page.locator('#caGapAdvanced summary').click();
    await page.locator('#caPastName').fill('Synthetic reading break');
    await page.locator('#caPastStart').fill('2026-11-26T14:00');
    await page.locator('#caPastEnd').fill('2026-11-26T14:30');
    await page.locator('#caPastCategory').selectOption({ label: 'Study' });
    await page.locator('[data-ca-save-past]').click();
    await page.getByText('Activity saved', { exact: true }).waitFor({ state: 'visible' });
    await page.locator('#loCADialog [data-ca-close]').last().click();
    const afterGap = await page.evaluate(() => window.lifeosTodayAPlusSnapshot());
    assert.equal(afterGap.metrics.unique - beforeGap.metrics.unique, 30 * 60000);
    assert.equal(beforeGap.metrics.unlogged - afterGap.metrics.unlogged, 30 * 60000);
    assert.equal(afterGap.metrics.unique + afterGap.metrics.unlogged + afterGap.metrics.remaining, afterGap.metrics.dayLength);
    assert.equal(afterGap.recorded.find(x => x.name === 'Synthetic reading break').category, 'Study');
    await nav('tracking');
    await page.locator('[data-ca-tab="history"]').click();
    await page.locator('[data-ca-period="today"]').click();
    assert.equal(await page.locator('[data-ca-history-plan-overlap]').innerText(),'80%','History computes recorded overlap with elapsed saved plans from the isolated server');
    assert.match(await page.locator('[data-ca-history-plan-note]').innerText(),/does not prove completion.*unrecorded time remains unknown/i);
    const todayDetails = page.locator('#caHistory details.ca-day[data-ca-day="2026-11-26"]');
    if (!(await todayDetails.evaluate(element => element.open))) await todayDetails.locator('summary').click();
    assert(await todayDetails.getByRole('button', { name: /Synthetic reading break/ }).isVisible());
    await todayDetails.getByRole('button', { name: /Synthetic reading break/ }).click();
    assert((await page.locator('#caDialogBody').innerText()).includes('Study'));
    const beforeTags=await page.evaluate(()=>window.lifeosReadOnlyWorkspace());
    await page.locator('#loCADialog .ca-history-tags > summary').click();
    await page.locator('#caHistoryTags').fill('Synthetic focus');
    await page.locator('#loCADialog [data-ca-history-tags-save]').click();
    assert.match(await page.locator('#caHistoryTagsMessage').innerText(),/saved/i);
    const afterTags=await page.evaluate(()=>window.lifeosReadOnlyWorkspace());
    const tagged=afterTags.sessions.find(s=>s.name==='Synthetic reading break');
    assert.equal(tagged.activityDetailsV252.historyTagsV1,'Synthetic focus');
    assert.deepEqual(afterTags.sessions.filter(s=>s.id!==tagged.id),beforeTags.sessions.filter(s=>s.id!==tagged.id),'Saving a tag cannot change other activities');
    assert.deepEqual(afterTags.schedule,beforeTags.schedule);
    await page.locator('#loCADialog [data-ca-close]').last().click();
    const beforeManualPreview=await page.evaluate(()=>window.lifeosReadOnlyWorkspace());
    await page.locator('#caHistory [data-ca-sheet="past"]').click();
    await page.locator('#caPastStart').fill('2026-11-25T23:30');await page.locator('#caPastEnd').fill('2026-11-26T00:45');
    assert.match(await page.locator('[data-ca-manual-duration]').innerText(),/1h 15m/,'The served manual form shows its actual overnight duration');
    await page.locator('#loCADialog [data-ca-close]').last().click();
    assert.deepEqual(await page.evaluate(()=>window.lifeosReadOnlyWorkspace()),beforeManualPreview,'Previewing a duration cannot change any saved records');

    // A reviewed Multiple list uses one local checkpoint and reaches the
    // disposable authenticated server as two distinct, auditable sessions.
    await page.locator('#caHistory [data-ca-sheet="past"]').click();await page.locator('#loCADialog [data-ca-manual-mode="multiple"]').click();
    for(const [name,start,end,category] of [['Synthetic batch one','2026-01-03T10:00','2026-01-03T10:30','Sleep'],['Synthetic batch two','2026-01-04T11:00','2026-01-04T11:45','University']]){
      await page.locator('#caPastName').fill(name);await page.locator('#caPastStart').fill(start);await page.locator('#caPastEnd').fill(end);await page.locator('#caPastCategory').selectOption({label:category});await page.locator('[data-ca-manual-add]').click();
    }
    assert.deepEqual(await page.evaluate(()=>window.lifeosReadOnlyWorkspace()),beforeManualPreview,'Adding draft rows must not write records');
    await page.locator('[data-ca-manual-review]').click();const batchConsent=page.getByRole('dialog',{name:'Save past activities?'});await batchConsent.waitFor({state:'visible'});await batchConsent.getByRole('button',{name:'Save activities'}).click();await page.locator('#loCADialog').getByText('2 activities saved',{exact:true}).waitFor({state:'visible'});
    const afterBatch=await page.evaluate(()=>window.lifeosReadOnlyWorkspace());for(const original of beforeManualPreview.sessions)assert.deepEqual(afterBatch.sessions.find(x=>x.id===original.id),original,'Batch saving preserves every original session');
    assert.equal(afterBatch.sessions.filter(x=>/^Synthetic batch (one|two)$/.test(x.name)).length,2);await page.locator('#loCADialog [data-ca-close]').last().click();

    // Move the synthetic single-interval record through the real Today sheet.
    // This uses the temporary server and keeps all other records unchanged.
    await nav('dashboard');await page.locator('#apTab1').click();await page.locator('[data-ap-live-period="2"]').click();
    const beforeMove=await page.evaluate(()=>window.lifeosReadOnlyWorkspace()),moveRecord=beforeMove.sessions.find(s=>s.name==='Synthetic reading break');
    await page.locator('svg [data-ap-detail="record"][data-ap-key="'+moveRecord.id+'"]').click();await page.locator('[data-ca-today-move]').click();await page.locator('#caMoveStart').fill('2026-11-26T14:30');await page.locator('[data-ca-move-save]').click();
    const moveConsent=page.getByRole('dialog',{name:'Move this activity?'});await moveConsent.waitFor({state:'visible'});await moveConsent.getByRole('button',{name:'Move activity'}).click();await page.getByRole('heading',{name:'Activity moved'}).waitFor({state:'visible'});await page.locator('#loCADialog [data-ca-close]').last().click();
    const afterMove=await page.evaluate(()=>window.lifeosReadOnlyWorkspace()),moved=afterMove.sessions.find(s=>s.id===moveRecord.id),movedStart=Date.parse('2026-11-26T14:30:00+01:00');assert.equal(moved.startAt,movedStart);assert.equal(moved.endAt,movedStart+30*60000);assert.deepEqual(afterMove.sessions.filter(s=>s.id!==moveRecord.id),beforeMove.sessions.filter(s=>s.id!==moveRecord.id));assert.deepEqual(afterMove.schedule,beforeMove.schedule);assert(afterMove.events.some(e=>e.sessionId===moveRecord.id&&e.type==='TIME_CORRECTED'&&e.before.startAt===moveRecord.startAt));

    // The dedicated Missing Time view uses the same guarded save and sync
    // path, with an independent synthetic gap and no changes to other rows.
    await page.locator('#apTab3').click();await page.getByRole('button',{name:'View all unlogged intervals'}).click();await page.locator('#apMissingTimeHeading').waitFor({state:'visible'});
    const beforeMissing=await page.evaluate(()=>window.lifeosTodayAPlusSnapshot()),missingStart=Date.parse('2026-11-26T14:00:00+01:00'),missingEnd=missingStart+15*60000,missingGap=beforeMissing.gaps.find(g=>g.a<=missingStart&&g.b>=missingEnd);assert(missingGap,'The moved synthetic record leaves a gap for the Missing Time test');
    await page.locator('[data-ap-missing-gap][data-ap-live-id="'+missingGap.a+':'+missingGap.b+'"]').click();await page.locator('#caPastName').fill('Synthetic missing time entry');await page.locator('#caGapStartTime').fill('14:00');await page.locator('#caGapEndTime').fill('14:15');await page.locator('[data-ca-save-past]').click();await page.getByText('Activity saved',{exact:true}).waitFor({state:'visible'});await page.locator('#loCADialog [data-ca-close]').last().click();
    const afterMissing=await page.evaluate(()=>window.lifeosTodayAPlusSnapshot());assert.equal(afterMissing.metrics.unique-beforeMissing.metrics.unique,15*60000);assert.equal(beforeMissing.metrics.unlogged-afterMissing.metrics.unlogged,15*60000);assert.equal(afterMissing.recorded.filter(x=>x.name==='Synthetic missing time entry').length,1);await page.locator('[data-ap-missing-back]').click();await page.waitForFunction(()=>document.activeElement?.matches('[data-ap-missing-open]'));

    // Day Intelligence uses the same guarded entry through the real temporary
    // server, not a second persistence mechanism.
    await page.locator('#apTab0').click();await page.getByRole('button',{name:'Key takeaways',exact:true}).click();await page.locator('#apIntelligenceHeading').waitFor({state:'visible'});
    const beforeIntelligence=await page.evaluate(()=>window.lifeosTodayAPlusSnapshot()),intelligenceGap=beforeIntelligence.gaps.reduce((best,g)=>!best||g.b-g.a>best.b-best.a?g:best,null),intelligenceStart=Math.ceil(intelligenceGap.a/60000)*60000,intelligenceEnd=intelligenceStart+5*60000;assert(intelligenceEnd<=intelligenceGap.b,'A synthetic gap is available for the intelligence save');
    const localTime=await page.evaluate(([a,b])=>[a,b].map(value=>new Date(value).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'})),[intelligenceStart,intelligenceEnd]);
    await page.getByRole('button',{name:/Review unlogged time/}).click();await page.locator('#caPastName').fill('Synthetic intelligence entry');await page.locator('#caGapStartTime').fill(localTime[0]);await page.locator('#caGapEndTime').fill(localTime[1]);await page.locator('[data-ca-save-past]').click();await page.getByText('Activity saved',{exact:true}).waitFor({state:'visible'});await page.locator('#loCADialog [data-ca-close]').last().click();
    const afterIntelligence=await page.evaluate(()=>window.lifeosTodayAPlusSnapshot());assert.equal(afterIntelligence.metrics.unique-beforeIntelligence.metrics.unique,5*60000);assert.equal(beforeIntelligence.metrics.unlogged-afterIntelligence.metrics.unlogged,5*60000);assert.equal(afterIntelligence.recorded.filter(x=>x.name==='Synthetic intelligence entry').length,1);await page.locator('[data-ap-intelligence-back]').click();

    // A weekly preference is saved and synced without creating a plan or timer.
    await nav('dashboard');await page.locator('#apTab2').click();const beforePreference=await page.evaluate(()=>window.lifeosReadOnlyWorkspace());
    await page.getByRole('button',{name:'Manage routines'}).click();await page.locator('#caRoutineName').fill('Synthetic weekly reading');await page.locator('#caRoutineTime').fill('20:15');await page.locator('#caRoutineMinutes').fill('20');
    await page.evaluate(()=>{window.__authSecondary=window.LifeOSDurableV268.scheduleCheckpoint;window.LifeOSDurableV268.scheduleCheckpoint=()=>{throw Error('Synthetic secondary failure during server sync')}});
    try{await page.locator('#caRoutineForm button[type="submit"]').click();await page.waitForFunction(()=>document.getElementById('caRoutineStatus')?.textContent.includes('Weekly preference saved'))}finally{await page.evaluate(()=>{window.LifeOSDurableV268.scheduleCheckpoint=window.__authSecondary;delete window.__authSecondary})}
    await page.locator('#loCADialog .ca-x').click();const secondaryWarning=page.locator('#lifeosSecondaryRecoveryWarning');await secondaryWarning.waitFor({state:'visible'});await secondaryWarning.getByRole('button',{name:'Dismiss'}).click();
    const afterPreference=await page.evaluate(()=>window.lifeosReadOnlyWorkspace());assert.equal(afterPreference.idealRoutines.filter(x=>x.name==='Synthetic weekly reading').length,1);assert.deepEqual(afterPreference.sessions,beforePreference.sessions);assert.deepEqual(afterPreference.schedule,beforePreference.schedule);

    // Explicitly approve one occurrence in Today; it is a plan, not a timer.
    await page.getByRole('button',{name:'Manage routines'}).click();await page.locator('#caRoutineSuggestions .schedule-entry').filter({hasText:'Synthetic weekly reading'}).getByRole('button',{name:/^Review /}).click();
    const routineApproval=page.getByRole('dialog',{name:'Add routine to plan?'});await routineApproval.waitFor({state:'visible'});await routineApproval.getByRole('button',{name:'Add to plan'}).click();
    await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace().schedule.some(p=>p.name==='Synthetic weekly reading'&&p.idealProposalId));const afterRoutineApproval=await page.evaluate(()=>window.lifeosReadOnlyWorkspace()),newRoutinePlan=afterRoutineApproval.schedule.find(p=>p.name==='Synthetic weekly reading'&&p.idealProposalId);assert.deepEqual(afterRoutineApproval.sessions,afterPreference.sessions);assert.equal(afterRoutineApproval.schedule.length,afterPreference.schedule.length+1);
    // Editing and removing preferences affects neither the approved occurrence
    // nor activity records; the isolated server receives both changes.
    await page.getByRole('button',{name:'Edit weekly preference Synthetic weekly reading'}).click();await page.locator('#caRoutineTime').fill('20:30');await page.locator('#caRoutineForm button[type="submit"]').click();await page.waitForFunction(()=>document.getElementById('caRoutineStatus')?.textContent.includes('updated'));
    await page.getByRole('button',{name:'Remove weekly preference University study'}).click();await page.getByRole('dialog',{name:'Remove routine preference?'}).getByRole('button',{name:'Remove preference'}).click();await page.waitForFunction(()=>!window.lifeosReadOnlyWorkspace().idealRoutines.some(r=>r.id==='fixture-ideal'));
    const afterRoutineChanges=await page.evaluate(()=>window.lifeosReadOnlyWorkspace());assert.equal(afterRoutineChanges.idealRoutines.find(r=>r.name==='Synthetic weekly reading').start,'20:30');assert.deepEqual(afterRoutineChanges.schedule,afterRoutineApproval.schedule);assert.deepEqual(afterRoutineChanges.sessions,afterRoutineApproval.sessions);await page.locator('#loCADialog .ca-x').click();

    // A checklist decision updates only the explicitly approved routine plan.
    await nav('dashboard'); await page.locator('#apTab2').click();
    const routineBefore=await page.evaluate(()=>({sessions:JSON.stringify(window.lifeosReadOnlyWorkspace().sessions),metrics:window.lifeosTodayAPlusSnapshot().metrics}));
    await page.locator('#apPage2 [data-ap-live-routine="fixture-approved-routine"]').check();
    await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace().schedule.find(p=>p.id==='fixture-approved-routine')?.status==='completed');
    assert.equal(await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace().sessions)),routineBefore.sessions);
    assert.deepEqual(await page.evaluate(()=>window.lifeosTodayAPlusSnapshot().metrics),routineBefore.metrics);

    // Explicitly confirm a previous-day plan without creating recorded time.
    await nav('dashboard');await page.locator('#apTab2').click();await page.locator('#apPage2 [data-ap-agenda-shift="-1"]').click();const beforeManual=await page.evaluate(()=>window.lifeosReadOnlyWorkspace());
    await page.locator('#apAgendaCommitments [data-ap-detail="plan"][data-ap-key="fixture-unverified"]').click();await page.locator('[data-ca-today-plan-confirm]').click();const manualConsent=page.getByRole('dialog',{name:'Confirm completion?'});await manualConsent.waitFor({state:'visible'});await manualConsent.getByRole('button',{name:'Confirm completion',exact:true}).click();await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace().schedule.find(p=>p.id==='fixture-unverified')?.status==='completed');const afterManual=await page.evaluate(()=>window.lifeosReadOnlyWorkspace());assert.deepEqual(afterManual.sessions,beforeManual.sessions,'Manual completion does not add or change tracked sessions');assert.equal(afterManual.schedule.find(p=>p.id==='fixture-unverified').planOutcomeAuditV1.at(-1).action,'commitment-confirm');await page.locator('#loCADialog [data-ca-close]').last().click();

    // Review an ended prior-day routine; the confirmation adds no tracked time.
    try{await page.waitForFunction(()=>{const state=window.lifeosCloudStatusV47?.();return state?.connected&&!state.uploading&&!state.dirty&&state.queuedOperations===0},null,{timeout:20000})}catch(error){console.error('Disposable sync did not settle:',JSON.stringify(await page.evaluate(()=>({cloud:window.lifeosCloudStatusV47?.(),status:document.getElementById('syncStatus')?.textContent}))));throw error}
    const beforePastRoutine=await page.evaluate(()=>window.lifeosReadOnlyWorkspace());await page.locator('#apPage2 [data-ap-live-routine="fixture-prior-routine"]').click();const pastRoutineConsent=page.getByRole('dialog',{name:'Confirm past routine?'});await pastRoutineConsent.waitFor({state:'visible'});await pastRoutineConsent.getByRole('button',{name:'Confirm routine',exact:true}).click();let outcome;try{const handle=await page.waitForFunction(()=>{const status=window.lifeosReadOnlyWorkspace()?.schedule?.find(p=>p.id==='fixture-prior-routine')?.status,message=document.getElementById('apRoutineMessage')?.textContent||'';return status==='completed'||/changed|needs review|not saved|unavailable|could not be verified/i.test(message)?{status,message}:false});outcome=await handle.jsonValue()}catch(error){const diagnostic=await page.evaluate(()=>({message:document.getElementById('apRoutineMessage')?.textContent,cloud:window.lifeosCloudStatusV47?.(),sync:document.getElementById('syncStatus')?.textContent,checkpointBlocked:!!window.lifeosTrackingCheckpointUnverified,planStatus:window.lifeosReadOnlyWorkspace()?.schedule?.find(p=>p.id==='fixture-prior-routine')?.status,validator:window.LifeOSPersistenceValidatorV70?.compareRecords(window.lifeosReadOnlyWorkspace(),window.lifeosReadOnlyWorkspace())}));console.error('Synthetic past-routine diagnostic:',JSON.stringify(diagnostic));throw error}assert.equal(outcome.status,'completed','Synthetic past routine: '+JSON.stringify(outcome));const afterPastRoutine=await page.evaluate(()=>window.lifeosReadOnlyWorkspace());assert.deepEqual(afterPastRoutine.sessions,beforePastRoutine.sessions);assert.deepEqual(afterPastRoutine.schedule.filter(p=>p.id!=='fixture-prior-routine'),beforePastRoutine.schedule.filter(p=>p.id!=='fixture-prior-routine'));assert.equal(afterPastRoutine.schedule.find(p=>p.id==='fixture-prior-routine').planOutcomeAuditV1.at(-1).action,'routine-confirm');

    // Create one explicitly submitted plan from a different Agenda day.
    await page.locator('#apPage2 [data-ap-agenda-date]').fill('2026-11-27');await page.locator('#apPage2 [data-ap-agenda-date]').dispatchEvent('change');
    const beforeAgendaPlan=await page.evaluate(()=>window.lifeosReadOnlyWorkspace());
    await page.locator('#apPage2').getByRole('button',{name:'View all tasks'}).click();await page.locator('#apPage2').getByRole('button',{name:'Events',exact:true}).click();await page.locator('#apPage2').getByRole('button',{name:'Add activity'}).click();
    await page.locator('#scheduleForm').waitFor({state:'visible'});assert((await page.locator('#scheduleStart').inputValue()).startsWith('2026-11-27T'));assert((await page.locator('#scheduleEnd').inputValue()).startsWith('2026-11-27T'));
    assert.deepEqual(await page.evaluate(()=>window.lifeosReadOnlyWorkspace()),beforeAgendaPlan,'Opening the prefilled plan does not create records');
    await page.locator('#scheduleName').fill('Synthetic Agenda commitment');await page.locator('#scheduleForm button[type="submit"]').click();
    await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace().schedule.some(p=>p.name==='Synthetic Agenda commitment'));
    const afterAgendaPlan=await page.evaluate(()=>window.lifeosReadOnlyWorkspace()),agendaPlan=afterAgendaPlan.schedule.find(p=>p.name==='Synthetic Agenda commitment');
    assert.equal(afterAgendaPlan.schedule.filter(p=>p.name==='Synthetic Agenda commitment').length,1);assert.deepEqual(afterAgendaPlan.sessions,beforeAgendaPlan.sessions);assert.deepEqual(afterAgendaPlan.todos,beforeAgendaPlan.todos);assert.deepEqual(afterAgendaPlan.schedule.filter(p=>p.id!==agendaPlan.id),beforeAgendaPlan.schedule);
    await page.locator('#v136PlanFormDetails > summary').click();

    // Change a synthetic task and verify all edits reached the real server.
    await nav('schedule');
    await page.locator('#v136Workspace [data-v136-tab="overview"]:visible').first().click();
    await page.locator('#lifeosPlanOverview [data-pov-todo="fixture-task"]').check();
    await page.waitForFunction(() => window.lifeosReadOnlyWorkspace().todos.find(x => x.id === 'fixture-task')?.done);
    let remote;const deadline=Date.now()+15000;while(Date.now()<deadline){remote=await (await context.request.get(origin+'/api/state',{headers})).json();if(remote.data?.todos?.find(x=>x.id==='fixture-task')?.done&&remote.data?.idealRoutines?.some(x=>x.name==='Synthetic weekly reading'&&x.start==='20:30')&&!remote.data?.idealRoutines?.some(x=>x.id==='fixture-ideal')&&remote.data?.schedule?.some(x=>x.id===newRoutinePlan.id)&&remote.data?.schedule?.some(x=>x.id===agendaPlan.id)&&remote.data?.schedule?.find(x=>x.id==='fixture-unverified')?.status==='completed'&&remote.data?.sessions?.filter(x=>/^Synthetic batch (one|two)$/.test(x.name)).length===2)break;await new Promise(resolve=>setTimeout(resolve,200))}
    if(!remote.data?.todos?.find(x=>x.id==='fixture-task')?.done||!remote.data?.idealRoutines?.some(x=>x.name==='Synthetic weekly reading'&&x.start==='20:30')||remote.data?.idealRoutines?.some(x=>x.id==='fixture-ideal')||!remote.data?.schedule?.some(x=>x.id===newRoutinePlan.id)||!remote.data?.schedule?.some(x=>x.id===agendaPlan.id)||remote.data?.schedule?.find(x=>x.id==='fixture-unverified')?.status!=='completed'||remote.data?.sessions?.filter(x=>/^Synthetic batch (one|two)$/.test(x.name)).length!==2){
      const diagnostics=await page.evaluate(()=>({cloud:window.lifeosCloudStatusV47?.(),status:document.getElementById('syncStatus')?.textContent,localTaskDone:window.lifeosReadOnlyWorkspace()?.todos?.find(x=>x.id==='fixture-task')?.done,visible:document.visibilityState,online:navigator.onLine}));
      console.error('Disposable authenticated sync did not converge within 15 seconds:',JSON.stringify({diagnostics,remoteRevision:remote.revision,syncReplies}));
    }
    assert(remote.revision > 1, 'A task change must be sent to the isolated server');
    assert.equal(remote.data.todos.find(x => x.id === 'fixture-task').done, true);
    assert.equal(remote.data.idealRoutines.filter(x=>x.name==='Synthetic weekly reading').length,1,'The preference reaches the isolated server once');
    assert.equal(remote.data.idealRoutines.find(x=>x.name==='Synthetic weekly reading').start,'20:30','The changed preference reaches the isolated server');assert(!remote.data.idealRoutines.some(x=>x.id==='fixture-ideal'),'The explicitly removed preference is absent from the isolated server');
    assert.equal(remote.data.schedule.filter(x=>x.id===newRoutinePlan.id).length,1,'The approved occurrence reaches the isolated server once');
    assert.equal(remote.data.schedule.filter(x=>x.id===agendaPlan.id).length,1,'The explicitly created Agenda plan reaches the isolated server once');
    assert.equal(remote.data.schedule.find(x=>x.id==='fixture-prior-routine')?.planOutcomeAuditV1?.at(-1)?.action,'routine-confirm','The reviewed prior-day routine reaches the isolated server');
    assert.equal(remote.data.schedule.find(x=>x.id==='fixture-approved-routine')?.status,'completed','The explicit routine confirmation reaches the isolated server');
    assert.equal(remote.data.schedule.find(x=>x.id==='fixture-approved-routine')?.planOutcomeAuditV1?.at(-1)?.action,'routine-confirm');
    assert.equal(remote.data.schedule.find(x=>x.id==='fixture-unverified')?.planOutcomeAuditV1?.at(-1)?.action,'commitment-confirm','The explicit untracked outcome reaches the isolated server');
    assert.equal(remote.data.sessions.find(x => x.name === 'Synthetic reading break')?.activityDetailsV252?.category, 'Study', 'The explicit category reaches the isolated server');
    assert.equal(remote.data.sessions.find(x => x.name === 'Synthetic reading break')?.activityDetailsV252?.historyTagsV1, 'Synthetic focus', 'The explicit tag reaches the isolated server');
    assert.equal(remote.data.sessions.filter(x=>x.name==='Synthetic missing time entry').length,1,'The Missing Time record reaches the isolated server once');
    assert.equal(remote.data.sessions.filter(x=>x.name==='Synthetic intelligence entry').length,1,'The intelligence gap record reaches the isolated server once');
    for(const [name,category] of [['Synthetic batch one','Sleep'],['Synthetic batch two','University']]){const rows=remote.data.sessions.filter(x=>x.name===name);assert.equal(rows.length,1,'Each reviewed batch activity reaches the isolated server once');assert.equal(rows[0].activityDetailsV252.category,category);assert.equal(remote.data.events.filter(e=>e.sessionId===rows[0].id&&e.type==='RETROSPECTIVE_ADD').length,1)}
    assert.equal(remote.data.sessions.find(x => x.id === moveRecord.id)?.startAt, movedStart, 'The confirmed move reaches the isolated server');
    assert(remote.data.events.some(e=>e.sessionId===moveRecord.id&&e.type==='TIME_CORRECTED'&&e.before.startAt===moveRecord.startAt),'The previous time remains in the synced audit');
    await page.reload();
    await page.waitForFunction(() => window.lifeosReadOnlyWorkspace?.().todos.find(x => x.id === 'fixture-task')?.done);
    assert.deepEqual((await page.evaluate(() => window.lifeosReadOnlyWorkspace())).todos.find(t => t.id === reviewedTask.id), reviewedTask, 'Reviewed status survives reload');
    assert.deepEqual((await page.evaluate(() => window.lifeosReadOnlyWorkspace())).todos.filter(t => t.name === 'Synthetic daily task'), newTaskSeries, 'Repeated tasks survive authenticated reload exactly once');
    assert.deepEqual((await page.evaluate(() => window.lifeosReadOnlyWorkspace())).schedule.find(p => p.id === 'fixture-family'), reviewedPlan, 'Reviewed plan edit and audit survive reload');
    assert.deepEqual((await page.evaluate(() => window.lifeosReadOnlyWorkspace())).schedule.filter(p => p.seriesId === 'fixture-series'), reviewedSeries, 'Reviewed future-series edits and audits survive reload');
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('lifeos.personal.notes.v170')).filter(note => note.text === 'Synthetic device-only note').length), 1, 'The separate note survives browser reload once');
    assert.equal(await page.evaluate(() => window.lifeosReadOnlyWorkspace().sessions.find(x => x.name === 'Synthetic reading break')?.activityDetailsV252?.category), 'Study', 'The saved category survives reload');
    assert.equal(await page.evaluate(() => window.lifeosReadOnlyWorkspace().sessions.find(x => x.name === 'Synthetic reading break')?.activityDetailsV252?.historyTagsV1), 'Synthetic focus', 'The saved tag survives reload');
    assert.equal(await page.evaluate(()=>window.lifeosReadOnlyWorkspace().sessions.filter(x=>x.name==='Synthetic missing time entry').length),1,'The Missing Time record survives reload');
    assert.equal(await page.evaluate(()=>window.lifeosReadOnlyWorkspace().sessions.filter(x=>x.name==='Synthetic intelligence entry').length),1,'The intelligence gap record survives reload');
    assert.equal(await page.evaluate(()=>window.lifeosReadOnlyWorkspace().sessions.filter(x=>/^Synthetic batch (one|two)$/.test(x.name)).length),2,'Both reviewed batch activities survive reload');
    assert.equal(await page.evaluate(id=>window.lifeosReadOnlyWorkspace().sessions.find(x=>x.id===id)?.startAt,moveRecord.id),movedStart,'The corrected time survives reload');
    assert.equal(await page.evaluate(()=>window.lifeosReadOnlyWorkspace().schedule.find(x=>x.id==='fixture-prior-routine')?.planOutcomeAuditV1?.at(-1)?.action),'routine-confirm','The reviewed prior-day routine survives reload');
    assert.equal(await page.evaluate(()=>window.lifeosReadOnlyWorkspace().schedule.find(x=>x.id==='fixture-approved-routine')?.status),'completed','The routine confirmation survives reload');
    assert.equal(await page.evaluate(()=>window.lifeosReadOnlyWorkspace().schedule.find(x=>x.id==='fixture-unverified')?.planOutcomeAuditV1?.at(-1)?.action),'commitment-confirm','The manual outcome survives reload');
    assert.equal(await page.evaluate(()=>window.lifeosReadOnlyWorkspace().idealRoutines.filter(x=>x.name==='Synthetic weekly reading').length),1,'The preference survives reload without duplication');
    assert.equal(await page.evaluate(()=>window.lifeosReadOnlyWorkspace().idealRoutines.find(x=>x.name==='Synthetic weekly reading')?.start),'20:30');assert.equal(await page.evaluate(()=>window.lifeosReadOnlyWorkspace().idealRoutines.some(x=>x.id==='fixture-ideal')),false);
    assert.equal(await page.evaluate(id=>window.lifeosReadOnlyWorkspace().schedule.filter(x=>x.id===id).length,newRoutinePlan.id),1,'The approved occurrence survives reload without duplication');
    assert.equal(await page.evaluate(id=>window.lifeosReadOnlyWorkspace().schedule.filter(x=>x.id===id).length,agendaPlan.id),1,'The Agenda plan survives reload without duplication');

    // Simulate a restarted service reporting an empty server while the device
    // retains an acknowledged, populated workspace. Never modify the real
    // temporary server for this scenario; only the page's API responses are
    // intercepted and writes are counted and rejected.
    await nav('schedule');
    await page.locator('#v136Workspace [data-v136-tab="overview"]:visible').first().click();
    await page.locator('#lifeosPlanOverview [data-pov-todo="fixture-task"]').uncheck();
    await page.waitForFunction(() => {
      const checkpoint = JSON.parse(localStorage.getItem('lifeos-v4-stage21-atomic') || 'null');
      const journal = checkpoint?.journal || checkpoint?.journalCompact;
      return checkpoint?.meta?.revision > 1 && Array.isArray(journal) && journal.length > 0;
    });
    const settings = page.locator('.pov-settings');
    if (!(await settings.evaluate(element => element.open))) await settings.locator('summary').click();
    await page.locator('[data-pov-settings]').click();
    await page.waitForFunction(() => document.body.dataset.lifeosView === 'settings');
    if (await cloud.locator('.lo-advanced-toggle').getAttribute('aria-expanded') === 'false') await cloud.locator('.lo-advanced-toggle').click();
    let attemptedWrites = 0;
    const reset = route => {
      if (route.request().method() === 'GET') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ revision: 0, data: null }) });
      attemptedWrites++;
      return route.fulfill({ status: 409, contentType: 'application/json', body: JSON.stringify({ error: 'Isolated reset simulation blocks writes' }) });
    };
    const queuedBeforeReset = await page.evaluate(() => window.lifeosReadOnlyWorkspace());
    await page.route(origin + '/api/state', reset);
    await page.locator('#syncToken').fill(token);
    await page.locator('#connectSync').click();
    await page.waitForFunction(() => document.querySelector('#syncStatus')?.textContent.includes('remote revision differs from queued changes'));
    await page.locator('#pullSync').click();
    await page.waitForFunction(() => document.querySelector('#syncStatus')?.textContent.includes('Server has no sessions'));
    await page.locator('#pushSync').click();
    await page.waitForFunction(() => document.querySelector('#syncStatus')?.textContent.includes('Pending changes already exist'));
    assert.deepEqual(await page.evaluate(() => window.lifeosReadOnlyWorkspace()), queuedBeforeReset, 'An empty server must not replace a workspace with queued changes');
    assert.equal(attemptedWrites, 0, 'A reset server must not receive queued or manual writes');

    // Reconnect to the actual disposable server and acknowledge its queue;
    // then repeat the reset with a clean, previously acknowledged workspace.
    await page.unroute(origin + '/api/state', reset);
    await page.locator('#connectSync').click();
    await page.waitForFunction(() => {
      const checkpoint = JSON.parse(localStorage.getItem('lifeos-v4-stage21-atomic') || 'null');
      const journal = checkpoint?.journal || checkpoint?.journalCompact;
      return checkpoint?.meta?.revision > 1 && !checkpoint.meta.dirty && Array.isArray(journal) && journal.length === 0;
    });
    const realBeforeReset = await (await context.request.get(origin + '/api/state', { headers })).json();
    const localBeforeReset = await page.evaluate(() => window.lifeosReadOnlyWorkspace());
    await page.route(origin + '/api/state', reset);
    await page.locator('#connectSync').click();
    await page.waitForFunction(() => document.querySelector('#syncStatus')?.textContent.includes('server empty'));
    await page.locator('#pullSync').click();
    await page.waitForFunction(() => document.querySelector('#syncStatus')?.textContent.includes('Server has no sessions'));
    await page.locator('#pushSync').click();
    await page.waitForFunction(() => document.querySelector('#syncStatus')?.textContent.includes('SYNC CONFLICT: server revision changed'));
    assert.deepEqual(await page.evaluate(() => window.lifeosReadOnlyWorkspace()), localBeforeReset, 'Loading an empty server must preserve an acknowledged device workspace');
    assert.equal(attemptedWrites, 0, 'A reset server must not receive a stale manual upload');
    await page.reload();
    await page.waitForFunction(() => window.lifeosReadOnlyWorkspace?.().sessions.some(x => x.name === 'Synthetic reading break'));
    assert.deepEqual(await page.evaluate(() => window.lifeosReadOnlyWorkspace()), localBeforeReset, 'The preserved workspace must survive reload');
    const realServer = await (await context.request.get(origin + '/api/state', { headers })).json();
    assert.equal(realServer.revision, realBeforeReset.revision, 'The simulated reset must not modify the real temporary server');
    assert.deepEqual(errors, [], 'No uncaught browser errors');
    await context.close();
    console.log('PASS: disposable login, device-only notes, Missing Time and Day Intelligence gap saves, authenticated SQLite sync, navigation, themes, reload and empty-server safety');
  } finally {
    if (browser) await browser.close();
    server.kill('SIGTERM');
    await new Promise(resolve => server.exitCode !== null ? resolve() : server.once('exit', resolve));
    fs.rmSync(dir, { recursive: true, force: true });
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
