'use strict';
// Every request is fulfilled from this checkout; all records are synthetic.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd();
const synthetic='https://lifeos-synthetic-testing-preview.onrender.com';
const original='https://lifeos-today-aplus-preview.onrender.com';
const cases=[
 {name:'synthetic',origin:synthetic,allowed:true,preview:true},
 {name:'original preview',origin:original,allowed:false,preview:true},
 {name:'normal application',origin:'https://lifeos-personal.example',allowed:false,preview:false},
 {name:'local non-test',origin:'http://localhost:8765',allowed:false,preview:false},
 {name:'lookalike hostname',origin:synthetic+'.evil.example',allowed:false,preview:false,flag:true},
 {name:'wrong protocol',origin:'http://lifeos-synthetic-testing-preview.onrender.com',allowed:false,preview:false,flag:true},
 {name:'wrong port',origin:synthetic+':8443',allowed:false,preview:false,flag:true},
 {name:'explicit local test',origin:'http://127.0.0.1:8765',allowed:true,preview:true,flag:true}
];
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  for(const item of cases){
   const context=await browser.newContext({viewport:{width:393,height:600},isMobile:true,hasTouch:true,timezoneId:'UTC'}),page=await context.newPage(),errors=[];
   try{
    page.on('pageerror',error=>errors.push(error.message));
    await page.route('**/*',route=>{const req=route.request(),url=new URL(req.url()),file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));return url.origin===item.origin&&req.method()==='GET'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:'offline synthetic fixture'})});
    await page.clock.install({time:new Date('2026-11-26T16:00:00Z')});await page.clock.setFixedTime(new Date('2026-11-26T16:00:00Z'));
    await page.addInitScript(flag=>{localStorage.setItem('lifeos-seed-test-fixture','1');if(flag)globalThis.__LIFEOS_SYNTHETIC_TEST__=true},!!item.flag);
    await page.goto(item.origin+'/');await page.waitForFunction(()=>window.lifeosTodayPreviewCanSeed&&window.lifeosReadOnlyWorkspace&&document.body?.classList.contains('lo-ca-ready'));
    assert.equal(await page.evaluate(()=>window.lifeosIsSyntheticPreview()),item.allowed,item.name+' synthetic identity');
    assert.equal(await page.evaluate(()=>window.lifeosIsPreviewEnvironment()),item.preview,item.name+' preview identity');
    assert.equal(await page.evaluate(()=>window.lifeosTodayPreviewCanSeed()),item.allowed,item.name+' seed eligibility');
    assert.equal(await page.getByRole('button',{name:'Load synthetic test records'}).count(),item.allowed?1:0,item.name+' visible seed action');
    const note=page.locator('#todayAPlus .ap-note');
    if(item.preview){assert(await note.isVisible(),item.name+' preview notice');assert.equal((await note.textContent()).includes('test records only'),item.allowed,item.name+' honest isolation notice')}
    else assert(await note.isHidden(),item.name+' has no preview notice');
    const before=await page.evaluate(()=>({state:window.lifeosReadOnlyWorkspace(),checkpoint:localStorage.getItem('lifeos-v4-stage21-atomic')}));
    assert.equal(await page.evaluate(()=>window.lifeosSeedTodayPreview()),item.allowed,item.name+' explicit seed result');
    const after=await page.evaluate(()=>({state:window.lifeosReadOnlyWorkspace(),checkpoint:localStorage.getItem('lifeos-v4-stage21-atomic')}));
    if(item.allowed){assert.equal(after.state.sessions.length,5);assert.equal(after.state.schedule.length,2);assert.equal(after.state.todos.length,2);assert(after.state.sessions.every(x=>x.notes==='Synthetic Preview test record'));assert(after.state.schedule.every(x=>x.notes==='Synthetic Preview test record'));assert.equal(await page.evaluate(()=>window.lifeosTodayPreviewCanSeed()),false,'A populated workspace cannot be seeded again');await page.reload();await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace&&document.body?.classList.contains('lo-ca-ready'));assert.equal((await page.evaluate(()=>window.lifeosReadOnlyWorkspace())).sessions.length,5,'No duplication after reload')}
    else assert.deepEqual(after,before,item.name+' remains unchanged after rejected seed');
    await page.locator('#lifeosNavigation [data-view="tracking"]').click();
    assert((await page.locator('#loTrackConceptA .ca-brand').innerText()).includes(item.preview?'LifeOS Preview':'LifeOS Beta'),item.name+' Track branding');
    await page.goto(item.origin+'/?todayDemo=1');await page.waitForFunction(()=>document.querySelector('#todayAPlus')?.dataset.apDataMode);
    assert.equal(await page.locator('#todayAPlus').getAttribute('data-ap-data-mode'),item.allowed?'illustrative':'live',item.name+' demo query cannot bypass origin restrictions');
    assert.deepEqual(errors,[],item.name+' runtime errors');
   }finally{await context.close()}
  }
  console.log('PASS: sample records, labels, and illustrative mode are restricted to the synthetic origin or an explicitly instrumented local test');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
