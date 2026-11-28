'use strict';
// Offline data: totals are computed from raw session segments, never rounded rows.
const { chromium } = require('playwright');
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const root=process.cwd(),origin='https://lifeos-today-aplus-preview.onrender.com';
(async()=>{
 const browser=await chromium.launch({headless:true});
 const context=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'});
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 const serve=route=>{const req=route.request(),u=new URL(req.url()),f=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));if(u.origin===origin&&req.method()==='GET'&&f.startsWith(root+path.sep)&&fs.existsSync(f)&&fs.statSync(f).isFile())return route.fulfill({path:f});return route.fulfill({status:404,body:'offline synthetic average fixture'})};
 await page.route('**/*',serve);
 const now=new Date('2026-11-26T16:00:00+01:00');await page.clock.install({time:now});await page.clock.setFixedTime(now);
 await page.addInitScript(()=>{
  if(localStorage.getItem('avg-fixture'))return;
  const t=x=>Date.parse(x+'+01:00'),seg=(a,b)=>({start:t(a),end:t(b)}),session=(id,name,segments,extra={})=>({id,name,status:'finished',createdAt:segments[0].start,startAt:segments[0].start,endAt:segments.at(-1).end,segments,precision:'measured',...extra});
  const sessions=[
   session('study1','Study',[seg('2026-11-26T10:00:00','2026-11-26T10:10:00.010'),seg('2026-11-26T10:20:00','2026-11-26T10:40:00.020')]),
   session('study2','Study',[seg('2026-11-26T11:00:00','2026-11-26T12:00:00.030')]),
   session('study3','Study',[seg('2026-11-24T10:00:00','2026-11-24T11:00:00')]),
   session('study4','Study',[seg('2026-11-01T10:00:00','2026-11-01T10:30:00')]),
   session('study5','Study',[seg('2026-10-28T10:00:00','2026-10-28T11:00:00')]),
   session('sleep','Sleep',[seg('2026-11-25T23:30:00','2026-11-26T00:30:00')]),
   session('other','Mystery',[seg('2026-11-26T13:00:00','2026-11-26T13:10:00')]),
   session('reading','Reading',[seg('2026-11-26T08:00:00','2026-11-26T08:08:00')]),
   session('walking','Walking',[seg('2026-11-26T08:10:00','2026-11-26T08:17:00')]),
   session('art','Art',[seg('2026-11-26T08:20:00','2026-11-26T08:26:00')]),
   session('example','Study',[seg('2026-11-26T08:00:00','2026-11-26T09:00:00')],{source:'assumed-demo'}),
   session('future','Study',[seg('2026-11-26T15:00:00','2026-11-26T17:00:00')]),
   {id:'active',name:'Study',status:'running',createdAt:t('2026-11-26T14:00:00'),startAt:t('2026-11-26T14:00:00'),endAt:null,segments:[{start:t('2026-11-26T14:00:00'),end:null}]}
  ];
  localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions,events:[],schedule:[],todos:[]}));localStorage.setItem('avg-fixture','1');
 });
 const open=async()=>{await page.locator('#lifeosNavigation [data-view="dashboard"]').click();await page.waitForTimeout(180);await page.locator('#apTab3').click();await page.locator('#apPage3 [data-ap-review-link="averages"]').click();await page.waitForFunction(()=>document.body.dataset.lifeosView==='tracking'&&document.querySelector('#caReview [data-ca-review-group="activity"]')?.getAttribute('aria-pressed')==='true');await page.locator('#caReview .ca-activity-averages').waitFor({state:'visible'});};
 const row=name=>page.locator('#caReview .ca-average-row').filter({has:page.locator('strong',{hasText:name})});
 try{
  await page.goto(origin+'/');await page.waitForFunction(()=>document.body.classList.contains('lo-ca-ready')&&window.lifeosTodayAPlusSnapshot);
  const before=await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),checkpoint=await page.evaluate(()=>localStorage.getItem('lifeos-v4-stage21-atomic'));
  await open();
  assert(await row('Study').count(), 'Expected Study average: '+await page.locator('#caReview .ca-activity-averages').innerText()+'; workspace='+JSON.stringify(await page.evaluate(()=>window.lifeosReadOnlyWorkspace().sessions.map(s=>({id:s.id,name:s.name,status:s.status,startAt:s.startAt,endAt:s.endAt})))));
  assert((await row('Study').innerText()).includes('50m'));assert((await row('Study').innerText()).includes('3 finished sessions'));
  assert((await row('Sleep').innerText()).includes('1h'));
  await page.locator('#caReview [data-ca-review-period="today"]').click();
  assert((await row('Study').innerText()).includes('45m'));assert((await row('Study').innerText()).includes('2 finished sessions'));assert((await row('Sleep').innerText()).includes('30m'));
  await page.locator('#caReview [data-ca-review-period="month"]').click();assert((await row('Study').innerText()).includes('45m'));assert((await row('Study').innerText()).includes('4 finished sessions'));
  await page.locator('#caReview [data-ca-review-period="all"]').click();assert((await row('Study').innerText()).includes('48m'));assert((await row('Study').innerText()).includes('5 finished sessions'));
  await page.locator('#caReview [data-ca-review-period="week"]').click();
  const more=page.locator('#caReview .ca-average-more');
  assert((await more.locator('summary').innerText()).includes('Show 1 more activity'));
  await more.locator('summary').click();
  assert((await more.locator('summary').innerText()).includes('Hide 1 more activity'));
  assert(await row('Art').isVisible(),'Expanded activities remain inspectable');
  await page.locator('#caReview [data-ca-review-period="month"]').click();
  assert(await more.evaluate(node=>node.open),'Expanded list remains open after a data redraw');
  await page.locator('#caReview [data-ca-review-period="week"]').click();
  const raw=await page.evaluate(()=>{const at=Date.now(),d=new Date(at);d.setHours(0,0,0,0);d.setDate(d.getDate()-(d.getDay()+6)%7);return window.LifeOSUnifiedAnalytics.activityAverages(window.lifeosReadOnlyWorkspace(),{start:+d,end:at,now:at})});
  const study=raw.activities.find(x=>x.name==='Study');assert.equal(study.totalMs,150*60000+60);assert.equal(study.averageMs,(150*60000+60)/3);assert.equal(raw.excluded,0);
  for(const size of [{width:360,height:650},{width:393,height:460},{width:412,height:780}]){
   await page.setViewportSize(size);const target=row('Study');await target.scrollIntoViewIfNeeded();
   const geometry=await target.evaluate(node=>{const r=node.getBoundingClientRect(),hit=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2);return {height:r.height,hit:hit===node||node.contains(hit)}});assert(geometry.height>=44&&geometry.hit,'Average action must be reachable at '+JSON.stringify({size,geometry}));
  }
  await page.setViewportSize({width:393,height:780});await row('Study').scrollIntoViewIfNeeded();
  const checkContrast=async(light)=>{const ratios=await page.locator('#caReview .ca-activity-averages').evaluate((panel,light)=>{
   const lum=v=>v.match(/[\d.]+/g).slice(0,3).map(Number).map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4}).reduce((a,x,i)=>a+x*[.2126,.7152,.0722][i],0);
   const bg=lum(light?'rgb(255,255,255)':'rgb(24,43,64)');return [...panel.querySelectorAll('h3,p,.ca-average-row strong,.ca-average-row small,.ca-average-row b')].map(x=>{const fg=lum(getComputedStyle(x).color);return(Math.max(fg,bg)+.05)/(Math.min(fg,bg)+.05)});
  },light);assert(ratios.length&&ratios.every(x=>x>=4.5),'Average text needs readable contrast: '+JSON.stringify(ratios))};
  await checkContrast(false);
  if(process.env.TODAY_AVERAGE_CAPTURE){fs.mkdirSync('docs/design/today/current',{recursive:true});await page.screenshot({path:'docs/design/today/current/v1-activity-averages-dark.png'});}
  await row('Study').click();await page.waitForFunction(()=>document.querySelector('#loTrackConceptA [data-ca-tab="history"]')?.getAttribute('aria-selected')==='true');assert.equal(await page.locator('#caHistory [data-ca-history-filter="activity"]').inputValue(),'Study');
  await page.locator('#lifeosNavigation [data-view="dashboard"]').click();await page.waitForTimeout(180);await page.locator('#todayAPlus .ap-header button').click();assert.equal(await page.locator('html').getAttribute('data-lifeos-theme'),'light');await open();
  assert((await row('Study').innerText()).includes('50m'));await row('Study').scrollIntoViewIfNeeded();await checkContrast(true);
  if(process.env.TODAY_AVERAGE_CAPTURE)await page.screenshot({path:'docs/design/today/current/v1-activity-averages-light.png'});
  assert.equal(await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),before);assert.equal(await page.evaluate(()=>localStorage.getItem('lifeos-v4-stage21-atomic')),checkpoint);
  await page.reload();await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace?.().sessions.length===13);await open();assert((await row('Study').innerText()).includes('50m'));assert.equal(await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),before);
  assert.deepEqual(errors,[]);
  const emptyContext=await browser.newContext({viewport:{width:393,height:460},isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'});
  try{
   const empty=await emptyContext.newPage();await empty.route('**/*',serve);await empty.clock.install({time:now});await empty.clock.setFixedTime(now);
   await empty.goto(origin+'/');await empty.waitForFunction(()=>document.body.classList.contains('lo-ca-ready')&&window.lifeosTodayAPlusSnapshot);
   const emptyBefore=await empty.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace()));
   await empty.locator('#apTab3').click();await empty.locator('#apPage3 [data-ap-review-link="averages"]').click();
   await empty.waitForFunction(()=>document.body.dataset.lifeosView==='tracking'&&document.querySelector('#caReview [data-ca-review-group="activity"]')?.getAttribute('aria-pressed')==='true');
   assert((await empty.locator('#caReview .ca-activity-averages').innerText()).includes('No eligible finished activities'));
   assert.equal(await empty.locator('#caReview .ca-average-row').count(),0);assert.equal(await empty.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),emptyBefore);
  }finally{await emptyContext.close();}
  console.log('PASS: Today activity averages, period clipping, safe exclusions, history drill, empty state and reload');
 }finally{await context.close();await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
