'use strict';
// Synthetic local browser fixtures only; no network or personal records.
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
  async function setup(theme = 'dark', duplicate = false) {
    const context = await browser.newContext({ viewport: { width: 393, height: 780 }, isMobile: true, hasTouch: true, timezoneId: 'Europe/Stockholm' });
    const page = await context.newPage(), errors = [];
    page.on('pageerror', error => errors.push(error.message)); await page.route('**/*', serve);
    const fixed = new Date('2026-11-26T16:00:00+01:00'); await page.clock.install({ time: fixed }); await page.clock.setFixedTime(fixed);
    await page.addInitScript(({ duplicate }) => {
      const habit = { id: 'h1', title: 'Study habit', category: 'Learning', everyDays: 1, startDate: '2026-11-26', matchText: 'Study', targetMode: 'minutes', targetAmount: 30, autoComplete: false, customValue: { retain: 'untouched' } };
      localStorage.setItem('lifeos-live-v1', JSON.stringify({ version: 1, sessions: [], events: [], schedule: [], todos: [{ id: 'keep-task', name: 'Keep this task' }], habitDefinitions: duplicate ? [habit, { ...habit, title: 'Duplicate habit' }] : [habit], habitChecks: [], personalLogs: [{ id: 'source', category: 'Study activity', date: '2026-11-26', minutes: 45, notes: 'Keep source' }], workouts: [] }));
    }, { duplicate });
    await page.goto(origin + '/'); await page.waitForFunction(() => document.body.classList.contains('lo-ca-ready') && window.lifeosSocialHabitBridge?.read && document.querySelector('#lo32HabitHub'));
    if (theme === 'light') await page.locator('#todayAPlus .ap-header button').first().click();
    await page.locator('#apTab2').click(); await page.locator('#apPage2 [data-ap-live-quick="habits"]').first().click();
    const hub = page.locator('#lo32HabitHub'); await hub.waitFor({ state: 'visible' }); await page.clock.runFor(200); await hub.locator('.lo32-habit-details > summary').first().click();
    await page.evaluate(() => { window.__draftAlerts = []; window.alert = text => window.__draftAlerts.push(String(text)); window.confirm = () => false; });
    return { context, page, hub, errors };
  }
  try {
    for (const theme of ['dark', 'light']) {
      const x = await setup(theme);
      try {
        const before = await x.page.evaluate(() => ({ workspace: localStorage.getItem('lifeos-live-v1'), checkpoint: localStorage.getItem('lifeos-v4-stage21-atomic'), habits: window.lifeosSocialHabitBridge.read() }));
        await x.hub.locator('.lo33-evidence-panel summary').click(); await x.hub.locator('.lo188-habit-editor summary').click();
        const title = x.hub.locator('#lo32HabitForm input[name="title"]'); await title.fill('Unfinished synthetic draft'); await title.focus();
        const editor = await x.hub.locator('.lo188-habit-editor').elementHandle(), input = await title.elementHandle();
        await x.page.evaluate(() => { const original = window.lifeosReadOnlyWorkspace; window.lifeosReadOnlyWorkspace = () => { const workspace = original(); workspace.personalLogs[0].minutes = 5; return workspace; }; document.dispatchEvent(new Event('visibilitychange')); });
        assert(await editor.evaluate(node => node.isConnected && node.open), 'Changed evidence must not close or replace the open editor');
        assert(await input.evaluate(node => node.isConnected && document.activeElement === node), 'A refresh must preserve input focus');
        assert.equal(await title.inputValue(), 'Unfinished synthetic draft');
        const panel = x.hub.locator('.lo33-evidence-panel'); assert(await panel.evaluate(node => node.open), 'The evidence review remains open');
        assert((await panel.innerText()).includes('Recorded 5/30 minutes'), 'The open review contains the refreshed evidence');
        assert((await panel.getByRole('status').innerText()).includes('Evidence changed'), 'The user is told to review changed evidence');
        assert.deepEqual(await x.page.evaluate(() => ({ workspace: localStorage.getItem('lifeos-live-v1'), checkpoint: localStorage.getItem('lifeos-v4-stage21-atomic'), habits: window.lifeosSocialHabitBridge.read() })), before, 'Refreshing must not write saved records');
        await panel.getByRole('button', { name: 'Confirm link' }).click();
        assert.deepEqual(await x.page.evaluate(() => window.lifeosSocialHabitBridge.read()), before.habits, 'Canceling confirmation must not save a check');
        assert.deepEqual(x.errors, []);
      } finally { await x.context.close(); }
    }
    {
      const x = await setup();
      try {
        await x.hub.locator('[data-lo33-edit="h1"]').click(); const title = x.hub.locator('#lo32HabitForm input[name="title"]'); await title.fill('My unsaved edit');
        const editor = await x.hub.locator('.lo188-habit-editor').elementHandle();
        assert(await x.page.evaluate(() => { const bridge = window.lifeosSocialHabitBridge, original = bridge.read().habitDefinitions[0]; return bridge.mutate('habitDefinitions', 'upsert', { ...original, title: 'Changed elsewhere' }); }));
        await x.page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
        assert(await editor.evaluate(node => node.isConnected && node.open)); assert.equal(await title.inputValue(), 'My unsaved edit');
        const before = await x.page.evaluate(() => ({ records: window.lifeosSocialHabitBridge.read(), checkpoint: localStorage.getItem('lifeos-v4-stage21-atomic') }));
        await x.hub.getByRole('button', { name: 'Save habit changes' }).click();
        assert((await x.page.evaluate(() => window.__draftAlerts)).some(text => /changed|uniquely identifiable/i.test(text)), 'A changed definition must be explained');
        assert.equal(await title.inputValue(), 'My unsaved edit', 'Rejecting a stale edit retains its draft');
        assert.deepEqual(await x.page.evaluate(() => ({ records: window.lifeosSocialHabitBridge.read(), checkpoint: localStorage.getItem('lifeos-v4-stage21-atomic') })), before, 'A stale edit must not overwrite the newer definition');
        await x.hub.locator('#lo33CancelHabitEdit').click(); assert.equal(await x.hub.locator('#lo32HabitForm input[name="title"]').inputValue(), ''); assert.deepEqual(x.errors, []);
      } finally { await x.context.close(); }
    }
    {
      const x = await setup();
      try {
        await x.hub.locator('[data-lo33-edit="h1"]').click();
        const title = x.hub.locator('#lo32HabitForm input[name="title"]'); await title.fill('Draft for a removed habit');
        assert(await x.page.evaluate(() => { const bridge = window.lifeosSocialHabitBridge; return bridge.mutate('habitDefinitions', 'remove', bridge.read().habitDefinitions[0]); }));
        await x.page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
        const before = await x.page.evaluate(() => window.lifeosSocialHabitBridge.read());
        await x.hub.getByRole('button', { name: 'Save habit changes' }).click();
        assert((await x.page.evaluate(() => window.__draftAlerts)).some(text => /changed|uniquely identifiable/i.test(text)));
        assert.equal(await title.inputValue(), 'Draft for a removed habit');
        assert.deepEqual(await x.page.evaluate(() => window.lifeosSocialHabitBridge.read()), before, 'A removed habit must not be silently recreated under a new ID'); assert.deepEqual(x.errors, []);
      } finally { await x.context.close(); }
    }
    {
      const x = await setup();
      try {
        const before = await x.page.evaluate(() => window.lifeosReadOnlyWorkspace());
        await x.hub.locator('[data-lo33-edit="h1"]').click(); await x.hub.locator('#lo32HabitForm input[name="title"]').fill('Updated habit');
        await x.hub.getByRole('button', { name: 'Save habit changes' }).click();
        const after = await x.page.evaluate(() => window.lifeosReadOnlyWorkspace());
        assert.equal(after.habitDefinitions.find(item => item.id === 'h1').title, 'Updated habit');
        assert.deepEqual(after.habitDefinitions.find(item => item.id === 'h1').customValue, { retain: 'untouched' }, 'Unknown definition fields survive an edit');
        assert.deepEqual(after.personalLogs, before.personalLogs); assert.deepEqual(after.todos, before.todos);
        assert.equal(await x.hub.locator('#lo32HabitForm input[name="title"]').inputValue(), '', 'A successful save resets the editor'); assert.deepEqual(x.errors, []);
      } finally { await x.context.close(); }
    }
    {
      const x = await setup();
      try {
        const before = await x.page.evaluate(() => window.lifeosReadOnlyWorkspace());
        await x.hub.locator('.lo188-habit-editor summary').click();
        await x.hub.locator('#lo32HabitForm input[name="title"]').fill('New test habit');
        await x.hub.getByRole('button', { name: '+ Add habit' }).click();
        const after = await x.page.evaluate(() => window.lifeosReadOnlyWorkspace());
        assert.equal(after.habitDefinitions.length, before.habitDefinitions.length + 1);
        assert(after.habitDefinitions.some(item => item.title === 'New test habit'));
        assert.deepEqual(after.habitDefinitions.find(item => item.id === 'h1'), before.habitDefinitions.find(item => item.id === 'h1'));
        assert.deepEqual(after.personalLogs, before.personalLogs); assert.deepEqual(after.todos, before.todos);
        assert.equal(await x.hub.locator('#lo32HabitForm input[name="title"]').inputValue(), '', 'Successful creation clears the draft'); assert.deepEqual(x.errors, []);
      } finally { await x.context.close(); }
    }
    {
      const x = await setup();
      try {
        await x.hub.locator('[data-lo33-edit="h1"]').click();
        const title = x.hub.locator('#lo32HabitForm input[name="title"]'); await title.fill('Retain failed save');
        const before = await x.page.evaluate(() => { const bridge = window.lifeosSocialHabitBridge, data = JSON.parse(JSON.stringify(bridge.read())); bridge.saveReviewedHabitDefinition = () => ({ok:false,error:'Habit could not be saved.'}); return data; });
        await x.hub.getByRole('button', { name: 'Save habit changes' }).click();
        assert((await x.page.evaluate(() => window.__draftAlerts)).some(text => /could not be saved/i.test(text)));
        assert.equal(await title.inputValue(), 'Retain failed save');
        assert.deepEqual(await x.page.evaluate(() => window.lifeosSocialHabitBridge.read()), before); assert.deepEqual(x.errors, []);
      } finally { await x.context.close(); }
    }
    {
      const x = await setup('dark', true);
      try {
        const before = await x.page.evaluate(() => window.lifeosSocialHabitBridge.read());
        await x.hub.locator('[data-lo33-edit="h1"]').first().click();
        assert((await x.page.evaluate(() => window.__draftAlerts)).some(text => /uniquely identifiable/i.test(text)), 'Duplicate habit IDs cannot select a definition to edit');
        assert.deepEqual(await x.page.evaluate(() => window.lifeosSocialHabitBridge.read()), before); assert.deepEqual(x.errors, []);
      } finally { await x.context.close(); }
    }
    console.log('PASS: habit drafts, focus, refreshed evidence and stale edits are protected in both themes');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
