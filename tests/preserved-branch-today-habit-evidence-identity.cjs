'use strict';
// All traffic and records are intercepted and synthetic.
const { chromium } = require('playwright');
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const root = process.cwd(), origin = 'https://lifeos-today-aplus-preview.onrender.com';
const serve = route => { const req = route.request(), url = new URL(req.url()), file = path.resolve(root, '.' + (url.pathname === '/' ? '/index.html' : url.pathname)); return url.origin === origin && req.method() === 'GET' && file.startsWith(root + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile() ? route.fulfill({ path: file }) : route.fulfill({ status: 404, body: 'isolated habit fixture' }); };
(async () => {
  const browser = await chromium.launch({ headless: true });
  async function setup(logs, theme = 'dark', workouts = [], sessions = []) {
    const context = await browser.newContext({ viewport: { width: 393, height: 780 }, isMobile: true, hasTouch: true, timezoneId: 'Europe/Stockholm' });
    const page = await context.newPage(), errors = []; page.on('pageerror', e => errors.push(e.message)); await page.route('**/*', serve);
    const fixed = new Date('2026-11-26T16:00:00+01:00'); await page.clock.install({ time: fixed }); await page.clock.setFixedTime(fixed);
    await page.addInitScript(({ logs, workouts, sessions }) => {
      if (localStorage.getItem('habit-evidence-identity-fixture')) return;
      const habit = { id: 'h1', title: 'Study habit', category: 'Learning', everyDays: 1, startDate: '2026-11-26', matchText: 'Study', targetMode: 'minutes', targetAmount: 30, autoComplete: false };
      const previous = { id: 'prior', habitId: 'other', date: '2026-11-25', done: true, checkSource: 'manual' };
      localStorage.setItem('lifeos-live-v1', JSON.stringify({ version: 1, sessions, events: [], schedule: [], todos: [], habitDefinitions: [habit], habitChecks: [previous], personalLogs: logs, workouts }));
      localStorage.setItem('habit-evidence-identity-fixture', '1');
    }, { logs, workouts, sessions });
    await page.goto(origin + '/'); await page.waitForFunction(() => document.body.classList.contains('lo-ca-ready') && window.lifeosSocialHabitBridge?.read && document.querySelector('#lo32HabitHub'));
    if (theme === 'light') await page.locator('#todayAPlus .ap-header button').first().click();
    await page.locator('#apTab2').click(); await page.locator('#apPage2 [data-ap-live-quick="habits"]').first().click();
    const hub = page.locator('#lo32HabitHub'); await hub.waitFor({ state: 'visible' }); await hub.locator('.lo32-habit-details > summary').first().click(); await hub.locator('.lo33-evidence-panel summary').click();
    // Navigation schedules a 100 ms habit refresh. Finish it with unchanged
    // evidence before exercising stale-data actions, and verify it did not
    // replace the user's open disclosure.
    const opened = await hub.locator('.lo33-evidence-panel').elementHandle(); await page.clock.runFor(200);
    assert(await opened.evaluate(node => node.isConnected && node.open), 'Unchanged navigation refresh preserves the open evidence review');
    await page.evaluate(() => { window.__habitAlerts = []; window.__habitConfirmations = []; window.alert = text => window.__habitAlerts.push(String(text)); window.confirm = text => { window.__habitConfirmations.push(String(text)); return true; }; });
    return { context, page, hub, errors };
  }
  const row = (id, name, minutes, date = '2026-11-26') => ({ id, category: name, date, minutes, notes: 'Keep this synthetic source' });
  try {
    for (const theme of ['dark', 'light']) {
      const x = await setup([row('shared', 'Study first', 10), row('shared', 'Study second', 60)], theme);
      try {
        const before = await x.page.evaluate(() => ({ records: window.lifeosReadOnlyWorkspace(), habits: window.lifeosSocialHabitBridge.read(), checkpoint: localStorage.getItem('lifeos-v4-stage21-atomic') }));
        const evidence = x.hub.locator('.lo33-evidence'); assert.equal(await evidence.count(), 2);
        for (const candidate of await evidence.all()) { assert((await candidate.innerText()).includes('Identifier needs review')); assert(await candidate.getByRole('button', { name: 'Confirm link' }).isDisabled(), 'Duplicate source IDs must not select an arbitrary record'); }
        await evidence.last().getByRole('button', { name: 'Confirm link' }).evaluate(node => node.dispatchEvent(new MouseEvent('click', { bubbles: true })));
        const attempted = await x.page.evaluate(() => {
          const b = window.lifeosSocialHabitBridge, w = window.lifeosReadOnlyWorkspace(), habit = b.read().habitDefinitions[0];
          return b.saveReviewedHabitCheck({ habitId: 'h1', day: '2026-11-26', definition: JSON.stringify(habit), previous: 'null', sourceRevision: JSON.stringify(w.personalLogs[0]), next: { id: 'attempt', habitId: 'h1', date: '2026-11-26', done: true, checkSource: 'linked-evidence', evidenceType: 'personalLog', evidenceSourceId: 'shared', evidenceSimulated: false } });
        });
        assert.equal(attempted.ok, false, 'The persistence boundary must reject an ambiguous identifier even if the UI is bypassed');
        assert.equal((await x.page.evaluate(() => window.lifeosSocialHabitBridge.read().habitChecks)).filter(c => c.habitId === 'h1').length, 0, 'A direct stale action must not save an ambiguous link');
        assert.deepEqual(await x.page.evaluate(() => window.lifeosReadOnlyWorkspace().personalLogs), before.records.personalLogs); assert.deepEqual(await x.page.evaluate(() => window.lifeosSocialHabitBridge.read()), before.habits); assert.equal(await x.page.evaluate(() => localStorage.getItem('lifeos-v4-stage21-atomic')), before.checkpoint); assert.deepEqual(x.errors, []);
        if (process.env.TODAY_HABIT_IDENTITY_CAPTURE) { const dir = process.env.TODAY_HABIT_IDENTITY_DIR || 'docs/design/today/current'; fs.mkdirSync(dir, { recursive: true }); await evidence.first().scrollIntoViewIfNeeded(); await x.page.screenshot({ path: path.join(dir, 'v1-habit-source-identity-' + theme + '.png') }); }
      } finally { await x.context.close(); }
    }
    {
      const x = await setup([row('shared', 'Study today', 30), row('shared', 'Another record', 15, '2026-11-25'), row('', 'Study missing ID', 20)]);
      try { for (const candidate of await x.hub.locator('.lo33-evidence').all()) assert(await candidate.getByRole('button', { name: 'Confirm link' }).isDisabled(), 'Missing or duplicate identifiers on another day remain unsafe'); } finally { await x.context.close(); }
    }
    {
      const x = await setup([], 'dark', [{ id: 'shared-workout', type: 'Study workout', date: '2026-11-26', minutes: 45 }, { id: 'shared-workout', type: 'Another workout', date: '2026-11-25', minutes: 15 }]);
      try { const candidate = x.hub.locator('.lo33-evidence').filter({ hasText: 'Fitness record' }); assert((await candidate.innerText()).includes('Identifier needs review')); assert(await candidate.getByRole('button', { name: 'Confirm link' }).isDisabled(), 'A duplicate workout ID on another date remains unsafe'); } finally { await x.context.close(); }
    }
    {
      const x = await setup([row('unique', 'Study activity', 45)]);
      try {
        const before = await x.page.evaluate(() => ({ habits: window.lifeosSocialHabitBridge.read(), checkpoint: localStorage.getItem('lifeos-v4-stage21-atomic') }));
        const results = await x.page.evaluate(() => {
          const b = window.lifeosSocialHabitBridge, habit = b.read().habitDefinitions[0], source = window.lifeosReadOnlyWorkspace().personalLogs[0];
          const base = { habitId: 'h1', day: '2026-11-26', definition: JSON.stringify(habit), previous: 'null', next: { id: 'attempt', habitId: 'h1', date: '2026-11-26', done: true, checkSource: 'linked-evidence', evidenceType: 'personalLog', evidenceSourceId: 'unique', evidenceSimulated: false } };
          return [b.saveReviewedHabitCheck(base), b.saveReviewedHabitCheck({ ...base, sourceRevision: JSON.stringify({ ...source, minutes: 1 }) })];
        });
        assert(results.every(result => result.ok === false), 'Missing and stale source revisions must be rejected at the persistence boundary');
        assert.deepEqual(await x.page.evaluate(() => window.lifeosSocialHabitBridge.read()), before.habits);
        assert.equal(await x.page.evaluate(() => localStorage.getItem('lifeos-v4-stage21-atomic')), before.checkpoint);
      } finally { await x.context.close(); }
    }
    {
      const sample = { id: 'sample', name: 'Study sample', status: 'finished', startAt: Date.parse('2026-11-26T13:00:00Z'), endAt: Date.parse('2026-11-26T14:00:00Z'), createdAt: Date.parse('2026-11-26T13:00:00Z'), segments: [{ start: Date.parse('2026-11-26T13:00:00Z'), end: Date.parse('2026-11-26T14:00:00Z') }], developmentExample: true };
      const x = await setup([], 'dark', [], [sample]);
      try {
        const result = await x.page.evaluate(() => {
          const b = window.lifeosSocialHabitBridge, habit = b.read().habitDefinitions[0], source = window.lifeosReadOnlyWorkspace().sessions[0];
          return b.saveReviewedHabitCheck({ habitId: 'h1', day: '2026-11-26', definition: JSON.stringify(habit), previous: 'null', sourceRevision: JSON.stringify(source), next: { id: 'attempt', habitId: 'h1', date: '2026-11-26', done: true, checkSource: 'auto-linked-evidence', evidenceType: 'session', evidenceSourceId: 'sample', evidenceSimulated: true } });
        });
        assert.equal(result.ok, false, 'A synthetic source cannot be automatically linked, even at the persistence boundary');
      } finally { await x.context.close(); }
    }
    for (const phase of ['before', 'during']) {
      const x = await setup([row('unique', 'Study activity', 45)]);
      try {
        const before = await x.page.evaluate(() => ({ logs: window.lifeosReadOnlyWorkspace().personalLogs, habits: window.lifeosSocialHabitBridge.read(), checkpoint: localStorage.getItem('lifeos-v4-stage21-atomic') }));
        await x.page.evaluate(phase => {
          const original = window.lifeosReadOnlyWorkspace; let changed = phase === 'before';
          window.lifeosReadOnlyWorkspace = () => { const w = original(); if (changed) w.personalLogs[0].minutes = 5; return w; };
          window.confirm = text => { window.__habitConfirmations.push(String(text)); changed = true; return true; };
        }, phase);
        await x.hub.getByRole('button', { name: 'Confirm link' }).click();
        const after = await x.page.evaluate(() => ({ habits: window.lifeosSocialHabitBridge.read(), checkpoint: localStorage.getItem('lifeos-v4-stage21-atomic'), alerts: window.__habitAlerts, prompts: window.__habitConfirmations }));
        assert.deepEqual(after.habits, before.habits, 'Changed source evidence must not create or alter a check'); assert.equal(after.checkpoint, before.checkpoint); assert(after.alerts.some(t => /changed|review/i.test(t)), 'The user is told to review the changed source'); assert.deepEqual(x.errors, []);
      } finally { await x.context.close(); }
    }
    for (const change of ['definition', 'check']) {
      const x = await setup([row('unique', 'Study activity', 45)]);
      try {
        await x.page.evaluate(change => { window.confirm = text => { const b = window.lifeosSocialHabitBridge, records = b.read(); window.__habitConfirmations.push(String(text)); if (change === 'definition') b.mutate('habitDefinitions', 'upsert', { ...records.habitDefinitions[0], title: 'Changed while reviewing' }); else b.mutate('habitChecks', 'upsert', { id: 'new-check', habitId: 'h1', date: '2026-11-26', done: false }); return true; }; }, change);
        await x.hub.getByRole('button', { name: 'Confirm link' }).click();
        const result = await x.page.evaluate(() => ({ records: window.lifeosSocialHabitBridge.read(), alerts: window.__habitAlerts }));
        assert(!result.records.habitChecks.some(c => c.habitId === 'h1' && c.done), 'A changed ' + change + ' must not be overwritten by the older review'); assert(result.alerts.some(t => /changed|review/i.test(t))); assert(result.records.habitChecks.some(c => c.id === 'prior' && c.done)); assert.deepEqual(x.errors, []);
      } finally { await x.context.close(); }
    }
    {
      const x = await setup([row(42, 'Study activity', 45)]);
      try { await x.hub.getByRole('button', { name: 'Confirm link' }).click(); await x.page.waitForFunction(() => window.lifeosSocialHabitBridge.read().habitChecks.some(c => c.habitId === 'h1' && c.done)); const checks = await x.page.evaluate(() => window.lifeosSocialHabitBridge.read().habitChecks); assert.equal(String(checks.find(c => c.habitId === 'h1').evidenceSourceId), '42'); assert.equal(checks.find(c => c.id === 'prior').done, true); await x.page.reload(); await x.page.waitForFunction(() => window.lifeosSocialHabitBridge?.read()?.habitChecks.some(c => c.habitId === 'h1')); assert.deepEqual(x.errors, []); } finally { await x.context.close(); }
    }
    console.log('PASS: Habit evidence identities and reviewed revisions are guarded without changing source records');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
