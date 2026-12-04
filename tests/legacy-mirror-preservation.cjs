'use strict';
// Browser-only synthetic fixtures. Every request is intercepted; no hosted data is used.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = process.cwd(), origin = 'https://lifeos-today-aplus-preview.onrender.com';
const first = { id: 'shared-id', name: 'Synthetic historical activity', status: 'finished', startAt: 1000, endAt: 2000, segments: [{ start: 1000, end: 2000 }] };
const duplicate = JSON.stringify({ version: 1, sessions: [first, { ...first, name: 'Another synthetic record' }], events: [], schedule: [] });
const overlappingSegments = JSON.stringify({ version: 1, sessions: [{ ...first, endAt: 3000, segments: [{ start: 1000, end: 2500 }, { start: 2000, end: 3000 }] }], events: [], schedule: [] });
const valid = JSON.stringify({ version: 1, sessions: [first], events: [], schedule: [] });
const divergent = JSON.stringify({ version: 1, sessions: [first, { ...first, id: 'other-tab', name: 'Another synthetic activity' }], events: [], schedule: [] });
const equivalent = JSON.stringify({ schedule: [], events: [], sessions: [first], version: 1, todos: [], nutritionSettings: {} });
const journal = JSON.stringify([{ id: 'synthetic-queued-change', createdAt: 3000, snapshot: JSON.parse(divergent) }]);
const metadata = JSON.stringify({ revision: 9, dirty: true });
const checkpoint = workspace => JSON.stringify({ format: 1, workspace: JSON.parse(workspace), journal: [], meta: { revision: null, dirty: false }, committedAt: 2000 });

