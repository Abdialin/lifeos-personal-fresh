'use strict';
// Synthetic local records only. All browser requests are intercepted.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd(),origin='https://lifeos-today-aplus-preview.onrender.com';
const serve=route=>{const req=route.request(),url=new URL(req.url()),file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));return url.origin===origin&&req.method()==='GET'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:'offline confirmed-plan fixture'})};
(async()=>{
 const browser=await chromium.launch({headless:true}),context=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm',acceptDownloads:true}),page=await context.newPage(),errors=[];
 try{
  page.on('pageerror',error=>errors.push(error.message));await page.route('**/*',serve);const now=new Date('2026-11-26T16:00:00+01:00');await page.clock.install({time:now});await page.clock.setFixedTime(now);
  await page.addInitScript(()=>{
   if(localStorage.getItem('confirmed-plan-fixture'))return;
   const t=x=>Date.parse('2026-11-26T'+x+'+01:00'),session=(id,plan,a,b)=>({id,name:id,status:'finished',plannedId:plan,startAt:t(a),endAt:t(b),createdAt:t(a),segments:[{start:t(a),end:t(b)}],precision:'measured'}),plan=(id,linked,a,b,status='started')=>({id,name:id,status,sessionId:linked,startAt:t(a),endAt:t(b),reminder:false});
   const sessions=[session('unique-session','unique-plan','08:00:00','08:30:00'),session('shared-session','first-plan','09:00:00','09:30:00'),session('conflicting-session','a-different-plan','12:00:00','12:30:00')];
   const schedule=[plan('unique-plan','unique-session','08:00:00','09:00:00'),plan('first-plan','shared-session','09:00:00','10:00:00'),plan('second-plan','shared-session','10:00:00','11:00:00'),plan('explicit-plan','shared-session','11:00:00','12:00:00','completed'),plan('conflicting-plan','conflicting-session','12:00:00','13:00:00'),plan('missing-plan','missing-session','13:00:00','14:00:00')];
   localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions,events:[],schedule,todos:[],goals:[]}));localStorage.setItem('confirmed-plan-fixture','1');
  });
  await page.goto(origin+'/');await page.waitForFunction(()=>document.body.classList.contains('lo-ca-ready')&&window.lifeosReadOnlyWorkspace&&window.lifeosTodayAPlusSnapshot);
  const before=await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),checkpoint=await page.evaluate(()=>localStorage.getItem('lifeos-v4-stage21-atomic'));
  const progress=page.locator('#apPage0 .ap-v1-progress-row').filter({has:page.locator('span',{hasText:'Commitments'})});
  assert.equal(await progress.locator('strong').innerText(),'2 / 6','Shared, conflicting and missing links do not count; an explicit confirmation and a unique link still count');assert((await progress.getAttribute('aria-label')).includes('linked activity evidence needs review'));
  await page.locator('#apTab3').click();const metric=page.locator('#apPage3 .ap-v1-review-metric').filter({hasText:'Confirmed plans'});assert.equal(await metric.locator('strong').innerText(),'2 / 6','Review and Overview use the same guarded evidence');
  const warning=page.locator('#apPage3 .ap-v1-review-link-identity');assert((await warning.innerText()).includes('5 plan links need review'));assert((await warning.innerText()).includes('explicit confirmations still count'));
  for(const theme of ['dark','light']){
   if(theme==='light')await page.evaluate(()=>document.querySelector('.lifeos-theme-toggle').click());
   for(const size of [{width:320,height:600},{width:393,height:460},{width:393,height:780},{width:412,height:780}]){
    await page.setViewportSize(size);await page.waitForFunction(height=>innerHeight===height,size.height);const button=warning.getByRole('button',{name:'Open Plan'});await button.evaluate(node=>node.scrollIntoView({block:'center',behavior:'instant'}));
    const layout=await button.evaluate(node=>{const r=node.getBoundingClientRect(),nav=document.getElementById('lifeosNavigation').getBoundingClientRect(),hit=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2);return {width:r.width,height:r.height,top:r.top,bottom:r.bottom,navTop:nav.top,hit:hit===node||node.contains(hit)}});assert(layout.width>=44&&layout.height>=44&&layout.top>=0&&layout.bottom<=layout.navTop+1&&layout.hit,JSON.stringify({theme,size,layout}));
    const note=await warning.locator('small').evaluate(node=>{const lum=value=>value.match(/[\d.]+/g).slice(0,3).map(Number).map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4}).reduce((sum,x,i)=>sum+x*[.2126,.7152,.0722][i],0),a=lum(getComputedStyle(node).color),b=lum(getComputedStyle(node.closest('.ap-card')).backgroundColor);return {font:parseFloat(getComputedStyle(node).fontSize),contrast:(Math.max(a,b)+.05)/(Math.min(a,b)+.05),clipped:node.scrollWidth>node.clientWidth+1||node.scrollHeight>node.clientHeight+1}});assert(note.font>=12&&note.contrast>=4.5&&!note.clipped&&!await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),JSON.stringify({theme,size,note}));
   }
   if(process.env.TODAY_PLAN_LINK_CAPTURE){await page.setViewportSize({width:393,height:780});await warning.evaluate(node=>node.scrollIntoView({block:'center',behavior:'instant'}));fs.mkdirSync('docs/design/today/current',{recursive:true});await page.screenshot({path:'docs/design/today/current/v1-review-plan-link-'+theme+'.png'})}
  }
  await warning.getByRole('button',{name:'Open Plan'}).click();await page.waitForFunction(()=>document.body.dataset.lifeosView==='schedule');await page.locator('#lifeosNavigation [data-view="dashboard"]').click();await page.locator('#apTab3').click();
  await page.locator('[data-ap-summary-open]').click();assert.equal(await page.locator('#apPage3 .ap-v1-review-metric').filter({hasText:'Confirmed plans'}).locator('strong').innerText(),'2 / 6','Daily Summary uses the same guarded evidence');assert((await page.locator('#apPage3').innerText()).includes('5 plan links need review'));
  await page.evaluate(()=>{Object.defineProperty(navigator,'share',{configurable:true,value:async data=>{window.__testShared=data.text}})});await page.locator('[data-ap-summary-share]').click();assert((await page.evaluate(()=>window.__testShared)).includes('5 plan links need review'));
  const [download]=await Promise.all([page.waitForEvent('download'),page.locator('[data-ap-summary-export]').click()]),exported=JSON.parse(fs.readFileSync(await download.path(),'utf8'));assert.equal(exported.confirmedPlans,2);assert.equal(exported.ambiguousPlanLinks,5);assert(!('sessions' in exported));
  // Simulate an in-memory collision without writing or replacing a checkpoint.
  await page.evaluate(()=>{const read=window.lifeosReadOnlyWorkspace;window.__originalPlanRead=read;window.lifeosReadOnlyWorkspace=()=>{const value=read();value.sessions.push({...value.sessions.find(s=>s.id==='unique-session'),name:'Transient duplicate'});return value}});await page.locator('[data-ap-summary-back]').click();await page.locator('[data-ap-summary-open]').click();assert.equal(await page.locator('#apPage3 .ap-v1-review-metric').filter({hasText:'Confirmed plans'}).locator('strong').innerText(),'1 / 6','A duplicate session identity cannot confirm the unique plan');
  await page.evaluate(()=>{window.lifeosReadOnlyWorkspace=window.__originalPlanRead;delete window.__originalPlanRead});await page.locator('[data-ap-summary-back]').click();await page.locator('[data-ap-summary-open]').click();assert.equal(await page.locator('#apPage3 .ap-v1-review-metric').filter({hasText:'Confirmed plans'}).locator('strong').innerText(),'2 / 6');
  assert.equal(await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),before);assert.equal(await page.evaluate(()=>localStorage.getItem('lifeos-v4-stage21-atomic')),checkpoint);assert.deepEqual(errors,[]);
  await page.reload();await page.waitForFunction(()=>document.body.classList.contains('lo-ca-ready')&&window.lifeosReadOnlyWorkspace);assert.equal(await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),before);assert.equal(await progress.locator('strong').innerText(),'2 / 6','The original records and guarded count survive reload');
  for(const variant of ['other-day-plan','other-session']){
   const isolated=await browser.newContext({viewport:{width:393,height:780},timezoneId:'Europe/Stockholm'});try{
    const other=await isolated.newPage(),workspace={version:1,...JSON.parse(before)};other.on('pageerror',error=>errors.push(error.message));await other.route('**/*',serve);await other.clock.install({time:now});await other.clock.setFixedTime(now);
    if(variant==='other-day-plan')workspace.schedule.push({id:'other-day',name:'Other day',status:'started',sessionId:'unique-session',startAt:Date.parse('2026-11-25T08:00:00+01:00'),endAt:Date.parse('2026-11-25T09:00:00+01:00')});
    else workspace.sessions.push({...workspace.sessions.find(s=>s.id==='unique-session'),id:'another-session',name:'Another session'});
    await other.addInitScript(value=>localStorage.setItem('lifeos-live-v1',JSON.stringify(value)),workspace);await other.goto(origin+'/');await other.waitForFunction(()=>document.body.classList.contains('lo-ca-ready')&&window.lifeosReadOnlyWorkspace);
    const saved=await other.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace()));assert.equal(await other.locator('#apPage0 .ap-v1-progress-row').filter({has:other.locator('span',{hasText:'Commitments'})}).locator('strong').innerText(),'1 / 6',variant+' must not confirm the current plan');
    await other.locator('#apTab3').click();assert.equal(await other.locator('#apPage3 .ap-v1-review-metric').filter({hasText:'Confirmed plans'}).locator('strong').innerText(),'1 / 6');
    if(variant==='other-day-plan'){await other.locator('[data-ap-review-shift="-1"]').click();assert.equal(await other.locator('#apPage3 .ap-v1-review-metric').filter({hasText:'Confirmed plans'}).locator('strong').innerText(),'0 / 1');assert((await other.locator('#apPage3 .ap-v1-review-link-identity').innerText()).includes('1 plan link needs review'))}
    assert.equal(await other.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),saved,'Checking another synthetic day does not change records');
   }finally{await isolated.close()}
  }
  assert.deepEqual(errors,[]);
  console.log('PASS: confirmed-plan counts reject shared linked sessions while retaining explicit confirmations');
 }finally{await context.close();await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
