'use strict';
// Synthetic local activity only; no request reaches the hosted Preview.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd(),origin='https://lifeos-today-aplus-preview.onrender.com';
const serve=route=>{const request=route.request(),url=new URL(request.url()),file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));return url.origin===origin&&request.method()==='GET'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:'offline synthetic day-progress fixture'})};
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  for(const item of [
   {name:'one minute remaining',zone:'Europe/Stockholm',at:'2026-11-26T23:59:00+01:00',hours:24,label:'>99%',spoken:'More than 99 percent'},
   {name:'one second remaining',zone:'Europe/Stockholm',at:'2026-11-26T23:59:59+01:00',hours:24,label:'>99%',spoken:'More than 99 percent'},
   {name:'midnight',zone:'Europe/Stockholm',at:'2026-11-26T00:00:00+01:00',hours:24,label:'0%',spoken:'0 percent'},
   {name:'one second elapsed',zone:'Europe/Stockholm',at:'2026-11-26T00:00:01+01:00',hours:24,label:'<1%',spoken:'Less than 1 percent'},
   {name:'midday',zone:'Europe/Stockholm',at:'2026-11-26T12:00:00+01:00',hours:24,label:'50%',spoken:'50 percent'},
   {name:'spring clock change',zone:'Europe/Stockholm',at:'2026-03-29T23:59:00+02:00',hours:23,label:'>99%',spoken:'More than 99 percent'},
   {name:'autumn clock change',zone:'Europe/Stockholm',at:'2026-10-25T23:59:00+01:00',hours:25,label:'>99%',spoken:'More than 99 percent'},
   {name:'half-hour clock change',zone:'Australia/Lord_Howe',at:'2026-04-05T23:59:00+10:30',hours:24.5,label:'>99%',spoken:'More than 99 percent'}
  ]){
   const context=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true,timezoneId:item.zone}),page=await context.newPage(),errors=[];
   try{
    page.on('pageerror',error=>errors.push(error.message));await page.route('**/*',serve);const fixed=new Date(item.at);await page.clock.install({time:fixed});await page.clock.setFixedTime(fixed);
    await page.addInitScript(at=>{const end=at-3*86400000,start=end-3600000,session={id:'historic',name:'Synthetic historical activity',status:'finished',createdAt:start,startAt:start,endAt:end,segments:[{start,end}]};localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions:[session],events:[],schedule:[],todos:[]}))},+fixed);
    await page.goto(origin+'/');await page.waitForFunction(()=>document.body.classList.contains('lo-ca-ready')&&window.lifeosTodayAPlusSnapshot);const before=await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),checkpoint=await page.evaluate(()=>localStorage.getItem('lifeos-v4-stage21-atomic'));
    const metrics=await page.evaluate(()=>window.lifeosTodayAPlusSnapshot().metrics);assert.equal(metrics.dayLength,item.hours*3600000,item.name);assert.equal(metrics.elapsed+metrics.remaining,metrics.dayLength,item.name);
    for(const theme of ['dark','light']){
     if(theme==='light')await page.evaluate(()=>document.querySelector('.lifeos-theme-toggle').click());const ring=page.locator('#apPage0 .ap-v1-day-ring');assert.equal(await ring.locator('text').textContent(),item.label,item.name+' must not round an incomplete day to 100%');assert((await ring.getAttribute('aria-label')).startsWith(item.spoken));
     const [filled,empty]=(await ring.locator('circle').nth(1).getAttribute('stroke-dasharray')).split(/\s+/).map(Number),actual=metrics.elapsed/metrics.dayLength*100;assert(Math.abs(filled-actual)<1e-8&&Math.abs(filled+empty-100)<1e-8,item.name+' arc uses unrounded elapsed time');
     if(process.env.TODAY_DAY_PROGRESS_CAPTURE&&item.name==='one minute remaining'){await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));fs.mkdirSync('docs/design/today/current',{recursive:true});await page.screenshot({path:'docs/design/today/current/v1-day-progress-boundary-'+theme+'.png'})}
    }
    if(item.name==='one second remaining'){await page.clock.setFixedTime(new Date('2026-11-27T00:00:00+01:00'));await page.waitForFunction(()=>document.querySelector('#apPage0 .ap-v1-day-ring text')?.textContent==='0%');assert.equal((await page.evaluate(()=>window.lifeosTodayAPlusSnapshot().metrics)).elapsed,0,'The next local day resets the ring')}
    assert.equal(await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),before);assert.equal(await page.evaluate(()=>localStorage.getItem('lifeos-v4-stage21-atomic')),checkpoint);assert.deepEqual(errors,[]);
   }finally{await context.close()}
  }
  console.log('PASS: day-progress labels and arcs remain accurate at local-day and clock-change boundaries');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
