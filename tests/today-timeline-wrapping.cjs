'use strict';
// Offline synthetic fixtures only. The optional HTML override supports a
// negative control against an older renderer without touching the workspace.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd(),origin='https://lifeos-today-aplus-preview.onrender.com';
const html=process.env.LIFEOS_TIMELINE_HTML||path.join(root,'index.html');
const serve=route=>{
 const request=route.request(),url=new URL(request.url());
 const file=url.pathname==='/'||url.pathname==='/index.html'?html:path.resolve(root,'.'+url.pathname);
 return url.origin===origin&&request.method()==='GET'&&(file===html||file.startsWith(root+path.sep))&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:'offline timeline wrapping fixture'});
};
(async()=>{
 const browser=await chromium.launch({headless:true}),context=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'}),page=await context.newPage(),errors=[];
 try{
  page.on('pageerror',e=>errors.push(e.message));await page.route('**/*',serve);
  const now=new Date('2026-11-26T12:00:00+01:00');await page.clock.install({time:now});await page.clock.setFixedTime(now);
  await page.addInitScript(()=>{
   const t=s=>Date.parse('2026-11-26T'+s+':00+01:00'),session=(id,name,start,end)=>({id,name,status:'finished',createdAt:t(start),startAt:t(start),endAt:t(end),segments:[{start:t(start),end:t(end)}],precision:'measured'});
   const sessions=[session('lecture','University lecture','06:00','09:00'),session('research','Focus review','07:00','08:30'),session('focus','Mindful focused preparation','09:00','11:00'),session('short','Brief activity','11:00','11:10'),session('long','Extraordinarily long descriptive activity name that will not fit in two lines','11:10','12:00')];
   const schedule=[{id:'plan',name:'Review plan work',startAt:t('09:00'),endAt:t('11:00'),status:'planned',sessionId:null}];
   localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions,events:[],schedule,todos:[]}));
  });
  await page.goto(origin+'/');await page.waitForFunction(()=>document.body.classList.contains('lo-ca-ready')&&window.lifeosTodayAPlusSnapshot);const before=await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace()));
  await page.locator('#apTab1').click();await page.locator('#apPage1 [data-ap-live-period="1"]').click();
  assert.equal(await page.locator('#apTimelineLiveDetails .ap-v1-timeline-live-kicker').count(),0,'An empty timer must not be labelled NOW');
  assert((await page.locator('#apTimelineLiveDetails > summary').innerText()).includes('No active timer'));
  for(const theme of ['dark','light']){
   if(theme==='light')await page.locator('#todayAPlus .ap-header button').click();
   for(const size of [{width:320,height:600},{width:393,height:460},{width:393,height:780},{width:412,height:780}]){
    await page.setViewportSize(size);
    for(const font of ['','Arial, sans-serif','monospace']){
     await page.locator('#todayAPlus').evaluate((node,value)=>{node.style.fontFamily=value},font);
     await page.locator('#apPage1 [data-ap-live-period="0"]').click();await page.locator('#apPage1 [data-ap-live-period="1"]').click();
     const blocks=await page.locator('#apPage1 .ap-v1-timeline-map [data-ap-detail]').evaluateAll(nodes=>nodes.map(node=>{
      const rect=node.querySelector(':scope > rect').getBBox(),texts=[...node.querySelectorAll(':scope > text')].map(text=>{const r=text.getBBox(),font=Number(text.getAttribute('font-size'));return {text:text.textContent,top:r.y,bottom:r.y+r.height,left:r.x,right:r.x+r.width,font,renderedFont:font*node.ownerSVGElement.getScreenCTM().a}});
      return {kind:node.dataset.apDetail,key:node.dataset.apKey,label:node.getAttribute('aria-label'),rect:{x:rect.x,y:rect.y,width:rect.width,height:rect.height},texts};
     }));
     for(const block of blocks)for(const text of block.texts)assert(text.font>=12&&text.renderedFont>=11.9&&text.left>=block.rect.x-1&&text.right<=block.rect.x+block.rect.width+1&&text.top>=block.rect.y-1&&text.bottom<=block.rect.y+block.rect.height+1,'Labels stay readable and inside the proportional block: '+JSON.stringify({theme,size,font,block,text}));
     const focus=blocks.find(x=>x.key==='focus'),research=blocks.find(x=>x.key==='research'),plan=blocks.find(x=>x.key==='plan'),short=blocks.find(x=>x.key==='short'),long=blocks.find(x=>x.key==='long');
     const laneHeight=Number(await page.locator('#apPage1 [data-ap-map-lane="actual"]').getAttribute('height'));assert(Math.abs(focus.rect.height/laneHeight-1/3)<1e-6&&Math.abs(research.rect.height/laneHeight-1/4)<1e-6&&Math.abs(plan.rect.height/laneHeight-1/3)<1e-6,'Recorded and planned durations retain the same scale');
     assert.equal(short.texts.length,0,'A very short block is not artificially enlarged for its label');
     assert(long.texts[0]?.text.endsWith('…')&&long.label.includes('Extraordinarily long descriptive activity name'),'A name that cannot fit remains safely truncated with its full accessible name');
     if(!font){
      assert.equal(focus.texts.slice(0,2).map(x=>x.text).join(' '),'Mindful focused preparation','A fitting long activity name is visible on two lines');
      assert(focus.texts.some(x=>x.text==='09:00–11:00'),'The recorded time remains visible when it fits');
      assert.equal(research.texts.slice(0,2).map(x=>x.text).join(' '),'Focus review','An overlapping lane can reveal its full name without changing its width');
      assert.equal(plan.texts.slice(0,2).map(x=>x.text).join(' '),'Review plan work','Planned blocks use the same measured wrapping');
      assert(plan.texts.some(x=>x.text==='09:00–11:00'),'The planned time remains visible when it fits');
     }
     assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    }
   }
   await page.locator('#todayAPlus').evaluate(node=>{node.style.fontFamily=''});await page.setViewportSize({width:393,height:780});await page.locator('#apPage1 [data-ap-live-period="0"]').click();await page.locator('#apPage1 [data-ap-live-period="1"]').click();await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
   if(process.env.TODAY_TIMELINE_WRAP_CAPTURE){fs.mkdirSync('docs/design/today/current',{recursive:true});await page.screenshot({path:'docs/design/today/current/v1-timeline-wrapped-'+theme+'.png'})}
  }
  await page.locator('#apPage1 .ap-v1-timeline-map [data-ap-key="focus"]').focus();await page.keyboard.press('Enter');assert((await page.locator('#caDialogBody').innerText()).includes('Mindful focused preparation'));await page.locator('#loCADialog [data-ca-close]').last().click();
  await page.locator('#apPage1 .ap-v250-access summary').click();await page.locator('#apPage1 .ap-v250-access [data-ap-key="short"]').click();assert((await page.locator('#caDialogBody').innerText()).includes('Brief activity'));await page.locator('#loCADialog [data-ca-close]').last().click();
  const alternative=page.locator('#apPage1 .ap-v250-access [data-ap-key="long"]');
  for(const theme of ['light','dark']){
   if(theme==='dark')await page.locator('#todayAPlus .ap-header button').click();
   for(const size of [{width:320,height:600},{width:393,height:460},{width:412,height:780}])for(const font of ['', 'Arial, sans-serif','monospace']){
    await page.setViewportSize(size);await page.locator('#todayAPlus').evaluate((node,value)=>node.style.fontFamily=value,font);await alternative.scrollIntoViewIfNeeded();
    const geometry=await alternative.evaluate(node=>{const rect=node.getBoundingClientRect(),name=node.querySelector('strong span'),label=name.getBoundingClientRect(),nav=document.getElementById('lifeosNavigation').getBoundingClientRect(),hit=document.elementFromPoint((rect.left+rect.right)/2,(rect.top+rect.bottom)/2);return {name:name.textContent,height:rect.height,left:label.left,right:label.right,outerRight:rect.right,bottom:rect.bottom,navTop:nav.top,clipped:name.scrollWidth>name.clientWidth+1||name.scrollHeight>name.clientHeight+1,hit:hit===node||node.contains(hit)}});
    assert.equal(geometry.name,'Extraordinarily long descriptive activity name that will not fit in two lines');assert(geometry.height>=44&&!geometry.clipped&&geometry.left>=0&&geometry.right<=geometry.outerRight+1&&geometry.bottom<=geometry.navTop+1&&geometry.hit,'The full alternative name remains readable and reachable: '+JSON.stringify({theme,size,font,geometry}));
   }
  }
  await page.locator('#todayAPlus').evaluate(node=>node.style.fontFamily='');await alternative.focus();await page.keyboard.press('Enter');assert((await page.locator('#caDialogBody').innerText()).includes('Extraordinarily long descriptive activity name that will not fit in two lines'));await page.locator('#loCADialog [data-ca-close]').last().click();
  assert.equal(await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),before,'Viewing timeline labels must not change saved records');assert.deepEqual(errors,[]);
  for(const status of ['running','paused']){
   const stateContext=await browser.newContext({viewport:{width:320,height:600},isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'}),state=await stateContext.newPage(),stateErrors=[];
   try{
    state.on('pageerror',e=>stateErrors.push(e.message));await state.route('**/*',serve);await state.clock.install({time:now});await state.clock.setFixedTime(now);
    await state.addInitScript(status=>{const start=Date.parse('2026-11-26T10:00:00+01:00'),end=Date.parse('2026-11-26T10:30:00+01:00'),session={id:'current',name:'Synthetic activity',status,startAt:start,endAt:null,createdAt:start,segments:[{start,end:status==='paused'?end:null}],precision:'measured'};localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions:[session],events:[],schedule:[],todos:[]}))},status);
    await state.goto(origin+'/');await state.waitForFunction(()=>document.body.classList.contains('lo-ca-ready')&&window.lifeosTodayAPlusSnapshot);const original=await state.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace()));await state.locator('#apTab1').click();
    for(const theme of ['dark','light']){
     if(theme==='light')await state.locator('#todayAPlus .ap-header button').click();const summary=state.locator('#apTimelineLiveDetails > summary'),kicker=summary.locator('.ap-v1-timeline-live-kicker');
     assert.equal(await kicker.innerText(),status==='paused'?'Ⅱ PAUSED':'● NOW','The compact timer describes the saved current status');assert((await summary.innerText()).includes('Synthetic activity'));assert.equal(await summary.locator('.ap-v1-timeline-live-clock').count(),1);
     const geometry=await summary.evaluate(node=>{const rect=el=>{const r=el.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,height:r.height}},box=rect(node),name=rect(node.querySelector('.ap-v1-timeline-live-name')),clockNode=node.querySelector('.ap-v1-timeline-live-clock'),statusNode=node.querySelector('.ap-v1-timeline-live-kicker');return {box,name,clock:rect(clockNode),status:rect(statusNode),clipped:clockNode.scrollWidth>clockNode.clientWidth+1||statusNode.scrollWidth>statusNode.clientWidth+1}});const overlaps=(a,b)=>a.left<b.right-1&&b.left<a.right-1&&a.top<b.bottom-1&&b.top<a.bottom-1;assert(geometry.box.height>=44&&!geometry.clipped&&[geometry.name,geometry.clock,geometry.status].every(item=>item.left>=geometry.box.left-1&&item.right<=geometry.box.right+1&&item.top>=geometry.box.top-1&&item.bottom<=geometry.box.bottom+1)&&!overlaps(geometry.name,geometry.clock)&&!overlaps(geometry.name,geometry.status)&&!overlaps(geometry.status,geometry.clock),'The status, activity and timer remain reachable and separated in two dimensions: '+JSON.stringify({status,theme,geometry}));
    }
    await state.locator('#apTimelineLiveDetails > summary').click();await state.locator('#apTimelineLiveDetails [data-ap-detail="active"][data-ap-key="current"]').click();assert((await state.locator('#caDialogBody').innerText()).includes('Synthetic activity'));await state.locator('#loCADialog [data-ca-close]').last().click();assert.equal(await state.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),original);assert.deepEqual(stateErrors,[]);
   }finally{await stateContext.close()}
  }
  console.log('PASS: whole timeline names wrap within true recorded and planned intervals, retaining times, short-item access and records');
 }finally{await context.close();await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
