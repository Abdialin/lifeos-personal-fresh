'use strict';
// Intercept every request; the fixture contains synthetic activity data only.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd(),origin='https://lifeos-today-aplus-preview.onrender.com';
const serve=route=>{const req=route.request(),url=new URL(req.url()),file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));return url.origin===origin&&req.method()==='GET'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:'isolated synthetic Timeline fixture'})};
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{for(const theme of ['dark','light']){
  const context=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'}),page=await context.newPage(),errors=[];
  try{
   page.on('pageerror',error=>errors.push(error.message));await page.route('**/*',serve);
   const now=new Date('2026-11-26T12:00:00+01:00');await page.clock.install({time:now});await page.clock.setFixedTime(now);
   await page.addInitScript(()=>{
    if(localStorage.getItem('timeline-quick-items-fixture'))return;
    const t=value=>Date.parse('2026-11-26T'+value+':00+01:00'),record=(id,name,category,start,end)=>({id,name,status:'finished',startAt:t(start),endAt:t(end),createdAt:t(start),segments:[{start:t(start),end:t(end)}],activityDetailsV252:{category}});
    const sessions=[record('sleep','Sleep','Sleep','06:00','07:00'),record('prayer','Prayer','Prayer','07:00','07:20'),record('food','Eating','Nutrition','07:20','07:45'),record('university','University','University','07:45','11:00'),record('work','Business','Work & business','10:00','12:00')];
    const schedule=[{id:'lecture',name:'University',status:'planned',startAt:t('08:00'),endAt:t('11:00'),sessionId:null,activityDetailsV252:{category:'University'}}];
    localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions,events:[],schedule,todos:[]}));localStorage.setItem('timeline-quick-items-fixture','1');
   });
   await page.goto(origin+'/');await page.waitForFunction(()=>window.lifeosTodayAPlusSnapshot&&document.body.classList.contains('lo-ca-ready'));if(theme==='light')await page.locator('#todayAPlus .ap-header button').click();
   const before=await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),checkpoint=await page.evaluate(()=>localStorage.getItem('lifeos-v4-stage21-atomic'));
   await page.locator('#apTab1').click();await page.locator('#apPage1 [data-ap-live-period="1"]').click();
   const trigger=page.getByRole('button',{name:'Daily time map, actual vs planned. View timeline items including short entries'}),list=page.locator('#apTimelineItems');
   assert.equal(await trigger.count(),1,'A named Timeline items action is available in the map heading');
   for(const size of [{width:320,height:600},{width:360,height:650},{width:393,height:780},{width:412,height:780}]){
    await page.setViewportSize(size);await trigger.scrollIntoViewIfNeeded();
    for(const font of ['', 'Arial, sans-serif','DejaVu Sans, sans-serif','Liberation Sans, sans-serif','serif','monospace']){
     await page.locator('#todayAPlus').evaluate((node,value)=>node.style.fontFamily=value,font);
     const geometry=await trigger.evaluate(node=>{const r=node.getBoundingClientRect(),nav=document.getElementById('lifeosNavigation').getBoundingClientRect(),timer=document.querySelector('#apTimelineLiveDetails > summary')?.getBoundingClientRect(),iconBox=node.querySelector('svg').getBoundingClientRect(),hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2),title=node.querySelector('span'),small=node.querySelector('small'),lum=value=>value.match(/[\d.]+/g).slice(0,3).map(Number).map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4}).reduce((v,x,i)=>v+x*[.2126,.7152,.0722][i],0),icon=lum(getComputedStyle(node.querySelector('svg')).stroke),background=lum(getComputedStyle(node.closest('.ap-card')).backgroundColor);return {width:r.width,height:r.height,left:r.left,right:r.right,top:r.top,bottom:r.bottom,nav:nav.top,iconRight:iconBox.right,timerLeft:timer?.left,iconVisible:getComputedStyle(node.querySelector('svg')).display!=='none',underlined:getComputedStyle(title).textDecorationLine.includes('underline'),hit:hit===node||node.contains(hit),titleFont:parseFloat(getComputedStyle(title).fontSize),smallFont:parseFloat(getComputedStyle(small).fontSize),iconContrast:(Math.max(icon,background)+.05)/(Math.min(icon,background)+.05),clipped:title.scrollWidth>title.clientWidth+1||small.scrollWidth>small.clientWidth+1}});
     assert(geometry.width>=44&&geometry.height>=44&&geometry.left>=0&&geometry.right<=size.width+1&&geometry.top>=0&&geometry.bottom<=geometry.nav+1&&geometry.hit&&geometry.titleFont>=12&&geometry.smallFont>=12&&(geometry.iconVisible?geometry.iconContrast>=3&&geometry.iconRight<=geometry.timerLeft+1:geometry.underlined)&&!geometry.clipped,'The map heading action remains reachable and readable: '+JSON.stringify({theme,size,font,geometry}));
    }
    await page.locator('#todayAPlus').evaluate(node=>node.style.fontFamily='');
    if(size.width===320&&process.env.TODAY_TIMELINE_QUICK_ITEMS_CAPTURE){await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));fs.mkdirSync('docs/design/today/current',{recursive:true});await page.screenshot({path:'docs/design/today/current/v1-timeline-quick-items-'+theme+'-320.png'})}
   }
   await page.setViewportSize({width:393,height:780});await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
   if(process.env.TODAY_TIMELINE_QUICK_ITEMS_CAPTURE){fs.mkdirSync('docs/design/today/current',{recursive:true});await page.evaluate(()=>document.activeElement?.blur());await page.screenshot({path:'docs/design/today/current/v1-timeline-quick-items-'+theme+'.png'})}
   await trigger.focus();await page.keyboard.press('Enter');assert(await list.evaluate(node=>node.open),'The heading opens the existing ordered list');
   const summary=list.locator('summary');await page.waitForFunction(()=>document.getElementById('apTimelineItemsSummary')?.textContent==='Hide timeline items');assert(await summary.evaluate(node=>node===document.activeElement),'Keyboard focus follows the action to the ordered list');
   assert((await list.locator('[data-ap-detail="record"][data-ap-key="prayer"]').innerText()).includes('Prayer'));
   assert((await list.locator('[data-ap-detail="record"][data-ap-key="food"]').innerText()).includes('Eating'));
   assert.equal(await list.locator('[data-ap-detail="plan"][data-ap-key="lecture"]').count(),1);
   const geometry=await summary.evaluate(node=>{const r=node.getBoundingClientRect(),nav=document.getElementById('lifeosNavigation').getBoundingClientRect();return {top:r.top,bottom:r.bottom,nav:nav.top}});assert(geometry.top>=0&&geometry.bottom<=geometry.nav,'The list heading is visible above navigation after opening: '+JSON.stringify(geometry));
   if(process.env.TODAY_TIMELINE_QUICK_ITEMS_CAPTURE)await page.screenshot({path:'docs/design/today/current/v1-timeline-quick-items-open-'+theme+'.png'});
   await page.clock.setFixedTime(new Date(now.getTime()+61000));await page.clock.fastForward(1000);await page.waitForFunction(()=>document.querySelector('#apClock')?.textContent.includes('12:01'));assert(await list.evaluate(node=>node.open));assert(await summary.evaluate(node=>node===document.activeElement),'A clock redraw retains focus in the list');const redraw=await summary.evaluate(node=>{const r=node.getBoundingClientRect(),nav=document.getElementById('lifeosNavigation').getBoundingClientRect();return {top:r.top,bottom:r.bottom,nav:nav.top}});assert(redraw.top>=0&&redraw.bottom<=redraw.nav,'The focused list heading remains visible after a clock redraw: '+JSON.stringify(redraw));
   await list.locator('[data-ap-detail="record"][data-ap-key="prayer"]').click();assert((await page.locator('#caDialogBody').innerText()).includes('Prayer'));await page.locator('#loCADialog [data-ca-close]').last().click();
   await summary.click();assert(!(await list.evaluate(node=>node.open)));await page.waitForFunction(()=>document.getElementById('apTimelineItemsSummary')?.textContent==='Show timeline items');await trigger.click();assert(await list.evaluate(node=>node.open),'The heading reopens a manually closed list');
   await page.locator('#apPage1 [data-ap-live-period="3"]').click();await trigger.click();assert.equal(await list.locator('.ap-v1-timeline-empty').innerText(),'No items in this period.');
   assert.equal(await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),before);assert.equal(await page.evaluate(()=>localStorage.getItem('lifeos-v4-stage21-atomic')),checkpoint);assert.deepEqual(errors,[]);
   await page.reload();await page.waitForFunction(()=>window.lifeosTodayAPlusSnapshot&&document.body.classList.contains('lo-ca-ready'));assert.equal(await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),before,'Inspecting items and reloading must preserve all records');
  }finally{await context.close()}
 }}finally{await browser.close()}
 console.log('PASS: Timeline heading opens the ordered short-item list, retains focus and preserves records in both themes');
})().catch(error=>{console.error(error);process.exitCode=1});
