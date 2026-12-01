'use strict';
// Every request and record belongs to this disposable synthetic fixture.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd(),origin='https://lifeos-today-aplus-preview.onrender.com';
const serve=route=>{const req=route.request(),url=new URL(req.url()),file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));return url.origin===origin&&req.method()==='GET'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:'offline Timeline icon fixture'})};
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  for(const theme of ['dark','light']){
   const context=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'}),page=await context.newPage(),errors=[];
   try{
    page.on('pageerror',error=>errors.push(error.message));await page.route('**/*',serve);
    const now=new Date('2026-11-26T16:00:00+01:00');await page.clock.install({time:now});await page.clock.setFixedTime(now);
    await page.addInitScript(()=>{
     if(localStorage.getItem('timeline-icon-fixture'))return;
     const t=s=>Date.parse('2026-11-26T'+s+':00+01:00');
     const session=(id,name,category,start,end)=>({id,name,status:'finished',createdAt:t(start),startAt:t(start),endAt:t(end),segments:[{start:t(start),end:t(end)}],activityDetailsV252:{category}});
     const plan=(id,name,start,end,extra={})=>({id,name,status:'planned',startAt:t(start),endAt:t(end),sessionId:null,...extra});
     const sessions=[session('sleep','Sleep','Sleep','06:00','07:00'),session('ambiguous','Test','Other / review','06:00','07:00'),session('prayer','Prayer','Prayer','07:00','07:30'),session('meal','Breakfast','Nutrition','07:30','08:00'),session('study','University','University','08:00','10:00'),session('work','Business','Work & business','10:00','12:00'),session('long','A very long fitness activity name that does not fit','Fitness','10:30','11:30'),session('tiny','Gym','Fitness','11:40','11:45')];
     const schedule=[plan('planned-study','University','08:00','09:00'),plan('planned-override','Gym','09:00','10:00',{category:'Prayer'}),plan('planned-unknown','Test','10:00','11:00'),plan('planned-example','Sleep','11:00','12:00',{notes:'Synthetic Preview test record'})];
     localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions,schedule,events:[],todos:[]}));localStorage.setItem('timeline-icon-fixture','1');
    });
    await page.goto(origin+'/');await page.waitForFunction(()=>document.body.classList.contains('lo-ca-ready')&&window.lifeosTrackCategoryGlyph&&window.lifeosActivityClassification);if(theme==='light')await page.locator('#todayAPlus .ap-header button').click();
    const before=await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),checkpoint=await page.evaluate(()=>localStorage.getItem('lifeos-v4-stage21-atomic'));
    await page.locator('#apTab1').click();await page.locator('#apPage1 [data-ap-live-period="1"]').click();
    const block=(kind,id)=>page.locator('#apPage1 svg.ap-v1-timeline-map [data-ap-detail="'+kind+'"][data-ap-key="'+id+'"]');
    const expected=category=>page.evaluate(category=>{const div=document.createElement('div');div.innerHTML=window.lifeosTrackCategoryGlyph(category);return div.querySelector('svg')?.innerHTML},category);
    for(const [kind,id,category] of [['record','sleep','Sleep'],['record','prayer','Prayer'],['record','meal','Nutrition'],['record','study','University'],['plan','planned-study','University'],['plan','planned-override','Prayer']]){
     assert.equal(await block(kind,id).locator(':scope > svg').innerHTML(),await expected(category),kind+' '+id+' uses the shared category glyph');
    }
    for(const [kind,id] of [['record','ambiguous'],['record','long'],['record','tiny'],['plan','planned-unknown'],['plan','planned-example']])assert.equal(await block(kind,id).locator(':scope > svg').count(),0,kind+' '+id+' must not gain an unsuitable icon');
    // The whole map may grow on narrow screens. Compare each block's
    // position and height as a fraction of the lane, while retaining exact
    // horizontal placement, so this still detects changed activity times.
    const geometry=()=>page.locator('#apPage1 svg.ap-v1-timeline-map [data-ap-detail]').evaluateAll(nodes=>{const lane=nodes[0].ownerSVGElement.querySelector('[data-ap-map-lane="actual"]'),top=Number(lane.getAttribute('y')),height=Number(lane.getAttribute('height')),round=value=>Math.round(value*1e8)/1e8;return nodes.map(node=>{const r=node.querySelector(':scope > rect');return [node.dataset.apDetail,node.dataset.apKey,r.getAttribute('x'),round((Number(r.getAttribute('y'))-top)/height),r.getAttribute('width'),round(Number(r.getAttribute('height'))/height)]})});
    const originalGeometry=await geometry();
    for(const size of [{width:320,height:600},{width:393,height:460},{width:393,height:780},{width:412,height:780}]){
     await page.setViewportSize(size);await page.waitForFunction(height=>{const n=document.getElementById('lifeosNavigation')?.getBoundingClientRect(),v=window.visualViewport;return innerHeight===height&&n&&Math.abs(n.bottom-(v.offsetTop+v.height))<2},size.height);
     for(const font of ['', 'Arial, sans-serif', 'monospace']){
     await page.locator('#todayAPlus').evaluate((node,value)=>node.style.fontFamily=value,font);await page.locator('#apPage1 [data-ap-live-period="0"]').click();await page.locator('#apPage1 [data-ap-live-period="1"]').click();
     const rendered=await page.locator('#apPage1 svg.ap-v1-timeline-map [data-ap-detail]:has(> svg)').evaluateAll(nodes=>nodes.map(node=>{const text=node.querySelector(':scope > text'),glyph=node.querySelector(':scope > svg'),rect=node.querySelector(':scope > rect').getBoundingClientRect(),icon=glyph.getBoundingClientRect(),label=text.getBoundingClientRect(),style=getComputedStyle(glyph),bounds=r=>({left:r.left,right:r.right,top:r.top,bottom:r.bottom});return {name:node.getAttribute('aria-label'),text:text.textContent,rect:bounds(rect),icon:bounds(icon),label:bounds(label),pointer:style.pointerEvents,ink:style.stroke,labelInk:getComputedStyle(text).fill}}));
     assert(rendered.every(x=>x.name.startsWith(x.text+' · ')&&x.pointer==='none'&&x.ink===x.labelInk&&x.icon.left>=x.rect.left-1&&x.icon.right<=x.label.left+1&&x.icon.top>=x.rect.top-1&&x.icon.bottom<=x.rect.bottom+1&&x.label.right<=x.rect.right+1&&x.label.bottom<=x.rect.bottom+1),'Icons and full labels stay readable inside proportional blocks without intercepting touch: '+JSON.stringify({theme,size,rendered}));
     for(const [kind,id,name,category] of [['record','sleep','Sleep','Sleep'],['record','prayer','Prayer','Prayer'],['record','meal','Breakfast','Nutrition'],['record','study','University','University'],['plan','planned-study','University','University'],['plan','planned-override','Gym','Prayer']]){
      const item=block(kind,id),fit=await item.evaluate(node=>{const rect=node.querySelector(':scope > rect'),text=node.querySelector(':scope > text'),size=Number(text.getAttribute('font-size'));return {hasIcon:!!node.querySelector(':scope > svg'),name:text.textContent,nameWidth:text.getComputedTextLength(),available:Number(rect.getAttribute('width')),iconSpace:size*16/12+6}});
      assert.equal(fit.name,name,'The complete activity name remains visible at '+size.width+': '+JSON.stringify({kind,id,fit}));
      if(fit.hasIcon)assert.equal(await item.locator(':scope > svg').innerHTML(),await expected(category),'A visible glyph uses the correct classification');
      else assert(fit.nameWidth+fit.iconSpace>fit.available-2,'An icon is omitted only when the measured full name and glyph cannot fit, allowing small font-metric differences: '+JSON.stringify({kind,id,fit}));
     }
     assert.deepEqual(await geometry(),originalGeometry,'Viewport changes do not alter proportional interval geometry');assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
     }
    }
    await page.locator('#todayAPlus').evaluate(node=>node.style.fontFamily='');await page.setViewportSize({width:393,height:780});await page.locator('#apPage1 [data-ap-live-period="0"]').click();await page.locator('#apPage1 [data-ap-live-period="1"]').click();await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));await page.waitForFunction(()=>scrollY===0);
    if(process.env.TODAY_TIMELINE_ICON_CAPTURE){fs.mkdirSync('docs/design/today/current',{recursive:true});await page.screenshot({path:'docs/design/today/current/v1-timeline-category-icons-'+theme+'.png'})}
    const sleepFilter=page.locator('#apPage1 .ap-v1-legend [data-ap-live-cat="Sleep"]');if(!await sleepFilter.isVisible()){const more=page.locator('#apPage1 .ap-v1-legend-more');assert.equal(await more.count(),1);if(!await more.evaluate(node=>node.open))await more.locator('summary').click()}await sleepFilter.click();assert.deepEqual(await geometry(),originalGeometry,'Category highlighting keeps interval geometry');
    await block('record','sleep').focus();await page.keyboard.press('Enter');await page.locator('#loCADialog').waitFor({state:'visible'});assert((await page.locator('#caDialogBody').innerText()).includes('Sleep'));await page.locator('#loCADialog [data-ca-close]').last().click();
    await block('plan','planned-override').click();await page.locator('#loCADialog').waitFor({state:'visible'});assert((await page.locator('#caDialogBody').innerText()).includes('Gym'));await page.locator('#loCADialog [data-ca-close]').last().click();
    // Simulate another view saving a plan correction while the clock is
    // unchanged. Restore the isolated reader and checkpoint immediately.
    await page.evaluate(()=>{const key='lifeos-v4-stage21-atomic';window.__iconReader=window.lifeosReadOnlyWorkspace;window.__iconCheckpoint=localStorage.getItem(key);window.lifeosReadOnlyWorkspace=()=>{const workspace=window.__iconReader();workspace.schedule.find(x=>x.id==='planned-override').category='Fitness';return workspace};const value=window.__iconCheckpoint?JSON.parse(window.__iconCheckpoint):{};value.__timelineIconProbe=true;localStorage.setItem(key,JSON.stringify(value))});
    await page.waitForFunction(expected=>document.querySelector('#apPage1 [data-ap-detail="plan"][data-ap-key="planned-override"] > svg')?.innerHTML===expected,await expected('Fitness'),{timeout:5000});
    await page.evaluate(()=>{const key='lifeos-v4-stage21-atomic';window.lifeosReadOnlyWorkspace=window.__iconReader;if(window.__iconCheckpoint===null)localStorage.removeItem(key);else localStorage.setItem(key,window.__iconCheckpoint);delete window.__iconReader;delete window.__iconCheckpoint});
    await page.waitForFunction(expected=>document.querySelector('#apPage1 [data-ap-detail="plan"][data-ap-key="planned-override"] > svg')?.innerHTML===expected,await expected('Prayer'),{timeout:5000});
    assert.equal(await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),before);assert.equal(await page.evaluate(()=>localStorage.getItem('lifeos-v4-stage21-atomic')),checkpoint);await page.reload();await page.waitForFunction(()=>document.body.classList.contains('lo-ca-ready')&&window.lifeosReadOnlyWorkspace);assert.equal(await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),before);assert.deepEqual(errors,[]);
   }finally{await context.close()}
  }
  console.log('PASS: Timeline category icons preserve full labels, proportional geometry, interactions and synthetic records');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
