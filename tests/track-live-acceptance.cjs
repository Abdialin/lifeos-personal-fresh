'use strict';
// Mobile browser evidence uses intercepted files and synthetic workspaces only.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd(),origin='https://lifeos-today-aplus-preview.onrender.com';
const serve=route=>{const req=route.request(),url=new URL(req.url()),file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));return url.origin===origin&&req.method()==='GET'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:'offline synthetic fixture'})};
const fixed=new Date('2026-11-24T16:00:00+01:00'),start=Date.parse('2026-11-24T15:00:00+01:00'),later=Date.parse('2026-11-24T15:30:00+01:00');
const session=(id,name,t)=>({id,name,status:'running',startAt:t,createdAt:t,endAt:null,segments:[{start:t,end:null}],notes:'',precision:'measured'});
(async()=>{
 const browser=await chromium.launch({headless:true}),errors=[];
 try{
  for(const populated of [true,false]){
   const context=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'}),page=await context.newPage();page.on('pageerror',error=>errors.push(error.message));await page.route('**/*',serve);await page.clock.install({time:fixed});await page.clock.setFixedTime(fixed);await page.addInitScript(state=>{if(!localStorage.getItem('track-live-acceptance')){localStorage.setItem('track-live-acceptance','1');localStorage.setItem('lifeos-live-v1',JSON.stringify(state))}},{version:1,sessions:populated?[session('study','Synthetic study',start),session('work','Synthetic work',later)]:[],events:[],schedule:[],todos:[]});
   try{
    await page.goto(origin+'/');await page.waitForFunction(()=>document.body?.classList.contains('lo-ca-ready'));const before=await page.evaluate(()=>window.lifeosReadOnlyWorkspace());await page.locator('#lifeosNavigation [data-view="tracking"]').click();
    const live=page.locator('#caLive');assert.equal(await live.locator('.ca-live-count strong').innerText(),populated?'2':'0');
    if(populated){const snapshot=await page.evaluate(()=>window.lifeosTodayAPlusSnapshot());assert.equal(snapshot.metrics.unique,3600000);assert.equal(snapshot.metrics.total,5400000);assert.equal(await live.locator('[data-ca-live-unique]').innerText(),'1h');assert.equal(await live.locator('[data-ca-live-total]').innerText(),'1h 30m');assert((await live.innerText()).includes('Other active (1)'))}else assert((await live.innerText()).includes('Ready for your next activity?'));
    if(populated){assert.equal(await page.locator('#lo86-select').inputValue(),'study');assert(await live.locator('.ca-mini-item').filter({has:page.locator('[data-ca-id="study"]')}).isVisible());await page.waitForFunction(()=>document.getElementById('lo86-timer')?.classList.contains('lo86-inline-visible'),null,{timeout:5000});assert(!(await page.locator('#lo86-timer').isVisible()),'A visible concurrent inline clock does not need an overlapping duplicate')}
    for(const theme of ['dark','light']){
     if(theme==='light')await page.evaluate(()=>document.querySelector('.lifeos-theme-toggle').click());
     for(const size of [{width:320,height:600},{width:393,height:460},{width:393,height:780},{width:412,height:780}]){
      await page.setViewportSize(size);for(const selector of ['[data-ca-quick-start="Studying"]','[data-ca-quick-start="Reading"]','.ca-live-quick-grid [data-ca-sheet="start"]']){const quick=live.locator(selector);await quick.scrollIntoViewIfNeeded();const geometry=await quick.evaluate(node=>{const r=node.getBoundingClientRect(),nav=document.getElementById('lifeosNavigation').getBoundingClientRect(),hit=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2);return {width:r.width,height:r.height,left:r.left,right:r.right,bottom:r.bottom,navTop:nav.top,hit:hit===node||node.contains(hit),hitId:hit?.id,documentWidth:document.documentElement.scrollWidth}});assert(geometry.width>=44&&geometry.height>=44&&geometry.left>=0&&geometry.right<=size.width+1&&geometry.bottom<=geometry.navTop+1&&geometry.hit&&geometry.documentWidth<=size.width+1,'Live quick start remains reachable without horizontal overflow: '+JSON.stringify({theme,populated,size,selector,geometry}));}
      if(populated)for(const button of await live.locator('.ca-control-grid button').all()){const size=await button.evaluate(node=>{const r=node.getBoundingClientRect();return {width:r.width,height:r.height}});assert(size.width>=44&&size.height>=44,'Live timer actions retain touch targets: '+JSON.stringify(size))}
     }
     if(process.env.TRACK_LIVE_ACCEPTANCE_CAPTURE){await page.setViewportSize({width:393,height:780});await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));fs.mkdirSync('docs/design/track/current',{recursive:true});await page.screenshot({path:'docs/design/track/current/v1-live-acceptance-'+(populated?'populated':'empty')+'-'+theme+'.png'})}
    }
    assert.deepEqual(await page.evaluate(()=>window.lifeosReadOnlyWorkspace()),before,'Inspecting Track Live does not modify records');
   }finally{await context.close()}
  }
  assert.deepEqual(errors,[]);console.log('PASS: Track Live populated/empty accounting, themes, mobile touch access, navigation clearance and unchanged records');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
