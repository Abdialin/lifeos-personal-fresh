'use strict';
// An intercepted browser profile; all records and dates below are synthetic.
const { chromium } = require('playwright');
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const root = process.cwd(), origin = 'https://lifeos-today-aplus-preview.onrender.com';
const serve = route => {
  const request = route.request(), url = new URL(request.url());
  const file = path.resolve(root, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
  return url.origin === origin && request.method() === 'GET' && file.startsWith(root + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()
    ? route.fulfill({ path: file }) : route.fulfill({ status: 404, body: 'offline synthetic Agenda task fixture' });
};

(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 393, height: 780 }, isMobile: true, hasTouch: true, timezoneId: 'Europe/Stockholm' });
  const page = await context.newPage(), errors = [], dialogs = [];
  try {
    page.on('pageerror', error => errors.push(error.message));
    page.on('dialog', dialog => { dialogs.push(dialog.type()); return dialog.dismiss(); });
    await page.route('**/*', serve);
    const now = new Date('2026-11-26T16:00:00+01:00');
    await page.clock.install({ time: now }); await page.clock.setFixedTime(now);
    await page.addInitScript(() => {
      if (localStorage.getItem('agenda-task-date-fixture')) return;
      const start = Date.parse('2026-11-26T09:00:00+01:00'), end = Date.parse('2026-11-26T09:30:00+01:00');
      const sessions = [{ id: 'existing-session', name: 'Synthetic history', status: 'finished', startAt: start, endAt: end, createdAt: start, segments: [{ start, end }] }];
      const schedule = [{ id: 'existing-plan', name: 'Synthetic plan', status: 'planned', startAt: end, endAt: end + 1800000, sessionId: null }];
      const todos = [{ id: 'existing-task', name: 'Existing task', due: '2026-11-26', timingType: 'day', priority: 'normal', done: false }];
      localStorage.setItem('lifeos-live-v1', JSON.stringify({ version: 1, sessions, events: [], schedule, todos }));
      localStorage.setItem('agenda-task-date-fixture', '1');
    });
    const workspace = () => page.evaluate(() => window.lifeosReadOnlyWorkspace());
    const agenda = page.locator('#apPage2'), date = agenda.locator('[data-ap-agenda-date]'), sheet = page.locator('#paTaskSheet');
    const capture = async theme => {
      if (!process.env.TODAY_AGENDA_TASK_DATE_CAPTURE) return;
      fs.mkdirSync('docs/design/today/current', { recursive: true });
      await page.screenshot({ path: 'docs/design/today/current/v1-agenda-task-date-' + theme + '.png' });
    };
    const openAgenda = async () => { await page.locator('#lifeosNavigation [data-view="dashboard"]').click(); await page.locator('#apTab2').click(); };
    const checkPrefill = async expected => {
      await sheet.waitFor({ state: 'visible' });
      assert.equal(await sheet.locator('[name="timingType"]').inputValue(), 'day');
      assert.equal(await sheet.locator('[name="due"]').inputValue(), expected);
      assert(await sheet.locator('[name="due"]').isVisible());
      const primary = await sheet.getByRole('button', { name: 'Create task' }).evaluate(node => {
        const style = getComputedStyle(node), luminance = value => value.match(/[\d.]+/g).slice(0, 3).map(Number).map(x => {
          x /= 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
        }).reduce((sum, x, i) => sum + x * [0.2126, 0.7152, 0.0722][i], 0);
        const foreground = luminance(style.color), background = luminance(style.backgroundColor), rect = node.getBoundingClientRect();
        return { color: style.color, background: style.backgroundColor, contrast: (Math.max(foreground, background) + 0.05) / (Math.min(foreground, background) + 0.05), width: rect.width, height: rect.height };
      });
      assert(primary.contrast >= 4.5 && primary.width >= 44 && primary.height >= 44, 'The save action is readable and reachable: ' + JSON.stringify(primary));
    };
    await page.goto(origin + '/'); await page.waitForFunction(() => window.lifeosReadOnlyWorkspace && document.body.classList.contains('lo-ca-ready'));
    const before = await workspace(), checkpoint = await page.evaluate(() => localStorage.getItem('lifeos-v4-stage21-atomic'));
    await page.locator('#apTab2').click();
    await agenda.getByRole('button', { name: 'Add task', exact: true }).click(); await checkPrefill('2026-11-26');
    await sheet.locator('[data-task-close]').click(); assert.deepEqual(await workspace(), before);
    await openAgenda(); await date.fill('2027-03-28'); await date.dispatchEvent('change');
    await agenda.getByRole('button', { name: 'Add task in Plan' }).click(); await checkPrefill('2027-03-28');
    await capture('dark'); await sheet.locator('[data-task-close]').click();
    assert.deepEqual(await workspace(), before, 'Opening and cancelling a prefilled task must not change records');
    assert.equal(await page.evaluate(() => localStorage.getItem('lifeos-v4-stage21-atomic')), checkpoint);
    await openAgenda(); assert.equal(await date.inputValue(), '2027-03-28');
    await page.evaluate(() => document.querySelector('.lifeos-theme-toggle').click());
    await agenda.getByRole('button', { name: 'View all tasks' }).click();
    await agenda.locator('.ap-v1-agenda-manage').getByRole('button', { name: '＋ Add task' }).click();
    await checkPrefill('2027-03-28'); await capture('light');
    await sheet.locator('[name="name"]').fill('Synthetic selected-day task');
    await sheet.locator('[name="due"]').fill('2027-03-29');
    await sheet.locator('[name="due"]').dispatchEvent('change');
    await sheet.getByRole('button', { name: 'Create task' }).click();
    await sheet.waitFor({ state: 'detached' });
    assert((await page.locator('#paTaskNotice').innerText()).includes('Task saved locally.'), 'The existing save confirmation remains visible');
    await page.waitForFunction(() => window.lifeosReadOnlyWorkspace().todos.some(task => task.name === 'Synthetic selected-day task'));
    const saved = await workspace(), created = saved.todos.filter(task => task.name === 'Synthetic selected-day task');
    assert.equal(created.length, 1); assert.equal(created[0].due, '2027-03-29'); assert.equal(created[0].timingType, 'day');
    assert.deepEqual(saved.todos.filter(task => task.id === 'existing-task'), before.todos);
    assert.deepEqual(saved.sessions, before.sessions); assert.deepEqual(saved.schedule, before.schedule); assert.deepEqual(saved.events, before.events);
    await openAgenda(); assert.equal(await date.inputValue(), '2027-03-28');
    assert(!(await agenda.innerText()).includes('Synthetic selected-day task'));
    await date.fill('2027-03-29'); await date.dispatchEvent('change');
    assert((await agenda.innerText()).includes('Synthetic selected-day task'), 'An edited due date appears on its actual day');
    await page.reload(); await page.waitForFunction(() => window.lifeosReadOnlyWorkspace && document.body.classList.contains('lo-ca-ready'));
    const reloaded = await workspace(); assert.equal(reloaded.todos.filter(task => task.name === 'Synthetic selected-day task').length, 1);
    assert.equal(reloaded.todos.find(task => task.name === 'Synthetic selected-day task').due, '2027-03-29');
    assert.deepEqual(reloaded.sessions, before.sessions); assert.deepEqual(reloaded.schedule, before.schedule);
    await page.locator('#lifeosNavigation [data-view="schedule"]').click();
    await page.waitForFunction(() => document.body.dataset.lifeosView === 'schedule' && window.LifeOSPlanConcept?.taskEditor);
    assert(await page.evaluate(() => window.LifeOSPlanConcept.taskEditor('existing-task', { dueAt: Date.parse('2027-03-28T12:00:00+02:00') })));
    await sheet.waitFor({ state: 'visible' });
    assert.equal(await sheet.locator('[name="due"]').inputValue(), '2026-11-26', 'Editing an existing task cannot be overwritten by a prefill option');
    await sheet.locator('[data-task-close]').click();
    await openAgenda();
    await page.locator('#apTab0').click(); await page.locator('#apPage0 [data-ap-live-quick="task"]').click();
    await sheet.waitFor({ state: 'visible' }); assert.equal(await sheet.locator('[name="timingType"]').inputValue(), 'anytime', 'Overview retains its existing unscheduled task default');
    assert.equal(await sheet.locator('[name="due"]').inputValue(), ''); await sheet.locator('[data-task-close]').click();
    assert.deepEqual(errors, []); assert.deepEqual(dialogs, []);
    console.log('PASS: Agenda selected-day task prefill, editable date, cancellation, preservation and reload');
  } finally { await context.close(); await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
