'use strict';
// Tests only the dedicated synthetic service or a new loopback rehearsal.
// The fixture is browser-local; all non-GET API requests are blocked.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const hosted = 'https://lifeos-synthetic-testing-preview.onrender.com';
const origin = process.env.LIFEOS_SYNTHETIC_TEST_ORIGIN || hosted;
const url = new URL(origin);
if (origin !== hosted && !(url.protocol === 'http:' && url.hostname === '127.0.0.1' && url.port && url.pathname === '/' && !url.search && !url.hash)) {
  throw Error('Only the synthetic service or an explicit loopback rehearsal is allowed');
}
if (!process.env.LIFEOS_SYNTHETIC_CREDENTIALS_FILE) throw Error('Set LIFEOS_SYNTHETIC_CREDENTIALS_FILE');
if (!process.env.LIFEOS_SYNTHETIC_EVIDENCE_DIR) throw Error('Set a new LIFEOS_SYNTHETIC_EVIDENCE_DIR');
const credentials = JSON.parse(fs.readFileSync(process.env.LIFEOS_SYNTHETIC_CREDENTIALS_FILE, 'utf8'));
const output = process.env.LIFEOS_SYNTHETIC_EVIDENCE_DIR;
fs.mkdirSync(output, { recursive:true });
const digest = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
async function reload(page) {
  const start = Date.now();
  try { return await page.reload({ waitUntil:'domcontentloaded', timeout:60000 }); }
  finally { const ms=Date.now()-start; console.log('Reload:',ms+'ms'+(ms>15000?' (exceeds the previous 15s limit)':'')); }
}
(async () => {
  const browser = await chromium.launch({ headless:true, proxy:origin===hosted&&process.env.HTTPS_PROXY?{server:process.env.HTTPS_PROXY}:undefined });
  try {
    for (const theme of ['dark','light']) for (const size of [{width:393,height:780},{width:320,height:480}]) {
      const context=await browser.newContext({ viewport:size,isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm',ignoreHTTPSErrors:origin===hosted });
      const page=await context.newPage(), errors=[];
      try {
        page.setDefaultTimeout(15000);
        page.on('pageerror', error=>errors.push(error.message));
        await context.route('**/*', route=>{const request=route.request(),u=new URL(request.url());return u.origin!==origin||(u.pathname.startsWith('/api/')&&request.method()!=='GET')?route.abort():route.continue()});
        const fixed=new Date('2026-11-26T16:00:00+01:00');
        await page.clock.install({time:fixed}); await page.clock.setFixedTime(fixed);
        await page.addInitScript(()=>{
          if(localStorage.getItem('synthetic-timeline-category-fixture')) return;
          const t=value=>Date.parse('2026-11-26T'+value+':00+01:00');
          const active=t('15:00'),start=t('14:00'),end=t('14:30');
          localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,events:[],schedule:[],todos:[],
            sessions:[{id:'synthetic-active',name:'Work',status:'running',startAt:active,endAt:null,segments:[{start:active,end:null}]},
              {id:'synthetic-study',name:'University study',status:'finished',startAt:start,endAt:end,segments:[{start,end}]}],
            goals:[{id:'synthetic-fitness-goal',name:'Fitness',category:'fitness',unit:'minutes',target:60}],
            lifeAreaEventsV1:[{version:1,id:'synthetic-area-event',areaId:'synthetic-fitness-area',previousId:null,action:'create',at:1,after:{name:'Fitness evidence',description:'',icon:'heart',color:'#65e8bb',categories:['Fitness'],weeklyTargetMinutes:null,archived:false}}]}));
          localStorage.setItem('synthetic-timeline-category-fixture','1');
        });
        assert.equal((await context.request.get(origin+'/healthz')).status(),200);
        await page.goto(origin+'/login',{waitUntil:'domcontentloaded',timeout:90000});
        assert.match(await page.locator('body').innerText(),/Do not enter your personal LifeOS credentials/i);
        await page.locator('#username').fill(credentials.username); await page.locator('#password').fill(credentials.password);
        await page.getByRole('button',{name:'Sign in securely'}).click();
        await page.waitForFunction(()=>document.body?.classList.contains('lo-ca-ready')&&window.lifeosReadOnlyWorkspace&&window.lifeosTodayAPlusSnapshot&&window.LifeOSInsightsLiveV1&&window.LifeOSLifeAreasV1&&window.LifeOSGoalEvidenceV175,null,{timeout:45000});
        await page.clock.runFor(2500);
        assert.match(await page.locator('#lifeos-synthetic-banner').innerText(),/Synthetic test data only/);
        assert(await page.locator('input[type="file"]').evaluateAll(nodes=>nodes.every(node=>node.disabled)));
        for(const file of ['index.html','track_concept_a.js']) {
          const response=await context.request.get(origin+'/'+file); assert.equal(response.status(),200);
          assert.equal(digest(await response.body()),digest(fs.readFileSync(file)),'Hosted asset matches rehearsed candidate: '+file);
        }
        const server=async()=>{const response=await context.request.get(origin+'/api/state',{headers:{'X-LifeOS-Token':credentials.token}});assert.equal(response.status(),200);return response.json()};
        const beforeServer=await server(), read=()=>page.evaluate(()=>window.lifeosReadOnlyWorkspace()), before=await read();
        if(theme==='light'){await page.evaluate(()=>document.querySelector('.lifeos-theme-toggle').click());assert.equal(await page.locator('html').getAttribute('data-lifeos-theme'),'light')}
        await page.locator('#apTab1').click(); await page.locator('[data-ap-live-period="2"]').click();
        const opener=page.locator('svg [data-ap-detail="record"][data-ap-key="synthetic-study"]').first();
        await opener.focus(); const original=await opener.elementHandle(); await page.keyboard.press('Enter');
        await page.locator('#caTodayCategory').selectOption({label:'Fitness'}); await page.locator('[data-ca-category-save]').click();
        await page.waitForFunction(()=>/saved/i.test(document.querySelector('#caCategoryMessage')?.textContent||''));
        assert(await page.locator('#loCADialog').isVisible()); assert.equal(await original.evaluate(node=>node.isConnected),true);
        const clock=page.locator('#apPage0 [data-ap-live-clock="synthetic-active"]').first(), clockBefore=await clock.textContent();
        await page.clock.setFixedTime(new Date('2026-11-26T16:01:00+01:00'));
        await page.waitForFunction(previous=>document.querySelector('#apPage0 [data-ap-live-clock="synthetic-active"]')?.textContent!==previous,clockBefore);
        assert(await page.evaluate(()=>document.querySelector('#loCADialog')?.contains(document.activeElement)),'Focus stays in the open dialog');
        await page.locator('#loCADialog [data-ca-close]').last().click();
        assert(await page.evaluate(()=>document.activeElement?.getAttribute('data-ap-key')==='synthetic-study'),'Closing restores focus to the corrected activity');
        const legend=await page.locator('#apPage1 .ap-v1-legend').innerText(); assert.match(legend,/Fitness/); assert.doesNotMatch(legend,/University/);
        const after=await read(),study=after.sessions.find(x=>x.id==='synthetic-study'),active=after.sessions.find(x=>x.id==='synthetic-active');
        assert.deepEqual(study.segments,before.sessions.find(x=>x.id==='synthetic-study').segments);
        assert.deepEqual(active,before.sessions.find(x=>x.id==='synthetic-active'));
        const evidence=await page.evaluate(()=>{const w=window.lifeosReadOnlyWorkspace(),now=Date.now(),d=new Date(now),start=new Date(d.getFullYear(),d.getMonth(),d.getDate()).getTime();return {today:window.lifeosTodayAPlusSnapshot(),insight:window.LifeOSInsightsLiveV1.report(w,{start,end:now,now}),goal:window.LifeOSGoalEvidenceV175.measure(w.goals[0],w,start,now)}});
        assert.equal(evidence.today.recorded.find(x=>x.id==='synthetic-study').category,'Fitness');
        assert.equal(evidence.insight.categories.find(x=>x.name==='Fitness')?.recordedMs,1800000); assert.equal(evidence.goal.value,30);
        await page.locator('#apPage1').scrollIntoViewIfNeeded();
        fs.writeFileSync(path.join(output,`timeline-category-${theme}-${size.width}.png`),await page.screenshot(),{flag:'wx'});
        await reload(page); await page.waitForFunction(()=>document.body?.classList.contains('lo-ca-ready')&&window.lifeosTodayAPlusSnapshot,null,{timeout:45000});
        assert.equal(await page.evaluate(()=>window.lifeosTodayAPlusSnapshot().recorded.find(x=>x.id==='synthetic-study')?.category),'Fitness');
        assert.deepEqual((await read()).sessions.find(x=>x.id==='synthetic-active'),active);
        assert.deepEqual(await server(),beforeServer,'Synthetic server state remains unchanged'); assert.deepEqual(errors,[]);
        console.log(`PASS: category correction, live timer, focus and reload (${theme}, ${size.width}x${size.height})`);
      } finally {await context.close()}
    }
  } finally {await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
