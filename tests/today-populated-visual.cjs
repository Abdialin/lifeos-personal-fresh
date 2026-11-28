'use strict';
// All requests are intercepted and all activities below are synthetic.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd(),origin='https://lifeos-today-aplus-preview.onrender.com';
(async()=>{
 const browser=await chromium.launch({headless:true});
 const context=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'});
 const page=await context.newPage(),errors=[];page.on('pageerror',error=>errors.push(error.message));
 await page.route('**/*',route=>{const req=route.request(),url=new URL(req.url()),file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));return url.origin===origin&&req.method()==='GET'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:'offline synthetic visual fixture'})});
 const now=new Date('2026-11-26T16:00:00+01:00');await page.clock.install({time:now});await page.clock.setFixedTime(now);
 await page.addInitScript(()=>{
  const t=time=>Date.parse('2026-11-26T'+time+':00+01:00');
  const session=(id,name,category,start,end)=>({id,name,category,status:'finished',createdAt:t(start),startAt:t(start),endAt:t(end),segments:[{start:t(start),end:t(end)}],precision:'measured'});
  const sessions=[session('sleep','Sleep','Sleep','00:00','06:20'),session('prayer','Fajr prayer','Prayer','06:20','06:35'),session('breakfast','Breakfast','Nutrition','06:35','07:05'),session('study','University lecture','University','08:00','10:00'),session('work','Work project','Work & business','10:00','12:00'),session('overlap','Study notes','Study','10:30','11:00'),session('fitness','Gym session','Fitness','12:00','13:00'),session('reading','Quran reading','Quran & Arabic','13:15','14:00'),{id:'active',name:'Research project',category:'Work & business',status:'running',createdAt:t('15:00'),startAt:t('15:00'),endAt:null,segments:[{start:t('15:00'),end:null}],precision:'measured'}];
  const plan=(id,name,start,end,extra={})=>({id,name,status:'planned',startAt:t(start),endAt:t(end),sessionId:null,reminder:false,...extra});
  const schedule=[plan('morning-routine','Morning routine','07:10','07:40',{idealProposalId:'approved-morning'}),plan('next','University seminar','16:30','17:30'),plan('evening-routine','Evening routine','19:00','19:30',{idealProposalId:'approved-evening'}),plan('dinner','Dinner with family','20:00','20:30')];
  const todos=[{id:'task1',name:'Prepare lecture notes',due:'2026-11-26',priority:'high',done:false},{id:'task2',name:'Review weekly priorities',due:'2026-11-26',priority:'normal',done:true},{id:'task3',name:'Plan next study session',due:'2026-11-26',priority:'normal',done:false}];
  const goals=[{id:'goal-work',name:'Work four hours',category:'sessions',match:'Work',unit:'hours',target:4}];
  localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions,events:[],schedule,todos,goals}));
 });
 try{
  await page.goto(origin+'/');await page.waitForFunction(()=>document.body.classList.contains('lo-ca-ready')&&window.lifeosTodayAPlusSnapshot&&window.LifeOSGoalEvidenceV175?.measure);
  await page.waitForFunction(()=>[...document.querySelectorAll('#apPage0 .ap-v1-progress-row')].some(x=>x.getAttribute('aria-label')==='0 of 1 weekly goals with valid targets and supported measurements reached; marked examples excluded'));
  const before=await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace()));
  const snapshot=await page.evaluate(()=>window.lifeosTodayAPlusSnapshot());
  for(const name of ['Sleep','Prayer','Nutrition','University','Work & business','Fitness','Quran & Arabic'])assert(snapshot.categories.some(x=>x.name===name),'Synthetic fixture should include '+name);
  assert(snapshot.metrics.overlap>=30*60000,'The fixture contains real overlapping intervals');
  assert.equal(snapshot.metrics.unique+snapshot.metrics.unlogged+snapshot.metrics.remaining,snapshot.metrics.dayLength);
  for(const theme of ['dark','light']){
   if(theme==='light')await page.locator('#todayAPlus .ap-header button').click();
   assert.equal(await page.locator('html').getAttribute('data-lifeos-theme'),theme);
   for(const [id,section] of [[0,'overview'],[1,'timeline'],[2,'agenda'],[3,'review']]){
    await page.locator('#apTab'+id).click();
    if(section==='timeline')await page.locator('#apPage1 [data-ap-live-period="1"]').click();
    assert.equal(await page.locator('#apTab'+id).getAttribute('aria-selected'),'true');
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'No horizontal overflow in '+section+' '+theme);
    if(section==='agenda')assert((await page.locator('#apPage2').innerText()).includes('Morning routine'));
    if(section==='review')assert((await page.locator('#apPage3').innerText()).includes('Sleep'));
    await page.evaluate(()=>window.scrollTo(0,0));
    if(process.env.TODAY_RICH_CAPTURE){fs.mkdirSync('docs/design/today/current',{recursive:true});await page.screenshot({path:'docs/design/today/current/v1-rich-populated-'+section+'-'+theme+'.png'});await page.screenshot({path:'docs/design/today/current/v1-rich-populated-'+section+'-'+theme+'-full.png',fullPage:true})}
   }
  }
  assert.equal(await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),before,'Viewing populated sections must not change records');
  assert.deepEqual(errors,[]);console.log('PASS: realistic synthetic Today sections, shared categories, overlapping time, themes and read-only mobile captures');
 }finally{await context.close();await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
