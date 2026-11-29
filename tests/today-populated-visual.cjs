'use strict';
// All requests are intercepted and all activities below are synthetic.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd(),origin='https://lifeos-today-aplus-preview.onrender.com';
(async()=>{
 const browser=await chromium.launch({headless:true});
 const context=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'});
 const page=await context.newPage(),errors=[];page.on('pageerror',error=>errors.push(error.message));
 await page.route('**/*',route=>{const req=route.request(),url=new URL(req.url()),file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));return url.origin===origin&&req.method()==='GET'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:'offline synthetic visual fixture'})});
 const now=new Date('2026-11-26T16:00:00+01:00');await page.clock.install({time:now});await page.clock.setFixedTime(now);
 await page.addInitScript(()=>{
  const t=time=>Date.parse('2026-11-26T'+time+':00+01:00');
  const session=(id,name,category,start,end)=>({id,name,category,status:'finished',createdAt:t(start),startAt:t(start),endAt:t(end),segments:[{start:t(start),end:t(end)}],precision:'measured'});
  const sessions=[session('sleep','Sleep','Sleep','00:00','06:20'),session('prayer','Fajr prayer','Prayer','06:20','06:35'),session('breakfast','Breakfast','Nutrition','06:35','07:05'),session('study','University lecture','University','08:00','10:00'),session('work','Work project','Work & business','10:00','12:00'),session('overlap','Study notes','Study','10:30','11:00'),session('fitness','Gym session','Fitness','12:00','13:00'),session('reading','Quran reading','Quran & Arabic','13:15','14:00'),{id:'active',name:'Research project',category:'Work & business',status:'running',createdAt:t('15:00'),startAt:t('15:00'),endAt:null,segments:[{start:t('15:00'),end:null}],precision:'measured'}];
  const plan=(id,name,start,end,extra={})=>({id,name,status:'planned',startAt:t(start),endAt:t(end),sessionId:null,reminder:false,...extra});
  const schedule=[plan('morning-routine','Morning routine','07:10','07:40',{idealProposalId:'approved-morning'}),plan('next','University seminar','16:30','17:30'),plan('evening-routine','Evening routine','19:00','19:30',{idealProposalId:'approved-evening'}),plan('dinner','Dinner with family','20:00','20:30')];
  const todos=[{id:'task1',name:'Prepare lecture notes',due:'2026-11-26',priority:'high',done:false},{id:'task2',name:'Review weekly priorities',due:'2026-11-26',priority:'normal',done:true},{id:'task3',name:'Plan next study session',due:'2026-11-26',priority:'normal',done:false}];
  const goals=[{id:'goal-work',name:'Work four hours',category:'sessions',match:'Work',unit:'hours',target:4}];
  localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions,events:[],schedule,todos,goals}));
 });
 try{
  await page.goto(origin+'/');await page.waitForFunction(()=>document.body.classList.contains('lo-ca-ready')&&window.lifeosTodayAPlusSnapshot&&window.LifeOSGoalEvidenceV175?.measure);
  await page.waitForFunction(()=>[...document.querySelectorAll('#apPage0 .ap-v1-progress-row')].some(x=>x.getAttribute('aria-label')==='0 of 1 weekly goals with valid targets and supported measurements reached; marked examples excluded'));
  const before=await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace()));
  const snapshot=await page.evaluate(()=>window.lifeosTodayAPlusSnapshot());
  for(const name of ['Sleep','Prayer','Nutrition','University','Work & business','Fitness','Quran & Arabic'])assert(snapshot.categories.some(x=>x.name===name),'Synthetic fixture should include '+name);
  assert(snapshot.metrics.overlap>=30*60000,'The fixture contains real overlapping intervals');
  assert.equal(snapshot.metrics.unique+snapshot.metrics.unlogged+snapshot.metrics.remaining,snapshot.metrics.dayLength);
  for(const theme of ['dark','light']){
   if(theme==='light')await page.locator('#todayAPlus .ap-header button').click();
   assert.equal(await page.locator('html').getAttribute('data-lifeos-theme'),theme);
   await page.locator('#apTab0').click();const distribution=page.locator('#apPage0 .ap-v1-distribution'),legend=distribution.locator(':scope > div > div');assert.equal(await legend.count(),6);assert.equal(await legend.filter({visible:true}).count(),6);const label=await distribution.getAttribute('aria-label');for(const category of snapshot.categories.slice(0,6))assert(label.includes(category.name+' '+Math.round(category.durationMs/snapshot.metrics.total*100)+'%'));assert(label.includes('and '+(snapshot.categories.length-6)+' more categories'));
   const checkLegend=async()=>{const rows=await legend.filter({visible:true}).evaluateAll(nodes=>nodes.map(row=>{const name=row.querySelector('span'),value=row.querySelector('strong'),a=name.getBoundingClientRect(),b=value.getBoundingClientRect();return {name:name.textContent,clipped:name.scrollWidth>name.clientWidth+1||name.scrollHeight>name.clientHeight+1,valueClipped:value.scrollWidth>value.clientWidth+1,overlap:a.right>b.left+1}}));assert(rows.every(row=>!row.clipped&&!row.valueClipped&&!row.overlap),'Category names and shares must fit without clipping: '+JSON.stringify(rows))};await checkLegend();
   await page.setViewportSize({width:320,height:600});await page.waitForFunction(()=>{const nav=document.querySelector('#lifeosNavigation'),v=window.visualViewport;return nav&&Math.abs(nav.getBoundingClientRect().bottom-((v?.offsetTop||0)+(v?.height||innerHeight)))<2});assert.equal(await legend.filter({visible:true}).count(),4);assert.equal(await distribution.locator('.ap-v1-distribution-more-narrow').innerText(),'+'+(snapshot.categories.length-4)+' more');assert(!(await distribution.locator('.ap-v1-distribution-more-wide').isVisible()));await checkLegend();const moreContrast=await distribution.locator('.ap-v1-distribution-more-narrow').evaluate(node=>{const l=value=>value.match(/[\d.]+/g).slice(0,3).map(Number).map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4}).reduce((n,x,i)=>n+x*[.2126,.7152,.0722][i],0),a=l(getComputedStyle(node).color),b=l(getComputedStyle(node.closest('.ap-card')).backgroundColor);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05)});assert(moreContrast>=4.5,'More-category text needs readable contrast: '+moreContrast);
   if(process.env.TODAY_RICH_CAPTURE){await distribution.evaluate(node=>window.scrollBy({top:node.getBoundingClientRect().top-110,behavior:'instant'}));await page.screenshot({path:'docs/design/today/current/v1-overview-distribution-'+theme+'-320.png'})}
   await page.setViewportSize({width:393,height:780});await page.waitForFunction(()=>{const nav=document.querySelector('#lifeosNavigation'),v=window.visualViewport;return nav&&Math.abs(nav.getBoundingClientRect().bottom-((v?.offsetTop||0)+(v?.height||innerHeight)))<2});assert.equal(await legend.filter({visible:true}).count(),6);await checkLegend();
   for(const width of [390,412]){await page.setViewportSize({width,height:780});await checkLegend();const rows=await page.locator('#apPage0 .ap-v1-progress-row').evaluateAll(nodes=>nodes.map(node=>{const label=node.querySelector('span'),value=node.querySelector('strong'),a=label.getBoundingClientRect(),b=value.getBoundingClientRect();return {label:label.textContent,clipped:label.scrollWidth>label.clientWidth+1||label.scrollHeight>label.clientHeight+1,overlap:a.right>b.left+1}}));assert(rows.every(row=>!row.clipped&&!row.overlap),'Progress labels and values remain readable: '+JSON.stringify({width,rows}))}await page.setViewportSize({width:393,height:780});
   for(const [id,section] of [[0,'overview'],[1,'timeline'],[2,'agenda'],[3,'review']]){
    await page.locator('#apTab'+id).click();
    if(section==='timeline'){
     await page.locator('#apPage1 [data-ap-live-period="1"]').click();await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
     const summary=page.locator('#apTimelineLiveDetails > summary'),heading=page.locator('#apPage1 .ap-v1-timeline-heading h3'),map=page.locator('#apPage1 .ap-v1-timeline-map');
     const boxes=await page.evaluate(()=>{const rect=node=>{const r=node.getBoundingClientRect();return {top:r.top,bottom:r.bottom,height:r.height}};return {title:rect(document.querySelector('#apPage1 .ap-v1-timeline-heading h3')),summary:rect(document.querySelector('#apTimelineLiveDetails > summary')),map:rect(document.querySelector('#apPage1 .ap-v1-timeline-map')),nav:rect(document.getElementById('lifeosNavigation'))}});
     assert(boxes.summary.height>=44&&boxes.title.bottom<=boxes.summary.bottom&&boxes.title.top>=boxes.summary.top,'The live timer shares the map heading and retains its touch target: '+JSON.stringify(boxes));
     const subtitle=page.locator('#apPage1 .ap-v1-timeline-title small');assert.equal(await subtitle.count(),1);assert.equal(await subtitle.innerText(),'Actual vs planned');const titleGroup=await subtitle.evaluate(node=>{const r=node.parentElement.getBoundingClientRect(),label=node.getBoundingClientRect(),summary=document.querySelector('#apTimelineLiveDetails > summary').getBoundingClientRect();return {groupTop:r.top,groupBottom:r.bottom,subtitleTop:label.top,subtitleBottom:label.bottom,summaryTop:summary.top,summaryBottom:summary.bottom,clipped:node.scrollWidth>node.clientWidth+1||node.scrollHeight>node.clientHeight+1}});assert(!titleGroup.clipped&&titleGroup.groupTop>=titleGroup.summaryTop-1&&titleGroup.groupBottom<=titleGroup.summaryBottom+1,'The title and descriptive subtitle fit beside the live timer: '+JSON.stringify(titleGroup));
     assert(boxes.map.bottom<=boxes.nav.top,'The full selected six-hour map is visible above navigation at 393 × 780: '+JSON.stringify(boxes));
     assert((await summary.innerText()).includes('Research project'),'The full timer name is retained for assistive technology');await summary.click();assert.equal(await page.locator('#apTimelineLiveDetails [data-ap-detail="active"]').count(),1);const titleOpen=await heading.boundingBox(),listOpen=await page.locator('#apTimelineLiveDetails .ap-v1-timeline-live-list').boundingBox(),mapOpen=await map.boundingBox();assert(titleOpen.y+titleOpen.height<=listOpen.y&&listOpen.y+listOpen.height<=mapOpen.y,'Expanding live details must reflow rather than cover the timeline');await summary.click();
     const accounting=page.locator('#apPage1 .ap-v1-period-accounting');
     const accountingHeader=await accounting.locator(':scope > strong').boundingBox(),navigation=await page.locator('#lifeosNavigation').boundingBox();assert(accountingHeader&&navigation&&accountingHeader.y+accountingHeader.height<=navigation.y,'The accounting heading is visible above navigation in the populated 393 × 780 view');
     for(const width of [320,360,393,412]){
      await page.setViewportSize({width,height:780});
      const headingReadability=await subtitle.evaluate(node=>{const style=getComputedStyle(node),l=value=>value.match(/[\d.]+/g).slice(0,3).map(Number).map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4}).reduce((n,x,i)=>n+x*[.2126,.7152,.0722][i],0),a=l(style.color),b=l(getComputedStyle(node.closest('.ap-card')).backgroundColor),r=node.getBoundingClientRect(),parent=node.closest('.ap-v1-timeline-heading').getBoundingClientRect();return {font:parseFloat(style.fontSize),contrast:(Math.max(a,b)+.05)/(Math.min(a,b)+.05),clipped:node.scrollWidth>node.clientWidth+1||r.right>parent.right+1}});assert(headingReadability.font>=12&&headingReadability.contrast>=4.5&&!headingReadability.clipped,'Timeline subtitle stays readable: '+JSON.stringify({theme,width,headingReadability}));
      const data=await accounting.evaluate(section=>({height:section.getBoundingClientRect().height,rows:[...section.querySelectorAll('.ap-grid>div')].map(cell=>{const value=cell.querySelector('strong'),label=cell.querySelector('small'),a=value.getBoundingClientRect(),b=label.getBoundingClientRect(),c=cell.getBoundingClientRect();return {value:value.textContent,label:label.textContent,clipped:value.scrollWidth>value.clientWidth+1||label.scrollWidth>label.clientWidth+1,overlap:a.bottom>b.top+1,outside:a.left<c.left-1||a.right>c.right+1||b.left<c.left-1||b.right>c.right+1}})}));
      assert.equal(data.rows.length,4);assert(data.rows.every(row=>!row.clipped&&!row.overlap&&!row.outside),'Time accounting values remain readable: '+JSON.stringify({theme,width,data}));
      if(width===393)assert(data.height<=115,'Time accounting stays compact without truncating values: '+JSON.stringify(data));
     }
     await page.setViewportSize({width:393,height:780});
     await accounting.evaluate(node=>window.scrollBy({top:node.getBoundingClientRect().top-150,behavior:'instant'}));
     await page.waitForFunction(()=>{const a=document.querySelector('#apPage1 .ap-v1-period-accounting')?.getBoundingClientRect(),n=document.querySelector('#lifeosNavigation')?.getBoundingClientRect();return a&&n&&a.top>=70&&a.bottom<=n.top});
     await page.waitForFunction(()=>{const timer=document.getElementById('lo86-timer');return timer&&getComputedStyle(timer).visibility!=='hidden'&&getComputedStyle(timer).display!=='none'});
     await page.waitForFunction(()=>{const a=document.querySelector('#apPage1 .ap-v1-period-accounting')?.getBoundingClientRect(),n=document.querySelector('#lifeosNavigation')?.getBoundingClientRect();return a&&n&&a.top>=70&&a.bottom<=n.top});
     if(process.env.TODAY_RICH_CAPTURE)await page.screenshot({path:'docs/design/today/current/v1-timeline-accounting-'+theme+'.png'});
     await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
     await page.waitForFunction(()=>{const timer=document.getElementById('lo86-timer');return timer&&(getComputedStyle(timer).visibility==='hidden'||getComputedStyle(timer).display==='none')});
     const restored=await page.evaluate(()=>({map:document.querySelector('#apPage1 .ap-v1-timeline-map').getBoundingClientRect().bottom,nav:document.getElementById('lifeosNavigation').getBoundingClientRect().top}));
     assert(restored.map<=restored.nav,'Returning from accounting restores the full map without a duplicate timer: '+JSON.stringify(restored));
    }
    assert.equal(await page.locator('#apTab'+id).getAttribute('aria-selected'),'true');
    const contrast=await page.evaluate(i=>{const tab=document.getElementById('apTab'+i),heading=[...document.querySelectorAll('#apPage'+i+' .ap-card h3')].find(node=>node.getClientRects().length),lum=value=>{const rgb=value.match(/[\d.]+/g).slice(0,3).map(x=>Number(x)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);return .2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2]},ratio=(a,b)=>{const x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)},tabStyle=getComputedStyle(tab),headingStyle=heading&&getComputedStyle(heading),cardStyle=heading&&getComputedStyle(heading.closest('.ap-card'));return {tab:ratio(tabStyle.color,tabStyle.backgroundColor),heading:heading?ratio(headingStyle.color,cardStyle.backgroundColor):null}} ,id);assert(contrast.tab>=4.5&&contrast.heading>=4.5,'Selected tabs and section headings need readable contrast: '+JSON.stringify({theme,section,contrast}));
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'No horizontal overflow in '+section+' '+theme);
    if(section==='agenda')assert((await page.locator('#apPage2').innerText()).includes('Morning routine'));
    if(section==='review'){
     assert((await page.locator('#apPage3').innerText()).includes('Sleep'));const takeaways=page.locator('#apPage3 .ap-v1-review-takeaways');assert((await takeaways.innerText()).includes(Math.round(snapshot.metrics.unique/snapshot.metrics.elapsed*100)+'% of elapsed time tracked'));assert((await takeaways.innerText()).includes('30m additional recorded overlap'));assert((await takeaways.innerText()).includes('Longest unlogged:'));assert.equal(await page.getByRole('heading',{name:'Key takeaways · Daily intelligence'}).count(),1);
    }
    await page.evaluate(()=>window.scrollTo(0,0));
    if(section==='agenda'){
     const first=page.locator('#apPage2 .ap-v1-routine-check').first();await first.waitFor({state:'visible'});
     for(const font of ['','Arial, sans-serif','monospace']){
      await page.locator('#todayAPlus').evaluate((node,value)=>{node.style.fontFamily=value},font);
      const layout=await first.evaluate(node=>{const row=node.getBoundingClientRect(),label=node.querySelector('label'),control=label.getBoundingClientRect(),nav=document.getElementById('lifeosNavigation').getBoundingClientRect(),hit=document.elementFromPoint((control.left+control.right)/2,(control.top+control.bottom)/2);return {rowTop:row.top,rowBottom:row.bottom,controlHeight:control.height,navTop:nav.top,hit:hit===label||label.contains(hit)}});
      assert(layout.controlHeight>=44&&layout.rowBottom<=layout.navTop&&layout.hit,'The first routine remains readable and reachable above navigation at 393 × 780: '+JSON.stringify({theme,font,layout}));
     }
     await page.locator('#todayAPlus').evaluate(node=>{node.style.fontFamily=''});
    }
    if(section==='agenda'&&process.env.TODAY_AGENDA_ICON_CAPTURE){fs.mkdirSync('docs/design/today/current',{recursive:true});await page.screenshot({path:'docs/design/today/current/v1-agenda-icons-'+theme+'.png'})}
    if(section==='review'&&process.env.TODAY_REVIEW_SUMMARY_CAPTURE){fs.mkdirSync('docs/design/today/current',{recursive:true});await page.screenshot({path:'docs/design/today/current/v1-review-summary-'+theme+'.png'})}
    if(process.env.TODAY_RICH_CAPTURE){fs.mkdirSync('docs/design/today/current',{recursive:true});await page.screenshot({path:'docs/design/today/current/v1-rich-populated-'+section+'-'+theme+'.png'});await page.screenshot({path:'docs/design/today/current/v1-rich-populated-'+section+'-'+theme+'-full.png',fullPage:true})}
   }
  }
  assert.equal(await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),before,'Viewing populated sections must not change records');
  assert.deepEqual(errors,[]);console.log('PASS: realistic synthetic Today sections, shared categories, overlapping time, themes and read-only mobile captures');
 }finally{await context.close();await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
