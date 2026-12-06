'use strict';
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = process.cwd(), origin = 'https://lifeos-today-aplus-preview.onrender.com';
const serve = route => {
  const req = route.request(), url = new URL(req.url());
  const file = path.resolve(root, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
  return url.origin === origin && req.method() === 'GET' && file.startsWith(root + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()
    ? route.fulfill({ path: file }) : route.fulfill({ status: 404, body: 'isolated synthetic fixture' });
};

(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    for (const theme of ['dark', 'light']) {
      const context = await browser.newContext({ viewport: theme === 'dark' ? { width: 393, height: 780 } : { width: 320, height: 480 }, isMobile: true, hasTouch: true, timezoneId: 'Europe/Stockholm' });
      const page = await context.newPage(), errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.route('**/*', serve);
      const now = new Date('2026-11-26T16:00:00+01:00');
      await page.clock.install({ time: now }); await page.clock.setFixedTime(now);
      await page.addInitScript(() => {
        if (localStorage.getItem('habit-goal-fixture')) return;
        const start = Date.parse('2026-11-26T10:00:00+01:00');
        localStorage.setItem('lifeos-live-v1', JSON.stringify({ version: 1, sessions: [{ id:'s1', name:'Study', status:'finished', startAt:start, endAt:start+1800000, segments:[{start,end:start+1800000}] }], events:[], schedule:[], todos:[{id:'keep',name:'Keep task'}], goals:[{id:'g1',name:'Study goal',category:'sessions',match:'Study',unit:'minutes',target:60}], habitDefinitions:[], habitChecks:[], personalLogs:[], workouts:[] }));
        localStorage.setItem('habit-goal-fixture', '1');
      });
      try {
        await page.goto(origin + '/');
        await page.waitForFunction(() => window.lifeosSocialHabitBridge?.read && window.LifeOSGoalEvidenceV175 && document.querySelector('#lo32HabitHub'));
        if (theme === 'light') await page.locator('#todayAPlus .ap-header button').first().click();
        await page.locator('#lifeosNavigation [data-view="life"]').click();
        await page.locator('#mlv1-hub [data-ml-open="habits"]').click();
        const hub = page.locator('#lo32HabitHub'), editor = hub.locator('.lo188-habit-editor');
        await editor.locator('summary').click();
        await editor.locator('[name="title"]').fill('Study regularly');
        const before = await page.evaluate(() => window.lifeosReadOnlyWorkspace());
        const beforeChecks = await page.evaluate(() => structuredClone(window.lifeosSocialHabitBridge.read().habitChecks));
        await editor.locator('[name="habitGoalIdV1"]').selectOption('g:g1');
        await page.evaluate(() => {
          window.__habitGoalAlerts=[]; window.alert=message=>window.__habitGoalAlerts.push(String(message));
          window.__habitGoalRead=window.lifeosReadOnlyWorkspace;
          window.lifeosReadOnlyWorkspace=()=>{ const w=window.__habitGoalRead(); w.goals[0].name='Changed elsewhere'; return w; };
        });
        await editor.locator('button[type="submit"]').click();
        assert((await page.evaluate(() => window.__habitGoalAlerts)).some(message=>/goal changed|goal.*review/i.test(message)));
        assert.equal(await editor.locator('[name="title"]').inputValue(), 'Study regularly', 'A stale goal retains the habit draft');
        assert.deepEqual(await page.evaluate(() => window.lifeosSocialHabitBridge.read().habitDefinitions), [], 'A changed goal cannot be linked');
        await page.evaluate(() => { window.lifeosReadOnlyWorkspace=window.__habitGoalRead; });
        await editor.locator('button[type="submit"]').click();
        await page.waitForFunction(() => window.lifeosSocialHabitBridge.read().habitDefinitions.length === 1);
        const saved = await page.evaluate(() => window.lifeosReadOnlyWorkspace()), habit = saved.habitDefinitions[0];
        assert.equal(habit.habitGoalIdV1, 'g1');
        assert.deepEqual(saved.goals, before.goals); assert.deepEqual(saved.sessions, before.sessions); assert.deepEqual(await page.evaluate(()=>window.lifeosSocialHabitBridge.read().habitChecks), beforeChecks);
        const card = hub.locator('.lo32-habit').first(); await card.locator('.lo32-habit-details > summary').click();
        assert.match(await card.innerText(), /Study goal/);
        const actual = await page.evaluate(() => { const w=window.lifeosReadOnlyWorkspace(), api=window.LifeOSGoalEvidenceV175, row=api.rows(w).find(x=>x.g.id==='g1'); return { value:row.cur.value, target:row.t }; });
        assert.equal(actual.value, 30); assert.equal(actual.target, 60);
        assert.match(await card.innerText(), /30\s*\/\s*60/);
        assert.match(await card.innerText(), /habit checks.*not.*goal/i);
        const goalButton=card.locator('[data-lo32-open-goals]'); await goalButton.scrollIntoViewIfNeeded();
        const touch=await goalButton.evaluate(node=>{const box=node.getBoundingClientRect(),hit=document.elementFromPoint(box.left+box.width/2,box.top+box.height/2);return {width:box.width,height:box.height,top:box.top,bottom:box.bottom,viewport:innerHeight,reachable:node.contains(hit)}});
        assert(touch.height>=44&&touch.width>=44&&touch.top>=0&&touch.bottom<=touch.viewport&&touch.reachable,'The goal link must remain reachable above navigation: '+JSON.stringify(touch));
        if(process.env.HABIT_GOAL_CAPTURE){fs.mkdirSync(process.env.HABIT_GOAL_CAPTURE,{recursive:true});await page.screenshot({path:path.join(process.env.HABIT_GOAL_CAPTURE,'linked-goal-'+theme+'.png')});}
        await card.locator('[data-lo32-check]').click();
        const checked = await page.evaluate(() => { const w=window.lifeosReadOnlyWorkspace(), api=window.LifeOSGoalEvidenceV175;return {workspace:w,checks:structuredClone(window.lifeosSocialHabitBridge.read().habitChecks),value:api.rows(w).find(x=>x.g.id==='g1').cur.value}; });
        assert.equal(checked.value,30,'A manual habit check does not duplicate the goal evidence');
        assert.equal(checked.checks.length,1); assert.deepEqual(checked.workspace.goals,before.goals); assert.deepEqual(checked.workspace.sessions,before.sessions);
        await card.locator('[data-lo32-open-goals]').click(); await page.waitForFunction(()=>document.body.dataset.lifeosView==='goals');
        await page.reload(); await page.waitForFunction(() => window.lifeosSocialHabitBridge?.read()?.habitDefinitions?.[0]?.habitGoalIdV1 === 'g1');
        await page.locator('#lifeosNavigation [data-view="life"]').click(); await page.locator('#mlv1-hub [data-ml-open="habits"]').click();
        await page.evaluate(() => { window.__habitGoalRead=window.lifeosReadOnlyWorkspace; window.lifeosReadOnlyWorkspace=()=>{const w=window.__habitGoalRead();w.goals.push({...w.goals[0]});return w};window.dispatchEvent(new Event('lifeos-goal-changed')); });
        await hub.locator('.lo32-habit-details > summary').first().click();
        assert.match(await hub.locator('.lo32-habit').first().innerText(),/linked goal needs review/i,'Duplicate IDs cannot select a goal');
        await hub.locator('[data-lo33-edit]').first().click();
        assert.equal(await editor.locator('[name="habitGoalIdV1"]').inputValue(), '__keep__');
        await editor.locator('[name="title"]').fill('Study with unavailable link');
        await editor.locator('button[type="submit"]').click();
        assert.equal((await page.evaluate(()=>window.lifeosSocialHabitBridge.read().habitDefinitions[0])).habitGoalIdV1,'g1','An unavailable saved link survives unrelated edits');
        await page.evaluate(() => {window.lifeosReadOnlyWorkspace=window.__habitGoalRead;window.dispatchEvent(new Event('lifeos-goal-changed'))});
        if(!await hub.locator('.lo32-habit-details').first().evaluate(node=>node.open))await hub.locator('.lo32-habit-details > summary').first().click();
        await hub.locator('[data-lo33-edit]').first().click();
        assert.equal(await editor.locator('[name="habitGoalIdV1"]').inputValue(), 'g:g1');
        await editor.locator('[name="title"]').fill('Study regularly edited');
        await editor.locator('[name="habitGoalIdV1"]').selectOption('');
        await editor.locator('button[type="submit"]').click();
        const removed = await page.evaluate(() => window.lifeosReadOnlyWorkspace());
        assert.equal(removed.habitDefinitions[0].habitGoalIdV1, undefined);
        assert.deepEqual(removed.goals, before.goals); assert.deepEqual(removed.sessions, before.sessions); assert.deepEqual(await page.evaluate(()=>window.lifeosSocialHabitBridge.read().habitChecks), checked.checks);
        assert.deepEqual(errors, []);
      } finally { await context.close(); }
    }
    console.log('PASS: explicit habit goal links reuse goal evidence and preserve unrelated records in both themes');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