(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    for (const fixture of [
      { name: 'duplicate identifiers', raw: duplicate },
      { name: 'overlapping segments within a session', raw: overlappingSegments },
      { name: 'malformed JSON', raw: '{"sessions":[' },
      { name: 'JSON null', raw: 'null' },
      { name: 'unreadable mirror with valid checkpoint', raw: duplicate, atomic: checkpoint(valid) },
      { name: 'different valid mirror with valid checkpoint', raw: divergent, atomic: checkpoint(valid) },
      { name: 'older valid mirror with newer checkpoint', raw: valid, atomic: checkpoint(divergent), journal, metadata },
      { name: 'different valid journal with matching workspace', raw: valid, atomic: checkpoint(valid), journal },
      { name: 'different sync metadata with matching workspace', raw: valid, atomic: checkpoint(valid), metadata },
      { name: 'invalid canonical checkpoint', raw: valid, atomic: checkpoint(duplicate), canonicalInvalid: true },
      { name: 'malformed canonical checkpoint', raw: valid, atomic: '{"format":', canonicalInvalid: true }
    ]) {
      const context = await browser.newContext({ viewport: { width: 393, height: 780 }, acceptDownloads: true });
      const page = await context.newPage(), requests = [], errors = [];
      page.on('dialog', dialog => dialog.accept());
      page.on('pageerror', error => errors.push(error.message));
      await page.route('**/*', route => {
        const request = route.request(), url = new URL(request.url());
        if (url.pathname.startsWith('/api/')) requests.push(request.method() + ' ' + url.pathname);
        const file = path.resolve(root, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
        if (url.origin === origin && request.method() === 'GET' && file.startsWith(root + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()) return route.fulfill({ path: file });
        return route.fulfill({ status: 404, body: 'offline synthetic fixture' });
      });
      await page.addInitScript(({ raw, atomic, journal, metadata }) => {
        if (sessionStorage.getItem('synthetic-fixture-initialized')) return;
        sessionStorage.setItem('synthetic-fixture-initialized', 'yes');
        localStorage.setItem('lifeos-live-v1', raw);
        if (atomic !== undefined) localStorage.setItem('lifeos-v4-stage21-atomic', atomic);
        if (journal !== undefined) localStorage.setItem('lifeos-v4-stage11-outbox', journal);
        if (metadata !== undefined) localStorage.setItem('lifeos-v4-sync-meta', metadata);
      }, { raw: fixture.raw, atomic: fixture.atomic, journal: fixture.journal, metadata: fixture.metadata });
      await page.goto(origin + '/');
      await page.waitForFunction(() => document.body.classList.contains('lo-ca-ready'));
      const original = await page.evaluate(() => ({ mirror: localStorage.getItem('lifeos-live-v1'), checkpoint: localStorage.getItem('lifeos-v4-stage21-atomic'), journal: localStorage.getItem('lifeos-v4-stage11-outbox'), metadata: localStorage.getItem('lifeos-v4-sync-meta') }));
      assert.equal(original.mirror, fixture.raw);
      await page.evaluate(() => { document.querySelector('#customName').value = 'New synthetic timer'; document.querySelector('#startCustom').click(); });
      const after = await page.evaluate(() => ({ mirror: localStorage.getItem('lifeos-live-v1'), checkpoint: localStorage.getItem('lifeos-v4-stage21-atomic'), journal: localStorage.getItem('lifeos-v4-stage11-outbox'), metadata: localStorage.getItem('lifeos-v4-sync-meta') }));
      assert.deepEqual(after, original, fixture.name + ': starting a timer must not replace unreadable historical data');
      assert(/recover|storage|backup/i.test(await page.locator('#status').innerText()), fixture.name + ': the blocked state must be visible');
      assert(await page.locator('#lifeosRecoveryWarning').isVisible(), fixture.name + ': the recovery warning remains visible on Today');
      if (['different valid mirror with valid checkpoint', 'older valid mirror with newer checkpoint', 'different valid journal with matching workspace', 'different sync metadata with matching workspace'].includes(fixture.name)) assert((await page.locator('#lifeosRecoveryWarning').innerText()).includes('copies differ'), fixture.name + ': the warning describes the actual problem');
      assert.equal(await page.getByText('Load synthetic test records').count(), 0, 'A blocked workspace is not presented as empty');
      if (['duplicate identifiers', 'different valid mirror with valid checkpoint'].includes(fixture.name)) {
        await page.setViewportSize({ width: 320, height: 600 });
        for (const view of ['tracking', 'schedule', 'goals', 'analytics', 'life', 'dashboard']) {
          await page.locator('#lifeosNavigation [data-view="' + view + '"]').click();
          const button = page.locator('#lifeosRecoveryWarning button');
          const ancestry = await button.evaluate(node => { const rows = []; for (let el = node; el; el = el.parentElement) rows.push({ tag: el.tagName, id: el.id, display: getComputedStyle(el).display, hidden: el.hidden }); return rows; });
          assert(await button.isVisible(), 'Recovery export remains visible in ' + view + ': ' + JSON.stringify(ancestry));
          await button.scrollIntoViewIfNeeded();
          assert(await button.evaluate(node => { const r = node.getBoundingClientRect(), hit = document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2); return r.height >= 44 && (hit === node || node.contains(hit)); }), 'Recovery export remains reachable in ' + view);
        }
        await page.setViewportSize({ width: 393, height: 780 });
      }
      await page.evaluate(() => { document.querySelector('#syncToken').value = 'synthetic-token'; document.querySelector('#connectSync').click(); });
      await page.waitForTimeout(250);
      assert(!requests.some(request => request.startsWith('PUT ') || request.startsWith('POST ')), fixture.name + ': blocked data must not upload');
      const downloadPromise = page.waitForEvent('download');
      await page.locator('#lifeosRecoveryWarning button').click();
      const download = await downloadPromise;
      const bundle = JSON.parse(await fs.promises.readFile(await download.path(), 'utf8'));
      assert.equal(bundle.workspaceMirrorRaw, fixture.raw, fixture.name + ': recovery export must contain the exact original mirror bytes');
      if (fixture.journal) assert.equal(bundle.offlineJournalRaw, fixture.journal, fixture.name + ': recovery export retains the legacy journal');
      if (fixture.metadata) assert.equal(bundle.syncMetadataRaw, fixture.metadata, fixture.name + ': recovery export retains the legacy sync metadata');
      if (fixture.canonicalInvalid) assert.equal(bundle.atomicCheckpointRaw, fixture.atomic, fixture.name + ': recovery export must retain the exact original checkpoint bytes');
      assert(bundle.atomicCheckpointIssue, fixture.name + ': the incomplete workspace must be marked unsafe for ordinary restore');
      assert(!JSON.stringify(bundle).includes('synthetic-token'), 'Recovery exports must not contain sync credentials');
      assert.equal(await page.evaluate(bundle => window.LifeOSRecoveryImportV218.inspect(bundle).ok, bundle), false, 'An incomplete bundle cannot be mistaken for a complete workspace');
      await page.waitForFunction(() => !document.querySelector('#exportRecovery').disabled);
      const legacyBackupPromise = page.waitForEvent('download');
      await page.evaluate(() => document.querySelector('#backup').click());
      const legacyBackup = JSON.parse(await fs.promises.readFile(await (await legacyBackupPromise).path(), 'utf8'));
      assert.equal(legacyBackup.workspaceMirrorRaw, fixture.raw, 'The ordinary backup action must not export an empty workspace as a complete backup');
      await page.waitForFunction(() => !document.querySelector('#exportRecovery').disabled);
      const surfacedBackupPromise = page.waitForEvent('download');
      await page.evaluate(() => document.querySelector('#lifeosV150LegacyExportButton').click());
      const surfacedBackup = JSON.parse(await fs.promises.readFile(await (await surfacedBackupPromise).path(), 'utf8'));
      assert.equal(surfacedBackup.format, 'lifeos-recovery-v1', 'Blocked legacy export must fall back to a recovery bundle');
      assert.equal(surfacedBackup.workspaceMirrorRaw, fixture.raw, 'Surfaced export preserves unreadable original bytes');
      assert(!JSON.stringify(surfacedBackup).includes('synthetic-token'), 'Surfaced recovery export excludes sync credentials');
      await page.locator('#lifeosV150File').setInputFiles({ name: 'synthetic-recovery.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(bundle)) });
      await page.waitForFunction(() => /unreadable original data/i.test(document.querySelector('#lifeosV150Preview')?.textContent || ''));
      assert.equal(await page.locator('#lifeosV150Commit').isDisabled(), true, 'The reviewed merge also refuses an incomplete bundle');
      await page.reload();
      await page.waitForFunction(() => document.body.classList.contains('lo-ca-ready'));
      assert.deepEqual(await page.evaluate(() => ({ mirror: localStorage.getItem('lifeos-live-v1'), checkpoint: localStorage.getItem('lifeos-v4-stage21-atomic'), journal: localStorage.getItem('lifeos-v4-stage11-outbox'), metadata: localStorage.getItem('lifeos-v4-sync-meta') })), original, fixture.name + ': reload retains the original recovery bytes');
      assert(await page.locator('#lifeosRecoveryWarning').isVisible());
      assert.deepEqual(errors, []);
      await context.close();
    }
    for (const fixture of [{ name: 'valid legacy workspace', raw: valid }, { name: 'equivalent reordered mirror and checkpoint', raw: equivalent, atomic: checkpoint(valid), journal: '[]', metadata: '{"dirty":false,"revision":null}' }, { name: 'new empty workspace', raw: null }]) {
      const context = await browser.newContext();
      const page = await context.newPage();
      page.on('dialog', dialog => dialog.accept());
      await page.route('**/*', route => {
        const request = route.request(), url = new URL(request.url());
        const file = path.resolve(root, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
        if (url.origin === origin && request.method() === 'GET' && file.startsWith(root + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()) return route.fulfill({ path: file });
        return route.fulfill({ status: 404, body: 'offline synthetic fixture' });
      });
      if (fixture.raw !== null) await page.addInitScript(raw => localStorage.setItem('lifeos-live-v1', raw), fixture.raw);
      if (fixture.atomic) await page.addInitScript(raw => localStorage.setItem('lifeos-v4-stage21-atomic', raw), fixture.atomic);
      if (fixture.journal) await page.addInitScript(raw => localStorage.setItem('lifeos-v4-stage11-outbox', raw), fixture.journal);
      if (fixture.metadata) await page.addInitScript(raw => localStorage.setItem('lifeos-v4-sync-meta', raw), fixture.metadata);
      await page.goto(origin + '/');
      await page.waitForFunction(() => document.body.classList.contains('lo-ca-ready'));
      await page.evaluate(() => { document.querySelector('#customName').value = 'New synthetic timer'; document.querySelector('#startCustom').click(); });
      const workspace = await page.evaluate(() => window.lifeosReadOnlyWorkspace());
      assert(workspace.sessions.some(record => record.name === 'New synthetic timer'), fixture.name + ': ordinary recording must continue working');
      if (fixture.raw) assert(workspace.sessions.some(record => record.name === first.name), 'Valid historical record remains present');
      await context.close();
    }
    console.log('Unreadable legacy mirror preservation and recovery export passed');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
