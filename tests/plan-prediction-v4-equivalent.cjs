'use strict';
// Current approved Compare UI, isolated synthetic data only. No calendar writes.
const { chromium } = require('playwright');
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const root = process.cwd(), origin = 'https://lifeos-prediction-fixture.invalid';
const serve = route => {
  const request = route.request(), url = new URL(request.url());
  const file = path.resolve(root, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
  if (url.origin === origin && request.method() === 'GET' && file.startsWith(root + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()) return route.fulfill({ path: file });
  return route.fulfill({status:404, body:'isolated prediction fixture'});
};
(async () => {
 const browser = await chromium.launch({headless:true});
 try {
  for (const theme of ['dark','light']) for (const complete of [false,true]) {
   const context = await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'}), page = await context.newPage(), errors = [];
   try {
    page.on('pageerror', e => errors.push(e.message)); await page.route('**/*', serve);
    const fixed = new Date('2026-11-26T16:00:00+01:00'); await page.clock.install({time:fixed}); await page.clock.setFixedTime(fixed);
    await page.addInitScript(complete => {
     if (localStorage.getItem('prediction-v4-fixture')) return;
     const sessions = [];
     if (complete) for (let i=1;i<=28;i++) {const d=new Date(2026,10,23-i,9,0),start=d.getTime(),end=start+3600000;sessions.push({id:'synthetic-pattern-'+i,name:'Reading',status:'finished',startAt:start,endAt:end,segments:[{start,end}],precision:'measured'});}
     const startAt=new Date(2026,10,27,18).getTime(),endAt=startAt+2*3600000;
     localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions,events:[],schedule:[{id:'synthetic-confirmed-plan',name:'Confirmed plan',status:'planned',startAt,endAt}],todos:[],idealRoutines:[]}));
     localStorage.setItem('prediction-v4-fixture','1');
    },complete);
    await page.goto(origin+'/'); await page.waitForFunction(()=>document.body.classList.contains('lo-ca-ready'));
    if(theme==='light')await page.locator('#todayAPlus .ap-header button').first().click();
    const before=await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace()));
    await page.locator('#lifeosNavigation [data-view="schedule"]').click(); await page.waitForSelector('#lifeosPlanOverview[data-ready="true"]');
    await page.locator('[data-v136-tab="compare"]:visible').first().click(); const compare=page.locator('#paCompare');
    assert.equal(await compare.locator('.pa-total.pa-border-planned strong').innerText(),'2h','Confirmed plans are counted separately');
    const predicted=await compare.locator('.pa-total.pa-border-predicted').innerText();
    if(complete){assert.match(predicted,/7h/);assert.match(await compare.innerText(),/observed patterns, not bookings/i)}
    else{assert.match(predicted,/—/);assert.match(predicted,/insufficient history/i)}
    const evidence=await page.evaluate(()=>{const w=window.lifeosReadOnlyWorkspace(),from=new Date(2026,10,23).getTime(),end=new Date(2026,10,30).getTime();return window.LifeOSPersonalPlanner.historicalSuggestions({sessions:w.sessions,schedule:w.schedule,from,to:end})});
    if(complete){assert.equal(evidence.suggestions.length,7);assert(evidence.suggestions.every(s=>s.name==='Reading'&&s.status==='proposed'&&s.requiresApproval));assert(evidence.limitations.some(s=>/Unlogged time is unknown/.test(s)))}
    else{assert.equal(evidence.suggestions.length,0);assert(evidence.limitations.some(s=>/No inferred availability/.test(s)))}
    for(const viewport of [{width:320,height:480},{width:393,height:780}]){await page.setViewportSize(viewport);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2))}
    assert.equal(await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),before,'Forecast review must not write plans or activities');assert.deepEqual(errors,[]);
   } finally {await context.close()}
  }
  console.log('PASS: current Compare keeps confirmed plans distinct from evidence-based predictions without writing records');
 } finally {await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
