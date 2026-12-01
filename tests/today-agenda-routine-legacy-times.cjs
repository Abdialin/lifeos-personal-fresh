'use strict';
// All requests and records in this fixture are synthetic and local.
const { chromium } = require('playwright');
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const root = process.cwd(), origin = 'https://lifeos-today-aplus-preview.onrender.com';
const serve = route => {
  const request = route.request(), url = new URL(request.url()), file = path.resolve(root, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
  return url.origin === origin && request.method() === 'GET' && file.startsWith(root + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()
    ? route.fulfill({ path: file }) : route.fulfill({ status: 404, body: 'isolated synthetic routine fixture' });
};
(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    for (const theme of ['dark', 'light']) {
      const context = await browser.newContext({ viewport: { width: 393, height: 780 }, isMobile: true, hasTouch: true, timezoneId: 'Europe/Stockholm' });
      const page = await context.newPage(), errors = [];
      try {
        page.on('pageerror', error => errors.push(error.message)); await page.route('**/*', serve);
        const now = new Date('2026-11-26T16:00:00+01:00'); await page.clock.install({ time: now }); await page.clock.setFixedTime(now);
        await page.addInitScript(() => {
          if (localStorage.getItem('legacy-routine-time-fixture')) return;
          const t = time => Date.parse('2026-11-26T' + time + '+01:00');
          const plan = (id, name, startAt, endAt, extra = {}) => ({ id, name, startAt, endAt, status: 'planned', sessionId: null, idealProposalId: 'approved-' + id, ...extra });
          const schedule = [
            plan('legacy', 'Legacy routine', String(t('07:00:00')), String(t('07:30:00'))),
            plan('legacy-complete', 'Completed legacy routine', String(t('07:30:00')), String(t('07:45:00')), { status: 'completed' }),
            plan('valid', 'Modern routine', t('08:00:00'), t('08:30:00')),
            plan('unknown', 'Routine with unreadable date', 'not-a-time', t('09:30:00')),
            plan('cancelled', 'Cancelled unreadable routine', 'bad', null, { status: 'cancelled' })
          ];
          const sessions = [{ id: 'preserve-history', name: 'Previous activity', status: 'finished', startAt: t('10:00:00'), endAt: t('11:00:00'), segments: [{ start: t('10:00:00'), end: t('11:00:00') }] }];
          localStorage.setItem('lifeos-live-v1', JSON.stringify({ version: 1, sessions, events: [], schedule, todos: [] })); localStorage.setItem('legacy-routine-time-fixture', '1');
        });
        await page.goto(origin + '/'); await page.waitForFunction(() => document.body.classList.contains('lo-ca-ready') && window.lifeosTodayAPlusSnapshot);
        if (theme === 'light') await page.locator('#todayAPlus .ap-header button').click();
        const before = await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace()));
        const checkpoint = await page.evaluate(() => localStorage.getItem('lifeos-v4-stage21-atomic'));
        await page.locator('#apTab2').click();
        const card = page.locator('#apPage2 .ap-v1-agenda-routines'), legacy = card.locator('[data-ap-live-routine="legacy"]');
        assert.equal(await legacy.count(), 1, 'A saved routine with readable legacy timestamps must not disappear');
        assert(await legacy.isDisabled(), 'The current mutation boundary cannot edit string timestamps without explicit review');
        assert((await legacy.locator('xpath=..').innerText()).includes('Time needs review'));
        const completedLegacy = card.locator('[data-ap-live-routine="legacy-complete"]');
        assert(await completedLegacy.isDisabled()); assert((await completedLegacy.locator('xpath=..').innerText()).includes('Saved completed · time needs review'));
        assert((await card.locator('h3').innerText()).includes('Needs review'), 'Do not present a complete routine count when saved timing needs review');
        assert((await card.innerText()).includes('Some saved routine times are unavailable'), 'Unplaceable saved routines need an explicit review warning');
        assert.equal(await card.locator('[data-ap-live-routine="unknown"]').count(), 0, 'An unreadable date must not be assigned to an arbitrary day');
        const detail = legacy.locator('xpath=../..').getByRole('button', { name: 'Review Legacy routine' });
        await detail.click(); assert((await page.locator('#caDialogBody').innerText()).includes('Legacy routine')); await page.locator('#loCADialog [data-ca-close]').last().click();
        for (const size of [{ width: 320, height: 600 }, { width: 393, height: 460 }, { width: 393, height: 780 }]) {
          await page.setViewportSize(size); const review = card.locator('.ap-v1-routine-time-warning summary');
          await review.scrollIntoViewIfNeeded();
          const info = await review.evaluate(node => { const r = node.getBoundingClientRect(), nav = document.getElementById('lifeosNavigation').getBoundingClientRect(), hit = document.elementFromPoint((r.left+r.right)/2, (r.top+r.bottom)/2); return {width:r.width,height:r.height,bottom:r.bottom,navTop:nav.top,hit:hit===node||node.contains(hit)}; });
          assert(info.width >= 44 && info.height >= 44 && info.bottom <= info.navTop + 1 && info.hit, 'Review disclosure remains reachable: ' + JSON.stringify({ theme, size, info }));
        }
        const warning = card.locator('.ap-v1-routine-time-warning');
        await warning.locator('summary').focus(); await page.keyboard.press('Enter');
        assert((await warning.innerText()).includes('Routine with unreadable date · Time unavailable'));
        assert((await warning.innerText()).includes('Keep a recovery backup'));
        assert(!(await warning.innerText()).includes('Cancelled unreadable routine'), 'Cancelled routines are not reported as current review issues');
        const backup=warning.getByRole('button',{name:'Export recovery backup'});assert.equal(await backup.count(),1,'Unplaceable routines offer the existing recovery export');
        for(const size of [{width:320,height:600},{width:393,height:460},{width:393,height:780}]){await page.setViewportSize(size);await backup.evaluate(node=>node.scrollIntoView({block:'center',behavior:'instant'}));const target=await backup.evaluate(node=>{const r=node.getBoundingClientRect(),nav=document.getElementById('lifeosNavigation').getBoundingClientRect(),hit=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2),lum=value=>value.match(/[\d.]+/g).slice(0,3).map(Number).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4}).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0),style=getComputedStyle(node),a=lum(style.color),b=lum(style.backgroundColor);return {width:r.width,height:r.height,top:r.top,bottom:r.bottom,navTop:nav.top,hit:hit===node||node.contains(hit),contrast:(Math.max(a,b)+.05)/(Math.min(a,b)+.05)}});assert(target.width>=44&&target.height>=44&&target.top>=0&&target.bottom<=target.navTop+1&&target.hit&&target.contrast>=4.5,'The recovery action stays readable and reachable: '+JSON.stringify({theme,size,target}));}
        const [download]=await Promise.all([page.waitForEvent('download'),backup.click()]);const bundle=JSON.parse(fs.readFileSync(await download.path(),'utf8')),priorWorkspace=JSON.parse(before);
        assert.equal(bundle.format,'lifeos-recovery-v1');assert.deepEqual(bundle.workspace.sessions,priorWorkspace.sessions);assert.deepEqual(bundle.workspace.schedule,priorWorkspace.schedule);assert(!Object.prototype.hasOwnProperty.call(bundle,'syncToken'),'The recovery bundle excludes a private sync token');
        assert((await warning.locator('[role=status]').innerText()).includes('not verified'),'A browser download is not represented as a verified backup');
        if(process.env.TODAY_ROUTINE_TIME_BACKUP_CAPTURE){await page.setViewportSize({width:393,height:780});await backup.evaluate(node=>node.scrollIntoView({block:'center',behavior:'instant'}));await page.evaluate(()=>document.activeElement?.blur());fs.mkdirSync('docs/design/today/current',{recursive:true});await page.screenshot({path:'docs/design/today/current/v1-routine-time-backup-'+theme+'.png'})}
        await page.evaluate(()=>{window.__routineTimeExport=window.lifeosRequestRecoveryExport;window.lifeosRequestRecoveryExport=()=>new Promise(resolve=>window.__finishRoutineTimeExport=resolve)});await backup.click();assert(await backup.isDisabled(),'An export in progress cannot be submitted twice');await page.locator('#apPage2 [data-ap-agenda-shift="-1"]').click();await page.locator('#apPage2 [data-ap-agenda-shift="1"]').click();assert(await backup.isDisabled(),'A redraw preserves the in-progress state');await page.locator('#apTab0').click();const retained=await page.locator('#apPage0 [data-ap-live-quick="task"]').first().elementHandle();await retained.focus();await page.evaluate(()=>window.__finishRoutineTimeExport('Browser download requested but not verified.'));await page.waitForFunction(()=>document.querySelector('#apPage2 .ap-v1-routine-time-backup-status')?.textContent.includes('not verified'));assert(await retained.evaluate(node=>node.isConnected&&document.activeElement===node),'An asynchronous export does not replace an unrelated focused control');await page.locator('#apTab2').click();assert(await backup.isEnabled());await page.evaluate(()=>{window.lifeosRequestRecoveryExport=null});await backup.click();assert((await warning.locator('[role=status]').innerText()).includes('unavailable'));await page.evaluate(()=>{window.lifeosRequestRecoveryExport=window.__routineTimeExport;delete window.__routineTimeExport;delete window.__finishRoutineTimeExport});
        await warning.locator('summary').click();
        if (process.env.TODAY_LEGACY_ROUTINE_CAPTURE) { await page.setViewportSize({ width: 393, height: 780 }); await card.scrollIntoViewIfNeeded(); await page.evaluate(() => document.activeElement?.blur()); fs.mkdirSync('docs/design/today/current', { recursive: true }); await page.screenshot({ path: 'docs/design/today/current/v1-routine-time-review-' + theme + '.png' }); }
        assert.equal(await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace())), before); assert.equal(await page.evaluate(() => localStorage.getItem('lifeos-v4-stage21-atomic')), checkpoint);
        const modern = card.locator('[data-ap-live-routine="valid"]'); await modern.check();
        await page.waitForFunction(() => window.lifeosReadOnlyWorkspace().schedule.find(p => p.id === 'valid')?.status === 'completed');
        let saved = await page.evaluate(() => window.lifeosReadOnlyWorkspace()), original = JSON.parse(before);
        assert.deepEqual(saved.schedule.filter(p => p.id !== 'valid'), original.schedule.filter(p => p.id !== 'valid')); assert.deepEqual(saved.sessions, original.sessions);
        await page.reload(); await page.waitForFunction(() => window.lifeosReadOnlyWorkspace?.().schedule.find(p => p.id === 'valid')?.status === 'completed'); await page.locator('#apTab2').click();
        assert(await page.locator('#apPage2 [data-ap-live-routine="valid"]').isChecked()); assert(await page.locator('#apPage2 [data-ap-live-routine="legacy"]').isDisabled());
        saved = await page.evaluate(() => window.lifeosReadOnlyWorkspace()); assert.deepEqual(saved.schedule.filter(p => p.id !== 'valid'), original.schedule.filter(p => p.id !== 'valid')); assert.deepEqual(saved.sessions, original.sessions); assert.deepEqual(errors, []);
      } finally { await context.close(); }
    }
    // If no date can be read, avoid claiming that the selected day has no
    // routines. Do not assign the damaged record to a day or alter its data.
    const empty = await browser.newContext({ viewport: { width: 393, height: 780 }, timezoneId: 'Europe/Stockholm', acceptDownloads: true });
    const page = await empty.newPage();
    try {
      await page.route('**/*', serve); const now = new Date('2026-11-26T16:00:00+01:00');
      await page.clock.install({ time: now }); await page.clock.setFixedTime(now);
      await page.addInitScript(() => { localStorage.setItem('lifeos-live-v1', JSON.stringify({ version: 1, sessions: [], events: [], todos: [], schedule: [
        { id: 'broken', name: 'Unplaced routine', startAt: '', endAt: null, status: 'planned', sessionId: null, idealProposalId: 'approved-broken' },
        { id: 'skip', name: 'Skipped routine', startAt: '', endAt: null, status: 'skipped', sessionId: null, idealProposalId: 'approved-skip' }
      ] })); });
      await page.goto(origin + '/'); await page.waitForFunction(() => document.body.classList.contains('lo-ca-ready') && window.lifeosTodayAPlusSnapshot);
      const before = await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace()));
      for (const name of ['Routines', 'Commitments']) assert((await page.locator('#apPage0 .ap-v1-progress-row').filter({ hasText: name }).innerText()).includes('Review'));
      assert.equal(await page.getByRole('button', { name: 'Upcoming plans need review. Open Agenda' }).count(), 1);
      await page.locator('#apTab1').click();
      const accounting = page.locator('#apPage1 .ap-v1-period-accounting');
      assert.deepEqual(await accounting.locator('.ap-grid > div strong').allInnerTexts(), ['0m', '—', '—', '—']);
      assert((await accounting.innerText()).includes('planned totals are incomplete'));
      await page.locator('#apTab2').click(); const card = page.locator('#apPage2 .ap-v1-agenda-routines');
      assert((await page.locator('#apPage2 .ap-v1-next-card h3').innerText()).includes('Commitments (Review)'));
      assert((await card.locator('h3').innerText()).includes('Routines (Review)')); assert((await card.innerText()).includes('Routine schedule needs review'));
      assert(!(await card.innerText()).includes('No approved routine plans today'));
      assert.equal(await page.locator('#apPage2 [data-ap-unscheduled-start]').count(), 0); assert((await page.locator('#apPage2').innerText()).includes('Unscheduled windows are unavailable'));
      await card.locator('.ap-v1-routine-time-warning summary').click(); assert((await card.innerText()).includes('Unplaced routine · Time unavailable')); assert(!(await card.innerText()).includes('Skipped routine'));
      await page.locator('#apPage2 [data-ap-agenda-shift="-1"]').click(); assert((await card.innerText()).includes('Routine schedule needs review'));
      await page.locator('#apTab3').click();
      assert.equal(await page.locator('#apPage3 .ap-v1-review-metric').nth(2).locator('strong').innerText(), '—');
      assert((await page.locator('#apPage3').innerText()).includes('Routine times need review'));
      const reviewRoutines = page.getByRole('button', { name: 'Review routines →' });
      await reviewRoutines.focus(); await page.keyboard.press('Enter');
      assert.equal(await page.locator('#apTab2').getAttribute('aria-selected'), 'true', 'The Review warning opens the Agenda routine checklist');
      assert((await card.innerText()).includes('Routine schedule needs review')); await page.locator('#apTab3').click();
      await page.locator('[data-ap-summary-open]').click();
      assert((await page.locator('#apPage3').innerText()).includes('Some saved routine dates are unavailable'));
      const [download] = await Promise.all([page.waitForEvent('download'), page.locator('[data-ap-summary-export]').click()]);
      const exported = JSON.parse(fs.readFileSync(await download.path(), 'utf8'));
      assert.equal(exported.confirmedPlans, null); assert.equal(exported.todayPlans, null); assert.equal(exported.unplacedRoutineTimes, 1); assert.equal(exported.planCountNeedsReview, true);
      await page.locator('[data-ap-summary-back]').click(); await page.locator('#apTab2').click();
      // Simulate a later synthetic workspace revision without changing app data.
      // A renamed unplaceable record is absent from the normal day snapshot,
      // so its read-only warning must still refresh when the checkpoint changes.
      await page.evaluate(() => {
        window.__routineReader = window.lifeosReadOnlyWorkspace; window.__routineCheckpoint = localStorage.getItem('lifeos-v4-stage21-atomic');
        const revised = window.__routineReader(); revised.schedule.find(plan => plan.id === 'broken').name = 'Renamed unplaced routine';
        window.lifeosReadOnlyWorkspace = () => structuredClone(revised);
        localStorage.setItem('lifeos-v4-stage21-atomic', (window.__routineCheckpoint || '') + ' ');
      });
      await page.waitForFunction(() => document.querySelector('#apPage2 .ap-v1-routine-time-warning')?.textContent.includes('Renamed unplaced routine'));
      await page.evaluate(() => {
        window.lifeosReadOnlyWorkspace = window.__routineReader;
        if (window.__routineCheckpoint === null) localStorage.removeItem('lifeos-v4-stage21-atomic'); else localStorage.setItem('lifeos-v4-stage21-atomic', window.__routineCheckpoint);
        delete window.__routineReader; delete window.__routineCheckpoint;
      });
      await page.waitForFunction(() => document.querySelector('#apPage2 .ap-v1-routine-time-warning')?.textContent.includes('Unplaced routine'));
      assert.equal(await page.evaluate(() => JSON.stringify(window.lifeosReadOnlyWorkspace())), before);
    } finally { await empty.close(); }
    console.log('PASS: saved routine times stay reviewable, legitimate confirmation persists and original history is preserved');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
