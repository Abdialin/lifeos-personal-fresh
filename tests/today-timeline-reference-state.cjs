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
    assert.equal(await map.getByRole('button',{name:/^Sleep ·/}).count(),1,'The compact map exposes its activity action to assistive technology');
    const metrics=await page.locator('#apPage1 .ap-v1-period-accounting .ap-grid>div strong').allInnerTexts();assert.deepEqual(metrics,['6h','3h','+3h','200%'],'Unique time, plan time and overlap must use actual records, not illustrative mockup values');
    const geometry=await map.evaluate(svg=>{const lane=svg.querySelector('[data-ap-map-lane="actual"]').getBBox(),blocks=[...svg.querySelectorAll('[data-ap-detail]')].map(node=>{const r=node.querySelector(':scope > rect').getBBox();return {kind:node.dataset.apDetail,id:node.dataset.apKey,x:r.x,y:r.y,width:r.width,height:r.height}});return {laneHeight:lane.height,blocks}});
    for(const [id,minutes] of [['sleep',60],['prayer',20],['food',25],['university',195],['work',120],['lecture',180]]){const block=geometry.blocks.find(x=>x.id===id);assert(block&&Math.abs(block.height/geometry.laneHeight-minutes/360)<.001,'Each block must retain proportional time geometry: '+JSON.stringify({id,geometry}));}
    const university=geometry.blocks.find(x=>x.id==='university'),work=geometry.blocks.find(x=>x.id==='work');assert(university.x+university.width<=work.x+1,'Overlapping records occupy distinct lanes');
    for(const [id,name] of [['university','University'],['work','Business']]){
     const visibleName=await map.locator('[data-ap-detail="record"][data-ap-key="'+id+'"] > text').first().textContent();
     assert.equal(visibleName,name,'Reference-shaped overlapping labels should be visible when both names can fit in the two lanes');
    }
    if(process.env.TODAY_TIMELINE_WIDE_CAPTURE){fs.mkdirSync('docs/design/today/current',{recursive:true});await page.evaluate(()=>{document.activeElement?.blur();window.scrollTo({top:0,behavior:'instant'})});await page.screenshot({path:'docs/design/today/current/v1-timeline-lane-wide-compact-'+theme+'.png'})}
    await page.locator('#todayAPlus').evaluate(node=>node.style.fontFamily='DejaVu Sans, sans-serif');await page.locator('#apPage1 [data-ap-live-period="0"]').click();await page.locator('#apPage1 [data-ap-live-period="1"]').click();
    for(const [id,name] of [['university','University'],['work','Business']])assert.equal(await map.locator('[data-ap-detail="record"][data-ap-key="'+id+'"] > text').first().textContent(),name,'The GitHub fallback-font case retains both complete overlapping names');
    if(process.env.TODAY_TIMELINE_WIDE_CAPTURE){await page.evaluate(()=>{document.activeElement?.blur();window.scrollTo({top:0,behavior:'instant'})});await page.screenshot({path:'docs/design/today/current/v1-timeline-lane-wide-fallback-'+theme+'.png'})}
    await page.locator('#todayAPlus').evaluate(node=>node.style.fontFamily='');await page.locator('#apPage1 [data-ap-live-period="0"]').click();await page.locator('#apPage1 [data-ap-live-period="1"]').click();
    if(process.env.TODAY_TIMELINE_BALANCED_CAPTURE){fs.mkdirSync('docs/design/today/current',{recursive:true});await page.evaluate(()=>{document.activeElement?.blur();window.scrollTo({top:0,behavior:'instant'})});await page.screenshot({path:'docs/design/today/current/v1-timeline-balanced-compact-'+theme+'.png'})}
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
      if(!font&&width===393&&process.env.TODAY_ACCOUNTING_RICH_CAPTURE){fs.mkdirSync('docs/design/today/current',{recursive:true});await page.screenshot({path:`docs/design/today/current/v1-accounting-rich-${theme}.png`})}
     }
    }
    await page.locator('#todayAPlus').evaluate(node=>node.style.fontFamily='');
    await page.setViewportSize({width:320,height:600});await page.locator('#todayAPlus').evaluate(node=>node.style.fontFamily='DejaVu Sans, sans-serif');
    await legend.evaluate(node=>node.scrollIntoView({block:'center',behavior:'instant'}));
    const narrow=await legend.evaluate(node=>{const nav=document.getElementById('lifeosNavigation').getBoundingClientRect();return {overflow:document.documentElement.scrollWidth>innerWidth+1,items:[...node.querySelectorAll(':scope>button,:scope>details>summary,:scope>span')].map(element=>{const r=element.getBoundingClientRect(),label=element.tagName==='BUTTON'?element.querySelector('span'):null,hit=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2);return {tag:element.tagName,width:r.width,height:r.height,top:r.top,bottom:r.bottom,nav:nav.top,hit:hit===element||element.contains(hit),clipped:label&&label.scrollWidth>label.clientWidth+1,ellipsis:label&&getComputedStyle(label).textOverflow,title:element.title,text:element.textContent.trim()}})}});
    assert(!narrow.overflow&&narrow.items.every(item=>item.top>=0&&item.bottom<=item.nav+1&&(item.tag==='SPAN'||item.width>=44&&item.height>=44&&item.hit)&&(!item.clipped||item.ellipsis==='ellipsis'&&item.title===item.text)),'A shorter narrow viewport retains reachable keys and complete accessible category names: '+JSON.stringify(narrow));
    await page.locator('#todayAPlus').evaluate(node=>node.style.fontFamily='');
    await page.setViewportSize({width:393,height:780});const sleep=map.locator('[data-ap-detail="record"][data-ap-key="sleep"]');await sleep.focus();await page.keyboard.press('Enter');assert((await page.locator('#caDialogBody').innerText()).includes('Sleep'));await page.locator('#loCADialog [data-ca-close]').last().click();
    const disclosure=legend.locator('.ap-v1-legend-more');if(await disclosure.count())await disclosure.locator('summary').click();assert.equal(await legend.locator('[data-ap-live-cat]:visible').count(),5,'All category filters remain accessible');if(await disclosure.count())await disclosure.locator('summary').click();
    const items=page.locator('#apPage1 .ap-v250-access');await items.locator('summary').click();
    const zoom=items.locator('[data-ap-map-zoom]');assert.equal(await zoom.count(),1,'The accessible item list offers an enlarged proportional map');
    assert.equal(await zoom.getAttribute('aria-pressed'),'false');assert.match(await zoom.innerText(),/Enlarge map/);
    await zoom.evaluate(node=>node.scrollIntoView({block:'center',behavior:'instant'}));
    const zoomTarget=await zoom.evaluate(node=>{const box=node.getBoundingClientRect(),nav=document.getElementById('lifeosNavigation').getBoundingClientRect(),hit=document.elementFromPoint(box.left+box.width/2,box.top+box.height/2),style=getComputedStyle(node),lum=value=>value.match(/[\d.]+/g).slice(0,3).map(Number).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4}).reduce((v,x,i)=>v+x*[.2126,.7152,.0722][i],0),fg=lum(style.color),bg=lum(style.backgroundColor);return {width:box.width,height:box.height,top:box.top,bottom:box.bottom,nav:nav.top,contrast:(Math.max(fg,bg)+.05)/(Math.min(fg,bg)+.05),hit:hit===node||node.contains(hit)}});
    assert(zoomTarget.width>=44&&zoomTarget.height>=44&&zoomTarget.top>=0&&zoomTarget.bottom<=zoomTarget.nav&&zoomTarget.hit&&zoomTarget.contrast>=4.5,'The map-size control is readable and reachable above browser navigation: '+JSON.stringify(zoomTarget));
    if(process.env.TODAY_TIMELINE_REFERENCE_CAPTURE){await page.evaluate(()=>document.activeElement?.blur());await page.screenshot({path:'docs/design/today/current/v1-timeline-zoom-control-'+theme+'.png'})}
    await zoom.focus();await page.keyboard.press('Enter');
    await page.waitForFunction(()=>document.querySelector('#apPage1 svg.ap-v1-timeline-map')?.viewBox.baseVal.height>228);
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    assert.equal(await zoom.getAttribute('aria-pressed'),'true');assert.match(await zoom.innerText(),/Use compact map/);
    assert.equal(await map.evaluate(node=>document.activeElement===node),true,'Keyboard activation moves focus to the resized map');
    assert.equal(await map.getByRole('button',{name:/^Sleep ·/}).count(),1,'The enlarged map exposes its activity action to assistive technology');
    assert(await items.evaluate(node=>node.open),'The accessible item list remains open after changing map size');
    for(const width of [360,393,412])for(const font of ['', 'Arial, sans-serif', 'DejaVu Sans, sans-serif']){
     await page.setViewportSize({width,height:780});await page.locator('#todayAPlus').evaluate((node,value)=>node.style.fontFamily=value,font);
     await page.locator('#apPage1 [data-ap-live-period="0"]').click();await page.locator('#apPage1 [data-ap-live-period="1"]').click();
     const overlapping=await map.evaluate(svg=>{const scale=svg.getScreenCTM().a,blocks=['university','work'].map(id=>{const node=svg.querySelector('[data-ap-detail="record"][data-ap-key="'+id+'"]'),rect=node.querySelector(':scope > rect').getBBox(),text=node.querySelector(':scope > text'),label=text?.getBBox();return {id,name:text?.textContent,accessible:node.getAttribute('aria-label'),font:Number(text?.getAttribute('font-size')),size:Number(text?.getAttribute('font-size'))*scale,left:rect.x,right:rect.x+rect.width,width:rect.width*scale,labelLeft:label?.x,labelRight:label&&label.x+label.width}}),ctx=document.createElement('canvas').getContext('2d');ctx.font='600 '+blocks[0].font+'px '+getComputedStyle(document.getElementById('todayAPlus')).fontFamily;const available=Number(svg.querySelector('[data-ap-map-lane=actual]').getAttribute('width'))-6,needed=['University','Business'].map(value=>ctx.measureText(value).width+8),minimum=Math.max(available*.36,46*blocks[0].font/12),canFit=Math.max(minimum,needed[0])<=Math.min(available-minimum,available-needed[1]);return {scale,blocks,available,needed,minimum,canFit}});
     assert(overlapping.blocks[0].right<=overlapping.blocks[1].left+1&&overlapping.blocks.every((item,i)=>item.size>=12&&item.width>=44&&item.labelLeft>=item.left-1&&item.labelRight<=item.right+1&&item.accessible.includes(['University','Business'][i])),'Overlapping lanes remain distinct, reachable and accessible at normal text size: '+JSON.stringify({theme,width,font,overlapping}));
     if(overlapping.canFit)assert.deepEqual(overlapping.blocks.map(item=>item.name),['University','Business'],'Both overlapping names are visible when measured lane space permits: '+JSON.stringify({theme,width,font,overlapping}));
     for(const [id,name,minutes] of [['prayer','Prayer',20],['food','Eating',25]]){
      const label=await map.locator('[data-ap-detail="record"][data-ap-key="'+id+'"]').evaluate(node=>{const box=node.querySelector(':scope > rect').getBBox(),text=node.querySelector(':scope > text'),lane=node.ownerSVGElement.querySelector('[data-ap-map-lane="actual"]').getBBox();if(!text)return null;const bounds=text.getBBox(),scale=node.ownerSVGElement.getScreenCTM().a;return {text:text.textContent,size:Number(text.getAttribute('font-size'))*scale,block:{left:box.x,right:box.x+box.width,top:box.y,bottom:box.y+box.height},label:{left:bounds.x,right:bounds.x+bounds.width,top:bounds.y,bottom:bounds.y+bounds.height},fraction:box.height/lane.height}});
      assert(label&&label.text===name&&label.size>=12&&label.label.left>=label.block.left-1&&label.label.right<=label.block.right+1&&label.label.top>=label.block.top-1&&label.label.bottom<=label.block.bottom+1&&Math.abs(label.fraction-minutes/360)<.001,'Expanded map names fit inside their exact proportional intervals: '+JSON.stringify({theme,width,font,id,label}));
     }
     if(width===393&&!font&&process.env.TODAY_TIMELINE_REFERENCE_CAPTURE){await map.evaluate(node=>node.scrollIntoView({block:'start',behavior:'instant'}));await page.evaluate(()=>document.activeElement?.blur());await page.screenshot({path:'docs/design/today/current/v1-timeline-zoom-'+theme+'.png'})}
     if(width===393&&!font&&process.env.TODAY_TIMELINE_BALANCED_CAPTURE){await map.evaluate(node=>node.scrollIntoView({block:'start',behavior:'instant'}));await page.evaluate(()=>document.activeElement?.blur());await page.screenshot({path:'docs/design/today/current/v1-timeline-balanced-zoom-'+theme+'.png'})}
     if(width===393&&!font&&process.env.TODAY_TIMELINE_WIDE_CAPTURE){await map.evaluate(node=>node.scrollIntoView({block:'start',behavior:'instant'}));await page.evaluate(()=>document.activeElement?.blur());await page.screenshot({path:'docs/design/today/current/v1-timeline-lane-wide-zoom-'+theme+'.png'})}
    }
    await page.locator('#todayAPlus').evaluate(node=>node.style.fontFamily='');await page.setViewportSize({width:393,height:780});
    await zoom.scrollIntoViewIfNeeded();await zoom.focus();await page.keyboard.press('Enter');
    await page.waitForFunction(()=>document.querySelector('#apPage1 svg.ap-v1-timeline-map')?.viewBox.baseVal.height===228);
    assert(await items.evaluate(node=>node.open),'Returning to compact view keeps the list open');
    assert.equal(await zoom.getAttribute('aria-pressed'),'false');
    // A newer focus or navigation action must win over the deferred map focus.
    await page.evaluate(()=>{const button=document.querySelector('[data-ap-map-zoom]');button.focus();button.click();document.querySelector('#apTab2').focus()});
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    assert.equal(await page.evaluate(()=>document.activeElement?.id),'apTab2','Map resizing does not steal newer keyboard focus');
    await page.locator('#apTab2').click();await page.locator('#apTab1').click();
    assert.equal(await page.locator('#apPage1 svg.ap-v1-timeline-map').getAttribute('aria-label'),'Expanded daily time map','The chosen map scale survives subsection navigation');
    await page.evaluate(()=>{const button=document.querySelector('[data-ap-map-zoom]');button.click();document.querySelector('#apTab2').click()});
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    assert.equal(await page.locator('#apTab2').getAttribute('aria-selected'),'true','Deferred map focus does not interrupt newer navigation');
    assert.equal(await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),before);assert.equal(await page.evaluate(()=>localStorage.getItem('lifeos-v4-stage21-atomic')),checkpoint);assert.deepEqual(errors,[]);
    await page.reload();await page.waitForFunction(()=>window.lifeosTodayAPlusSnapshot&&document.body.classList.contains('lo-ca-ready'));await page.locator('#apTab1').click();
    assert.equal(await page.locator('#apPage1 svg.ap-v1-timeline-map').getAttribute('aria-label'),'Compact daily time map','A fresh visit uses the compact default');
    assert.equal(await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),before,'Changing the map never writes activity records');assert.equal(await page.evaluate(()=>localStorage.getItem('lifeos-v4-stage21-atomic')),checkpoint);assert.deepEqual(errors,[]);
   }finally{await context.close()}
  }
  console.log('PASS: Timeline reference-shaped synthetic data, true accounting, proportional overlaps, category access and themes');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
