'use strict';
// Synthetic records only; all requests are intercepted before leaving the browser.
const { chromium } = require('playwright');
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const root = process.cwd(), origin = 'https://lifeos-today-aplus-preview.onrender.com';

(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 393, height: 780 }, isMobile: true, hasTouch: true, timezoneId: 'Europe/Stockholm' });
  const page = await context.newPage(), errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const serve = route => {
    const request = route.request(), url = new URL(request.url()), file = path.resolve(root, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
    if (url.origin === origin && request.method() === 'GET' && file.startsWith(root + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()) return route.fulfill({ path: file });
    return route.fulfill({ status: 404, body: 'offline synthetic fixture' });
  };
  await page.route('**/*', serve);
  const fixed = new Date('2026-11-26T16:00:00+01:00'); await page.clock.install({ time: fixed }); await page.clock.setFixedTime(fixed);
  await page.addInitScript(() => {
    const t = value => Date.parse('2026-11-26T' + value + '+01:00');
    const activity = (id, hour, extra = {}) => ({ id, name: id, status: 'finished', startAt: t(hour + ':00:00'), endAt: t(hour + ':30:00'), createdAt: t(hour + ':00:00'), segments: [{ start: t(hour + ':00:00'), end: t(hour + ':30:00') }], ...extra });
    const plan = (id, sessionId, start, end) => ({ id, sessionId, name: id, startAt: t(start), endAt: t(end), status: 'planned', reminder: false });
    const sessions = [
      activity('linked', '08', { name: 'University lecture', plannedId: 'linked-plan', activityDetails: { focusLevel: 'High' } }),
      activity('plan-only', '09', { plannedId: 'plan-only-id', activityDetails: { focusLevel: 'Not specified' } }),
      activity('ambiguous-link', '10', { plannedId: 'first-plan' }),
      activity('duplicate-plan', '11', { plannedId: 'duplicate-plan-id' }),
      activity('conflicting-focus', '12', { activityDetails: { focusLevel: 'High' }, activityDetailsV252: { studyFocus: 'Low' } }),
      activity('unlinked', '13'), activity('focus-withheld', '06', { activityDetails: { focusLevel: 'High' }, activityDetailsV252: { studyFocus: 'Not specified' } }), activity('invalid-plan', '07', { plannedId: 'invalid-plan-id' }), activity('escaped-focus', '05', { activityDetailsV252: { studyFocus: '<script>unsafe()</script>' } }),
      { id: 'running-linked', name: 'Ongoing study', status: 'running', startAt: t('14:00:00'), endAt: null, createdAt: t('14:00:00'), segments: [{ start: t('14:00:00'), end: null }], plannedId: 'running-plan', activityDetailsV252: { studyFocus: 'medium' } }
    ];
    const schedule = [plan('linked-plan', 'linked', '08:00:00', '09:30:00'), plan('plan-only-id', null, '09:00:00', '10:15:00'),
      plan('first-plan', 'other-session', '10:00:00', '11:00:00'), plan('second-plan', 'ambiguous-link', '10:00:00', '10:45:00'),
      plan('duplicate-plan-id', 'duplicate-plan', '11:00:00', '12:00:00'), plan('duplicate-plan-id', null, '11:00:00', '11:30:00'),
      plan('running-plan', 'running-linked', '14:00:00', '17:00:00'), { ...plan('invalid-plan-id', 'invalid-plan', '07:00:00', '08:00:00'), startAt: false }];
    localStorage.setItem('lifeos-live-v1', JSON.stringify({ version: 1, sessions, events: [], schedule, todos: [] }));
  });
  try {
    await page.goto(origin + '/'); await page.waitForFunction(() => document.body.classList.contains('lo-ca-ready') && window.lifeosTrackOpenTodayItem);
    const before = await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace()));
    const read = async (id, hour) => {
      assert(await page.evaluate(([key, value]) => window.lifeosTrackOpenTodayItem('record', key, Date.parse('2026-11-26T' + value + ':00:00+01:00')), [id, hour]));
      return page.locator('#caDialogBody .ca-record-detail').evaluateAll(rows => Object.fromEntries(rows.map(row => [row.querySelector('span')?.textContent, row.querySelector('strong')?.textContent])));
    };
    const close = () => page.locator('#loCADialog [data-ca-close]').last().click();
    const narrowEvidence = async () => {
      await page.setViewportSize({ width: 320, height: 600 });
      const facts = await page.locator('#caDialogBody .ca-today-facts .ca-record-detail').evaluateAll(items => items.map(row => { const label = row.querySelector('span'), value = row.querySelector('strong'), a = label.getBoundingClientRect(), b = value.getBoundingClientRect(); return { label: label.textContent, overlap: a.right > b.left + 1, clipped: label.scrollWidth > label.clientWidth + 1 || value.scrollWidth > value.clientWidth + 1 }; }));
      assert(facts.length >= 7 && facts.every(row => !row.overlap && !row.clipped), 'Saved evidence remains readable at a narrow width: ' + JSON.stringify(facts));
      await page.setViewportSize({ width: 393, height: 780 });
    };
    let rows = await read('linked', '08');
    assert.equal(rows['Current planned time'], '1h 30m', 'Show the exact duration of an explicitly linked, unique plan');
    assert.equal(rows['Focus level'], 'High', 'Show a focus level that the user actually saved');
    await narrowEvidence();
    if (process.env.TODAY_LINKED_DETAIL_CAPTURE) { await page.locator('#loCADialog .ca-sheet').evaluate(node => { node.scrollTop = 0; }); await page.screenshot({ path: 'docs/design/today/current/v1-detail-linked-dark.png' }); }
    for (const selector of ['[data-ca-today-edit]', '#caTodayCategory', '[data-ca-category-save]', '[data-ca-today-record="linked"]']) {
      const control = page.locator(selector); await control.scrollIntoViewIfNeeded();
      assert(await control.evaluate(node => { const r = node.getBoundingClientRect(), sheet = node.closest('.ca-sheet').getBoundingClientRect(), hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return r.height >= 44 && r.top >= sheet.top - 1 && r.bottom <= sheet.bottom + 1 && (hit === node || node.contains(hit)); }), selector + ' remains reachable with saved evidence');
    }
    await close(); rows = await read('plan-only', '09'); assert.equal(rows['Current planned time'], '1h 15m'); assert.equal(rows['Focus level'], undefined); await close();
    for (const [id, hour] of [['ambiguous-link', '10'], ['duplicate-plan', '11'], ['unlinked', '13'], ['invalid-plan', '07']]) { rows = await read(id, hour); assert.equal(rows['Current planned time'], undefined, id + ' must not acquire guessed plan evidence'); await close(); }
    rows = await read('conflicting-focus', '12'); assert.equal(rows['Focus level'], undefined, 'Conflicting saved focus entries are not guessed'); await close();
    rows = await read('focus-withheld', '06'); assert.equal(rows['Focus level'], undefined, 'An explicit unspecified value is not overridden by a conflicting older value'); await close();
    rows = await read('escaped-focus', '05'); assert.equal(rows['Focus level'], '<script>unsafe()</script>'); assert.equal(await page.locator('#caDialogBody script').count(), 0, 'Saved focus text is never treated as markup'); await close();
    assert(await page.evaluate(() => window.lifeosTrackOpenTodayItem('active', 'running-linked', 0)));
    rows = await page.locator('#caDialogBody .ca-record-detail').evaluateAll(items => Object.fromEntries(items.map(row => [row.querySelector('span')?.textContent, row.querySelector('strong')?.textContent])));
    assert.equal(rows['Current planned time'], '3h'); assert.equal(rows['Focus level'], 'Medium'); assert.equal(rows.Status, 'Running'); await close();
    await page.locator('#todayAPlus .ap-header button').click(); rows = await read('linked', '08'); assert.equal(rows['Current planned time'], '1h 30m'); assert.equal(rows['Focus level'], 'High');
    await narrowEvidence();
    if (process.env.TODAY_LINKED_DETAIL_CAPTURE) { await page.locator('#loCADialog .ca-sheet').evaluate(node => { node.scrollTop = 0; }); await page.screenshot({ path: 'docs/design/today/current/v1-detail-linked-light.png' }); }
    await close();
    assert.equal(await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace())), before, 'Inspection does not modify sessions or plans');
    const autumn = await browser.newContext({ viewport: { width: 393, height: 780 }, timezoneId: 'Europe/Stockholm' });
    try {
      const dst = await autumn.newPage(); dst.on('pageerror', error => errors.push(error.message)); await dst.route('**/*', serve);
      const now = new Date('2026-10-25T12:00:00+01:00'); await dst.clock.install({ time: now }); await dst.clock.setFixedTime(now);
      await dst.addInitScript(() => {
        const start = Date.parse('2026-10-25T03:30:00+01:00'), end = Date.parse('2026-10-25T04:00:00+01:00');
        const session = { id: 'dst-session', name: 'DST synthetic activity', status: 'finished', startAt: start, endAt: end, createdAt: start, segments: [{ start, end }], plannedId: 'dst-plan' };
        const plan = { id: 'dst-plan', sessionId: 'dst-session', name: 'DST synthetic plan', startAt: Date.parse('2026-10-25T01:30:00+02:00'), endAt: Date.parse('2026-10-25T03:30:00+01:00'), status: 'planned' };
        localStorage.setItem('lifeos-live-v1', JSON.stringify({ version: 1, sessions: [session], schedule: [plan], events: [], todos: [] }));
      });
      await dst.goto(origin + '/'); await dst.waitForFunction(() => document.body.classList.contains('lo-ca-ready') && window.lifeosTrackOpenTodayItem);
      const beforeDst = await dst.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace()));
      assert(await dst.evaluate(() => window.lifeosTrackOpenTodayItem('record', 'dst-session', Date.parse('2026-10-25T03:30:00+01:00'))));
      const facts = await dst.locator('#caDialogBody .ca-record-detail').evaluateAll(items => Object.fromEntries(items.map(row => [row.querySelector('span')?.textContent, row.querySelector('strong')?.textContent])));
      assert.equal(facts['Current planned time'], '3h', 'A linked plan across the autumn clock change uses elapsed milliseconds');
      assert.equal(await dst.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace())), beforeDst);
    } finally { await autumn.close(); }
    assert.deepEqual(errors, []); console.log('Today activity details show only unambiguous saved plan and focus evidence');
  } finally { await context.close(); await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
