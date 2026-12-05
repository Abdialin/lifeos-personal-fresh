'use strict';
// No hosted data: every request is intercepted and all records are synthetic.
const { chromium } = require('playwright');
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const root = process.cwd(), origin = 'https://lifeos-today-aplus-preview.onrender.com';
const serve = route => {
  const request = route.request(), url = new URL(request.url());
  const file = path.resolve(root, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
  return url.origin === origin && request.method() === 'GET' && file.startsWith(root + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()
    ? route.fulfill({ path: file }) : route.fulfill({ status: 404, body: 'offline synthetic habit fixture' });
};

(async () => {
  const browser = await chromium.launch({ headless: true });
  const setup = async ({ definitions, checks, sessions = [], uidValue = '', theme = 'dark' }) => {
    const context = await browser.newContext({ viewport: { width: 393, height: 780 }, isMobile: true, hasTouch: true, timezoneId: 'Europe/Stockholm' });
    const page = await context.newPage(), errors = [];
    page.on('pageerror', error => errors.push(error.message)); await page.route('**/*', serve);
    const clock = new Date('2026-11-26T16:00:00+01:00'); await page.clock.install({ time: clock }); await page.clock.setFixedTime(clock);
    await page.addInitScript(({ definitions, checks, sessions, uidValue }) => {
      if (uidValue) Object.defineProperty(crypto, 'randomUUID', { configurable: true, value: () => uidValue });
      if (localStorage.getItem('habit-integrity-fixture')) return;
      localStorage.setItem('lifeos-live-v1', JSON.stringify({ version: 1, sessions, events: [], schedule: [], todos: [{ id: 'keep-task', name: 'Unrelated task' }], habitDefinitions: definitions, habitChecks: checks }));
      localStorage.setItem('habit-integrity-fixture', '1');
    }, { definitions, checks, sessions, uidValue });
    await page.goto(origin + '/'); await page.waitForFunction(() => document.body.classList.contains('lo-ca-ready') && window.lifeosSocialHabitBridge?.read);
    if (theme === 'light') await page.locator('#todayAPlus .ap-header button').click();
    await page.locator('#apTab2').click(); return { context, page, errors };
  };
  const def = (id, title) => ({ id, title, category: 'Personal', startDate: '2026-11-26', everyDays: 1 });
  const check = (id, habitId, date, done) => ({ id, habitId, date, done, checkSource: 'manual', createdAt: 1, updatedAt: 1 });
  const records = page => page.evaluate(() => JSON.parse(JSON.stringify(window.lifeosSocialHabitBridge.read())));
  try {
    for (const theme of ['dark', 'light']) {
      const { context, page, errors } = await setup({ theme, definitions: [def('h1', 'Read'), def('h2', 'Exercise')], checks: [check('other-check', 'h2', '2026-11-25', true)] });
      try {
        const before = await records(page), input = page.locator('#apPage2 [data-ap-live-habit="h1"]');
        await input.check(); await page.waitForFunction(() => window.lifeosSocialHabitBridge.read().habitChecks.some(row => row.habitId === 'h1' && row.date === '2026-11-26' && row.done));
        let after = await records(page); assert.deepEqual(after.habitChecks.find(row => row.id === 'other-check'), before.habitChecks[0]);
        await page.locator('#apPage2 [data-ap-live-habit="h1"]').uncheck();
        await page.waitForFunction(() => window.lifeosSocialHabitBridge.read().habitChecks.some(row => row.habitId === 'h1' && row.date === '2026-11-26' && !row.done));
        await page.reload(); await page.waitForFunction(() => window.lifeosSocialHabitBridge?.read()?.habitChecks.some(row => row.habitId === 'h1' && !row.done));
        after = await records(page); assert.equal(after.habitChecks.filter(row => row.habitId === 'h1' && row.date === '2026-11-26').length, 1);
        assert.deepEqual(after.habitChecks.find(row => row.id === 'other-check'), before.habitChecks[0]); assert.deepEqual(after.habitDefinitions, before.habitDefinitions); assert.deepEqual(errors, []);
      } finally { await context.close(); }
    }
    for (const theme of ['dark', 'light']) {
      const { context, page, errors } = await setup({ theme, definitions: [def('h1', 'Read'), def('h2', 'Exercise')], checks: [check('shared', 'h1', '2026-11-26', true), check('shared', 'h2', '2026-11-25', true)] });
      try {
        const before = await records(page), input = page.locator('#apPage2 [data-ap-live-habit="h1"]');
        // Dispatch the same action a user would request even if the UI has already
        // disabled this unsafe check, to exercise the mutation boundary as well.
        const result = await page.evaluate(() => window.lifeosHabitToggleToday('h1', '2026-11-26', JSON.stringify(window.lifeosSocialHabitBridge.read().habitChecks[0])));
        assert.equal(result.ok, false, 'A duplicate check identifier must be rejected');
        const blocked = await page.evaluate(() => { const bridge = window.lifeosSocialHabitBridge, row = bridge.read().habitChecks[0]; return [bridge.mutate('habitChecks', 'upsert', { ...row, done: false }), bridge.mutate('habitChecks', 'remove', row)]; });
        assert.deepEqual(blocked, [false, false], 'Legacy upsert and removal must also refuse ambiguous IDs');
        assert.deepEqual(await records(page), before, 'A duplicate identifier must never remove another historical check');
        assert(await input.isDisabled(), 'The ambiguous check is clearly read-only');
        assert((await page.locator('#apPage2').innerText()).includes('Needs review'));
        assert((await page.locator('#apPage2').innerText()).includes('need review'), 'An ambiguous completion must not be presented as a known total');
        await page.locator('#apTab0').click();
        const overview = page.locator('#apPage0 .ap-v1-life-areas').getByRole('group', { name: 'Habits checked is unavailable; saved habit checks need review.' });
        assert((await overview.innerText()).includes('Review'), 'Overview must not report an ambiguous check as a confirmed total');
        for (const size of [{ width: 320, height: 600 }, { width: 393, height: 460 }, { width: 393, height: 780 }]) {
          await page.setViewportSize(size);
          await page.waitForFunction(() => { const nav = document.getElementById('lifeosNavigation')?.getBoundingClientRect(), viewport = window.visualViewport; return nav && viewport && Math.abs(nav.bottom - (viewport.offsetTop + viewport.height)) < 2; });
          await overview.evaluate(node => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
          const bounds = await overview.evaluate(node => { const r = node.getBoundingClientRect(), value = node.querySelector('strong'), nav = document.getElementById('lifeosNavigation').getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, nav: nav.top, size: parseFloat(getComputedStyle(value).fontSize), clipped: value.scrollWidth > value.clientWidth + 1 || value.scrollHeight > value.clientHeight + 1 }; });
          assert(bounds.left >= 0 && bounds.right <= size.width + 1 && bounds.top >= 0 && bounds.bottom <= bounds.nav + 1 && bounds.size >= 12 && !bounds.clipped, 'Habit review summary must remain readable above navigation: ' + JSON.stringify({ theme, size, bounds }));
        }
        if (process.env.TODAY_HABIT_INTEGRITY_CAPTURE) await page.screenshot({ path: 'docs/design/today/current/v1-overview-habit-review-' + theme + '.png' });
        await page.locator('#apTab2').click();
        if (process.env.TODAY_HABIT_INTEGRITY_CAPTURE) {
          fs.mkdirSync('docs/design/today/current', { recursive: true });
          await input.locator('xpath=ancestor::section[1]').scrollIntoViewIfNeeded();
          await page.screenshot({ path: 'docs/design/today/current/v1-agenda-habit-review-' + theme + '.png' });
        }
        await page.locator('#lifeosNavigation [data-view="schedule"]').click();
        const weekly = page.locator('#lifeosPlanOverview .pov-summary-grid').getByRole('group', { name: 'Weekly habit total unavailable; saved habit records need review' });
        await weekly.waitFor({ state: 'visible' });
        assert((await weekly.innerText()).includes('Habits need review'), 'Plan must not certify the same ambiguous habit checks');
        assert(!/\d+\s*\/\s*\d+/.test(await weekly.innerText()));
        for (const size of [{ width: 320, height: 600 }, { width: 393, height: 460 }, { width: 393, height: 780 }]) {
          await page.setViewportSize(size);
          await page.waitForFunction(() => { const nav = document.getElementById('lifeosNavigation')?.getBoundingClientRect(), v = window.visualViewport; return nav && v && Math.abs(nav.bottom - (v.offsetTop + v.height)) < 2; });
          await weekly.evaluate(node => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
          const bounds = await weekly.evaluate(node => { const r = node.getBoundingClientRect(), text = node.querySelector('small'), nav = document.getElementById('lifeosNavigation').getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, nav: nav.top, font: parseFloat(getComputedStyle(text).fontSize), clipped: text.scrollWidth > text.clientWidth + 1 || text.scrollHeight > text.clientHeight + 1 }; });
          assert(bounds.left >= 0 && bounds.right <= size.width + 1 && bounds.top >= 0 && bounds.bottom <= bounds.nav + 1 && bounds.font >= 12 && !bounds.clipped, 'Plan habit review must remain readable above navigation: ' + JSON.stringify({ theme, size, bounds }));
        }
        if (process.env.TODAY_HABIT_INTEGRITY_CAPTURE) await page.screenshot({ path: 'docs/design/today/current/v1-plan-habit-review-' + theme + '.png' });
        await page.reload(); await page.waitForFunction(() => window.lifeosSocialHabitBridge?.read()?.habitChecks.length === 2);
        assert.deepEqual(await records(page), before); assert.deepEqual(errors, []);
      } finally { await context.close(); }
    }
    for (const collides of [false, true]) {
      const auto = { ...def('h1', 'Read'), autoComplete: true, autoSince: Date.parse('2026-11-26T00:00:00+01:00'), matchText: 'Study', targetMode: 'completion' };
      const start = Date.parse('2026-11-26T09:00:00+01:00'), end = Date.parse('2026-11-26T10:00:00+01:00');
      const session = { id: 'study', name: 'Study', status: 'finished', startAt: start, endAt: end, createdAt: start, segments: [{ start, end }], precision: 'measured' };
      const { context, page, errors } = await setup({ definitions: [auto, def('h2', 'Exercise')], checks: [check('other-check', 'h2', '2026-11-25', true)], sessions: [session], uidValue: collides ? 'other-check' : '' });
      try {
        await page.waitForSelector('#lo32HabitHub', { state: 'attached' });
        const actual = await records(page), generated = actual.habitChecks.filter(row => row.habitId === 'h1' && row.date === '2026-11-26');
        assert.equal(generated.length, collides ? 0 : 1, 'Automatic evidence must save exactly once or refuse a colliding ID');
        if (!collides) assert.equal(generated[0].evidenceSourceId, 'study');
        assert.deepEqual(actual.habitChecks.find(row => row.id === 'other-check'), check('other-check', 'h2', '2026-11-25', true));
        await page.reload(); await page.waitForSelector('#lo32HabitHub', { state: 'attached' });
        const reloaded = await records(page); assert.equal(reloaded.habitChecks.filter(row => row.habitId === 'h1').length, collides ? 0 : 1);
        assert.deepEqual(reloaded.habitChecks.find(row => row.id === 'other-check'), check('other-check', 'h2', '2026-11-25', true)); assert.deepEqual(errors, []);
      } finally { await context.close(); }
    }
    {
      const linked = { ...def('h1', 'Read'), matchText: 'Study', targetMode: 'completion' };
      const start = Date.parse('2026-11-26T09:00:00+01:00'), end = Date.parse('2026-11-26T10:00:00+01:00');
      const session = { id: 'study', name: 'Study', status: 'finished', startAt: start, endAt: end, createdAt: start, segments: [{ start, end }], precision: 'measured' };
      const previous = { ...check('read-check', 'h1', '2026-11-26', false), note: 'Keep existing note', customEvidence: { value: 7 } };
      const { context, page, errors } = await setup({ definitions: [linked, def('h2', 'Exercise')], checks: [previous, check('other-check', 'h2', '2026-11-25', true)], sessions: [session] });
      try {
        page.on('dialog', dialog => dialog.accept());
        await page.locator('#apPage2 [data-ap-live-quick="habits"]').first().click();
        const hub = page.locator('#lo32HabitHub'); await hub.waitFor({ state: 'visible' });
        const beforeRefresh = await records(page), checkpointBeforeRefresh = await page.evaluate(() => localStorage.getItem('lifeos-v4-stage21-atomic'));
        const draft = await page.evaluate(() => {
          const editor = document.querySelector('#lo32HabitHub details.lo188-habit-editor'), input = editor.querySelector('input[name="title"]');
          editor.open = true; input.value = 'Unfinished synthetic draft'; input.focus();
          const original = window.setTimeout, pending = [];
          window.setTimeout = (fn, delay, ...args) => delay === 100 ? (pending.push(() => fn(...args)), 1) : original(fn, delay, ...args);
          try { document.getElementById('lifeosNavigation').dispatchEvent(new MouseEvent('click', { bubbles: true })); } finally { window.setTimeout = original; }
          for (const refresh of pending) refresh();
          return { queued: pending.length, connected: editor.isConnected && input.isConnected, open: editor.open, value: input.value, focused: document.activeElement === input };
        });
        assert(draft.queued > 0 && draft.connected && draft.open && draft.value === 'Unfinished synthetic draft' && draft.focused, 'A delayed unchanged refresh must retain an open editor and its unsaved text: ' + JSON.stringify(draft));
        await page.evaluate(() => { document.querySelector('#lo32HabitHub details.lo188-habit-editor').open = false; });
        // Navigation schedules a delayed refresh. Opening the evidence panel
        // immediately afterwards must not discard it before confirmation.
        await page.evaluate(() => {
          const original = window.setTimeout, pending = [];
          window.setTimeout = (fn, delay, ...args) => delay === 100 ? (pending.push(() => fn(...args)), 1) : original(fn, delay, ...args);
          try { document.getElementById('lifeosNavigation').dispatchEvent(new MouseEvent('click', { bubbles: true })); } finally { window.setTimeout = original; }
          const panel = document.querySelector('#lo32HabitHub details.lo33-evidence-panel');
          panel.closest('.lo32-habit-details').open = true; panel.open = true; panel.querySelector('summary').focus(); window.__openedHabitEvidence = panel;
          window.__habitDelayedRefreshCount = pending.length; for (const refresh of pending) refresh();
        });
        assert((await page.evaluate(() => window.__habitDelayedRefreshCount)) > 0, 'The fixture must execute the queued navigation refresh');
        assert(await page.evaluate(() => window.__openedHabitEvidence.isConnected && window.__openedHabitEvidence.open && document.activeElement === window.__openedHabitEvidence.querySelector('summary')), 'A delayed unchanged refresh must not close the evidence panel or replace its focused summary');
        assert.deepEqual(await records(page), beforeRefresh, 'Opening and refreshing the evidence panel must not change saved habits');
        assert.equal(await page.evaluate(() => localStorage.getItem('lifeos-v4-stage21-atomic')), checkpointBeforeRefresh, 'An unchanged refresh must not write the checkpoint');
        const confirmLink = hub.locator('[data-lo33-confirm="h1"]');
        for (const theme of ['dark', 'light']) {
          if (theme === 'light') await page.evaluate(() => document.querySelector('.lifeos-theme-toggle').click());
          assert.equal(await page.locator('html').getAttribute('data-lifeos-theme'), theme);
          for (const size of [{ width: 320, height: 600 }, { width: 393, height: 460 }, { width: 393, height: 780 }]) {
            await page.setViewportSize(size); await page.waitForFunction(() => { const nav = document.getElementById('lifeosNavigation')?.getBoundingClientRect(), v = window.visualViewport; return nav && v && Math.abs(nav.bottom - (v.offsetTop + v.height)) < 2; });
            await confirmLink.evaluate(node => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
            await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
            await page.waitForFunction(() => { const nav=document.getElementById('lifeosNavigation'),r=nav?.getBoundingClientRect(),v=window.visualViewport,hit=r&&document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2);return nav&&r&&v&&Math.abs(r.bottom-(v.offsetTop+v.height))<2&&getComputedStyle(nav).visibility==='visible'&&nav.contains(hit); });
            const box = await confirmLink.evaluate(node => { const r = node.getBoundingClientRect(), nav = document.getElementById('lifeosNavigation').getBoundingClientRect(), hit = document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2); return { width:r.width,height:r.height,top:r.top,bottom:r.bottom,navTop:nav.top,font:parseFloat(getComputedStyle(node).fontSize),hit:hit===node||node.contains(hit),hitElement:hit?.tagName,hitId:hit?.id,hitClass:hit?.getAttribute('class') }; });
            assert(box.width >= 44 && box.height >= 44 && box.font >= 12 && box.top >= 0 && box.bottom <= box.navTop + 1 && box.hit, 'Linked evidence remains readable and tappable above navigation: ' + JSON.stringify({ theme, size, box }));
            const colours = await confirmLink.evaluate(node => {
              const lum = value => value.match(/[\d.]+/g).slice(0,3).map(Number).map(x => { x /= 255; return x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }).reduce((n,x,i) => n + x * [.2126,.7152,.0722][i], 0);
              const surface = el => { while (el) { const colour = getComputedStyle(el).backgroundColor, parts = colour.match(/[\d.]+/g) || []; if (parts.length < 4 || Number(parts[3]) > 0) return colour; el = el.parentElement; } return 'rgb(255,255,255)'; };
              const card = node.closest('.lo32-habit'), panel = node.closest('.lo33-evidence-panel');
              const elements = [card.querySelector('.lo32-habit-title > strong'), card.querySelector('.lo32-habit-title > small'), panel.querySelector('summary'), panel.querySelector('.lo33-evidence strong'), panel.querySelector('.lo33-evidence small'), node, ...card.querySelectorAll('.lo32-habit-actions button')];
              if (elements.some(el => !el)) throw new Error('A required habit evidence or action element is missing');
              return { card:lum(getComputedStyle(card).backgroundColor), panel:lum(getComputedStyle(panel).backgroundColor), text:elements.map(el => { const a=lum(getComputedStyle(el).color),b=lum(surface(el));return { name:el.textContent.trim().slice(0,40),font:parseFloat(getComputedStyle(el).fontSize),contrast:(Math.max(a,b)+.05)/(Math.min(a,b)+.05) }; }) };
            });
            assert(colours.text.every(row => row.font >= 12 && row.contrast >= 4.5), 'Habit evidence and actions remain readable: ' + JSON.stringify({ theme, size, colours }));
            if (theme === 'light') assert(colours.card > .75 && colours.panel > .75, 'Light mode must use light habit and evidence surfaces: ' + JSON.stringify(colours));
            if (process.env.TODAY_HABIT_EVIDENCE_CAPTURE && size.width === 320) { fs.mkdirSync('docs/design/my-life/current', { recursive: true }); await page.screenshot({ path: 'docs/design/my-life/current/v1-habit-evidence-touch-' + theme + '-320.png' }); }
          }
        }
        const editorColours = await page.evaluate(() => {
          const editor=document.querySelector('#lo32HabitHub details.lo188-habit-editor');editor.open=true;
          const lum=value=>value.match(/[\d.]+/g).slice(0,3).map(Number).map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4}).reduce((n,x,i)=>n+x*[.2126,.7152,.0722][i],0);
          const fields=[editor.querySelector('input[name="title"]'),editor.querySelector('select[name="category"]')].map(node=>{const s=getComputedStyle(node),a=lum(s.color),b=lum(s.backgroundColor);return {font:parseFloat(s.fontSize),background:b,contrast:(Math.max(a,b)+.05)/(Math.min(a,b)+.05)}});
          const setting=editor.querySelector('.lo196-auto-setting'),style=getComputedStyle(setting),a=lum(style.color),b=lum(style.backgroundColor);editor.open=false;
          return {fields,setting:{background:b,contrast:(Math.max(a,b)+.05)/(Math.min(a,b)+.05)}};
        });
        assert(editorColours.fields.every(row=>row.font>=16&&row.background>.75&&row.contrast>=4.5)&&editorColours.setting.background>.75&&editorColours.setting.contrast>=4.5,'The light habit editor keeps its fields and automation label readable: '+JSON.stringify(editorColours));
        assert.deepEqual(await records(page), beforeRefresh, 'Theme changes and opening the editor must not change saved habits');
        await hub.locator('[data-lo33-confirm="h1"]').click();
        await page.waitForFunction(() => window.lifeosSocialHabitBridge.read().habitChecks.some(row => row.habitId === 'h1' && row.checkSource === 'linked-evidence'));
        assert((await hub.innerText()).includes('Confirmed from linked evidence'), 'A real saved change still refreshes the habit view');
        const saved = await records(page), result = saved.habitChecks.find(row => row.habitId === 'h1');
        assert.equal(result.evidenceSourceId, 'study'); assert.equal(result.id, previous.id); assert.equal(result.note, previous.note); assert.deepEqual(result.customEvidence, previous.customEvidence);
        assert.deepEqual(saved.habitChecks.find(row => row.id === 'other-check'), check('other-check', 'h2', '2026-11-25', true));
        assert.deepEqual((await page.evaluate(() => window.lifeosReadOnlyWorkspace())).sessions, [session]);
        await page.reload(); await page.waitForFunction(() => window.lifeosSocialHabitBridge?.read()?.habitChecks.some(row => row.habitId === 'h1' && row.evidenceSourceId === 'study'));
        assert.equal((await records(page)).habitChecks.filter(row => row.habitId === 'h1').length, 1); assert.deepEqual(errors, []);
      } finally { await context.close(); }
    }
    {
      const { context, page, errors } = await setup({ definitions: [def('h1', 'Read'), def('h1', 'Other definition')], checks: [] });
      try {
        const before = await records(page), inputs = page.locator('#apPage2 [data-ap-live-habit="h1"]');
        assert.equal(await inputs.count(), 2); assert(await inputs.first().isDisabled() && await inputs.last().isDisabled());
        assert.equal((await page.evaluate(() => window.lifeosHabitToggleToday('h1', '2026-11-26', 'null'))).ok, false);
        assert.deepEqual(await records(page), before); assert.deepEqual(errors, []);
      } finally { await context.close(); }
    }
    {
      const { context, page, errors } = await setup({ definitions: [def('h1', 'Read'), def('h2', 'Exercise')], checks: [check('other-check', 'h2', '2026-11-25', true)] });
      try {
        const before = await records(page);
        const result = await page.evaluate(() => {
          const own = Object.getOwnPropertyDescriptor(crypto, 'randomUUID');
          Object.defineProperty(crypto, 'randomUUID', { configurable: true, value: () => 'other-check' });
          try { return window.lifeosHabitToggleToday('h1', '2026-11-26', 'null'); }
          finally { if (own) Object.defineProperty(crypto, 'randomUUID', own); else delete crypto.randomUUID; }
        });
        assert.equal(result.ok, false, 'A generated identifier collision must not overwrite an unrelated check');
        assert.deepEqual(await records(page), before); assert.deepEqual(errors, []);
      } finally { await context.close(); }
    }
    {
      const { context, page, errors } = await setup({ definitions: [def('h1', 'Read')], checks: [check('existing', 'h1', '2026-11-26', true)] });
      try {
        const old = await page.locator('#apPage2 [data-ap-live-habit="h1"]').getAttribute('data-ap-habit-definition');
        const beforeCheck = await records(page);
        const result = await page.evaluate(oldDefinition => {
          const bridge = window.lifeosSocialHabitBridge, definition = bridge.read().habitDefinitions[0], existing = bridge.read().habitChecks[0];
          bridge.mutate('habitDefinitions', 'upsert', { ...definition, title: 'Changed elsewhere' });
          return window.lifeosHabitToggleToday('h1', '2026-11-26', JSON.stringify(existing), oldDefinition);
        }, old);
        assert.equal(result.ok, false, 'A changed definition requires review');
        assert.deepEqual((await records(page)).habitChecks, beforeCheck.habitChecks); assert.deepEqual(errors, []);
      } finally { await context.close(); }
    }
    {
      const { context, page, errors } = await setup({ definitions: [def('h1', 'Read'), def('h2', 'Exercise')], checks: [check('existing', 'h1', '2026-11-26', true), check('other', 'h2', '2026-11-25', true)] });
      try {
        const before = await records(page), input = page.locator('#apPage2 [data-ap-live-habit="h1"]');
        await page.evaluate(() => {
          const get = Storage.prototype.getItem, set = Storage.prototype.setItem; let armed = false;
          window.__restoreHabitStorage = () => { Storage.prototype.getItem = get; Storage.prototype.setItem = set; };
          Storage.prototype.setItem = function (key, value) { const result = set.call(this, key, value); if (key === 'lifeos-v4-stage21-atomic') armed = true; return result; };
          Storage.prototype.getItem = function (key) { const raw = get.call(this, key); if (key !== 'lifeos-v4-stage21-atomic' || !armed) return raw; armed = false; const record = JSON.parse(raw); if (record.format !== 1) throw Error('Expected uncompressed synthetic checkpoint'); record.workspace.habitChecks = []; return JSON.stringify(record); };
        });
        try { await input.click(); } finally { await page.evaluate(() => window.__restoreHabitStorage()); }
        assert(await page.evaluate(() => !!window.lifeosTrackingCheckpointUnverified));
        assert((await page.locator('#apHabitMessage').innerText()).includes('could not be verified'));
        assert(await input.isDisabled(), 'An uncertain check cannot be blindly submitted again');
        const after = await records(page); assert.deepEqual(after.habitChecks.find(row => row.id === 'other'), before.habitChecks[1]);
        assert.equal(after.habitChecks.filter(row => row.id === 'existing').length, 1);
        assert.equal((await page.evaluate(() => window.lifeosHabitToggleToday('h1', '2026-11-26', 'null'))).ok, false);
        await page.reload(); await page.waitForFunction(() => window.lifeosSocialHabitBridge?.read()?.habitChecks.some(row => row.id === 'existing' && !row.done));
        const reloaded = await records(page); assert.equal(reloaded.habitChecks.length, 2); assert.deepEqual(reloaded.habitChecks.find(row => row.id === 'other'), before.habitChecks[1]); assert.deepEqual(errors, []);
      } finally { await context.close(); }
    }
    console.log('PASS: Today habit checks retain unrelated history and reject ambiguous identifiers');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
