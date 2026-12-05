'use strict';
// All records and requests are disposable, synthetic and intercepted.
const { chromium } = require('playwright');
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const root = process.cwd(), origin = 'https://lifeos-today-aplus-preview.onrender.com';
const serve = route => { const req = route.request(), url = new URL(req.url()), file = path.resolve(root, '.' + (url.pathname === '/' ? '/index.html' : url.pathname)); return url.origin === origin && req.method() === 'GET' && file.startsWith(root + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile() ? route.fulfill({ path: file }) : route.fulfill({ status: 404, body: 'isolated habit fixture' }); };
(async () => {
  const browser = await chromium.launch({ headless: true });
  async function setup(marker, auto, theme = 'dark', extraReal = false) {
    const context = await browser.newContext({ viewport: { width: 393, height: 780 }, isMobile: true, hasTouch: true, timezoneId: 'Europe/Stockholm' });
    const page = await context.newPage(), errors = []; page.on('pageerror', e => errors.push(e.message)); await page.route('**/*', serve);
    const now = new Date('2026-11-26T16:00:00+01:00'); await page.clock.install({ time: now }); await page.clock.setFixedTime(now);
    await page.addInitScript(({ marker, auto, extraReal }) => {
      if (localStorage.getItem('habit-example-fixture')) return;
      const a = Date.parse('2026-11-26T09:00:00+01:00'), b = Date.parse('2026-11-26T10:00:00+01:00');
      const session = { id: 'study', name: 'Study', status: 'finished', startAt: a, endAt: b, createdAt: a, segments: [{ start: a, end: b }], ...marker };
      const real = { id: 'real-study', name: 'Study', status: 'finished', startAt: a - 3600000, endAt: b - 3600000, createdAt: a - 3600000, segments: [{ start: a - 3600000, end: b - 3600000 }] };
      const habit = { id: 'h1', title: 'Study habit', category: 'Learning', everyDays: 1, startDate: '2026-11-26', matchText: 'Study', targetMode: 'completion', autoComplete: auto, autoSince: Date.parse('2026-11-26T00:00:00+01:00') };
      const prior = { id: 'prior-check', habitId: 'other', date: '2026-11-25', done: true, checkSource: 'manual' };
      const personalLogs = auto ? [] : [{ id: 'log', category: 'Study notes', date: '2026-11-26', minutes: 30, ...marker }];
      const workouts = auto ? [] : [{ id: 'workout', type: 'Study workout', date: '2026-11-26', minutes: 30, ...marker }];
      localStorage.setItem('lifeos-live-v1', JSON.stringify({ version: 1, sessions: extraReal ? [session, real] : [session], events: [], schedule: [], todos: [], habitDefinitions: [habit], habitChecks: [prior], personalLogs, workouts }));
      localStorage.setItem('habit-example-fixture', '1');
    }, { marker, auto, extraReal });
    await page.goto(origin + '/'); await page.waitForFunction(() => document.body.classList.contains('lo-ca-ready') && window.lifeosSocialHabitBridge?.read && document.querySelector('#lo32HabitHub'));
    if (theme === 'light') await page.locator('#todayAPlus .ap-header button').first().click();
    return { context, page, errors };
  }
  try {
    for (const [name, marker] of [
      ['developmentExample', { developmentExample: true }], ['development seed', { source: 'development-seed' }], ['imported example', { source: 'imported-example' }],
      ['synthetic note', { notes: 'Synthetic Preview test record' }], ['assumed', { assumed: true }], ['example flag', { isExample: true }],
      ['seed batch', { seedBatch: 'example-batch' }], ['assumed source', { source: 'assumed-demo' }], ['starter source', { source: 'development-starter' }]
    ]) {
      const { context, page, errors } = await setup(marker, true);
      try {
        const initial = await page.evaluate(() => ({ workspace: window.lifeosReadOnlyWorkspace(), habits: window.lifeosSocialHabitBridge.read() }));
        assert.equal(initial.habits.habitChecks.filter(x => x.habitId === 'h1').length, 0, name + ' must not automatically complete a habit');
        assert.equal(initial.habits.habitChecks.find(x => x.id === 'prior-check').done, true);
        await page.locator('#apTab2').click(); assert(!(await page.locator('#apPage2 .ap-v1-agenda-habits').innerText()).includes('Completed 1 / 1'), name + ' must not show a real completion');
        await page.reload(); await page.waitForFunction(() => window.lifeosSocialHabitBridge?.read);
        assert.deepEqual(await page.evaluate(() => window.lifeosReadOnlyWorkspace().sessions), initial.workspace.sessions);
        assert.equal((await page.evaluate(() => window.lifeosSocialHabitBridge.read().habitChecks)).filter(x => x.habitId === 'h1').length, 0);
        assert.deepEqual(errors, []);
      } finally { await context.close(); }
    }
    {
      const { context, page, errors } = await setup({}, true);
      try { await page.waitForFunction(() => window.lifeosSocialHabitBridge.read().habitChecks.some(x => x.habitId === 'h1' && x.done)); const checks = await page.evaluate(() => window.lifeosSocialHabitBridge.read().habitChecks); assert.equal(checks.filter(x => x.habitId === 'h1').length, 1); assert.equal(checks.find(x => x.habitId === 'h1').evidenceSourceId, 'study'); await page.reload(); await page.waitForFunction(() => window.lifeosSocialHabitBridge?.read()?.habitChecks.some(x => x.habitId === 'h1')); assert.equal((await page.evaluate(() => window.lifeosSocialHabitBridge.read().habitChecks)).filter(x => x.habitId === 'h1').length, 1); assert.deepEqual(errors, []); } finally { await context.close(); }
    }
    {
      const { context, page, errors } = await setup({ developmentExample: true }, true, 'dark', true);
      try { await page.waitForFunction(() => window.lifeosSocialHabitBridge.read().habitChecks.some(x => x.habitId === 'h1' && x.done)); const checks = await page.evaluate(() => window.lifeosSocialHabitBridge.read().habitChecks); assert.equal(checks.filter(x => x.habitId === 'h1').length, 1); assert.equal(checks.find(x => x.habitId === 'h1').evidenceSourceId, 'real-study', 'The real activity is used even if a newer example exists'); assert.deepEqual(errors, []); } finally { await context.close(); }
    }
    for (const theme of ['dark', 'light']) {
      const { context, page, errors } = await setup({ developmentExample: true }, false, theme);
      try {
        await page.locator('#apTab2').click(); await page.locator('#apPage2 [data-ap-live-quick="habits"]').first().click();
        const hub = page.locator('#lo32HabitHub'); await hub.waitFor({ state: 'visible' }); const before = await page.evaluate(() => window.lifeosReadOnlyWorkspace()); await hub.locator('.lo32-habit-details > summary').click(); assert.equal(await hub.locator('.lo32-habit-details').evaluate(node => node.open), true, 'Open the habit details before reviewing its activity evidence'); await hub.locator('.lo33-evidence-panel summary').click();
        const rows = hub.locator('.lo33-evidence'); assert.equal(await rows.count(), 3); for (const text of await rows.allInnerTexts()) assert(text.includes('Assumed example'), 'Sample timer, routine and workout evidence must be labelled before linking: ' + text);
        const row = rows.filter({ hasText: 'Tracked timer' });
        for (const size of [{ width: 320, height: 600 }, { width: 393, height: 460 }, { width: 393, height: 780 }]) {
          await page.setViewportSize(size); await page.waitForFunction(() => { const r = document.getElementById('lifeosNavigation').getBoundingClientRect(), v = window.visualViewport; return Math.abs(r.bottom - v.offsetTop - v.height) < 2; });
          const button = row.getByRole('button', { name: 'Confirm link' }); await button.scrollIntoViewIfNeeded();
          const accessible = await button.evaluate(node => { const r = node.getBoundingClientRect(), nav = document.getElementById('lifeosNavigation').getBoundingClientRect(), hit = document.elementFromPoint((r.left+r.right)/2, (r.top+r.bottom)/2); return r.width >= 44 && r.height >= 44 && r.bottom <= nav.top + 1 && (hit === node || node.contains(hit)); }); assert(accessible, 'Sample review remains reachable on a short screen');
        }
        if (process.env.TODAY_HABIT_EXAMPLE_CAPTURE) { fs.mkdirSync('docs/design/today/current', { recursive: true }); await row.scrollIntoViewIfNeeded(); await page.screenshot({ path: 'docs/design/today/current/v1-habit-example-evidence-' + theme + '.png' }); }
        const dialogs = []; page.on('dialog', async dialog => { dialogs.push(dialog.message()); if (dialogs.length === 1) await dialog.dismiss(); else await dialog.accept(); });
        await row.getByRole('button', { name: 'Confirm link' }).click(); assert(dialogs[0].includes('assumed example')); assert.equal((await page.evaluate(() => window.lifeosSocialHabitBridge.read().habitChecks)).filter(x => x.habitId === 'h1').length, 0, 'Declining the example keeps the check unchanged');
        await row.getByRole('button', { name: 'Confirm link' }).click(); await page.waitForFunction(() => window.lifeosSocialHabitBridge.read().habitChecks.some(x => x.habitId === 'h1' && x.done));
        assert(dialogs[1].includes('assumed example') && dialogs[2].includes('Confirm this habit completed'));
        const checks = await page.evaluate(() => window.lifeosSocialHabitBridge.read().habitChecks); assert.equal(checks.find(x => x.habitId === 'h1').evidenceSimulated, true); assert.equal(checks.find(x => x.id === 'prior-check').done, true);
        const after = await page.evaluate(() => window.lifeosReadOnlyWorkspace()); assert.deepEqual(after.sessions, before.sessions); assert.deepEqual(after.personalLogs, before.personalLogs); assert.deepEqual(after.workouts, before.workouts);
        await page.reload(); await page.waitForFunction(() => window.lifeosSocialHabitBridge?.read()?.habitChecks.some(x => x.habitId === 'h1' && x.evidenceSimulated)); assert.deepEqual(errors, []);
      } finally { await context.close(); }
    }
    console.log('PASS: example habit evidence requires explicit consent and cannot auto-complete');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
