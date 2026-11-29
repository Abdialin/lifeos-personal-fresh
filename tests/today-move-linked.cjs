'use strict';
// Linked synthetic records stay untouched; no request reaches the hosted app.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd(),origin='https://lifeos-today-aplus-preview.onrender.com';
const serve=route=>{const req=route.request(),url=new URL(req.url()),file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));return url.origin===origin&&req.method()==='GET'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:'offline linked-record fixture'})};
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  for(const kind of ['workouts','meals','habitChecks']){
   const context=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'}),page=await context.newPage(),errors=[];
   try{
    page.on('pageerror',error=>errors.push(error.message));await page.route('**/*',serve);const now=new Date('2026-11-26T16:00:00+01:00');await page.clock.install({time:now});await page.clock.setFixedTime(now);
    await page.addInitScript(kind=>{const a=Date.parse('2026-11-26T08:00:00+01:00'),b=a+3600000,w={version:1,sessions:[{id:'record',name:'Synthetic activity',status:'finished',createdAt:a,startAt:a,endAt:b,segments:[{start:a,end:b}]}],events:[],schedule:[],todos:[],workouts:[],meals:[],habitDefinitions:[],habitChecks:[]};if(kind==='workouts')w.workouts.push({id:'linked',date:'2026-11-26',type:'Gym',sessionId:'record'});if(kind==='meals')w.meals.push({id:'linked',date:'2026-11-26',name:'Meal',sessionId:'record'});if(kind==='habitChecks'){w.habitDefinitions.push({id:'habit',title:'Synthetic habit',startDate:'2026-11-26',everyDays:1});w.habitChecks.push({id:'linked',habitId:'habit',date:'2026-11-26',done:true,evidenceType:'session',evidenceSourceId:'record'})}localStorage.setItem('lifeos-live-v1',JSON.stringify(w))},kind);
    await page.goto(origin+'/');await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace&&window.lifeosSocialHabitBridge?.read&&window.lifeosTrackOpenTodayItem&&document.body.classList.contains('lo-ca-ready'));const before=await page.evaluate(()=>JSON.stringify({workspace:window.lifeosReadOnlyWorkspace(),habits:window.lifeosSocialHabitBridge.read().habitChecks}));
    for(const theme of ['dark','light']){
     if(theme==='light')await page.locator('#todayAPlus .ap-header button').click();assert(await page.evaluate(()=>window.lifeosTrackOpenTodayItem('record','record',Date.parse('2026-11-26T08:00:00+01:00'))));await page.locator('[data-ca-today-move]').click();await page.getByRole('heading',{name:'Move unavailable'}).waitFor({state:'visible'});assert((await page.locator('#caDialogBody').innerText()).includes('linked to a workout, meal or habit'));assert.equal(await page.locator('#caMoveStart').count(),0);
     const note=await page.locator('#caDialogBody .ca-move-note').evaluate(node=>{const s=getComputedStyle(node),l=v=>v.match(/[\d.]+/g).slice(0,3).map(Number).map(x=>x/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4).reduce((n,x,i)=>n+x*[.2126,.7152,.0722][i],0),a=l(s.color),b=l(s.backgroundColor);return {size:parseFloat(s.fontSize),contrast:(Math.max(a,b)+.05)/(Math.min(a,b)+.05)}});assert(note.size>=12&&note.contrast>=4.5,'The reason needs readable text: '+JSON.stringify({kind,theme,note}));
     for(const size of [{width:320,height:600},{width:393,height:460},{width:393,height:780}]){await page.setViewportSize(size);for(const button of [page.locator('#caDialogBody [data-ca-today-record]'),page.locator('#caDialogBody [data-ca-close]')]){await button.scrollIntoViewIfNeeded();const g=await button.evaluate(node=>{const r=node.getBoundingClientRect(),sheet=node.closest('.ca-sheet').getBoundingClientRect(),hit=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2);return {width:r.width,height:r.height,top:r.top,bottom:r.bottom,sheetTop:sheet.top,sheetBottom:sheet.bottom,hit:hit===node||node.contains(hit)}});assert(g.width>=44&&g.height>=44&&g.top>=g.sheetTop-1&&g.bottom<=g.sheetBottom+1&&g.hit,'Linked-record explanation remains navigable: '+JSON.stringify({kind,theme,size,g}))}}
     await page.locator('#caDialogBody [data-ca-close]').click();await page.locator('#loCADialog').waitFor({state:'hidden'});assert.equal(await page.evaluate(()=>JSON.stringify({workspace:window.lifeosReadOnlyWorkspace(),habits:window.lifeosSocialHabitBridge.read().habitChecks})),before);
    }
    await page.reload();await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace&&window.lifeosSocialHabitBridge?.read);assert.equal(await page.evaluate(()=>JSON.stringify({workspace:window.lifeosReadOnlyWorkspace(),habits:window.lifeosSocialHabitBridge.read().habitChecks})),before);assert.deepEqual(errors,[]);
   }finally{await context.close()}
  }
  console.log('PASS: linked workout, meal and habit records prevent a move and remain unchanged');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
