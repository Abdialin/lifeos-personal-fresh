'use strict';
// The fixture uses only synthetic activity records and offline asset interception.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = process.cwd();
const origin = 'https://lifeos-today-aplus-preview.onrender.com';
const serve = route => {
  const request = route.request(), url = new URL(request.url());
  const file = path.resolve(root, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
  return url.origin === origin && request.method() === 'GET' && file.startsWith(root + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()
    ? route.fulfill({ path: file }) : route.fulfill({ status: 404, body: 'offline synthetic tag fixture' });
};
(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    for (const theme of ['dark', 'light']) {
      const context = await browser.newContext({ viewport: { width: 393, height: 780 }, isMobile: true, hasTouch: true, timezoneId: 'Europe/Stockholm' });
      const page = await context.newPage(), errors = [];
      try {
        page.on('pageerror', error => errors.push(error.message));
        page.on('dialog', dialog => dialog.dismiss());
        await page.route('**/*', serve);
        const fixed = new Date('2026-11-26T16:00:00+01:00');
        await page.clock.install({ time: fixed }); await page.clock.setFixedTime(fixed);
        await page.addInitScript(() => {
          if (localStorage.getItem('history-tags-fixture')) return;
          const at = value => Date.parse('2026-11-26T' + value + ':00+01:00');
          const row = (id, name, begin, end, details) => ({ id, name, status: 'finished', startAt: at(begin), endAt: at(end), createdAt: at(begin), segments: [{start: at(begin), end: at(end)}], notes: 'Keep this synthetic note', precision: 'measured', ...(details ? {activityDetailsV252: details} : {}) });
          const sessions = [
            row('source', 'Synthetic study', '08:00', '09:00', {category: 'University', historyTagsV1: 'Focus, University'}),
            row('target', 'Synthetic meal', '09:00', '09:30', {category: 'Nutrition', workProject: 'Keep synthetic project'}),
            row('other', 'Synthetic mystery', '10:00', '10:30', {historyTagsV1: 'focus, <svg onload=window.__tagInjected=1>'}),
            row('malformed', 'Synthetic future format', '11:00', '11:30', {historyTagsV1: {future: true}})
          ];
          localStorage.setItem('lifeos-live-v1', JSON.stringify({version: 1, sessions, events: [], schedule: [], todos: []}));
          localStorage.setItem('history-tags-fixture', '1');
        });
        await page.goto(origin + '/');
        await page.waitForFunction(() => document.body?.classList.contains('lo-ca-ready') && window.lifeosReadOnlyWorkspace);
        if (theme === 'light') await page.evaluate(() => document.querySelector('.lifeos-theme-toggle').click());
        const workspace = () => page.evaluate(() => window.lifeosReadOnlyWorkspace());
        const initial = await workspace();
        const initialMetrics = await page.evaluate(() => window.lifeosTodayAPlusSnapshot().metrics);
        await page.locator('#lifeosNavigation [data-view="tracking"]').click();
        await page.locator('[data-ca-tab="history"]').click();
        const filter = page.locator('#caHistory [data-ca-history-filter="tag"]');
        await filter.waitFor({state: 'visible', timeout: 5000});
        for(const size of [{width:320,height:480},{width:393,height:780}]){
          await page.setViewportSize(size);
          for(const name of ['activity','category','tag','order']){
            const control=page.locator('#caHistory [data-ca-history-filter="'+name+'"]');await control.scrollIntoViewIfNeeded();
            const box=await control.evaluate(node=>{const r=node.getBoundingClientRect(),nav=document.getElementById('lifeosNavigation').getBoundingClientRect(),hit=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2);return {width:r.width,height:r.height,top:r.top,bottom:r.bottom,nav:nav.top,hit:hit===node||node.contains(hit),overflow:document.documentElement.scrollWidth>innerWidth+1}});
            assert(box.width>=44&&box.height>=44&&box.top>=0&&box.bottom<=box.nav+1&&box.hit&&!box.overflow,'History filter remains reachable: '+JSON.stringify({theme,size,name,box}));
          }
        }
        assert.equal(await page.locator('[data-ca-history-count]').innerText(), '4');
        assert.deepEqual(await workspace(), initial, 'Inspecting tags cannot change records');
        const options = await filter.locator('option').allTextContents();
        assert.equal(options.filter(label => label.toLocaleLowerCase() === 'focus').length, 1, 'Case variations share one filter option without changing saved spelling');
        assert(options.includes('<svg onload=window.__tagInjected=1>'), 'Explicit unusual tag text stays literal');
        assert.equal(await filter.locator('svg').count(), 0, 'Tag text must never become markup');
        assert.equal(await page.evaluate(() => window.__tagInjected), undefined);
        await filter.selectOption('focus');
        assert.equal(await page.locator('[data-ca-history-count]').innerText(), '2', 'Matching explicit tags is case-insensitive');
        assert.equal(await page.locator('[data-ca-history-total]').innerText(), '1h 30m');
        await filter.selectOption('');
        const open = async id => {
          const entry = page.locator('#caHistory [data-ca-sheet="record"][data-ca-id="' + id + '"]').first();
          await entry.waitFor({state:'attached'});
          await entry.evaluate(node => {for (let parent=node.parentElement; parent; parent=parent.parentElement) if(parent.tagName==='DETAILS') parent.open=true});
          await entry.click();
        };
        const dialog = page.locator('#loCADialog');
        await open('malformed');
        await dialog.locator('.ca-history-tags > summary').click();
        assert.match(await dialog.locator('.ca-history-tags').innerText(), /unavailable/i);
        assert.equal(await dialog.locator('[data-ca-history-tags-save]').count(), 0, 'Unknown tag formats cannot be overwritten');
        const rejectedFormat = await page.evaluate(() => {const detail={id:'malformed',fields:{historyTagsV1:'Replacement'}};window.dispatchEvent(new CustomEvent('lifeos-v252-save-review',{detail}));return detail.result});
        assert(!rejectedFormat.ok && /unsupported/i.test(rejectedFormat.message), 'Direct save must also protect unknown tag formats');
        assert.deepEqual(await workspace(), initial);
        await dialog.locator('[data-ca-close]').last().click();
        await open('target');
        await dialog.locator('.ca-history-tags > summary').click();
        const input = dialog.locator('#caHistoryTags'), save = dialog.locator('[data-ca-history-tags-save]');
        assert.equal(await input.inputValue(), '');
        for(const value of ['Focus, focus','Alpha,,Beta',Array.from({length:13},(_,i)=>'Tag '+i).join(', '),'x'.repeat(41)]){
          await input.fill(value);await save.click();
          assert.match(await dialog.locator('#caHistoryTagsMessage').innerText(), /distinct tags/i);
          assert.deepEqual(await workspace(), initial, 'Invalid tag lists cannot alter records');
        }
        await input.fill('Deep work, Priority');
        for (const size of [{width: 320, height: 480}, {width: 393, height: 780}]) {
          await page.setViewportSize(size); await save.scrollIntoViewIfNeeded();
          const box = await save.evaluate(node => {const r=node.getBoundingClientRect(),sheet=node.closest('.ca-sheet').getBoundingClientRect(),hit=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2);return {width:r.width,height:r.height,top:r.top,bottom:r.bottom,sheetBottom:sheet.bottom,hit:hit===node||node.contains(hit)}});
          assert(box.width>=44&&box.height>=44&&box.top>=0&&box.bottom<=box.sheetBottom+1&&box.hit, 'Tag save must be reachable: '+JSON.stringify({theme,size,box}));
        }
        await page.evaluate(() => {window.__tagSetItem=Storage.prototype.setItem;Storage.prototype.setItem=function(key,value){if(key==='lifeos-v4-stage21-atomic')throw new Error('synthetic failure');return window.__tagSetItem.call(this,key,value)}});
        await save.click(); assert.match(await dialog.locator('#caHistoryTagsMessage').innerText(), /could not save|not saved/i);
        assert.deepEqual(await workspace(), initial, 'Rejected tag writes preserve all original records');
        await page.evaluate(() => {Storage.prototype.setItem=window.__tagSetItem;delete window.__tagSetItem});
        await save.click(); assert.match(await dialog.locator('#caHistoryTagsMessage').innerText(), /saved/i);
        const saved = await workspace(), target = saved.sessions.find(row => row.id === 'target'), oldTarget = initial.sessions.find(row => row.id === 'target');
        assert.equal(target.activityDetailsV252.historyTagsV1, 'Deep work, Priority');
        for (const key of ['id','name','startAt','endAt','segments','notes','precision']) assert.deepEqual(target[key],oldTarget[key],key+' must remain unchanged');
        assert.equal(target.activityDetailsV252.category,'Nutrition');
        assert.equal(target.activityDetailsV252.workProject,'Keep synthetic project');
        assert.deepEqual(saved.sessions.filter(row => row.id !== 'target'), initial.sessions.filter(row => row.id !== 'target'));
        assert.equal(saved.events.filter(event => event.sessionId === 'target' && event.type === 'DETAILS_REVIEWED').length, 1);
        assert.deepEqual(await page.evaluate(() => window.lifeosTodayAPlusSnapshot().metrics),initialMetrics,'Adding tags cannot alter Today time accounting');
        const checkpointTag = await page.evaluate(() => {const raw=JSON.parse(localStorage.getItem('lifeos-v4-stage21-atomic'));const data=raw.format===2?window.LifeOSCompactRecovery.unpack(raw).workspace:raw.workspace;return data.sessions.find(row=>row.id==='target').activityDetailsV252.historyTagsV1});
        assert.equal(checkpointTag,'Deep work, Priority','Tags must be present in the verified recovery checkpoint');
        await dialog.locator('.ca-history-category:not(.ca-history-tags) > summary').click();
        await dialog.locator('#caHistoryCategory').selectOption({label:'Prayer'});
        await dialog.locator('[data-ca-history-category-save="target"]').click();
        assert.match(await dialog.locator('#caHistoryCategoryMessage').innerText(), /saved/i);
        await input.fill('Deep work, Priority, Review'); await save.click();
        assert.match(await dialog.locator('#caHistoryTagsMessage').innerText(), /saved/i, 'A category correction in the same sheet refreshes the tag revision');
        const both = await workspace();
        assert.equal(both.sessions.find(row => row.id === 'target').activityDetailsV252.category,'Prayer');
        assert.equal(both.sessions.find(row => row.id === 'target').activityDetailsV252.historyTagsV1,'Deep work, Priority, Review');
        assert.deepEqual(both.sessions.filter(row => row.id !== 'target'),initial.sessions.filter(row => row.id !== 'target'));
        if(theme==='light')assert.equal(await dialog.locator('.ca-history-tags .ca-editor-footnote').first().evaluate(node=>getComputedStyle(node).backgroundColor),'rgba(0, 0, 0, 0)','Tag guidance should use the light sheet rather than a dark inset');
        if(process.env.TRACK_HISTORY_TAGS_CAPTURE){await save.evaluate(node=>node.scrollIntoView({block:'center',behavior:'instant'}));await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));fs.mkdirSync('docs/design/track/current',{recursive:true});await page.screenshot({path:'docs/design/track/current/v1-history-tags-detail-'+theme+'.png'})}
        await dialog.locator('[data-ca-close]').last().click();
        await filter.selectOption({label:'Deep work'});
        assert.equal(await page.locator('[data-ca-history-count]').innerText(),'1');
        assert.equal(await page.locator('[data-ca-history-total]').innerText(),'30m');
        if(process.env.TRACK_HISTORY_TAGS_CAPTURE)await page.screenshot({path:'docs/design/track/current/v1-history-tags-filter-'+theme+'.png'});
        await filter.selectOption('');
        await open('target'); await dialog.locator('.ca-history-tags > summary').click();
        await input.fill('Replacement');
        const newer = await page.evaluate(() => {const detail={id:'target',fields:{category:'Fitness'}};window.dispatchEvent(new CustomEvent('lifeos-v252-save-review',{detail}));return detail.result});
        assert(newer.ok); const beforeStale = await workspace();
        await save.click(); assert.match(await dialog.locator('#caHistoryTagsMessage').innerText(), /changed|reopen/i);
        assert.deepEqual(await workspace(), beforeStale, 'Stale tag drafts cannot overwrite newer activity changes');
        await dialog.locator('[data-ca-close]').last().click();
        await open('target');await dialog.locator('.ca-history-tags > summary').click();await input.fill('Blocked');
        await page.evaluate(() => {window.lifeosTrackingCheckpointUnverified=true});
        await save.click();assert.match(await dialog.locator('#caHistoryTagsMessage').innerText(),/could not be verified/i);
        assert(await input.isDisabled() && await save.isDisabled(),'Uncertain recovery must prevent retries from the same sheet');
        assert.deepEqual(await workspace(),beforeStale,'Blocked recovery cannot change activity tags');
        await page.evaluate(() => {window.lifeosTrackingCheckpointUnverified=false});
        await dialog.locator('[data-ca-close]').last().click(); await page.reload();
        await page.waitForFunction(() => document.body?.classList.contains('lo-ca-ready') && window.lifeosReadOnlyWorkspace);
        assert.deepEqual((await workspace()).sessions, beforeStale.sessions, 'Explicit tags and unrelated records survive reload');
        assert.deepEqual(errors, []);
      } finally { await context.close(); }
    }
    console.log('PASS: explicit History tags and filtering, malformed formats, failed/stale saves, mobile reachability and reload');
  } finally { await browser.close(); }
})().catch(error => {console.error(error); process.exitCode = 1});
