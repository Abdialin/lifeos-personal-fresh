'use strict';
// A second synthetic writer changes only the compatibility copy before a
// timer action. No test touches network data or a personal account.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd(),origin='https://lifeos-today-aplus-preview.onrender.com';
const serve=route=>{const req=route.request(),url=new URL(req.url()),file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));return url.origin===origin&&req.method()==='GET'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:'offline synthetic fixture'})};
const fixed=new Date('2026-11-24T16:00:00+01:00'),start=Date.parse('2026-11-24T15:00:00+01:00')+123;
(async()=>{
 const browser=await chromium.launch({headless:true}),errors=[];
 try{
  const cases=['pause','resume','finish'].flatMap(action=>[false,true].map(withCheckpoint=>({action,withCheckpoint,surface:'live'})));
  cases.push({action:'pause',withCheckpoint:true,surface:'detail'},{action:'finish',withCheckpoint:true,surface:'detail'},{action:'break',withCheckpoint:true,surface:'break'});
  for(const {action,withCheckpoint,surface} of cases){
   const paused=action==='resume',fixture={version:1,sessions:[{id:'work',name:'Synthetic work',status:paused?'paused':'running',startAt:start,createdAt:start,endAt:null,segments:[{start,end:paused?start+600000:null}],notes:'',precision:'measured'}],events:[],todos:[],schedule:[]};
   const context=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'}),page=await context.newPage();
   try{
    page.on('pageerror',e=>errors.push(e.message));await page.route('**/*',serve);await page.clock.install({time:fixed});await page.clock.setFixedTime(fixed);
    await page.addInitScript(w=>{if(!localStorage.getItem('track-control-safety-fixture')){localStorage.setItem('track-control-safety-fixture','1');localStorage.setItem('lifeos-live-v1',JSON.stringify(w))}},fixture);
    await page.goto(origin+'/');await page.waitForFunction(()=>document.body?.classList.contains('lo-ca-ready'));await page.locator('#lifeosNavigation [data-view="tracking"]').click();
    if(withCheckpoint)assert.equal((await page.evaluate(()=>window.lifeosSetDayReviewed('2026-11-24',null,false))).ok,true);
    if(surface==='detail')await page.locator('#caLive [data-ca-sheet="activity"][data-ca-id="work"]').click();
    if(surface==='break')await page.locator('#caLive [data-ca-act="break"][data-ca-id="work"]').click();
    const selector=(surface==='live'?'#caLive':'#loCADialog')+' [data-ca-act="'+action+'"][data-ca-id="work"]';
    if(action==='finish')await page.locator(selector).click();
    const before=await page.evaluate(()=>window.lifeosReadOnlyWorkspace()),changed=await page.evaluate(()=>{const value=JSON.parse(localStorage.getItem('lifeos-live-v1'));value.sessions.push({...value.sessions[0],id:'other-writer',name:'Other synthetic writer'});const raw=JSON.stringify(value);localStorage.setItem('lifeos-live-v1',raw);return raw}),checkpoint=await page.evaluate(()=>localStorage.getItem('lifeos-v4-stage21-atomic'));
    await page.locator(selector).click();
    assert.equal(await page.evaluate(()=>localStorage.getItem('lifeos-live-v1')),changed,action+' must not overwrite a newer compatibility copy');
    assert.equal(await page.evaluate(()=>localStorage.getItem('lifeos-v4-stage21-atomic')),checkpoint,action+' must not replace the checkpoint');
    assert.deepEqual(await page.evaluate(()=>window.lifeosReadOnlyWorkspace()),before,action+' must leave all current records unchanged');
    const status=page.locator(surface==='live'?'#caTimerActionStatus':'#caActivityChangedStatus');
    if(surface!=='live')assert(await page.locator('#loCADialog').isVisible(),action+' failure must not close the dialog');
    assert(await status.isVisible(),action+' failure must be visible in Track');
    assert(/review|changed/i.test(await status.innerText()),action+' failure must explain that saved data needs review');
   }finally{await context.close()}
  }
  assert.deepEqual(errors,[]);console.log('PASS: Track pause, resume, break and finish preserve changed recovery copies and show feedback');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
