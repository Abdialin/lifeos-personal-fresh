'use strict';
// Synthetic local records only; no user account or hosted data is accessed.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd(),origin='https://lifeos-today-aplus-preview.onrender.com';
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{for(const status of ['running','paused']){
  const context=await browser.newContext({viewport:{width:320,height:600},isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'}),page=await context.newPage(),errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.route('**/*',route=>{const req=route.request(),url=new URL(req.url()),file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));return url.origin===origin&&req.method()==='GET'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:'offline synthetic live-name fixture'})});
  const now=new Date('2026-11-26T16:00:00+01:00');await page.clock.install({time:now});await page.clock.setFixedTime(now);
  await page.addInitScript(status=>{if(localStorage.getItem('live-name-fixture'))return;const a=Date.parse('2026-11-26T15:00:00+01:00'),end=status==='paused'?a+1800000:null;localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions:[{id:'live-name',name:'Research project',category:'Work & business',status,createdAt:a,startAt:a,endAt:null,segments:[{start:a,end}],precision:'measured'}],events:[],schedule:[],todos:[]}));localStorage.setItem('live-name-fixture','1')},status);
  try{
   await page.goto(origin+'/');await page.waitForFunction(()=>document.body.classList.contains('lo-ca-ready')&&window.lifeosReadOnlyWorkspace&&document.querySelector('#apPage0 .ap-v1-live-detail'));
   const before=await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),panel=page.locator('#apPage0 .ap-v1-live-panel'),detail=panel.locator('.ap-v1-live-detail');
   assert((await detail.getAttribute('aria-label')).includes('Research project'));
   for(const theme of ['dark','light']){
    if(theme==='light')await page.locator('#todayAPlus .ap-header button').click();
    for(const size of [{width:320,height:600},{width:360,height:650},{width:320,height:460}])for(const font of ['','Arial, sans-serif','monospace']){
     await page.setViewportSize(size);await page.locator('#todayAPlus').evaluate((node,value)=>node.style.fontFamily=value,font);await panel.evaluate(node=>node.scrollIntoView({block:'center',behavior:'instant'}));
     const layout=await panel.evaluate(node=>{const detail=node.querySelector('.ap-v1-live-detail'),name=detail.querySelector('strong'),clock=detail.querySelector('.ap-v1-live-clock'),start=detail.querySelector('.ap-v1-live-start'),box=detail.getBoundingClientRect(),n=name.getBoundingClientRect(),c=clock.getBoundingClientRect(),s=start.getBoundingClientRect(),lum=color=>color.match(/[\d.]+/g).slice(0,3).map(Number).map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4}).reduce((sum,x,i)=>sum+x*[.2126,.7152,.0722][i],0),a=lum(getComputedStyle(name).color),b=lum(getComputedStyle(node).backgroundColor),hit=document.elementFromPoint((box.left+box.right)/2,(box.top+box.bottom)/2);return {name:name.textContent,clock:clock.textContent,start:start.textContent,font:parseFloat(getComputedStyle(name).fontSize),clipped:name.scrollWidth>name.clientWidth+1||name.scrollHeight>name.clientHeight+1,clockClipped:clock.parentElement.scrollWidth>clock.parentElement.clientWidth+1,startClipped:start.scrollWidth>start.clientWidth+1||start.scrollHeight>start.clientHeight+1,ordered:n.bottom<=c.top+1&&c.bottom<=s.top+1,detailWidth:box.width,detailHeight:box.height,hit:hit===detail||detail.contains(hit),contrast:(Math.max(a,b)+.05)/(Math.min(a,b)+.05),actions:[...node.querySelectorAll('.ap-v1-live-action')].map(action=>{const r=action.getBoundingClientRect(),h=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2);return {width:r.width,height:r.height,left:r.left,detailRight:box.right,hit:h===action||action.contains(h)}})}});
     assert.equal(layout.name,'Research project');assert(layout.start.includes(status==='paused'?'Paused':'Running')&&layout.start.includes('15:00')&&layout.clock.includes(status==='paused'?'00:30:00':'01:00:00'),'The actual status, start and clock remain visible: '+JSON.stringify({status,theme,size,font,layout}));assert(layout.font>=13&&!layout.clipped&&!layout.clockClipped&&!layout.startClipped&&layout.ordered&&layout.contrast>=4.5,'The ordinary activity name, clock and status remain fully readable: '+JSON.stringify({status,theme,size,font,layout}));
     assert(layout.detailWidth>=44&&layout.detailHeight>=44&&layout.hit&&layout.actions.length===3&&layout.actions.every(action=>action.width>=44&&action.height>=44&&action.left>=action.detailRight-1&&action.hit),'The details and live actions remain distinct and touch reachable: '+JSON.stringify({status,theme,size,font,layout}));
     assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    }
    await detail.scrollIntoViewIfNeeded();await detail.focus();await page.keyboard.press('Enter');assert((await page.locator('#caDialogBody').innerText()).includes('Research project'),'Keyboard selection opens the full activity details');await page.locator('#loCADialog [data-ca-close]').last().click();await page.locator('#loCADialog').waitFor({state:'hidden'});
    await page.locator('#todayAPlus').evaluate(node=>node.style.fontFamily='');await page.setViewportSize({width:320,height:600});await page.evaluate(()=>{document.activeElement?.blur();window.scrollTo({top:0,behavior:'instant'})});await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    if(process.env.TODAY_LIVE_NAME_CAPTURE){fs.mkdirSync('docs/design/today/current',{recursive:true});await page.screenshot({path:'docs/design/today/current/v1-overview-live-name-'+status+'-'+theme+'.png'})}
   }
   assert.equal(await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),before);await page.reload();await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace&&document.body.classList.contains('lo-ca-ready'));assert.equal(await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),before);assert.deepEqual(errors,[]);
  }finally{await context.close()}
 }}finally{await browser.close()}
 console.log('PASS: ordinary live activity names, clocks and actions remain readable at narrow mobile widths');
})().catch(error=>{console.error(error);process.exitCode=1});
