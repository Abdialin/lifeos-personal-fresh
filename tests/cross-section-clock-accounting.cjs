'use strict';
// One offline synthetic workspace, observed through the current six-section
// models and controls. No hosted service, personal account or data is used.
const { chromium } = require('playwright');
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const root = process.cwd(), origin = 'https://lifeos-today-aplus-preview.onrender.com';
const serve = route => {
  const request = route.request(), url = new URL(request.url());
  const file = path.resolve(root, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
  return url.origin === origin && request.method() === 'GET' && file.startsWith(root + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()
    ? route.fulfill({ path: file }) : route.fulfill({ status: 404, body: 'offline synthetic fixture' });
};
const cases = [
  { label:'25-hour autumn day', now:'2026-10-25T15:00:00+01:00', dayLength:25*3600000,
    first:'2026-10-24T23:30:00+02:00', firstEnd:'2026-10-25T01:00:00+02:00',
    resume:'2026-10-25T02:15:00+01:00', finish:'2026-10-25T03:15:00+01:00',
    concurrent:'2026-10-25T02:30:00+01:00', concurrentEnd:'2026-10-25T03:00:00+01:00',
    work:'2026-10-25T04:00:00+01:00', workEnd:'2026-10-25T04:20:30.500+01:00' },
  { label:'23-hour spring day', now:'2026-03-29T15:00:00+02:00', dayLength:23*3600000,
    first:'2026-03-28T23:30:00+01:00', firstEnd:'2026-03-29T01:00:00+01:00',
    resume:'2026-03-29T03:15:00+02:00', finish:'2026-03-29T04:15:00+02:00',
    concurrent:'2026-03-29T03:30:00+02:00', concurrentEnd:'2026-03-29T04:00:00+02:00',
    work:'2026-03-29T05:00:00+02:00', workEnd:'2026-03-29T05:20:30.500+02:00' }
];
const recorded = 10230500, unique = 8430500, overlap = 1800000;
const format = ms => { const m = Math.round(ms / 60000); return (m >= 60 ? Math.floor(m / 60) + 'h ' : '') + (m % 60 ? m % 60 + 'm' : m < 60 ? '0m' : '').trim(); };
async function liveDuringDialog(browser) {
 for (const theme of ['dark','light']) {
  const context=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'});
  const page=await context.newPage(),errors=[];page.on('pageerror',error=>errors.push(error.message));
  try {
   await page.route('**/*',serve);const fixed=new Date('2026-11-26T16:00:00+01:00');await page.clock.install({time:fixed});await page.clock.setFixedTime(fixed);
   await page.addInitScript(()=>{const t=value=>Date.parse('2026-11-26T'+value+':00+01:00'),a=t('15:00'),b=t('14:00'),c=t('14:30');
    localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions:[{id:'active',name:'Work',status:'running',startAt:a,endAt:null,segments:[{start:a,end:null}]},{id:'study',name:'University study',status:'finished',startAt:b,endAt:c,segments:[{start:b,end:c}]}],events:[],schedule:[],todos:[]}));});
   await page.goto(origin+'/');await page.waitForFunction(()=>document.body?.classList.contains('lo-ca-ready')&&window.lifeosReadOnlyWorkspace);
   if(theme==='light')await page.evaluate(()=>document.querySelector('.lifeos-theme-toggle').click());
   await page.locator('#apTab1').click();await page.locator('[data-ap-live-period="2"]').click();
   const opener=page.locator('svg [data-ap-detail="record"][data-ap-key="study"]').first();await opener.focus();const original=await opener.elementHandle();await page.keyboard.press('Enter');
   await page.locator('#caTodayCategory').selectOption({label:'Fitness'});await page.locator('[data-ca-category-save]').click();
   await page.waitForFunction(()=>/saved/i.test(document.querySelector('#caCategoryMessage')?.textContent||''));
   const clock=page.locator('#apPage0 [data-ap-live-clock="active"]').first(), before=await clock.textContent();
   await page.clock.setFixedTime(new Date('2026-11-26T16:01:00+01:00'));
   await page.waitForFunction(previous=>document.querySelector('#apPage0 [data-ap-live-clock="active"]')?.textContent!==previous,before);
   assert.equal(await original.evaluate(node=>node.isConnected),true,'The focused opener stays connected while the dialog is open');
   assert(await page.locator('#loCADialog').isVisible());
   assert(await page.evaluate(()=>document.querySelector('#loCADialog')?.contains(document.activeElement)),'Focus stays inside the dialog');
   if(theme==='light') {
    await page.locator('#loCADialog [data-ca-today-record="study"]').click();
    await page.waitForFunction(()=>document.body.dataset.lifeosView==='tracking' && document.querySelector('#caDialogBody')?.textContent.includes('University study'));
    assert(await page.locator('#loCADialog').isVisible(),'History details remain accessible after a category save');
    await page.locator('#loCADialog [data-ca-close]').last().click();
    await page.locator('#lifeosNavigation [data-view="dashboard"]').click();
    await page.waitForFunction(()=>document.body.dataset.lifeosView==='dashboard');
    await page.locator('#apTab1').click();
   } else {
    await page.locator('#loCADialog [data-ca-close]').last().click();
    assert(await page.evaluate(()=>document.activeElement?.getAttribute('data-ap-key')==='study'),'Closing restores focus to the refreshed activity');
   }
   assert.match(await page.locator('#apPage1 .ap-v1-legend').innerText(),/Fitness/);
   const active=await page.evaluate(()=>window.lifeosReadOnlyWorkspace().sessions.find(x=>x.id==='active'));
   assert.equal(active.status,'running');assert.equal(active.startAt,Date.parse('2026-11-26T15:00:00+01:00'));assert.equal(active.segments[0].end,null);
   assert.deepEqual(errors,[]);console.log('PASS: reviewed category dialog keeps the live timer updating and preserves focus / History access ('+theme+')');
  } finally {await context.close()}
 }
}
(async () => {
 const browser = await chromium.launch({ headless: true });
 try { for (const scenario of cases) for (const theme of ['dark','light']) {
  const context = await browser.newContext({ viewport:{ width:393, height:780 }, isMobile:true, hasTouch:true, timezoneId:'Europe/Stockholm' });
  const page = await context.newPage(), errors = []; page.on('pageerror', error => errors.push(error.message));
  const capture = async label => { if (!process.env.CROSS_ACCOUNT_CAPTURE_DIR || scenario.dayLength !== 25*3600000) return; fs.mkdirSync(process.env.CROSS_ACCOUNT_CAPTURE_DIR,{recursive:true}); fs.writeFileSync(path.join(process.env.CROSS_ACCOUNT_CAPTURE_DIR,theme+'-'+label+'.png'),await page.screenshot(),{flag:'wx'}); };
  try {
   await page.route('**/*', serve); await page.clock.install({ time:new Date(scenario.now) }); await page.clock.setFixedTime(new Date(scenario.now));
   await page.addInitScript(s => {
    if (localStorage.getItem('cross-section-clock-fixture')) return;
    const ms = value => Date.parse(value), session = (id,name,segments) => ({ id,name,status:'finished',startAt:segments[0].start,endAt:segments.at(-1).end,segments });
    const sessions = [
      session('sleep','Sleep',[{start:ms(s.first),end:ms(s.firstEnd)},{start:ms(s.resume),end:ms(s.finish)}]),
      session('study','University study',[{start:ms(s.concurrent),end:ms(s.concurrentEnd)}]),
      session('work','Work project',[{start:ms(s.work),end:ms(s.workEnd)}])
    ];
    const lifeAreaEventsV1=[{version:1,id:'area-event',areaId:'fitness-area',previousId:null,action:'create',at:1,after:{name:'Fitness evidence',description:'',icon:'heart',color:'#65e8bb',categories:['Fitness'],weeklyTargetMinutes:null,archived:false}}];
    localStorage.setItem('lifeos-live-v1', JSON.stringify({version:1,sessions,events:[],schedule:[],todos:[],workouts:[],personalLogs:[],idealRoutines:[],lifeAreaEventsV1,goals:[{id:'fitness-goal',name:'Fitness',category:'fitness',unit:'minutes',target:60}]}));
    localStorage.setItem('cross-section-clock-fixture','1');
   }, scenario);
   await page.goto(origin + '/');
   await page.waitForFunction(() => document.body?.classList.contains('lo-ca-ready') && window.lifeosTodayAPlusSnapshot && window.LifeOSInsightsLiveV1 && window.LifeOSLifeAreasV1 && window.LifeOSPlanConcept && window.LifeOSGoalEvidenceV175);
   if (theme === 'light') await page.evaluate(() => document.querySelector('.lifeos-theme-toggle').click());
   assert.equal(await page.evaluate(() => document.documentElement.dataset.lifeosTheme), theme);
   const read = () => page.evaluate(() => window.lifeosReadOnlyWorkspace());
   const before = await read();
   const evidence = () => page.evaluate(() => {
    const now=Date.now(), d=new Date(now), start=new Date(d.getFullYear(),d.getMonth(),d.getDate()).getTime(), end=new Date(d.getFullYear(),d.getMonth(),d.getDate()+1).getTime();
    const w=window.lifeosReadOnlyWorkspace(), insight=window.LifeOSInsightsLiveV1.report(w,{start,end:now,now});
    const area={name:'Fitness evidence',description:'',icon:'heart',color:'#65e8bb',categories:['Fitness'],weeklyTargetMinutes:null,archived:false};
    return {start,end,now,today:window.lifeosTodayAPlusSnapshot(),insight,area:window.LifeOSLifeAreasV1.evidence(area,w,{start,end:now,now}),
      compare:window.LifeOSPlanConcept.compareModel(w,start,1,now),goal:window.LifeOSGoalEvidenceV175.measure(w.goals[0],w,start,now)};
   });
   let result = await evidence();
   const checkTime = x => {
    assert.equal(x.end-x.start,scenario.dayLength,scenario.label);
    assert.equal(x.today.metrics.dayLength,scenario.dayLength);
    assert.equal(x.today.metrics.total,recorded); assert.equal(x.today.metrics.unique,unique); assert.equal(x.today.metrics.overlap,overlap);
    assert.equal(x.today.metrics.unique+x.today.metrics.unlogged+x.today.metrics.remaining,scenario.dayLength);
    assert.equal(x.today.metrics.total-x.today.metrics.unique,x.today.metrics.overlap);
    assert(x.insight.available); assert.equal(x.insight.recordedMs,recorded); assert.equal(x.insight.uniqueMs,unique); assert.equal(x.insight.overlapMs,overlap);
    assert.equal(x.compare.series[0].reality,unique);
   };
   checkTime(result); assert.equal(result.goal.value,0); assert(result.area.available && result.area.associated); assert.equal(result.area.recordedMs,0);
   assert.equal(result.today.recorded.find(x => x.id === 'study').category,'University');
   await page.locator('#apTab1').click(); await page.locator('[data-ap-live-period="0"]').click();
   const opener=page.locator('svg [data-ap-detail="record"][data-ap-key="study"]').first();
   await opener.focus(); await page.keyboard.press('Enter');
   await page.locator('#caTodayCategory').selectOption({label:'Fitness'}); await page.locator('[data-ca-category-save]').click();
   await page.waitForFunction(() => /saved/i.test(document.querySelector('#caCategoryMessage')?.textContent || ''));
   assert(await page.locator('#loCADialog').isVisible(),'Refreshing Today keeps the category dialog open');
   assert.equal(await page.locator('#caTodayCategory').inputValue(),'Fitness');
   await page.locator('#loCADialog [data-ca-close]').last().click();
   assert(await page.evaluate(() => document.activeElement?.getAttribute('data-ap-key') === 'study'), 'Closing details restores keyboard focus to the corrected activity');
   await page.waitForFunction(() => window.lifeosTodayAPlusSnapshot().recorded.find(x => x.id === 'study')?.category === 'Fitness');
   const legend=page.locator('#apPage1 .ap-v1-legend');
   assert.match(await legend.innerText(),/Fitness/,'The visible Today legend updates immediately after an explicit correction');
   assert.doesNotMatch(await legend.innerText(),/University/,'The stale category no longer appears when it has no remaining intervals');
   result = await evidence(); checkTime(result);
   await page.locator('#apPage1').scrollIntoViewIfNeeded(); await capture('today');
   assert.equal(result.goal.value,30,'An explicit Fitness correction is reflected in the configured Fitness goal');
   assert.equal(result.area.recordedMs,1800000); assert.equal(result.area.uniqueMs,1800000);
   assert.equal(result.insight.categories.find(x => x.name === 'Fitness')?.recordedMs,1800000);
   assert(!result.insight.categories.some(x => x.name === 'University'));
   const changed = await read();
   assert.equal(changed.sessions.find(x => x.id === 'study').name,'University study');
   assert.deepEqual(changed.sessions.find(x => x.id === 'study').segments,before.sessions.find(x => x.id === 'study').segments);
   assert.deepEqual(changed.sessions.filter(x => x.id !== 'study'),before.sessions.filter(x => x.id !== 'study'));
   await page.locator('#lifeosNavigation [data-view="tracking"]').click(); await page.locator('[data-ca-tab="review"]').click(); await page.locator('[data-ca-review-period="today"]').click();
   const track = await page.locator('#caReview').innerText();
   assert(track.includes('total recorded '+format(recorded))); assert(track.includes('unique tracked '+format(unique))); assert(track.includes('additional overlap '+format(overlap)));
   await page.locator('#caReview').scrollIntoViewIfNeeded(); await capture('track');
   await page.locator('#lifeosNavigation [data-view="schedule"]').click(); await page.waitForSelector('#lifeosPlanOverview[data-ready="true"]'); await page.locator('[data-v136-tab="compare"]:visible').first().click();
   assert.equal(await page.locator('#paCompare .pa-category').filter({has:page.locator('span',{hasText:'Fitness'})}).count(),1);
   assert.equal(await page.locator('#paCompare .pa-category').filter({has:page.locator('span',{hasText:'University'})}).count(),0);
   await page.locator('#paCompare').scrollIntoViewIfNeeded(); await capture('plan');
   await page.locator('#lifeosNavigation [data-view="goals"]').click(); await page.locator('#gv161-overview').waitFor({state:'visible'});
   const goalCard=page.locator('#gv161-overview .gv161-card').filter({has:page.getByRole('heading',{name:'Fitness',exact:true})});
   assert.match(await goalCard.innerText(),/30\s*\/\s*60/,'Goals displays the corrected evidence against the explicit target');
   await goalCard.scrollIntoViewIfNeeded(); await capture('goals');
   await page.locator('#lifeosNavigation [data-view="analytics"]').click();
   const insights=page.locator('#ilv1-app'); await insights.locator('[data-ilv-activities]').click();
   const fitness=insights.locator('[data-ilv-category="Fitness"]'); assert.match(await fitness.innerText(),/30m/);
   await fitness.scrollIntoViewIfNeeded(); await capture('insights');
   await page.locator('#lifeosNavigation [data-view="life"]').click();
   await page.locator('#mlv1-hub [data-ml-open="areas"]').click();
   const areaCard=page.locator('#mlv1-areas [data-la-open="fitness-area"]'); assert.match(await areaCard.innerText(),/Fitness evidence/); assert.match(await areaCard.innerText(),/30m/);
   await areaCard.scrollIntoViewIfNeeded(); await capture('my-life');
   await page.reload(); await page.waitForFunction(() => document.body?.classList.contains('lo-ca-ready') && window.lifeosTodayAPlusSnapshot);
   const reloaded = await evidence(); checkTime(reloaded); assert.equal(reloaded.goal.value,30); assert.equal(reloaded.area.recordedMs,1800000);
   assert.equal(reloaded.today.recorded.find(x => x.id === 'study').category,'Fitness'); assert.deepEqual(errors,[]);
   console.log('PASS: '+scenario.label+', '+theme+': six-section evidence, explicit category correction, overnight pause, overlap and reload');
  } finally { await context.close(); }
 } await liveDuringDialog(browser); } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode=1; });
