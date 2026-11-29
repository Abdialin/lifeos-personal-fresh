'use strict';
// All requests and records are synthetic; no hosted account is contacted.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd(),origin='https://lifeos-today-aplus-preview.onrender.com';
(async()=>{
 const browser=await chromium.launch({headless:true}),context=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'}),page=await context.newPage(),errors=[];
 page.on('pageerror',error=>errors.push(error.message));await page.route('**/*',route=>{const req=route.request(),url=new URL(req.url()),file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));return url.origin===origin&&req.method()==='GET'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:'offline synthetic marker fixture'})});
 const now=new Date('2026-11-26T16:00:00+01:00');await page.clock.install({time:now});await page.clock.setFixedTime(now);
 await page.addInitScript(()=>{const t=value=>Date.parse('2026-11-26T'+value+'+01:00'),start=t('15:30:00');localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,events:[],todos:[],sessions:[{id:'live',name:'Synthetic ongoing work',status:'running',createdAt:start,startAt:start,endAt:null,segments:[{start,end:null}],precision:'measured'}],schedule:[{id:'plan',name:'Synthetic current commitment',status:'planned',startAt:t('15:00:00'),endAt:t('17:00:00'),sessionId:null,reminder:false}]}))});
 try{
  await page.goto(origin+'/');await page.waitForFunction(()=>window.lifeosTodayAPlusSnapshot&&document.body.classList.contains('lo-ca-ready'));const before=JSON.stringify(await page.evaluate(()=>window.lifeosReadOnlyWorkspace()));await page.locator('#apTab1').click();await page.locator('#apPage1 [data-ap-live-period="2"]').click();
  for(const theme of ['dark','light']){
   if(theme==='light')await page.locator('#todayAPlus .ap-header button').click();
   for(const size of [{width:320,height:600},{width:393,height:780}]){
    await page.setViewportSize(size);const svg=page.locator('#apPage1 .ap-v1-timeline-map');await svg.evaluate(node=>node.scrollIntoView({block:'center',behavior:'instant'}));
    for(const [kind,key] of [['plan','plan'],['record','live']])for(const input of ['mouse','touch']){
     await svg.evaluate(node=>node.scrollIntoView({block:'center',behavior:'instant'}));
     const point=await svg.evaluate((node,{kind,key})=>{const marker=node.querySelector('line[stroke="#d6ac62"]'),block=node.querySelector('[data-ap-detail="'+kind+'"][data-ap-key="'+key+'"] rect'),m=node.getScreenCTM(),x=Number(block.getAttribute('x'))+Number(block.getAttribute('width'))/2,y=Number(marker.getAttribute('y1'))-(kind==='record'?.5:0),p=new DOMPoint(x,y).matrixTransform(m),hit=document.elementFromPoint(p.x,p.y),target=hit?.closest('[data-ap-detail]');return {x:p.x,y:p.y,hit:hit?.tagName,kind:target?.getAttribute('data-ap-detail'),key:target?.getAttribute('data-ap-key')}},{kind,key});
     assert.equal(point.kind,kind,'The current-time marker must not intercept a '+kind+' block: '+JSON.stringify({theme,size,input,point}));assert.equal(point.key,key);
     if(input==='touch')await page.touchscreen.tap(point.x,point.y);else await page.mouse.click(point.x,point.y);assert((await page.locator('#caDialogBody').innerText()).includes(kind==='plan'?'Synthetic current commitment':'Synthetic ongoing work'));await page.locator('#loCADialog [data-ca-close]').last().click();
    }
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   }
  }
  assert.equal(JSON.stringify(await page.evaluate(()=>window.lifeosReadOnlyWorkspace())),before,'Inspecting the marker does not change saved records');assert.deepEqual(errors,[]);console.log('PASS: current-time marker does not intercept planned or ongoing activities in either theme');
 }finally{await context.close();await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
