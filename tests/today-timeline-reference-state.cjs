'use strict';
// Five-category version of the supplied Timeline design, using synthetic data.
const { chromium } = require('playwright');
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const root = process.cwd(), origin = 'https://lifeos-today-aplus-preview.onrender.com';
const serve = route => { const req=route.request(), url=new URL(req.url()), file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname)); return url.origin===origin&&req.method()==='GET'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:'isolated synthetic Timeline fixture'}); };
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  for(const theme of ['dark','light']){
   const context=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'}),page=await context.newPage(),errors=[];
   try{
    page.on('pageerror',error=>errors.push(error.message));await page.route('**/*',serve);
    const now=new Date('2026-11-26T12:00:00+01:00');await page.clock.install({time:now});await page.clock.setFixedTime(now);
    await page.addInitScript(()=>{
     if(localStorage.getItem('timeline-reference-fixture'))return;
     const t=value=>Date.parse('2026-11-26T'+value+':00+01:00'),record=(id,name,category,start,end)=>({id,name,status:'finished',startAt:t(start),endAt:t(end),createdAt:t(start),segments:[{start:t(start),end:t(end)}],activityDetailsV252:{category}});
     const sessions=[record('sleep','Sleep','Sleep','06:00','07:00'),record('prayer','Prayer','Prayer','07:00','07:20'),record('food','Eating','Nutrition','07:20','07:45'),record('university','University','University','07:45','11:00'),record('work','Business','Work & business','10:00','12:00')];
     const schedule=[{id:'lecture',name:'University',status:'planned',startAt:t('08:00'),endAt:t('11:00'),sessionId:null,activityDetailsV252:{category:'University'}}];
     localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions,events:[],schedule,todos:[]}));localStorage.setItem('timeline-reference-fixture','1');
    });
    await page.goto(origin+'/');await page.waitForFunction(()=>window.lifeosTodayAPlusSnapshot&&document.body.classList.contains('lo-ca-ready'));if(theme==='light')await page.locator('#todayAPlus .ap-header button').click();
    const before=await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),checkpoint=await page.evaluate(()=>localStorage.getItem('lifeos-v4-stage21-atomic'));
    await page.locator('#apTab1').click();await page.locator('#apPage1 [data-ap-live-period="1"]').click();
    const map=page.locator('#apPage1 svg.ap-v1-timeline-map'),legend=page.locator('#apPage1 .ap-v1-legend');
    const metrics=await page.locator('#apPage1 .ap-v1-period-accounting .ap-grid>div strong').allInnerTexts();assert.deepEqual(metrics,['6h','3h','+3h','200%'],'Unique time, plan time and overlap must use actual records, not illustrative mockup values');
    const geometry=await map.evaluate(svg=>{const lane=svg.querySelector('[data-ap-map-lane="actual"]').getBBox(),blocks=[...svg.querySelectorAll('[data-ap-detail]')].map(node=>{const r=node.querySelector(':scope > rect').getBBox();return {kind:node.dataset.apDetail,id:node.dataset.apKey,x:r.x,y:r.y,width:r.width,height:r.height}});return {laneHeight:lane.height,blocks}});
    for(const [id,minutes] of [['sleep',60],['prayer',20],['food',25],['university',195],['work',120],['lecture',180]]){const block=geometry.blocks.find(x=>x.id===id);assert(block&&Math.abs(block.height/geometry.laneHeight-minutes/360)<.001,'Each block must retain proportional time geometry: '+JSON.stringify({id,geometry}));}
    const university=geometry.blocks.find(x=>x.id==='university'),work=geometry.blocks.find(x=>x.id==='work');assert(university.x+university.width<=work.x+1,'Overlapping records occupy distinct lanes');
    for(const width of [360,393,412]){
     await page.setViewportSize({width,height:780});
     for(const font of ['', 'Arial, sans-serif', 'DejaVu Sans, sans-serif', 'Liberation Sans, sans-serif']){
      await page.locator('#todayAPlus').evaluate((node,value)=>node.style.fontFamily=value,font);
      await page.evaluate(()=>{document.activeElement?.blur();window.scrollTo({top:0,behavior:'instant'})});await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
      const visible=await legend.evaluate(node=>{const nav=document.getElementById('lifeosNavigation').getBoundingClientRect(),children=[...node.querySelectorAll(':scope>button,:scope>details>summary,:scope>span')].map(element=>{const rect=element.getBoundingClientRect(),label=element.tagName==='BUTTON'?element.querySelector('span'):null,hit=document.elementFromPoint((rect.left+rect.right)/2,(rect.top+rect.bottom)/2);return {tag:element.tagName,text:element.textContent.trim(),left:rect.left,right:rect.right,top:rect.top,bottom:rect.bottom,width:rect.width,height:rect.height,action:element.tagName!=='SPAN',clipped:label&&(label.scrollWidth>label.clientWidth+1||label.scrollHeight>label.clientHeight+1),title:element.title,hit:hit===element||element.contains(hit)}});return {children,nav:nav.top}});
      assert(visible.children.length===5&&visible.children.every(item=>item.top>=0&&item.bottom<=visible.nav+1&&(!item.action||item.width>=44&&item.height>=44&&item.hit)&&!item.clipped),'The complete legend row must remain legible and usable above navigation: '+JSON.stringify({theme,width,font,legend:visible}));
      assert(visible.children.every((a,i)=>visible.children.every((b,j)=>i===j||a.right<=b.left+1||b.right<=a.left+1||a.bottom<=b.top+1||b.bottom<=a.top+1)),'Legend controls and keys must not overlap: '+JSON.stringify({theme,width,font,legend:visible}));
      for(const item of visible.children.filter(item=>item.tag==='BUTTON'))assert.equal(item.title,item.text,'Full category names remain available to assistive technology and as titles');
      if(!font&&process.env.TODAY_TIMELINE_REFERENCE_CAPTURE){fs.mkdirSync('docs/design/today/current',{recursive:true});await page.screenshot({path:`docs/design/today/current/v1-timeline-reference-state-${theme}-${width}.png`})}
     }
    }
    await page.locator('#todayAPlus').evaluate(node=>node.style.fontFamily='');
    await page.setViewportSize({width:320,height:600});await page.locator('#todayAPlus').evaluate(node=>node.style.fontFamily='DejaVu Sans, sans-serif');
    await legend.evaluate(node=>node.scrollIntoView({block:'center',behavior:'instant'}));
    const narrow=await legend.evaluate(node=>{const nav=document.getElementById('lifeosNavigation').getBoundingClientRect();return {overflow:document.documentElement.scrollWidth>innerWidth+1,items:[...node.querySelectorAll(':scope>button,:scope>details>summary,:scope>span')].map(element=>{const r=element.getBoundingClientRect(),label=element.tagName==='BUTTON'?element.querySelector('span'):null,hit=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2);return {tag:element.tagName,width:r.width,height:r.height,top:r.top,bottom:r.bottom,nav:nav.top,hit:hit===element||element.contains(hit),clipped:label&&label.scrollWidth>label.clientWidth+1,ellipsis:label&&getComputedStyle(label).textOverflow,title:element.title,text:element.textContent.trim()}})}});
    assert(!narrow.overflow&&narrow.items.every(item=>item.top>=0&&item.bottom<=item.nav+1&&(item.tag==='SPAN'||item.width>=44&&item.height>=44&&item.hit)&&(!item.clipped||item.ellipsis==='ellipsis'&&item.title===item.text)),'A shorter narrow viewport retains reachable keys and complete accessible category names: '+JSON.stringify(narrow));
    await page.locator('#todayAPlus').evaluate(node=>node.style.fontFamily='');
    await page.setViewportSize({width:393,height:780});const sleep=map.locator('[data-ap-detail="record"][data-ap-key="sleep"]');await sleep.focus();await page.keyboard.press('Enter');assert((await page.locator('#caDialogBody').innerText()).includes('Sleep'));await page.locator('#loCADialog [data-ca-close]').last().click();
    const disclosure=legend.locator('.ap-v1-legend-more');if(await disclosure.count())await disclosure.locator('summary').click();assert.equal(await legend.locator('[data-ap-live-cat]:visible').count(),5,'All category filters remain accessible');
    assert.equal(await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),before);assert.equal(await page.evaluate(()=>localStorage.getItem('lifeos-v4-stage21-atomic')),checkpoint);assert.deepEqual(errors,[]);
   }finally{await context.close()}
  }
  console.log('PASS: Timeline reference-shaped synthetic data, true accounting, proportional overlaps, category access and themes');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
