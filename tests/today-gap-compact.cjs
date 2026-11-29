'use strict';
// Network-intercepted synthetic records only; no hosted Preview data is used.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd(),origin='https://lifeos-today-aplus-preview.onrender.com';
const serve=route=>{const req=route.request(),url=new URL(req.url()),file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));return url.origin===origin&&req.method()==='GET'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:'offline synthetic gap fixture'})};
const stamp=x=>Date.parse(x),record=(id,a,b)=>({id,name:id,status:'finished',createdAt:a,startAt:a,endAt:b,segments:[{start:a,end:b}],precision:'measured'});
(async()=>{
 const browser=await chromium.launch({headless:true});
 async function setup(now,sessions,timezoneId='Europe/Stockholm'){
  const context=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true,timezoneId}),page=await context.newPage(),errors=[];
  page.on('pageerror',error=>errors.push(error.message));await page.route('**/*',serve);await page.clock.install({time:new Date(now)});await page.clock.setFixedTime(new Date(now));
  await page.addInitScript(data=>{if(!localStorage.getItem('compact-gap-fixture')){localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions:data,events:[],schedule:[],todos:[]}));localStorage.setItem('compact-gap-fixture','1')}},sessions);
  await page.goto(origin+'/');await page.waitForFunction(()=>document.body.classList.contains('lo-ca-ready')&&window.lifeosTodayAPlusSnapshot);return {context,page,errors};
 }
 const t=x=>stamp('2026-11-24T'+x+'+01:00');
 const sessions=[record('Before',t('08:00:00.000'),t('08:15:20.123')),record('After',t('09:05:45.987'),t('09:15:00.000')),record('Short before',t('10:00:00.000'),t('10:00:15.123')),record('Short after',t('10:00:45.987'),t('10:02:00.000')),record('Stale before',t('11:00:00.000'),t('11:00:00.123')),record('Stale after',t('11:30:45.987'),t('11:31:00.000'))];
 const open=async(page,a,b)=>assert(await page.evaluate(({a,b})=>window.lifeosTodayAPlusAction('gap',a+':'+b),{a,b}),'Selected gap must be current and unlogged');
 const save=async(page,name)=>{await page.locator('#caPastName').fill(name);await page.locator('[data-ca-save-past]').click();await page.getByText('Activity saved',{exact:true}).waitFor({state:'visible'})};
 const contrast=async page=>{const ratios=await page.evaluate(()=>{
  const lum=value=>value.match(/[\d.]+/g).slice(0,3).map(Number).map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4}).reduce((sum,x,i)=>sum+x*[.2126,.7152,.0722][i],0);
  return ['#caGapStartTime','#caGapEndTime','#caGapAdvanced summary','#caGapSummary'].map(selector=>{const style=getComputedStyle(document.querySelector(selector)),fg=lum(style.color),bg=lum(style.backgroundColor);return{selector,ratio:(Math.max(fg,bg)+.05)/(Math.min(fg,bg)+.05)}});
 });assert(ratios.every(x=>x.ratio>=4.5),'Time, date and duration need readable contrast: '+JSON.stringify(ratios))};
 try{
  const {context,page,errors}=await setup('2026-11-24T16:00:00+01:00',sessions);
  try{
   const a=t('08:15:20.123'),b=t('09:05:45.987'),mid=t('08:45:00.000');await open(page,a,b);
   assert.equal(await page.locator('#caGapAdvanced').evaluate(node=>node.open),false);assert.equal(await page.locator('#caGapStartTime').inputValue(),'08:15');assert.equal(await page.locator('#caGapEndTime').inputValue(),'09:05');
   assert.equal(await page.locator('.ca-gap-date-label').innerText(),'Date & time');assert((await page.locator('#caGapAdvanced summary').getAttribute('aria-label')).includes('Adjust date and time'));assert.equal(await page.locator('#caGapDurationLabel').innerText(),'Duration');assert.equal(await page.locator('#caGapSummary').getAttribute('aria-labelledby'),'caGapDurationLabel');
   assert.equal(await page.locator('#caPastStart').getAttribute('data-gap-exact'),String(a));assert.equal(await page.locator('#caPastEnd').getAttribute('data-gap-exact'),String(b));
   assert((await page.locator('#caGapContext').innerText()).includes('Before: Before'));assert((await page.locator('#caGapContext').innerText()).includes('After: After'));
   for(const size of [{width:320,height:600},{width:360,height:650},{width:393,height:460},{width:412,height:780}]){
    await page.setViewportSize(size);for(const selector of ['#caGapStartTime','#caGapEndTime','#caGapAdvanced summary']){const input=page.locator(selector);await input.scrollIntoViewIfNeeded();const g=await input.evaluate(node=>{const r=node.getBoundingClientRect(),hit=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2);return{height:r.height,width:r.width,hit:hit===node||node.contains(hit),clipped:node.scrollWidth>node.clientWidth+1}});assert(g.height>=44&&g.width>=44&&g.hit&&!g.clipped,'Compact date and time inputs must be reachable: '+JSON.stringify({size,selector,g}))}assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   }
   await page.setViewportSize({width:393,height:780});await page.locator('#loCADialog .ca-sheet').evaluate(node=>node.scrollTop=0);await contrast(page);
   const checkCompactLayout=async()=>{const layout=await page.evaluate(()=>{const sheet=document.querySelector('#loCADialog .ca-sheet').getBoundingClientRect(),notes=document.getElementById('caPastNotes').getBoundingClientRect(),save=document.querySelector('[data-ca-save-past]').getBoundingClientRect(),summary=document.getElementById('caGapSummary'),context=document.getElementById('caGapContext'),guidance=document.querySelector('#caGapManual .ca-editor-footnote:not(#caGapContext)');return {sheetBottom:sheet.bottom,notesHeight:notes.height,saveBottom:save.bottom,summaryOverflow:summary.scrollWidth>summary.clientWidth+1,summaryFont:parseFloat(getComputedStyle(summary).fontSize),contextFont:parseFloat(getComputedStyle(context).fontSize),guidanceFont:parseFloat(getComputedStyle(guidance).fontSize)}});assert(layout.notesHeight>=44&&layout.notesHeight<=55&&!layout.summaryOverflow&&layout.saveBottom<=layout.sheetBottom+1&&layout.summaryFont>=14&&layout.contextFont>=12&&layout.guidanceFont>=12,'Readable compact notes and duration leave the save action visible at 393 × 780: '+JSON.stringify(layout))};await checkCompactLayout();
   if(process.env.TODAY_GAP_COMPACT_CAPTURE){fs.mkdirSync('docs/design/today/current',{recursive:true});await page.screenshot({path:'docs/design/today/current/v1-gap-compact-dark.png'})}
   if(process.env.TODAY_GAP_FIELDS_CAPTURE){fs.mkdirSync('docs/design/today/current',{recursive:true});await page.screenshot({path:'docs/design/today/current/v1-gap-fields-dark.png'})}
   await page.keyboard.press('Escape');await page.locator('#todayAPlus .ap-header button').click();assert.equal(await page.locator('html').getAttribute('data-lifeos-theme'),'light');await open(page,a,b);await contrast(page);await checkCompactLayout();
   if(process.env.TODAY_GAP_COMPACT_CAPTURE)await page.screenshot({path:'docs/design/today/current/v1-gap-compact-light.png'});
   if(process.env.TODAY_GAP_FIELDS_CAPTURE)await page.screenshot({path:'docs/design/today/current/v1-gap-fields-light.png'});
   await page.locator('#caGapEndTime').fill('08:45');assert.equal(await page.locator('#caPastEnd').inputValue(),'2026-11-24T08:45');assert((await page.locator('#caGapSummary').innerText()).includes('Recording 29m 40s · Remaining unlogged 20m 46s'));
   await page.locator('#caPastCategory').selectOption({label:'Study'});await save(page,'Compact partial');let rows=await page.evaluate(()=>window.lifeosReadOnlyWorkspace().sessions),first=rows.find(x=>x.name==='Compact partial');assert.equal(first.startAt,a);assert.equal(first.endAt,mid);assert.equal(await page.evaluate(id=>window.lifeosActivityClassification(window.lifeosReadOnlyWorkspace().sessions.find(s=>s.id===id)).group,first.id),'Study');
   await page.locator('#loCADialog [data-ca-gap]').click();assert.equal(await page.locator('#caGapEndTime').inputValue(),'09:05');await save(page,'Compact remainder');rows=await page.evaluate(()=>window.lifeosReadOnlyWorkspace().sessions);const remaining=rows.find(x=>x.name==='Compact remainder');assert.equal(remaining.startAt,mid);assert.equal(remaining.endAt,b);await page.locator('#loCADialog [data-ca-close]').last().click();
   const shortA=t('10:00:15.123'),shortB=t('10:00:45.987');await open(page,shortA,shortB);assert.equal(await page.locator('#caGapStartTime').getAttribute('step'),'1');assert.equal(await page.locator('#caGapStartTime').inputValue(),'10:00:15');await save(page,'Compact short');rows=await page.evaluate(()=>window.lifeosReadOnlyWorkspace().sessions);assert.equal(rows.find(x=>x.name==='Compact short').startAt,shortA);assert.equal(rows.find(x=>x.name==='Compact short').endAt,shortB);await page.locator('#loCADialog [data-ca-close]').last().click();
   const staleA=t('11:00:00.123'),staleB=t('11:30:45.987');await open(page,staleA,staleB);await page.locator('#caGapStartTime').fill('10:59');await page.locator('#caPastName').fill('Outside');await page.locator('[data-ca-save-past]').click();assert((await page.locator('#caPastError').innerText()).includes('outside'));
   await page.locator('#caGapAdvanced summary').click();await page.locator('#caPastStart').fill('2026-11-24T11:01');assert.equal(await page.locator('#caGapStartTime').inputValue(),'11:01','Advanced and compact time controls stay synchronized');await page.locator('#caGapEndTime').fill('11:15');
   await page.evaluate(a=>{const f=document.getElementById('pastForm'),local=ms=>{const d=new Date(ms);return new Date(ms-d.getTimezoneOffset()*60000).toISOString().slice(0,23)};document.getElementById('pastName').value='Concurrent synthetic';document.getElementById('pastStart').value=local(a+60000);document.getElementById('pastEnd').value=local(a+120000);f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}))},staleA);
   await page.locator('#caPastName').fill('Stale compact attempt');await page.locator('[data-ca-save-past]').click();assert((await page.locator('#caPastError').innerText()).includes('changed'));assert(!(await page.evaluate(()=>window.lifeosReadOnlyWorkspace().sessions.some(x=>x.name==='Stale compact attempt'))));
   await page.reload();await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace?.().sessions.some(x=>x.name==='Compact remainder'));rows=await page.evaluate(()=>window.lifeosReadOnlyWorkspace().sessions);assert.equal(rows.filter(x=>x.name==='Compact partial').length,1);assert.equal(rows.filter(x=>x.name==='Compact remainder').length,1);assert.deepEqual(errors,[]);
  }finally{await context.close()}
  for(const example of [
   {now:'2026-11-24T12:00:00+01:00',a:'2026-11-23T23:00:00+01:00',b:'2026-11-24T00:00:00+01:00'},
   {now:'2026-03-29T12:00:00+02:00',a:'2026-03-29T01:30:00+01:00',b:'2026-03-29T03:30:00+02:00'},
   {now:'2026-10-25T12:00:00+01:00',a:'2026-10-25T01:30:00+02:00',b:'2026-10-25T03:30:00+01:00'},
   {now:'2026-10-25T12:00:00+01:00',a:'2026-10-25T02:10:00+01:00',b:'2026-10-25T02:20:00+01:00'},
   {now:'2026-04-05T12:00:00+10:30',a:'2026-04-05T01:00:00+11:00',b:'2026-04-05T02:30:00+10:30',zone:'Australia/Lord_Howe'}
  ]){
   const a=stamp(example.a),b=stamp(example.b),{context,page,errors}=await setup(example.now,[record('Before boundary',a-600000,a),record('After boundary',b,b+600000)],example.zone);
   try{await open(page,a,b);assert.equal(await page.locator('#caGapStartTime').count(),0,'Midnight and ambiguous clock-change intervals retain full date/time controls');assert(await page.locator('#caPastStart').isVisible());assert(await page.locator('#caPastEnd').isVisible());await save(page,'Exact boundary');const row=await page.evaluate(()=>window.lifeosReadOnlyWorkspace().sessions.find(x=>x.name==='Exact boundary'));assert.equal(row.startAt,a);assert.equal(row.endAt,b);await page.reload();await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace?.().sessions.some(x=>x.name==='Exact boundary'));assert.deepEqual(errors,[])}finally{await context.close()}
  }
  console.log('PASS: compact gap time controls, exact boundaries, stale rejection, midnight and clock-change fallback');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
