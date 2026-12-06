'use strict';
// Reviewed recovery UI + HTTP sync against a fresh SQLite database or an explicitly
// guarded disposable local PostgreSQL fixture. Never connects to Render or personal accounts.
const { chromium } = require('playwright');
const assert = require('node:assert/strict'), crypto = require('node:crypto');
const fs = require('node:fs'), net = require('node:net'), os = require('node:os'), path = require('node:path');
const { spawn } = require('node:child_process');
const root = path.resolve(__dirname, '..');

async function freePort() {
  const server = net.createServer();
  await new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  return port;
}

(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lifeos-two-ui-'));
  const port = await freePort(), origin = 'http://127.0.0.1:' + port;
  const username = 'isolated-' + crypto.randomBytes(8).toString('hex');
  const password = crypto.randomBytes(24).toString('base64url'), token = crypto.randomBytes(32).toString('base64url');
  const postgres = process.env.LIFEOS_SYNTHETIC_LOCAL_PG_URL || '';
  if (postgres) {
    const parsed = new URL(postgres);
    if (process.env.LIFEOS_SYNTHETIC_LOCAL_PG_CONFIRMED !== '1' ||
        !['postgres:', 'postgresql:'].includes(parsed.protocol) || parsed.hostname !== '127.0.0.1' ||
        parsed.port !== '5432' || parsed.pathname !== '/lifeos_review_synthetic' ||
        parsed.username !== 'synthetic' || parsed.password !== 'synthetic-only' || parsed.search || parsed.hash)
      throw Error('Only the explicitly confirmed disposable local synthetic PostgreSQL fixture may be used');
  }
  const env = { PATH: process.env.PATH, LANG: process.env.LANG || 'C.UTF-8', PYTHONUNBUFFERED: '1', PYTHONDONTWRITEBYTECODE: '1',
    PORT: String(port), LIFEOS_DB: path.join(dir, 'disposable.sqlite3'), LIFEOS_DATABASE_URL: postgres,
    LIFEOS_ACCOUNT_API_ENABLED: '0', LIFEOS_BETA_ACCOUNT_ENABLED: '0', LIFEOS_USERNAME: username, LIFEOS_PASSWORD: password, LIFEOS_TOKEN: token };
  const server = spawn('python3', [path.join(root, 'server.py')], { cwd: root, env, stdio: 'ignore' });
  const contexts = [], errors = [];
  let browser;
  const fixture = { version: 1, sessions: [{ id: 'synthetic-baseline', name: 'Baseline reading', status: 'finished',
    startAt: 1795600000000, endAt: 1795600060000, segments: [{ start: 1795600000000, end: 1795600060000 }],
    precision: 'measured' }], events: [], schedule: [], todos: [], goals: [], personalLogs: [] };
  const headers = { 'X-LifeOS-Token': token };
  async function login(context) {
    const page = await context.newPage(); page.on('pageerror', error => errors.push(error.message));
    page.on('dialog', dialog => dialog.accept());
    await page.goto(origin + '/login');
    await page.locator('#username').fill(username); await page.locator('#password').fill(password);
    await page.getByRole('button', { name: 'Sign in securely' }).click();
    await page.waitForFunction(() => document.body?.classList.contains('lo-ca-ready'));
    return page;
  }
  async function settings(page) {
    await page.locator('#lifeosNavigation [data-view="schedule"]').click();
    await page.waitForSelector('#lifeosPlanOverview[data-ready="true"]');
    const menu = page.locator('.pov-settings');
    if (!(await menu.evaluate(node => node.open))) await menu.locator('summary').click();
    await page.locator('[data-pov-settings]').click();
    await page.waitForFunction(() => document.body.dataset.lifeosView === 'settings');
    const cloud = page.locator('#cloudSyncPanel');
    if (await cloud.locator('.lo-advanced-toggle').getAttribute('aria-expanded') === 'false') await cloud.locator('.lo-advanced-toggle').click();
    await page.locator('#syncToken').fill(token);
  }
  async function adopt(page) {
    const downloads = []; page.on('download', download => downloads.push(download));
    await settings(page); await page.locator('#connectSync').click();
    await page.waitForFunction(() => /queue has no trusted base revision|server has saved data/.test(document.querySelector('#syncStatus')?.textContent || ''));
    if ((await page.locator('#syncStatus').innerText()).includes('queue has no trusted base revision')) {
      await page.locator('#lo234-review').click();
      await page.waitForFunction(() => !document.querySelector('#lo234-adopt-button')?.disabled);
      assert.equal(downloads.length, 2, 'Both synthetic recovery copies are requested before adoption');
      await page.locator('#lo234-adopt-button').click(); await page.locator('#lo239-backups').check();
      await page.locator('#lo239-phrase').fill('RESTORE SERVER'); await page.locator('#lo239-approve').click();
      await page.waitForFunction(() => document.querySelector('#syncStatus')?.textContent.includes('Server history restored locally'));
      await page.locator('#connectSync').click();
      await page.waitForFunction(() => document.querySelector('#syncStatus')?.textContent.includes('server has saved data'));
    } else {
      const local = await page.evaluate(() => JSON.parse(localStorage.getItem('lifeos-v4-stage21-atomic')));
      assert.equal((await page.evaluate(() => window.lifeosReadOnlyWorkspace())).sessions.length, 0, 'Only a fresh synthetic device can load directly');
      if (local) { assert.equal(local.journal.length, 0); assert.equal(local.meta.dirty, false); }
    }
    await page.locator('#pullSync').click();
    await page.waitForFunction(() => document.querySelector('#syncStatus')?.textContent.includes('Loaded from server'));
    await page.waitForFunction(() => window.lifeosReadOnlyWorkspace().sessions.some(item => item.id === 'synthetic-baseline'));
  }
  try {
    for (let attempt = 0; attempt < 80; attempt++) {
      if (server.exitCode !== null) throw Error('Disposable server exited before becoming ready');
      try { if ((await fetch(origin + '/healthz')).ok) break; } catch (_) {}
      if (attempt === 79) throw Error('Disposable server did not become ready');
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    browser = await chromium.launch({ headless: true });
    for (let i = 0; i < 2; i++) {
      const context = await browser.newContext({ viewport: { width: 393, height: 780 }, isMobile: true, hasTouch: true, acceptDownloads: true });
      await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
      contexts.push(context);
    }
    const a = await login(contexts[0]), b = await login(contexts[1]);
    if (process.env.TEST_THEME === 'light') {
      for (const page of [a, b]) await page.evaluate(() => document.querySelector('.lifeos-theme-toggle').click());
    }
    const seeded = await contexts[0].request.put(origin + '/api/state', { headers, data: { revision: 0, data: fixture } });
    assert.equal(seeded.status(), 200); assert.equal((await seeded.json()).revision, 1);
    await adopt(a); await adopt(b);

    // B creates one finished past activity offline while A independently
    // publishes a different finished activity. No personal server is involved.
    async function past(page, name) {
      await page.locator('#lifeosNavigation [data-view="tracking"]').click();
      await page.locator('[data-ca-tab="history"]').click();
      await page.locator('#caHistory [data-ca-sheet="past"]').click();
      const form = page.locator('#loCADialog');
      // A fixed ordinary winter day avoids clock-change ambiguity and is always in the past for this release.
      const times = ['2025-01-15T10:00', '2025-01-15T11:00'];
      await form.locator('#caPastName').fill(name);
      await form.locator('#caPastStart').fill(times[0]);
      await form.locator('#caPastEnd').fill(times[1]);
      await form.locator('[data-ca-save-past]').click();
      await form.getByText('Activity saved', { exact: true }).waitFor({ state: 'visible' });
      const item = await page.evaluate(value => window.lifeosReadOnlyWorkspace().sessions.find(x => x.name === value), name);
      assert(item && item.status === 'finished');
      await form.getByRole('button', { name: 'View in History' }).click();
      return item;
    }
    let offline = true;
    await contexts[1].route(origin + '/api/state', route => offline ? route.abort('failed') : route.continue());
    const itemB = await past(b, 'Synthetic device B past activity');
    await b.waitForFunction(() => JSON.parse(localStorage.getItem('lifeos-v4-stage21-atomic')).journal.length > 0);
    const itemA = await past(a, 'Synthetic device A past activity');
    await a.waitForFunction(() => {
      const state = JSON.parse(localStorage.getItem('lifeos-v4-stage21-atomic'));
      return state.meta.revision > 1 && !state.meta.dirty && state.journal.length === 0;
    }, null, { timeout: 20000 });
    const remoteBefore = await (await contexts[0].request.get(origin + '/api/state', { headers })).json();
    assert.deepEqual(remoteBefore.data.sessions.find(x => x.id === itemA.id), itemA);
    assert(!remoteBefore.data.sessions.some(x => x.id === itemB.id));
    offline = false;
    await settings(b); await b.locator('#connectSync').click();
    await b.waitForFunction(() => document.querySelector('#syncStatus')?.textContent.includes('SYNC CONFLICT'), null, { timeout: 10000 });
    const localBefore = await b.evaluate(() => JSON.parse(localStorage.getItem('lifeos-v4-stage21-atomic')));
    assert(localBefore.meta.dirty && localBefore.journal.length > 0);
    assert.deepEqual(localBefore.workspace.sessions.find(x => x.id === itemB.id), itemB);
    assert.deepEqual(await (await contexts[0].request.get(origin + '/api/state', { headers })).json(), remoteBefore);

    // Only reviewed missing activity IDs may be added to the latest server copy.
    const downloads = []; b.on('download', item => downloads.push(item));
    await b.locator('#lo242-review-publish').click();
    await b.waitForFunction(() => !document.querySelector('#lo242-publish')?.disabled);
    assert.match(await b.locator('#lo242-status').innerText(), /1 missing sessions/);
    // A saves another record after B's read-only review. B must reject that
    // stale review without opening a confirmation or changing either copy.
    const itemA2 = await past(a, 'Synthetic device A later activity');
    await a.waitForFunction(revision => {
      const state = JSON.parse(localStorage.getItem('lifeos-v4-stage21-atomic'));
      return state.meta.revision > revision && !state.meta.dirty && state.journal.length === 0;
    }, remoteBefore.revision, { timeout: 20000 });
    const remoteCurrent = await (await contexts[0].request.get(origin + '/api/state', { headers })).json();
    assert.deepEqual(remoteCurrent.data.sessions.find(x => x.id === itemA2.id), itemA2);
    await b.locator('#lo242-publish').click();
    await b.waitForFunction(() => document.querySelector('#lo242-status')?.textContent.includes('Repeat read-only comparison'));
    assert.equal(downloads.length, 0);
    assert.deepEqual(await b.evaluate(() => JSON.parse(localStorage.getItem('lifeos-v4-stage21-atomic'))), localBefore);
    assert.deepEqual(await (await contexts[0].request.get(origin + '/api/state', { headers })).json(), remoteCurrent);

    // Cancellation after backup must still leave both copies and the queue intact.
    await b.locator('#lo242-review-publish').click();
    await b.waitForFunction(() => !document.querySelector('#lo242-publish')?.disabled);
    await b.locator('#lo242-publish').click();
    const publish = b.locator('#lo242-confirm'); await publish.waitFor({ state: 'visible' });
    assert.equal(downloads.length, 2, 'Both temporary source and server backups were requested');
    for (const download of downloads) assert(!((await fs.promises.readFile(await download.path(), 'utf8')).includes(token)), 'Backups must exclude the synthetic sync token');
    await publish.locator('#lo242-cancel').click();
    assert.match(await b.locator('#lo242-status').innerText(), /Cancelled/);
    assert.deepEqual(await b.evaluate(() => JSON.parse(localStorage.getItem('lifeos-v4-stage21-atomic'))), localBefore);
    assert.deepEqual(await (await contexts[0].request.get(origin + '/api/state', { headers })).json(), remoteCurrent);
    await b.locator('#lo242-review-publish').click();
    await b.waitForFunction(() => !document.querySelector('#lo242-publish')?.disabled);
    await b.locator('#lo242-publish').click(); await publish.waitFor({ state: 'visible' });
    assert.equal(downloads.length, 4);
    await publish.locator('#lo242-backup-ack').check();
    await publish.locator('#lo242-phrase').fill('PUBLISH MISSING');
    await publish.locator('#lo242-approve').click();
    await b.waitForFunction(() => document.querySelector('#lo242-status')?.textContent.includes('Published 1 sessions'));
    const published = await (await contexts[0].request.get(origin + '/api/state', { headers })).json();
    assert.equal(published.revision, remoteCurrent.revision + 1);
    const expected = structuredClone(remoteCurrent.data);
    for (const kind of ['sessions', 'events']) {
      const existing = new Set(expected[kind].map(x => x.id));
      expected[kind].push(...localBefore.workspace[kind].filter(x => !existing.has(x.id)));
    }
    assert.deepEqual(published.data, expected, 'Only previously absent activity IDs were appended; every other server field is preserved');
    assert.deepEqual(published.data.sessions.find(x => x.id === itemA.id), itemA);
    assert.deepEqual(published.data.sessions.find(x => x.id === itemA2.id), itemA2);
    assert.deepEqual(published.data.sessions.find(x => x.id === itemB.id), itemB);
    assert.deepEqual(await b.evaluate(() => JSON.parse(localStorage.getItem('lifeos-v4-stage21-atomic'))), localBefore, 'Publishing leaves the local journal intact');

    // A pending journal can only be archived after all its snapshots are
    // demonstrably represented on the server and two backups are reviewed.
    await b.locator('#lo244-review').click();
    await b.waitForFunction(() => /ELIGIBLE|BLOCKED|failed/i.test(document.querySelector('#lo244-status')?.textContent || ''));
    const report = await b.locator('#lo244-status').innerText();
    assert.match(report, /ELIGIBLE/, 'The reviewed server contains every local and queued record: '+report);
    await b.locator('#lo244-update').click();
    const adoptDialog = b.locator('#lo244-modal'); await adoptDialog.waitFor({ state: 'visible' });
    assert.equal(downloads.length, 6, 'Both pending-journal and server backups were requested');
    const archive = JSON.parse(await fs.promises.readFile(await downloads[4].path(), 'utf8'));
    assert(archive.queue.length > 0 && archive.workspace.sessions.some(x => x.id === itemB.id));
    assert(!JSON.stringify(archive).includes(token));
    await adoptDialog.locator('#lo244-cancel').click();
    assert.match(await b.locator('#lo244-status').innerText(), /Cancelled/);
    assert.deepEqual(await b.evaluate(() => JSON.parse(localStorage.getItem('lifeos-v4-stage21-atomic'))), localBefore);
    assert.deepEqual(await (await contexts[0].request.get(origin + '/api/state', { headers })).json(), published);
    await b.locator('#lo244-review').click();
    await b.waitForFunction(() => !document.querySelector('#lo244-update')?.disabled);
    await b.locator('#lo244-update').click(); await adoptDialog.waitFor({ state: 'visible' });
    assert.equal(downloads.length, 8);
    for (const download of downloads) assert(!((await fs.promises.readFile(await download.path(), 'utf8')).includes(token)), 'No recovery backup may contain the synthetic sync token');
    await adoptDialog.locator('#lo244-ack').check();
    await adoptDialog.locator('#lo244-phrase').fill('UPDATE SAFELY');
    await adoptDialog.locator('#lo244-yes').click();
    await b.waitForFunction(() => document.querySelector('#lo244-status')?.textContent.includes('SUCCESS: Adopted server revision'));
    const adopted = await b.evaluate(() => JSON.parse(localStorage.getItem('lifeos-v4-stage21-atomic')));
    assert.equal(adopted.meta.revision, published.revision);
    assert.equal(adopted.meta.dirty, false); assert.equal(adopted.journal.length, 0);
    assert.deepEqual(adopted.workspace.sessions.find(x => x.id === itemA.id), itemA);
    assert.deepEqual(adopted.workspace.sessions.find(x => x.id === itemA2.id), itemA2);
    assert.deepEqual(adopted.workspace.sessions.find(x => x.id === itemB.id), itemB);
    assert.deepEqual(await (await contexts[0].request.get(origin + '/api/state', { headers })).json(), published, 'Local adoption leaves server unchanged');
    await b.reload(); await b.waitForFunction(() => document.body?.classList.contains('lo-ca-ready') && window.lifeosReadOnlyWorkspace);
    const reloaded = await b.evaluate(() => window.lifeosReadOnlyWorkspace());
    assert.deepEqual(reloaded.sessions.find(x => x.id === itemA.id), itemA);
    assert.deepEqual(reloaded.sessions.find(x => x.id === itemA2.id), itemA2);
    assert.deepEqual(reloaded.sessions.find(x => x.id === itemB.id), itemB);
    assert.equal(reloaded.sessions.filter(x => [itemA.id, itemA2.id, itemB.id].includes(x.id)).length, 3);

    // An older queued snapshot of a timer can differ from its final record.
    // Publishing the final missing ID must not make that earlier journal safe
    // to discard: the current UI must fail closed and preserve the queue.
    await settings(b); await b.locator('#connectSync').click();
    await b.waitForFunction(() => document.querySelector('#syncStatus')?.textContent.includes('server has saved data'));
    await b.locator('#pullSync').click();
    await b.waitForFunction(() => document.querySelector('#syncStatus')?.textContent.includes('Loaded from server'));
    assert.equal(downloads.length, 9, 'Explicit Load requested a local backup before replacing the synthetic copy');
    assert(!((await fs.promises.readFile(await downloads[8].path(), 'utf8')).includes(token)));
    offline = true;
    await b.locator('#lifeosNavigation [data-view="tracking"]').click();
    await b.locator('#caLive [data-ca-sheet="start"]').first().click();
    await b.locator('#caCustomName').fill('Synthetic offline timer');
    await b.locator('#loCADialog [data-ca-custom-start]').click();
    await b.waitForFunction(() => window.lifeosReadOnlyWorkspace().sessions.some(x => x.name === 'Synthetic offline timer' && x.status === 'running'));
    const timer = await b.evaluate(() => window.lifeosReadOnlyWorkspace().sessions.find(x => x.name === 'Synthetic offline timer'));
    const finish = b.locator('#caLive [data-ca-act="finish"][data-ca-id="' + timer.id + '"]');
    await finish.click(); await finish.click();
    await b.waitForFunction(id => window.lifeosReadOnlyWorkspace().sessions.find(x => x.id === id)?.status === 'finished', timer.id);
    if (await b.locator('#activityDetailsModal').isVisible()) await b.locator('#loDetailSkip').click();
    await b.waitForFunction(() => JSON.parse(localStorage.getItem('lifeos-v4-stage21-atomic')).journal.length >= 2);
    const queuedTimer = await b.evaluate(() => JSON.parse(localStorage.getItem('lifeos-v4-stage21-atomic')));
    assert(queuedTimer.journal.length >= 2 && queuedTimer.meta.dirty);
    const changedRemote = structuredClone(published.data);
    const remoteOnly = { id: 'synthetic-later-remote', name: 'Synthetic remote-only activity', status: 'finished',
      startAt: 1736935200000, endAt: 1736938800000, segments: [{ start: 1736935200000, end: 1736938800000 }] };
    changedRemote.sessions.push(remoteOnly);
    const update = await contexts[0].request.put(origin + '/api/state', { headers, data: { revision: published.revision, data: changedRemote } });
    assert.equal(update.status(), 200);
    const newerRemote = await (await contexts[0].request.get(origin + '/api/state', { headers })).json();
    offline = false; await settings(b); await b.locator('#connectSync').click();
    await b.waitForFunction(() => document.querySelector('#syncStatus')?.textContent.includes('SYNC CONFLICT'));
    await b.locator('#lo242-review-publish').click();
    await b.waitForFunction(() => !document.querySelector('#lo242-publish')?.disabled);
    const beforeTimerDownloads = downloads.length;
    await b.locator('#lo242-publish').click(); await publish.waitFor({ state: 'visible' });
    assert.equal(downloads.length, beforeTimerDownloads + 2, 'Timer publication requests both backups');
    for (const download of downloads.slice(beforeTimerDownloads)) assert(!((await fs.promises.readFile(await download.path(), 'utf8')).includes(token)), 'Timer recovery backups must exclude the synthetic sync token');
    await publish.locator('#lo242-backup-ack').check();
    await publish.locator('#lo242-phrase').fill('PUBLISH MISSING');
    await publish.locator('#lo242-approve').click();
    await b.waitForFunction(() => document.querySelector('#lo242-status')?.textContent.includes('Published 1 sessions'));
    const afterTimerPublish = await (await contexts[0].request.get(origin + '/api/state', { headers })).json();
    assert.equal(afterTimerPublish.revision, newerRemote.revision + 1);
    const timerExpected = structuredClone(newerRemote.data);
    for (const kind of ['sessions', 'events']) {
      const existing = new Set(timerExpected[kind].map(x => x.id));
      timerExpected[kind].push(...queuedTimer.workspace[kind].filter(x => !existing.has(x.id)));
    }
    assert.deepEqual(afterTimerPublish.data, timerExpected, 'Timer publication preserves every unrelated server field');
    assert.deepEqual(afterTimerPublish.data.sessions.find(x => x.id === remoteOnly.id), remoteOnly);
    assert.deepEqual(await b.evaluate(() => JSON.parse(localStorage.getItem('lifeos-v4-stage21-atomic'))), queuedTimer);
    await b.locator('#lo244-review').click();
    await b.waitForFunction(() => /ELIGIBLE|BLOCKED|failed/i.test(document.querySelector('#lo244-status')?.textContent || ''));
    const blockedReport = await b.locator('#lo244-status').innerText();
    assert.match(blockedReport, /BLOCKED/);
    assert.match(blockedReport, /Queued snapshots with unsynchronized differences: [1-9]/);
    assert(await b.locator('#lo244-update').isDisabled(), 'Divergent pending snapshots cannot be cleared');
    assert.deepEqual(await b.evaluate(() => JSON.parse(localStorage.getItem('lifeos-v4-stage21-atomic'))), queuedTimer);
    assert.deepEqual(await (await contexts[0].request.get(origin + '/api/state', { headers })).json(), afterTimerPublish);
    await b.reload(); await b.waitForFunction(() => document.body?.classList.contains('lo-ca-ready') && window.lifeosReadOnlyWorkspace);
    assert.deepEqual(await b.evaluate(() => JSON.parse(localStorage.getItem('lifeos-v4-stage21-atomic'))), queuedTimer, 'Blocked queue survives reload');
    assert.deepEqual(errors, []);
    console.log('PASS: two isolated browsers reject stale review, preserve cancellations, reconcile reviewed activities and retain divergent queued timer snapshots (' + (process.env.TEST_THEME || 'dark') + ')');
  } finally {
    for (const context of contexts) await context.close();
    if (browser) await browser.close();
    server.kill('SIGTERM'); await new Promise(resolve => server.exitCode !== null ? resolve() : server.once('exit', resolve));
    fs.rmSync(dir, { recursive: true, force: true });
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
