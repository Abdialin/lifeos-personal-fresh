'use strict';
// Intercept every request and use disposable synthetic records only.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd(),origin='https://lifeos-today-aplus-preview.onrender.com';
const serve=route=>{const request=route.request(),url=new URL(request.url()),file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));return url.origin===origin&&request.method()==='GET'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:'offline synthetic fixture'})};
const cases=[
 {name:'midnight',clock:'00:00',sessions:[],gaps:0,short:0},
 {name:'untracked',clock:'16:00',sessions:[],gaps:1,short:0},
 {name:'covered',clock:'16:00',sessions:[['00:00','16:00']],gaps:0,short:0},
 {name:'long',clock:'16:00',sessions:[['02:00','16:00']],gaps:1,short:0},
 {name:'four long',clock:'16:00',sessions:[['00:50','00:55'],['01:50','01:55'],['02:50','02:55'],['03:50','16:00']],gaps:4,short:0,extraLong:1},
 {name:'short',clock:'16:00',sessions:[['00:00','08:00'],['08:20','16:00']],gaps:1,short:1},
 {name:'mixed',clock:'16:00',sessions:[['02:00','08:00'],['08:20','16:00']],gaps:2,short:1}
];
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  for(const scenario of cases){
   const context=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'}),page=await context.newPage(),errors=[];
   try{
    page.on('pageerror',error=>errors.push(error.message));await page.route('**/*',serve);
    const instant=new Date('2026-11-26T'+scenario.clock+':00+01:00');await page.clock.install({time:instant});await page.clock.setFixedTime(instant);
    await page.addInitScript(intervals=>{const at=value=>Date.parse('2026-11-26T'+value+':00+01:00');const sessions=intervals.map(([a,b],i)=>({id:'synthetic-'+i,name:'Synthetic activity '+i,status:'finished',createdAt:at(a),startAt:at(a),endAt:at(b),segments:[{start:at(a),end:at(b)}]}));localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions,events:[],schedule:[],todos:[]}))},scenario.sessions);
    await page.goto(origin+'/');await page.waitForFunction(()=>window.lifeosTodayAPlusSnapshot&&document.body.classList.contains('lo-ca-ready'));
    const before=await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),model=await page.evaluate(()=>window.lifeosTodayAPlusSnapshot());
    assert.equal(model.gaps.length,scenario.gaps,scenario.name+' must use the actual elapsed gaps');
    await page.locator('#apTab3').click();const card=page.locator('#apPage3 .ap-card').filter({has:page.getByRole('heading',{name:'Unlogged intervals',exact:true})});
    for(const theme of ['dark','light']){
     if(theme==='light')await page.locator('#todayAPlus .ap-header button').click();
     assert.equal(await card.locator('summary').count(),(scenario.short?1:0)+(scenario.extraLong?1:0),scenario.name+' must not offer an empty disclosure');
     if(!scenario.gaps){const copy=await card.innerText();assert(copy.includes('No unlogged intervals'));assert(copy.includes(scenario.name==='midnight'?'No elapsed time yet.':'No elapsed unlogged intervals are shown for this date.'));assert(!copy.includes('Show 0 shorter intervals'))}
     assert.equal(await card.locator('.ap-v250-gap').count(),scenario.gaps);
     if(scenario.extraLong){const summary=card.locator('.ap-v1-long-gap-more summary');assert.equal(await summary.innerText(),'Show 1 more long interval');assert.equal(await card.locator('.ap-v250-gap:visible').count(),3);await summary.focus();await page.keyboard.press('Enter');await page.waitForFunction(node=>node.textContent==='Hide 1 more long interval',await summary.elementHandle());assert.equal(await card.locator('.ap-v250-gap:visible').count(),4);await page.keyboard.press('Space');await page.waitForFunction(node=>node.textContent==='Show 1 more long interval',await summary.elementHandle())}
     if(scenario.short){
      const summary=card.locator('summary');assert.equal(await summary.innerText(),'Show '+scenario.short+' shorter intervals');
      for(const size of [{width:320,height:600},{width:393,height:460},{width:393,height:780}]){
       await page.setViewportSize(size);await summary.evaluate(node=>node.scrollIntoView({block:'center',behavior:'instant'}));
       const measure=await summary.evaluate(node=>{const r=node.getBoundingClientRect(),nav=document.getElementById('lifeosNavigation').getBoundingClientRect(),hit=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2);return {width:r.width,height:r.height,top:r.top,bottom:r.bottom,nav:nav.top,hit:hit===node||node.contains(hit)}});
       assert(measure.width>=44&&measure.height>=44&&measure.top>=0&&measure.bottom<=measure.nav+1&&measure.hit,'The disclosure stays reachable: '+JSON.stringify({scenario:scenario.name,theme,size,measure}));
      }
      await summary.focus();await page.keyboard.press('Enter');await page.waitForFunction(node=>node.textContent.startsWith('Hide '),await summary.elementHandle());assert.equal(await card.locator('.ap-v250-gap:visible').count(),scenario.gaps);
      await page.keyboard.press('Space');await page.waitForFunction(node=>node.textContent.startsWith('Show '),await summary.elementHandle());
     }
     if(process.env.TODAY_REVIEW_GAP_STATES_CAPTURE&&scenario.name==='covered'){await page.setViewportSize({width:393,height:780});await card.evaluate(node=>node.scrollIntoView({block:'center',behavior:'instant'}));fs.mkdirSync('docs/design/today/current',{recursive:true});await page.screenshot({path:'docs/design/today/current/v1-review-no-gaps-'+theme+'.png'})}
     await page.locator('#apTab1').click();const recorded=page.locator('#apPage1 .ap-card').filter({has:page.getByRole('heading',{name:'Recorded intervals',exact:true})});
     if(!scenario.sessions.length){assert.equal(await recorded.locator('summary').count(),0,'An empty day must not offer a zero-item history disclosure');assert((await recorded.innerText()).includes('No recorded intervals on this date.'));if(process.env.TODAY_REVIEW_GAP_STATES_CAPTURE&&scenario.name==='untracked'){await page.setViewportSize({width:393,height:780});await recorded.evaluate(node=>node.scrollIntoView({block:'center',behavior:'instant'}));await page.screenshot({path:'docs/design/today/current/v1-timeline-no-records-'+theme+'.png'})}}
     else{const disclosure=recorded.locator('summary');assert.equal(await disclosure.innerText(),'Show '+scenario.sessions.length+' recorded intervals');await disclosure.focus();await page.keyboard.press('Enter');await page.waitForFunction(node=>node.textContent.startsWith('Hide '),await disclosure.elementHandle());assert.equal(await recorded.locator('[data-ap-detail="record"]').count(),scenario.sessions.length);await page.keyboard.press('Space');await page.waitForFunction(node=>node.textContent.startsWith('Show '),await disclosure.elementHandle())}
     await page.locator('#apTab3').click();
     assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    }
    assert.equal(await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),before,'Reviewing gaps must not modify saved records');await page.reload();await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace);assert.equal(await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),before);assert.deepEqual(errors,[]);
   }finally{await context.close()}
  }
  console.log('PASS: Review gap empty, long, short and mixed states in both themes preserve records and remain usable');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
