'use strict';
// Only intercepted files and synthetic local records are used in this test.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd(),origin='https://lifeos-today-aplus-preview.onrender.com';
const serve=route=>{const req=route.request(),url=new URL(req.url()),file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));return url.origin===origin&&req.method()==='GET'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:'offline synthetic fixture'})};
(async()=>{
 const browser=await chromium.launch({headless:true}),context=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'}),page=await context.newPage(),errors=[];
 page.on('pageerror',error=>errors.push(error.message));await page.route('**/*',serve);
 const now=new Date('2026-11-26T16:00:00+01:00');await page.clock.install({time:now});await page.clock.setFixedTime(now);
 await page.addInitScript(()=>{
  if(localStorage.getItem('unreadable-average-fixture'))return;
  const t=value=>Date.parse(value+'+01:00'),begin=t('2026-11-26T09:00:00'),finish=t('2026-11-26T10:00:00');
  const sessions=[
   {id:'good',name:'Study',status:'finished',startAt:begin,endAt:finish,segments:[{start:begin,end:finish}]}
  ];
  localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions,events:[],schedule:[],todos:[]}));
  localStorage.setItem('unreadable-average-fixture','1');
 });
 // The real loader rejects corrupt saved workspaces. Supply an unreadable
 // record only through a read-only synthetic adapter to exercise consumers.
 const injectUnreadable=()=>page.evaluate(()=>{
  const actual=window.lifeosReadOnlyWorkspace;window.__actualWorkspaceForAverageTest=actual;
  const start=Date.parse('2026-11-26T09:00:00+01:00'),end=Date.parse('2026-11-26T10:00:00+01:00');
  window.lifeosReadOnlyWorkspace=()=>{const copy=actual();copy.sessions.push({id:'broken',name:'Study',status:'finished',startAt:start,endAt:end,segments:[{start,end:null}]},{id:'broken-container',name:'Study',status:'finished',startAt:start,endAt:end,segments:null});return copy};
 });
 const panel=page.locator('#apPage3 .ap-v1-review-averages');
 const showToday=async()=>{await page.locator('#apTab3').click();await page.locator('#apPage3 [data-ap-review-shift="-1"]').click();await page.locator('#apPage3 [data-ap-review-shift="1"]').click();const summary=panel.locator(':scope > summary');if(!(await panel.evaluate(node=>node.open)))await summary.click();await page.waitForFunction(()=>document.querySelector('#apPage3 .ap-v1-review-averages')?.textContent.includes('Some records need review and were excluded.'),null,{timeout:8000}).catch(async error=>{const diagnostic=await page.evaluate(()=>{const w=window.lifeosReadOnlyWorkspace(),at=Date.now(),d=new Date(at);d.setHours(0,0,0,0);d.setDate(d.getDate()-(d.getDay()+6)%7);return {sessions:w.sessions,report:window.LifeOSUnifiedAnalytics.activityAverages(w,{start:+d,end:at,now:at}),panel:document.querySelector('#apPage3 .ap-v1-review-averages')?.textContent}});console.log('SYNTHETIC DIAGNOSTIC '+JSON.stringify(diagnostic));throw error})};
 try{
  await page.goto(origin+'/');await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace&&document.body.classList.contains('lo-ca-ready'));
  const before=await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),checkpoint=await page.evaluate(()=>localStorage.getItem('lifeos-v4-stage21-atomic'));
  await injectUnreadable();
  for(const theme of ['dark','light']){
   if(theme==='light')await page.evaluate(()=>document.querySelector('.lifeos-theme-toggle').click());
   await showToday();
   const text=await panel.innerText();assert(text.includes('1 finished session')&&text.includes('1h'),'The known session remains in the average: '+text);
   assert(text.includes('Some records need review and were excluded.'),'An unreadable session must be disclosed');
   for(const size of [{width:320,height:600},{width:393,height:460},{width:412,height:780}]){
    await page.setViewportSize(size);const action=panel.locator('[data-ap-average-history="Study"]');await action.scrollIntoViewIfNeeded();
    const hit=await action.evaluate(node=>{const r=node.getBoundingClientRect(),target=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2);return {height:r.height,width:r.width,hit:target===node||node.contains(target)}});
    assert(hit.width>=44&&hit.height>=44&&hit.hit,'The valid average remains reachable: '+JSON.stringify({theme,size,hit}));
   }
   if(process.env.TODAY_UNREADABLE_AVERAGE_CAPTURE){await page.setViewportSize({width:393,height:780});await panel.scrollIntoViewIfNeeded();fs.mkdirSync('docs/design/today/current',{recursive:true});await page.screenshot({path:'docs/design/today/current/v1-review-unreadable-averages-'+theme+'.png'})}
   await page.locator('#apPage3 [data-ap-review-link="averages"]').click();
   await page.waitForFunction(()=>document.body.dataset.lifeosView==='tracking'&&document.querySelector('#caReview [data-ca-review-group="activity"]')?.getAttribute('aria-pressed')==='true');
   const trackText=await page.locator('#caReview .ca-activity-averages').innerText();assert(trackText.includes('Some sessions were excluded because their identifiers or segment timings need review.'),'Track must also disclose the exclusion: '+trackText);
   await page.locator('#lifeosNavigation [data-view="dashboard"]').click();
  }
  assert.equal(await page.evaluate(()=>JSON.stringify(window.__actualWorkspaceForAverageTest())),before,'Browsing must not repair or remove the original records');
  assert.equal(await page.evaluate(()=>localStorage.getItem('lifeos-v4-stage21-atomic')),checkpoint);
  await page.reload();await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace&&document.body.classList.contains('lo-ca-ready'));
  assert.equal(await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),before,'The original records survive reload');
  await injectUnreadable();await showToday();assert.deepEqual(errors,[]);
  const damaged=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'});
  try{
   const page2=await damaged.newPage();await page2.route('**/*',serve);await page2.clock.install({time:now});await page2.clock.setFixedTime(now);
   await page2.addInitScript(()=>{if(localStorage.getItem('damaged-average-fixture'))return;const start=Date.parse('2026-11-26T09:00:00+01:00'),end=Date.parse('2026-11-26T10:00:00+01:00');const payload=JSON.stringify({version:1,sessions:[{id:'broken',name:'Study',status:'finished',startAt:start,endAt:end,segments:[{start,end:null}]}],events:[],schedule:[],todos:[]});localStorage.setItem('lifeos-live-v1',payload);localStorage.setItem('damaged-average-fixture',payload)});
   await page2.goto(origin+'/');await page2.waitForFunction(()=>window.lifeosRecoveryBlocked===true);
   const preserved=await page2.evaluate(()=>localStorage.getItem('lifeos-live-v1')===localStorage.getItem('damaged-average-fixture'));assert(preserved,'Rejected synthetic storage must be retained byte-for-byte');
   assert((await page2.locator('#lifeosRecoveryWarning').innerText()).includes('Saving and sync are paused'));
   await page2.reload();await page2.waitForFunction(()=>window.lifeosRecoveryBlocked===true);assert(await page2.evaluate(()=>localStorage.getItem('lifeos-live-v1')===localStorage.getItem('damaged-average-fixture')),'Rejected data remains after reload');
  }finally{await damaged.close()}
  console.log('PASS: Today and Track disclose unreadable weekly-average evidence without changing records');
 }finally{await context.close();await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
