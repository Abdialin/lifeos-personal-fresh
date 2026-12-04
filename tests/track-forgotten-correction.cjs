'use strict';
// Synthetic, offline exercise of the existing two-step correction path.
// It does not claim the old single-step forgotten-timer panel is accessible.
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=process.cwd(),origin='https://lifeos-today-aplus-preview.onrender.com';
const serve=route=>{
 const req=route.request(),url=new URL(req.url()),file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));
 return url.origin===origin&&req.method()==='GET'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()
  ?route.fulfill({path:file}):route.fulfill({status:404,body:'isolated synthetic fixture'});
};
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{for(const theme of ['dark','light'])for(const size of [{width:393,height:780},{width:320,height:480}]){
  const context=await browser.newContext({viewport:size,isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'}),page=await context.newPage(),errors=[],dialogs=[];
  try{
   page.on('pageerror',error=>errors.push(error.message));page.on('dialog',dialog=>{dialogs.push(dialog.message());dialog.dismiss()});await page.route('**/*',serve);
   const fixed=new Date('2026-11-26T16:00:00+01:00');await page.clock.install({time:fixed});await page.clock.setFixedTime(fixed);
   await page.addInitScript(()=>{
    if(localStorage.getItem('forgotten-correction-fixture'))return;
    const t=s=>Date.parse(s+'+01:00'),start=t('2026-11-26T08:00:00.123'),pause=t('2026-11-26T09:00:00'),resume=t('2026-11-26T10:00:00'),other=t('2026-11-26T15:30:00');
    localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions:[
     {id:'synthetic-forgotten',name:'Synthetic study',status:'running',startAt:start,createdAt:start,endAt:null,segments:[{start,end:pause},{start:resume,end:null}],precision:'measured'},
     {id:'synthetic-other',name:'Other active',status:'running',startAt:other,createdAt:other,endAt:null,segments:[{start:other,end:null}],precision:'measured'}
    ],events:[{id:'pause-demo',sessionId:'synthetic-forgotten',type:'PAUSE',at:pause},{id:'resume-demo',sessionId:'synthetic-forgotten',type:'RESUME',at:resume}],schedule:[],todos:[]}));
    localStorage.setItem('forgotten-correction-fixture','1');
   });
   await page.goto(origin+'/');await page.waitForFunction(()=>document.body?.classList.contains('lo-ca-ready'));
   await page.locator('#lifeosNavigation [data-view="tracking"]').click();if(theme==='light')await page.evaluate(()=>document.querySelector('.lifeos-theme-toggle').click());
   const before=await page.evaluate(()=>window.lifeosReadOnlyWorkspace()),finish=page.locator('#caLive [data-ca-act="finish"][data-ca-id="synthetic-forgotten"]');
   await finish.scrollIntoViewIfNeeded();const box=await finish.evaluate(el=>{const r=el.getBoundingClientRect(),nav=document.querySelector('#lifeosNavigation').getBoundingClientRect(),hit=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2);return {width:r.width,height:r.height,top:r.top,bottom:r.bottom,navTop:nav.top,hit:hit===el||el.contains(hit)}});
   assert(box.width>=44&&box.height>=44&&box.top>=0&&box.bottom<=box.navTop+1&&box.hit,'Finish action is reachable '+JSON.stringify({theme,size,box}));
   await finish.click();await finish.click();await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace().sessions.find(s=>s.id==='synthetic-forgotten')?.status==='finished');
   const finished=await page.evaluate(()=>window.lifeosReadOnlyWorkspace().sessions.find(s=>s.id==='synthetic-forgotten'));
   if(await page.locator('#activityDetailsModal').isVisible())await page.locator('#loDetailSkip').click();
   await page.locator('[data-ca-tab="history"]').click();const day=page.locator('#caHistory details[data-ca-day="2026-11-26"]');
   if(!(await day.evaluate(el=>el.open)))await day.locator('summary').click();
   await day.locator('[data-ca-sheet="record"][data-ca-id="synthetic-forgotten"]').click();const dialog=page.locator('#loCADialog');await dialog.locator('[data-ca-edit-record]').click();
   await page.locator('#caEditEnd').fill('2026-11-26T10:30');await dialog.locator('[data-ca-save-edit]').click();
   await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace().sessions.find(s=>s.id==='synthetic-forgotten')?.endAt===Date.parse('2026-11-26T10:30:00+01:00'));
   const after=await page.evaluate(()=>window.lifeosReadOnlyWorkspace()),corrected=after.sessions.find(s=>s.id==='synthetic-forgotten');
   assert.deepEqual(after.sessions.find(s=>s.id==='synthetic-other'),before.sessions.find(s=>s.id==='synthetic-other'),'The other active timer is unchanged');
   assert.deepEqual(corrected.segments[0],before.sessions[0].segments[0],'Original precision and the earlier pause remain');
   assert.equal(corrected.segments[1].start,before.sessions[0].segments[1].start);assert.equal(corrected.segments[1].end,Date.parse('2026-11-26T10:30:00+01:00'));
   const audit=after.events.filter(e=>e.sessionId==='synthetic-forgotten'&&e.type==='EDIT').at(-1);
   assert.deepEqual(audit.before.segments,finished.segments,'The full pre-correction timeline remains in the edit audit');
   assert.deepEqual(after.events.slice(0,before.events.length),before.events,'Existing events remain intact');
   await page.reload();await page.waitForFunction(()=>document.body?.classList.contains('lo-ca-ready'));assert.deepEqual((await page.evaluate(()=>window.lifeosReadOnlyWorkspace())).sessions,after.sessions);
   assert.deepEqual(dialogs,[]);assert.deepEqual(errors,[]);
  }finally{await context.close()}
 }console.log('PASS: synthetic forgotten timer finish and audited History correction preserve pauses and other active timers')}finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
