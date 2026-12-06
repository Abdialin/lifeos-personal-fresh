'use strict';
// Offline synthetic regression: an earlier photo confirmation must not erase a newer write.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = process.cwd(), origin = 'https://lifeos-today-aplus-preview.onrender.com';
const serve = route => {
  const request = route.request(), url = new URL(request.url());
  const file = path.resolve(root, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
  if (url.origin === origin && request.method() === 'GET' && file.startsWith(root + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()) return route.fulfill({ path: file });
  return route.fulfill({ status: 404, body: 'offline synthetic photo fixture' });
};
async function photo(page) {
  return page.evaluate(() => new Promise((resolve, reject) => {
    const request = indexedDB.open('lifeos-meal-photos-v1', 1);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result, get = db.transaction('photos', 'readonly').objectStore('photos').get('meal');
      get.onsuccess = async () => { const value = get.result; const data = value ? await value.text() : null; db.close(); resolve({ name: value?.name || null, data }); };
      get.onerror = () => reject(get.error);
    };
  }));
}
(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    for (const theme of ['dark', 'light']) {
      const context = await browser.newContext({ viewport: { width: 393, height: 780 }, isMobile: true, hasTouch: true, timezoneId: 'Europe/Stockholm' });
      const page = await context.newPage(), errors = [];
      try {
        page.on('pageerror', error => errors.push(error.message));
        let workerQueuedResolve; const workerQueued = new Promise(resolve => { workerQueuedResolve = resolve; });
        page.on('console', message => { if (message.text() === 'SYNTHETIC_PHOTO_WRITE_QUEUED') workerQueuedResolve(); });
        await page.route('**/*', serve);
        const fixed = new Date('2026-11-26T16:00:00+01:00');
        await page.clock.install({ time: fixed }); await page.clock.setFixedTime(fixed);
        await page.addInitScript(() => {
          const start = Date.parse('2026-11-26T12:00:00+01:00'), end = start + 1800000;
          localStorage.setItem('lifeos-live-v1', JSON.stringify({ version: 1, sessions: [{ id: 'meal', name: 'Dinner', status: 'finished', startAt: start, endAt: end, createdAt: start, segments: [{ start, end }] }], events: [], schedule: [], todos: [], goals: [], meals: [{ id: 'meal-record', date: '2026-11-26', name: 'Synthetic dinner', sessionId: 'meal', calories: 500 }] }));
        });
        await page.goto(origin + '/');
        await page.waitForFunction(() => document.body.classList.contains('lo-ca-ready') && window.lifeosReadOnlyWorkspace && window.lifeosReviewedDetailsSessionId);
        await page.clock.runFor(2200);
        const before = await page.evaluate(() => window.lifeosReadOnlyWorkspace());
        await page.locator('#lifeosNavigation [data-view="life"]').click();
        if (theme === 'light') { await page.locator('#mlv1-hub .mlv1-menu summary').click(); await page.locator('#mlv1-hub [data-ml-action="theme"]').click(); }
        await page.locator('#mlv1-hub [data-ml-open="nutrition"]').click();
        await page.locator('#mlv1-nutrition [data-ml-meal-library]').click();
        const library = page.locator('#mlv1-nutrition-library');
        await library.locator('[data-ml-library-select="meal-record"]').click();
        await library.locator('[data-ml-library-photo]').click();
        const button = page.locator('#loMealCameraAction'), status = page.locator('#loMealCameraStatus');
        await button.waitFor({ state: 'visible' });
        let chooser = page.waitForEvent('filechooser'); await button.click();
        await (await chooser).setFiles({ name: 'original.png', mimeType: 'image/png', buffer: Buffer.from('original synthetic photo') });
        await status.getByText(/Photo saved privately/).waitFor();
        assert.deepEqual(await photo(page), { name: 'original.png', data: 'original synthetic photo' });

        // A separate worker shares the same IndexedDB. It starts its write when
        // the real browser confirmation opens, while the first save is pending.
        await page.evaluate(() => {
          const source = `let db;const r=indexedDB.open('lifeos-meal-photos-v1',1);r.onerror=()=>postMessage('error');r.onsuccess=()=>{db=r.result;postMessage('ready')};onmessage=()=>{const tx=db.transaction('photos','readwrite');tx.objectStore('photos').put(new File(['newer synthetic photo'],'newer.png',{type:'image/png'}),'meal');console.log('SYNTHETIC_PHOTO_WRITE_QUEUED');tx.oncomplete=()=>postMessage('done');tx.onabort=()=>postMessage('error')}`;
          const url = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
          const worker = new Worker(url); URL.revokeObjectURL(url);
          window.__syntheticPhotoWorker = worker;
          worker.onmessage = event => { window.__syntheticPhotoWorkerState = event.data; };
        });
        await page.waitForFunction(() => window.__syntheticPhotoWorkerState === 'ready');
        await page.evaluate(() => {
          window.__originalPhotoConfirm = window.confirm.bind(window);
          window.confirm = text => { window.__syntheticPhotoWorker.postMessage('write'); return window.__originalPhotoConfirm(text); };
          document.getElementById('loMealCameraStatus').textContent = '';
        });
        const confirmation = new Promise((resolve, reject) => page.once('dialog', async dialog => {
          try { assert.match(dialog.message(), /Replace the photo/); await Promise.race([workerQueued, new Promise((_, reject) => { const timer = setTimeout(() => reject(Error('Synthetic worker did not queue its write while confirmation was open')), 10000); timer.unref(); })]); await dialog.accept(); resolve(); } catch (error) { reject(error); }
        }));
        chooser = page.waitForEvent('filechooser'); await button.click();
        await (await chooser).setFiles({ name: 'replacement.png', mimeType: 'image/png', buffer: Buffer.from('older replacement') });
        await confirmation;
        await page.waitForFunction(() => window.__syntheticPhotoWorkerState === 'done' && /Photo saved privately|Photo not saved/.test(document.getElementById('loMealCameraStatus')?.textContent || ''), null, { timeout: 15000 });
        assert.match(await status.innerText(), /Photo saved privately/);
        assert.deepEqual(await photo(page), { name: 'newer.png', data: 'newer synthetic photo' }, 'A newer photo written during confirmation must survive');
        await page.evaluate(() => { window.__syntheticPhotoWorker.terminate(); window.confirm = () => true; });

        // A failed put must leave the existing bytes intact and report failure.
        await page.evaluate(() => {
          const original = IDBObjectStore.prototype.put;
          window.__restoreSyntheticPhotoPut = () => { IDBObjectStore.prototype.put = original; };
          IDBObjectStore.prototype.put = function(value, key) { if (key === 'meal' && value?.name === 'failure.png') throw new DOMException('Synthetic quota failure', 'QuotaExceededError'); return original.apply(this, arguments); };
          document.getElementById('loMealCameraStatus').textContent = '';
        });
        chooser = page.waitForEvent('filechooser'); await button.click();
        await (await chooser).setFiles({ name: 'failure.png', mimeType: 'image/png', buffer: Buffer.from('must not replace') });
        await status.getByText(/Photo not saved/).waitFor();
        await page.evaluate(() => window.__restoreSyntheticPhotoPut());
        assert.deepEqual(await photo(page), { name: 'newer.png', data: 'newer synthetic photo' }, 'A failed write preserves the newer photo');

        // If the reviewed activity changes during confirmation, abort the save.
        await page.evaluate(() => {
          const original = window.lifeosReadOnlyWorkspace;
          window.__restoreSyntheticWorkspace = () => { window.lifeosReadOnlyWorkspace = original; };
          window.confirm = () => { window.lifeosReadOnlyWorkspace = () => { const data = original(); return { ...data, sessions: data.sessions.map(item => item.id === 'meal' ? { ...item, name: 'Changed synthetic activity' } : item) }; }; return true; };
          document.getElementById('loMealCameraStatus').textContent = '';
        });
        chooser = page.waitForEvent('filechooser'); await button.click();
        await (await chooser).setFiles({ name: 'stale.png', mimeType: 'image/png', buffer: Buffer.from('stale selection') });
        await status.getByText(/Activity changed or needs review/).waitFor();
        await page.evaluate(() => window.__restoreSyntheticWorkspace());
        assert.deepEqual(await photo(page), { name: 'newer.png', data: 'newer synthetic photo' }, 'A stale activity selection does not replace the photo');
        assert.deepEqual(await page.evaluate(() => window.lifeosReadOnlyWorkspace()), before);

        // Closing the page while confirmation is open must not commit the replacement.
        const standby = await context.newPage(); await standby.route('**/*', serve); await standby.goto(origin + '/');
        await page.evaluate(() => { window.confirm = window.__originalPhotoConfirm; });
        const interrupted = new Promise((resolve, reject) => page.once('dialog', async dialog => {
          try { assert.match(dialog.message(), /Replace the photo/); await page.close(); resolve(); } catch (error) { reject(error); }
        }));
        chooser = page.waitForEvent('filechooser'); await button.click();
        const selection = (await chooser).setFiles({ name: 'interrupted.png', mimeType: 'image/png', buffer: Buffer.from('interrupted replacement') }).catch(error => { if (!/closed/i.test(String(error))) throw error; });
        await interrupted; await selection;
        assert.deepEqual(await photo(standby), { name: 'newer.png', data: 'newer synthetic photo' }, 'Closing during confirmation preserves the existing photo');
        assert.deepEqual(errors, []);
        console.log('PASS: photo confirmation serializes concurrent writes and preserves data on failure or interruption (' + theme + ')');
      } finally { await context.close(); }
    }
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
