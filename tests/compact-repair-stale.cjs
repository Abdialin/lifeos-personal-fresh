'use strict';
// Two tabs share only synthetic local storage. All requests are intercepted.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = process.cwd(), origin = 'https://lifeos-today-aplus-preview.onrender.com';

(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 393, height: 780 } });
  const errors = [];
  // The dedicated synthetic Preview seeds a blank origin. This test instead
  // needs a deliberately empty synthetic workspace before its two-tab race.
  await context.addInitScript(() => {
    if (localStorage.getItem('synthetic-compact-fixture')) return;
    localStorage.setItem('lifeos-live-v1', JSON.stringify({version:1,sessions:[],events:[],schedule:[],todos:[]}));
    localStorage.setItem('synthetic-compact-fixture','1');
  });
  await context.route('**/*', route => {
    const request = route.request(), url = new URL(request.url());
    const file = path.resolve(root, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
    if (url.origin === origin && request.method() === 'GET' && file.startsWith(root + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()) return route.fulfill({ path: file });
    return route.fulfill({ status: 404, body: 'offline synthetic fixture' });
  });
  const open = async () => {
    const page = await context.newPage();
    page.on('pageerror', error => errors.push(error.message));
    page.on('dialog', dialog => dialog.accept());
    await page.goto(origin + '/');
    await page.waitForFunction(() => document.body.classList.contains('lo-ca-ready') && window.lifeosReadOnlyWorkspace);
    return page;
  };
  const start = (page, name) => page.evaluate(name => { document.querySelector('#customName').value = name; document.querySelector('#startCustom').click(); }, name);
  const copies = page => page.evaluate(() => ({ checkpoint: localStorage.getItem('lifeos-v4-stage21-atomic'), mirror: localStorage.getItem('lifeos-live-v1'), journal: localStorage.getItem('lifeos-v4-stage11-outbox') }));
  try {
    const first = await open();
    await start(first, 'First synthetic timer');
    assert.equal((await first.evaluate(() => window.lifeosReadOnlyWorkspace().sessions)).length, 1);
    const second = await open();
    const original = await copies(first);
    await first.evaluate(() => document.querySelector('#repairCompactStorage').click());
    await first.getByRole('dialog', { name: 'Confirm backup is saved' }).getByRole('button', { name: 'Cancel — keep my data' }).click();
    assert.deepEqual(await copies(first), original, 'Cancelling repair must preserve all reviewed copies');
    await first.evaluate(() => document.querySelector('#repairCompactStorage').click());
    await first.getByRole('dialog', { name: 'Confirm backup is saved' }).getByRole('button', { name: 'I have verified my backup' }).click();
    const confirmRepair = first.getByRole('dialog', { name: 'Confirm compact storage repair' });
    await confirmRepair.waitFor();
    await start(second, 'Second synthetic timer');
    assert.equal((await second.evaluate(() => window.lifeosReadOnlyWorkspace().sessions)).length, 2);
    const newer = await copies(second);
    await first.waitForFunction(() => document.querySelector('#status').textContent.includes('older data'));
    await confirmRepair.getByRole('button', { name: 'Repair local storage' }).click();
    assert.deepEqual(await copies(second), newer, 'A repair approved on an older tab must not replace a newer checkpoint or its mirrors');
    assert(/changed|older|review/i.test(await first.locator('#compactRepairStatus').innerText()), 'The stale repair reports that no data was changed');
    await second.reload();
    await second.waitForFunction(() => window.lifeosReadOnlyWorkspace?.().sessions.length === 2);
    assert.deepEqual((await second.evaluate(() => window.lifeosReadOnlyWorkspace().sessions.map(s => s.name))).sort(), ['First synthetic timer', 'Second synthetic timer']);

    // A compatibility journal can change independently of the checkpoint.
    // The exact copy reviewed before consent must still be present afterwards.
    const approved = await copies(second);
    await second.evaluate(() => document.querySelector('#repairCompactStorage').click());
    await second.getByRole('dialog', { name: 'Confirm backup is saved' }).getByRole('button', { name: 'I have verified my backup' }).click();
    const journalDialog = second.getByRole('dialog', { name: 'Confirm compact storage repair' });
    await journalDialog.waitFor();
    await second.evaluate(() => { const key = 'lifeos-v4-stage11-outbox', journal = JSON.parse(localStorage.getItem(key)); journal.push({ id: 'changed-during-review', createdAt: Date.now(), snapshot: window.lifeosReadOnlyWorkspace() }); localStorage.setItem(key, JSON.stringify(journal)); });
    const changedJournal = await copies(second);
    await journalDialog.getByRole('button', { name: 'Repair local storage' }).click();
    assert.deepEqual(await copies(second), changedJournal, 'A changed journal is never removed after stale consent');
    assert(/changed/i.test(await second.locator('#compactRepairStatus').innerText()));
    // Restore only this test's synthetic mirror, then exercise approved repair.
    await second.evaluate(raw => localStorage.setItem('lifeos-v4-stage11-outbox', raw), approved.journal);
    await second.evaluate(() => document.querySelector('#repairCompactStorage').click());
    await second.getByRole('dialog', { name: 'Confirm backup is saved' }).getByRole('button', { name: 'I have verified my backup' }).click();
    await second.getByRole('dialog', { name: 'Confirm compact storage repair' }).getByRole('button', { name: 'Repair local storage' }).click();
    const compact = await second.evaluate(() => window.LifeOSCompactRecovery.unpack(JSON.parse(localStorage.getItem('lifeos-v4-stage21-atomic'))));
    const prior = JSON.parse(approved.checkpoint);
    assert.deepEqual(compact.workspace, prior.workspace, 'Approved compaction retains every activity');
    assert.deepEqual(compact.journal, prior.journal, 'Approved compaction retains every queued snapshot');
    assert.deepEqual(compact.meta, prior.meta, 'Approved compaction retains synchronization metadata');
    assert(/verified/i.test(await second.locator('#compactRepairStatus').innerText()));
    await second.reload();
    await second.waitForFunction(() => window.lifeosReadOnlyWorkspace?.().sessions.length === 2);
    assert.deepEqual(errors, []);
    console.log('Compact repair preserves newer tabs and journals, and verifies approved compaction');
  } finally { await context.close(); await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
