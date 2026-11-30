'use strict';
// Reproduce a late legacy layout initializer with isolated synthetic data.
const { chromium } = require('playwright');
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const root = process.cwd(), origin = 'https://lifeos-today-aplus-preview.onrender.com';
const serve = route => {
  const request = route.request(), url = new URL(request.url());
  const file = path.resolve(root, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
  return url.origin === origin && request.method() === 'GET' && file.startsWith(root + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()
    ? route.fulfill({ path: file }) : route.fulfill({ status: 404, body: 'offline synthetic Plan fixture' });
};

(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 393, height: 780 }, isMobile: true, hasTouch: true, timezoneId: 'Europe/Stockholm' });
  const page = await context.newPage(), errors = [];
  try {
    page.on('pageerror', error => errors.push(error.message)); await page.route('**/*', serve);
    const fixed = new Date('2026-11-26T16:00:00+01:00'); await page.clock.install({ time: fixed }); await page.clock.setFixedTime(fixed);
    await page.addInitScript(() => {
      const request = window.requestAnimationFrame.bind(window); let held = null, released = false;
      window.requestAnimationFrame = callback => {
        if (!released && !held && String(new Error().stack).includes('personal_structure_v14.js')) { held = callback; window.__legacyStructureHeld = true; return -1; }
        return request(callback);
      };
      window.__releaseLegacyStructure = () => { if (!held) return false; released = true; request(held); return true; };
      if (!localStorage.getItem('legacy-task-placement-fixture')) {
        localStorage.setItem('lifeos-live-v1', JSON.stringify({ version: 1, sessions: [], events: [], schedule: [], todos: [{ id: 'original', name: 'Existing synthetic task', due: '2026-11-26', done: false }] }));
        localStorage.setItem('legacy-task-placement-fixture', '1');
      }
    });
    await page.goto(origin + '/');
    await page.waitForFunction(() => window.__legacyStructureHeld && document.querySelector('#v136TaskManager #todoForm') && document.querySelector('#paTaskEditor'));
    const before = await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace()));
    assert(await page.evaluate(() => window.__releaseLegacyStructure()));
    await page.waitForFunction(() => document.getElementById('lo14SettingsHub'));
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    assert(await page.evaluate(() => !!document.querySelector('#v136TaskManager #todoForm')), 'A late legacy initializer must not move the existing task manager out of Plan');
    assert.equal(await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace())), before, 'Layout initialization must not change saved records');
    await page.locator('#lifeosNavigation [data-view="schedule"]').click();
    await page.locator('[data-v136-tab="tasks"]:visible').first().click();
    const details = page.locator('#paTaskEditor'); if (!(await details.evaluate(node => node.open))) await details.locator(':scope > summary').click();
    const toggle = page.locator('[data-lo-form-toggle="todoForm"]');
    if (await page.locator('#todoForm').isHidden()) await toggle.click();
    await page.locator('#todoName').fill('Synthetic legacy entry'); await page.locator('#todoForm button[type="submit"]').click();
    await page.waitForFunction(() => window.lifeosReadOnlyWorkspace().todos.some(task => task.name === 'Synthetic legacy entry'));
    const after = await page.evaluate(() => window.lifeosReadOnlyWorkspace());
    assert.equal(after.todos.filter(task => task.name === 'Synthetic legacy entry').length, 1);
    assert.deepEqual(after.todos.find(task => task.id === 'original'), JSON.parse(before).todos[0]);
    assert.deepEqual(after.sessions, []); assert.deepEqual(after.schedule, []);
    await page.waitForTimeout(250);assert(await page.locator('#todoForm').isHidden(),'A confirmed legacy save still closes its editor');
    await toggle.click();await page.locator('#todoName').fill('Synthetic follow-up entry');
    await page.evaluate(()=>{const form=document.getElementById('todoForm');form.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));const name=document.getElementById('todoName');name.value='Unfinished next draft';name.dispatchEvent(new Event('input',{bubbles:true}))});
    await page.waitForTimeout(250);assert(await page.locator('#todoForm').isVisible(),'A delayed close cannot hide a newer task draft');assert.equal(await page.locator('#todoName').inputValue(),'Unfinished next draft');
    assert.equal((await page.evaluate(()=>window.lifeosReadOnlyWorkspace())).todos.filter(task=>task.name==='Synthetic follow-up entry').length,1);
    await page.reload();
    await page.waitForFunction(() => window.__legacyStructureHeld && document.querySelector('#v136TaskManager #todoForm') && window.lifeosReadOnlyWorkspace);
    assert(await page.evaluate(() => window.__releaseLegacyStructure()));
    await page.waitForFunction(() => document.getElementById('lo14SettingsHub'));
    assert(await page.evaluate(() => !!document.querySelector('#v136TaskManager #todoForm')));
    const reloaded = await page.evaluate(() => window.lifeosReadOnlyWorkspace());
    assert.equal(reloaded.todos.filter(task => task.name === 'Synthetic legacy entry').length, 1, 'The legacy entry persists once after reload');
    assert.equal(reloaded.todos.filter(task => task.name === 'Synthetic follow-up entry').length, 1, 'The second explicit save persists once after reload');
    assert.deepEqual(reloaded.todos.find(task => task.id === 'original'), JSON.parse(before).todos[0]);
    assert.deepEqual(reloaded.sessions, []); assert.deepEqual(reloaded.schedule, []); assert.deepEqual(errors, []);
    console.log('PASS: late legacy layout initialization preserves the accessible Plan task manager');
  } finally { await context.close(); await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
