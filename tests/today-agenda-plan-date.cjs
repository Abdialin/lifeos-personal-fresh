'use strict';
// Synthetic records and locally intercepted requests only.
const { chromium } = require('playwright');
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const root = process.cwd(), origin = 'https://lifeos-today-aplus-preview.onrender.com';
const serve = route => {
  const request = route.request(), url = new URL(request.url());
  const file = path.resolve(root, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
  return url.origin === origin && request.method() === 'GET' && file.startsWith(root + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()
    ? route.fulfill({ path: file }) : route.fulfill({ status: 404, body: 'offline synthetic Agenda plan fixture' });
};

(async () => {
  const browser = await chromium.launch({ headless: true });
  const setup = async now => {
    const context = await browser.newContext({ viewport: { width: 393, height: 780 }, isMobile: true, hasTouch: true, timezoneId: 'Europe/Stockholm' });
    const page = await context.newPage(), errors = [], dialogs = [];
    page.on('pageerror', error => errors.push(error.message)); page.on('dialog', dialog => { dialogs.push(dialog.type()); return dialog.dismiss(); });
    await page.route('**/*', serve); const clock = new Date(now); await page.clock.install({ time: clock }); await page.clock.setFixedTime(clock);
    await page.addInitScript(() => {
      if (localStorage.getItem('agenda-plan-date-fixture')) return;
      localStorage.setItem('lifeos-live-v1', JSON.stringify({ version: 1, sessions: [], events: [], schedule: [], todos: [{ id: 'keep', name: 'Existing task', done: false }] }));
      localStorage.setItem('agenda-plan-date-fixture', '1');
    });
    await page.goto(origin + '/'); await page.waitForFunction(() => document.body.classList.contains('lo-ca-ready') && window.lifeosReadOnlyWorkspace);
    return { context, page, errors, dialogs };
  };
  const selectedPlan = async (page, date) => {
    await page.locator('#lifeosNavigation [data-view="dashboard"]').click(); await page.locator('#apTab2').click();
    const agenda = page.locator('#apPage2'); await agenda.locator('[data-ap-agenda-date]').fill(date); await agenda.locator('[data-ap-agenda-date]').dispatchEvent('change');
    await agenda.getByRole('button', { name: 'View all tasks' }).click(); await agenda.getByRole('button', { name: 'Events', exact: true }).click();
    await agenda.getByRole('button', { name: 'Add activity' }).click(); await page.locator('#scheduleForm').waitFor({ state: 'visible' });
  };
  const fields = page => page.evaluate(() => Object.fromEntries(['scheduleName', 'scheduleStart', 'scheduleEnd', 'scheduleNotes', 'scheduleReminder'].map(id => {
    const node = document.getElementById(id); return [id, node.type === 'checkbox' ? node.checked : node.value];
  })));
  try {
    for (const theme of ['dark', 'light']) {
      const { context, page, errors, dialogs } = await setup('2026-11-26T16:00:00+01:00');
      try {
        if (theme === 'light') await page.evaluate(() => document.querySelector('.lifeos-theme-toggle').click());
        const before = await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace())), original = await fields(page);
        const checkpoint = await page.evaluate(() => localStorage.getItem('lifeos-v4-stage21-atomic'));
        await page.locator('#apPage0 [data-ap-live-quick="plan"]').click(); await page.locator('#scheduleForm').waitFor({ state: 'visible' });
        assert.deepEqual(await fields(page), original, 'The Overview shortcut retains the existing Plan form defaults');
        assert.equal(await page.locator('#apAgendaPlanContext').count(), 0);
        await page.locator('#v136PlanFormDetails > summary').click();
        await selectedPlan(page, '2026-11-27'); const draft = await fields(page);
        const header = await page.locator('#v136PlanFormDetails > summary').evaluate(node => {
          const style = getComputedStyle(node), pseudo = getComputedStyle(node, '::after'), rect = node.getBoundingClientRect();
          const lum = value => value.match(/[\d.]+/g).slice(0, 3).map(Number).map(x => { x /= 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }).reduce((sum, x, i) => sum + x * [0.2126, 0.7152, 0.0722][i], 0);
          const background = lum(style.backgroundColor), ratio = value => { const foreground = lum(value); return (Math.max(foreground, background) + 0.05) / (Math.min(foreground, background) + 0.05); };
          return { text: ratio(style.color), close: ratio(pseudo.color), width: rect.width, height: rect.height, color: style.color, background: style.backgroundColor };
        });
        assert(header.text >= 4.5 && header.close >= 3 && header.width >= 44 && header.height >= 44, 'Plan form header and close control must be readable in ' + theme + ': ' + JSON.stringify(header));
        assert.equal(draft.scheduleStart, '2026-11-27T17:00'); assert.equal(draft.scheduleEnd, '2026-11-27T18:00');
        assert.equal(draft.scheduleName, original.scheduleName); assert.equal(draft.scheduleNotes, original.scheduleNotes); assert.equal(draft.scheduleReminder, original.scheduleReminder);
        assert((await page.locator('#apAgendaPlanContext').innerText()).includes('review'));
        const contrast = await page.locator('#apAgendaPlanContext').evaluate(node => {
          const channels = value => value.match(/[\d.]+/g).map(Number), layers = [];
          for (let element = node; element; element = element.parentElement) layers.push(channels(getComputedStyle(element).backgroundColor));
          let background = [255, 255, 255]; for (const layer of layers.reverse()) { const a = layer.length > 3 ? layer[3] : 1; background = background.map((v, i) => layer[i] * a + v * (1 - a)); }
          const luminance = rgb => rgb.slice(0, 3).map(x => { x /= 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }).reduce((sum, x, i) => sum + x * [0.2126, 0.7152, 0.0722][i], 0);
          const foreground = luminance(channels(getComputedStyle(node).color)), back = luminance(background);
          return (Math.max(foreground, back) + 0.05) / (Math.min(foreground, back) + 0.05);
        });
        assert(contrast >= 4.5, 'Agenda date guidance must be readable in ' + theme + ': ' + contrast);
        for (const size of [{ width: 320, height: 600 }, { width: 393, height: 460 }, { width: 412, height: 780 }]) {
          await page.setViewportSize(size);
          const save = page.locator('#scheduleForm button[type="submit"]'); await save.scrollIntoViewIfNeeded();
          const bounds = await save.evaluate(node => { const r = node.getBoundingClientRect(), hit = document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2); return { top: r.top, bottom: r.bottom, width: r.width, height: r.height, hit: hit === node || node.contains(hit) }; });
          assert(bounds.top >= 0 && bounds.bottom <= size.height + 1 && bounds.width >= 44 && bounds.height >= 44 && bounds.hit, 'Plan save remains reachable: ' + JSON.stringify({ theme, size, bounds }));
          assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
        }
        await page.setViewportSize({ width: 393, height: 780 }); await page.locator('#v136PlanFormDetails').evaluate(node => { node.scrollTop = 0; });
        if (process.env.TODAY_AGENDA_PLAN_DATE_CAPTURE) { fs.mkdirSync('docs/design/today/current', { recursive: true }); await page.screenshot({ path: 'docs/design/today/current/v1-agenda-plan-date-' + theme + '.png' }); }
        assert.equal(await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace())), before, 'Prefill is a draft, not a saved plan');
        assert.equal(await page.evaluate(() => localStorage.getItem('lifeos-v4-stage21-atomic')), checkpoint);
        await page.locator('#scheduleName').fill('Synthetic Agenda plan'); await page.locator('#scheduleForm button[type="submit"]').click();
        await page.waitForFunction(() => window.lifeosReadOnlyWorkspace().schedule.some(plan => plan.name === 'Synthetic Agenda plan'));
        assert((await page.locator('#scheduleFormStatus').innerText()).includes('Plan saved'), 'The existing Plan save confirmation remains visible beside the form');
        const saved = await page.evaluate(() => window.lifeosReadOnlyWorkspace()); assert.equal(saved.schedule.length, 1);
        assert.equal(saved.schedule[0].startAt, Date.parse('2026-11-27T17:00:00+01:00')); assert.equal(saved.schedule[0].endAt, Date.parse('2026-11-27T18:00:00+01:00'));
        assert.deepEqual(saved.todos, JSON.parse(before).todos); assert.deepEqual(saved.sessions, []);
        await page.locator('#v136PlanFormDetails > summary').click(); await selectedPlan(page, '2026-11-28');
        const nextDraft = await fields(page);
        assert.equal(nextDraft.scheduleStart, '2026-11-28T17:00', 'A reset form can use the selected day again');
        assert.equal(nextDraft.scheduleEnd, '2026-11-28T18:00');
        assert.equal((await page.evaluate(() => window.lifeosReadOnlyWorkspace())).schedule.length, 1, 'Opening another draft does not create a second plan');
        await page.locator('#scheduleName').fill('Synthetic colliding plan');
        await page.evaluate(id => { const own = Object.getOwnPropertyDescriptor(crypto, 'randomUUID'); window.__restoreAgendaUuid = () => own ? Object.defineProperty(crypto, 'randomUUID', own) : delete crypto.randomUUID; Object.defineProperty(crypto, 'randomUUID', { configurable: true, value: () => id }); }, saved.schedule[0].id);
        try { await page.locator('#scheduleForm button[type="submit"]').click(); }
        finally { await page.evaluate(() => window.__restoreAgendaUuid()); }
        assert((await page.locator('#scheduleFormStatus').innerText()).includes('unique identifier'));
        assert.deepEqual(await page.evaluate(() => window.lifeosReadOnlyWorkspace()), saved, 'An identifier collision cannot alter an existing plan');
        await page.reload(); await page.waitForFunction(() => window.lifeosReadOnlyWorkspace?.().schedule.some(plan => plan.name === 'Synthetic Agenda plan'));
        assert.equal((await page.evaluate(() => window.lifeosReadOnlyWorkspace())).schedule.filter(plan => plan.name === 'Synthetic Agenda plan').length, 1);
        assert.deepEqual(errors, []); assert.deepEqual(dialogs, []);
      } finally { await context.close(); }
    }
    {
      const { context, page, errors, dialogs } = await setup('2026-11-26T16:00:00+01:00');
      try {
        const before = await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace()));
        await selectedPlan(page, '2026-11-27');
        await page.evaluate(() => document.getElementById('scheduleForm').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
        await page.waitForTimeout(300);
        assert(await page.locator('#scheduleForm').isVisible(), 'Validation failure must keep the form open after the legacy close delay');
        assert((await page.locator('#scheduleFormStatus').innerText()).includes('Plan not added'));
        assert.deepEqual(dialogs, ['alert']);
        assert.equal(await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace())), before);
        // Simulate a legacy layout initializer moving the form after an earlier
        // submission; the next result must follow the actual editor.
        await page.evaluate(() => document.body.append(document.getElementById('scheduleFormStatus')));
        await page.locator('#scheduleName').fill('Synthetic moved status');
        await page.locator('#scheduleForm button[type="submit"]').click();
        assert(await page.locator('#scheduleFormStatus').evaluate(node => node.nextElementSibling?.id === 'scheduleForm'));
        assert((await page.locator('#scheduleFormStatus').innerText()).includes('Plan saved'));
        assert.deepEqual(errors, []);
      } finally { await context.close(); }
    }
    {
      const { context, page, errors, dialogs } = await setup('2026-11-26T16:00:00+01:00');
      try {
        await page.locator('#lifeosNavigation [data-view="schedule"]').click(); await page.waitForSelector('#lifeosPlanOverview[data-ready="true"]');
        await page.locator('[data-v136-action="new"]:visible').first().click(); await page.locator('#scheduleForm').waitFor({ state: 'visible' });
        await page.locator('#scheduleName').fill('Existing draft'); await page.locator('#scheduleStart').fill('2026-12-01T08:00'); await page.locator('#scheduleEnd').fill('2026-12-01T09:00');
        await page.locator('#scheduleNotes').fill('Keep these notes'); await page.locator('#scheduleReminder').uncheck();
        const draft = await fields(page), before = await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace()));
        await page.locator('#v136PlanFormDetails > summary').click(); await selectedPlan(page, '2026-12-02');
        assert.deepEqual(await fields(page), draft, 'A selected day must never overwrite an existing unsaved plan draft');
        assert((await page.locator('#apAgendaPlanContext').innerText()).includes('draft was kept'));
        assert.equal(await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace())), before); assert.deepEqual(errors, []);
      } finally { await context.close(); }
    }
    for (const theme of ['dark', 'light']) {
      const { context, page, errors, dialogs } = await setup('2026-11-26T16:00:00+01:00');
      try {
        if (theme === 'light') await page.evaluate(() => document.querySelector('.lifeos-theme-toggle').click());
        const before = await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace()));
        const checkpoint = await page.evaluate(() => localStorage.getItem('lifeos-v4-stage21-atomic'));
        await selectedPlan(page, '2026-11-27'); await page.locator('#scheduleName').fill('Synthetic failed plan');
        const draft = await fields(page);
        await page.evaluate(() => { window.__agendaPlanSetItem = Storage.prototype.setItem; Storage.prototype.setItem = function (key, value) { if (key === 'lifeos-v4-stage21-atomic') throw Error('synthetic checkpoint failure'); return window.__agendaPlanSetItem.call(this, key, value); }; });
        try { await page.locator('#scheduleForm button[type="submit"]').click(); }
        finally { await page.evaluate(() => { Storage.prototype.setItem = window.__agendaPlanSetItem; delete window.__agendaPlanSetItem; }); }
        await page.waitForTimeout(300);
        assert(await page.locator('#scheduleForm').isVisible(), 'A failed save must keep the draft open after the legacy close delay');
        assert(await page.locator('#scheduleFormStatus').isVisible(), 'A failed save warning must remain visible inside the Plan sheet');
        for (const [index, size] of [{ width: 393, height: 780 }, { width: 320, height: 600 }, { width: 393, height: 460 }, { width: 393, height: 780 }].entries()) {
          if (index) {
            await page.setViewportSize(size);
            await page.locator('#scheduleFormStatus').evaluate(node => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
          }
          const visible = await page.locator('#scheduleFormStatus').evaluate(node => {
            const rect = node.getBoundingClientRect(), header = document.querySelector('#v136PlanFormDetails > summary').getBoundingClientRect();
            const hit = document.elementFromPoint((rect.left + rect.right) / 2, (rect.top + rect.bottom) / 2);
            return { top: rect.top, bottom: rect.bottom, headerBottom: header.bottom, hit: hit === node || node.contains(hit) };
          });
          assert(visible.top >= visible.headerBottom - 1 && visible.bottom <= size.height && visible.hit, 'Save warning must not be covered by the sticky sheet header: ' + JSON.stringify({ theme, size, visible }));
        }
        if (process.env.TODAY_AGENDA_PLAN_DATE_CAPTURE) await page.screenshot({ path: 'docs/design/today/current/v1-agenda-plan-failure-' + theme + '.png' });
        const failureMessage = await page.locator('#scheduleFormStatus').innerText();
        const failureDetails = await page.evaluate(() => ({ text: document.getElementById('scheduleAlert')?.textContent, status: document.getElementById('status')?.textContent, count: window.lifeosReadOnlyWorkspace().schedule.length }));
        assert(failureMessage.toLowerCase().includes('not saved'), 'A failed checkpoint must show a save warning: ' + JSON.stringify({ failureMessage, failureDetails, dialogs }));
        assert.equal(await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace())), before, 'A failed save retains all existing records');
        assert.equal(await page.evaluate(() => localStorage.getItem('lifeos-v4-stage21-atomic')), checkpoint);
        assert.deepEqual(await fields(page), draft, 'A failed save keeps the draft for review');
        await page.locator('#v136PlanFormDetails > summary').click(); await selectedPlan(page, '2026-11-28');
        assert.deepEqual(await fields(page), draft, 'A later Agenda date cannot overwrite the retained failed draft');
        assert((await page.locator('#apAgendaPlanContext').innerText()).includes('draft was kept'));
        await page.locator('#scheduleForm button[type="submit"]').click();
        await page.waitForFunction(() => window.lifeosReadOnlyWorkspace().schedule.some(plan => plan.name === 'Synthetic failed plan'));
        const saved = await page.evaluate(() => window.lifeosReadOnlyWorkspace());
        assert.equal(saved.schedule.filter(plan => plan.name === 'Synthetic failed plan').length, 1);
        assert.equal(saved.schedule[0].startAt, Date.parse('2026-11-27T17:00:00+01:00')); assert.deepEqual(saved.todos, JSON.parse(before).todos);
        assert.deepEqual(errors, []);
      } finally { await context.close(); }
    }
    {
      const { context, page, errors } = await setup('2026-11-26T16:00:00+01:00');
      try {
        await selectedPlan(page, '2026-11-27'); await page.locator('#scheduleName').fill('Synthetic first plan');
        await page.evaluate(() => {
          const form = document.getElementById('scheduleForm'); form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
          const start = document.getElementById('scheduleStart'), end = document.getElementById('scheduleEnd');
          start.value = '2026-12-03T08:00'; end.value = '2026-12-03T09:00'; start.dispatchEvent(new Event('input', { bubbles: true }));
        });
        await page.waitForFunction(() => window.lifeosReadOnlyWorkspace().schedule.some(plan => plan.name === 'Synthetic first plan'));
        await page.waitForTimeout(300);
        assert(await page.locator('#scheduleForm').isVisible(), 'A delayed close cannot hide a newer draft');
        const draft = await fields(page); assert.equal(draft.scheduleStart, '2026-12-03T08:00');
        await page.locator('#v136PlanFormDetails > summary').click(); await selectedPlan(page, '2026-12-04');
        assert.deepEqual(await fields(page), draft, 'A reset followed immediately by editing must not be mistaken for an untouched form');
        assert((await page.locator('#apAgendaPlanContext').innerText()).includes('draft was kept'));
        assert.equal((await page.evaluate(() => window.lifeosReadOnlyWorkspace())).schedule.length, 1); assert.deepEqual(errors, []);
      } finally { await context.close(); }
    }
    {
      const { context, page, errors } = await setup('2026-11-26T16:00:00+01:00');
      try {
        await selectedPlan(page, '2026-11-27'); await page.locator('#scheduleName').fill('Synthetic uncertain plan');
        await page.evaluate(() => {
          const get = Storage.prototype.getItem, set = Storage.prototype.setItem; let armed = false;
          window.__restoreAgendaPlanRead = () => { Storage.prototype.getItem = get; Storage.prototype.setItem = set; };
          Storage.prototype.setItem = function (key, value) { const result = set.call(this, key, value); if (key === 'lifeos-v4-stage21-atomic') armed = true; return result; };
          Storage.prototype.getItem = function (key) { const raw = get.call(this, key); if (key !== 'lifeos-v4-stage21-atomic' || !armed) return raw; armed = false; const record = JSON.parse(raw); if (record.format !== 1) throw Error('Expected uncompressed synthetic checkpoint'); record.workspace.schedule = []; return JSON.stringify(record); };
        });
        try { await page.locator('#scheduleForm button[type="submit"]').click(); }
        finally { await page.evaluate(() => window.__restoreAgendaPlanRead()); }
        assert(await page.evaluate(() => !!window.lifeosTrackingCheckpointUnverified), 'An uncertain plan save pauses further writes and sync');
        assert((await page.locator('#scheduleFormStatus').innerText()).toLowerCase().includes('could not be verified'));
        assert(await page.locator('#scheduleForm button[type="submit"]').isDisabled(), 'An uncertain plan must not be blindly submitted twice');
        await page.evaluate(() => document.getElementById('scheduleForm').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
        const saved = await page.evaluate(() => window.lifeosReadOnlyWorkspace()); assert.equal(saved.schedule.filter(plan => plan.name === 'Synthetic uncertain plan').length, 1);
        await page.reload(); await page.waitForFunction(() => window.lifeosReadOnlyWorkspace?.().schedule.some(plan => plan.name === 'Synthetic uncertain plan'));
        assert.equal((await page.evaluate(() => window.lifeosReadOnlyWorkspace())).schedule.filter(plan => plan.name === 'Synthetic uncertain plan').length, 1);
        assert.deepEqual(errors, []);
      } finally { await context.close(); }
    }
    for (const clock of [
      { now: '2026-10-24T01:30:00+02:00', selected: '2026-10-25', reason: 'repeated' },
      { now: '2027-03-27T01:30:00+01:00', selected: '2027-03-28', reason: 'nonexistent' }
    ]) {
      const { context, page, errors } = await setup(clock.now);
      try {
        const original = await fields(page), before = await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace()));
        assert(original.scheduleStart.endsWith('T02:30'));
        await selectedPlan(page, clock.selected);
        assert.deepEqual(await fields(page), original, 'A ' + clock.reason + ' local time cannot be silently selected');
        assert((await page.locator('#apAgendaPlanContext').innerText()).includes('clock change'));
        assert.equal(await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace())), before); assert.deepEqual(errors, []);
      } finally { await context.close(); }
    }
    console.log('PASS: Agenda plan date, draft preservation, clock-change refusal and reload');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
