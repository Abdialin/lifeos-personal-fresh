'use strict';
// Synthetic activities only; this fixture makes no network requests.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd(),origin='https://lifeos-today-aplus-preview.onrender.com';
const serve=route=>{const req=route.request(),url=new URL(req.url()),file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));return url.origin===origin&&req.method()==='GET'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:'offline timeline label fixture'})};
(async()=>{
 const browser=await chromium.launch({headless:true}),name='WWWWWW Wide name — مرحباً بالعالم 👩🏽‍💻 '+('W'.repeat(150)),emojiName='👩🏽‍💻'.repeat(40)+' Research';
 try{
  for(const noCanvas of [false,true]){
   const context=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.route('**/*',serve);
   const now=new Date('2026-11-26T12:00:00+01:00');await page.clock.install({time:now});await page.clock.setFixedTime(now);
   await page.addInitScript(({name,emojiName,noCanvas})=>{
    if(noCanvas){HTMLCanvasElement.prototype.getContext=function(){return null};Intl.Segmenter=undefined}
    const t=s=>Date.parse('2026-11-26T'+s+':00+01:00'),session=(id,name,start,end)=>({id,name,status:'finished',createdAt:t(start),startAt:t(start),endAt:t(end),segments:[{start:t(start),end:t(end)}],precision:'measured'});
    const sessions=[session('long',name,'06:00','08:00'),session('overlap','Overlapping session','07:00','09:00'),{id:'short',name:'Brief 30 second event',status:'finished',createdAt:t('09:00'),startAt:t('09:00'),endAt:t('09:00')+30000,segments:[{start:t('09:00'),end:t('09:00')+30000}],precision:'measured'},session('emoji',emojiName,'09:15','11:15')];
    localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions,events:[],schedule:[],todos:[]}));
   },{name,emojiName,noCanvas});
   try{
    await page.goto(origin+'/');await page.waitForFunction(()=>document.body.classList.contains('lo-ca-ready')&&window.lifeosTodayAPlusSnapshot);const before=await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace()));
    await page.locator('#apTab1').click();await page.locator('#apPage1 [data-ap-live-period="1"]').click();
    for(const theme of ['dark','light']){
     if(theme==='light')await page.locator('#todayAPlus .ap-header button').click();
     for(const size of [{width:320,height:600},{width:393,height:460},{width:412,height:780}]){
      await page.setViewportSize(size);const block=page.locator('#apPage1 svg [data-ap-detail="record"][data-ap-key="long"]');assert((await block.getAttribute('aria-label')).includes(name));
      // Read the block and its containing lane in the same DOM snapshot. A
      // resize may legitimately replace the complete scaled SVG between two
      // separate browser round trips; mixing their scales proves nothing.
      const measured=await block.evaluate(node=>{const svg=node.ownerSVGElement,rect=node.querySelector('rect'),text=node.querySelector(':scope > text'),font=Number(text?.getAttribute('font-size'));return {width:Number(rect.getAttribute('width'))-6,height:Number(rect.getAttribute('height')),lane:Number(svg.querySelector('[data-ap-map-lane="actual"]').getAttribute('height')),text:text?.textContent,actual:text?.getComputedTextLength(),font,renderedFont:font*svg.getScreenCTM().a}});
      assert(measured.text?.endsWith('…')&&measured.font>=12&&measured.renderedFont>=11.9&&measured.actual<=measured.width+1,'Readable text fits its lane: '+JSON.stringify({noCanvas,theme,size,measured}));
      const labels=await page.locator('#apPage1 svg [data-ap-detail] > text').evaluateAll(nodes=>nodes.map(node=>{const text=node.getBBox(),rect=node.parentElement.querySelector(':scope > rect').getBBox();return {label:node.textContent,top:text.y,bottom:text.y+text.height,left:text.x,right:text.x+text.width,rect:{top:rect.y,bottom:rect.y+rect.height,left:rect.x,right:rect.x+rect.width}}}));assert(labels.length&&labels.every(x=>x.left>=x.rect.left-1&&x.right<=x.rect.right+1&&x.top>=x.rect.top-1&&x.bottom<=x.rect.bottom+1),'Visible names and times fit their real proportional blocks: '+JSON.stringify({noCanvas,theme,size,labels}));
      const emoji=page.locator('#apPage1 svg [data-ap-detail="record"][data-ap-key="emoji"]');assert((await emoji.getAttribute('aria-label')).includes(emojiName));const emojiMetrics=await emoji.evaluate(node=>{const text=node.querySelector(':scope > text');return {label:text?.textContent,width:Number(node.querySelector('rect').getAttribute('width'))-6,actual:text?.getComputedTextLength()}}),prefix=emojiMetrics.label?.slice(0,-1)||'',unit='👩🏽‍💻';assert(emojiMetrics.label?.endsWith('…')&&emojiMetrics.actual<=emojiMetrics.width+1&&prefix.length>0&&prefix.length%unit.length===0&&prefix===unit.repeat(prefix.length/unit.length),'Emoji labels stay fitted and preserve joined characters: '+JSON.stringify(emojiMetrics));
      assert(Math.abs(measured.height/measured.lane-1/3)<1e-9,'The two-hour duration stays proportional: '+JSON.stringify({noCanvas,theme,size,measured}));assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
     }
     await page.setViewportSize({width:393,height:780});await page.evaluate(()=>window.scrollTo(0,0));
     if(process.env.TODAY_TIMELINE_LABEL_CAPTURE&&!noCanvas){fs.mkdirSync('docs/design/today/current',{recursive:true});await page.screenshot({path:'docs/design/today/current/v1-timeline-labels-'+theme+'.png'})}
    }
    // Deterministically exercise a whole-map resize. It is possible for a
    // block read before the resize and a lane read after it to disagree even
    // though both individually rendered maps retain the correct proportion.
    await page.setViewportSize({width:320,height:600});await page.waitForFunction(()=>Number(document.querySelector('#apPage1 [data-ap-map-lane="actual"]')?.getAttribute('height'))>200);
    const old=await page.locator('#apPage1 svg [data-ap-detail="record"][data-ap-key="long"]').evaluate(node=>({height:Number(node.querySelector('rect').getAttribute('height')),lane:Number(node.ownerSVGElement.querySelector('[data-ap-map-lane="actual"]').getAttribute('height'))}));
    await page.setViewportSize({width:412,height:780});await page.waitForFunction(previous=>Number(document.querySelector('#apPage1 [data-ap-map-lane="actual"]')?.getAttribute('height'))<previous-1,old.lane);
    const current=await page.locator('#apPage1 svg [data-ap-detail="record"][data-ap-key="long"]').evaluate(node=>({height:Number(node.querySelector('rect').getAttribute('height')),lane:Number(node.ownerSVGElement.querySelector('[data-ap-map-lane="actual"]').getAttribute('height'))}));
    assert(Math.abs(old.height/old.lane-1/3)<1e-9&&Math.abs(current.height/current.lane-1/3)<1e-9&&Math.abs(old.height/current.lane-1/3)>1e-3,'Both resized maps remain proportional; measurements from different maps cannot be compared: '+JSON.stringify({old,current}));
    await page.locator('#apPage1 .ap-v250-access summary').click();await page.locator('#apPage1 .ap-v250-access [data-ap-key="short"]').click();assert((await page.locator('#caDialogBody').innerText()).includes('Brief 30 second event'));await page.locator('#loCADialog [data-ca-close]').last().click();
    assert.equal(await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),before);assert.deepEqual(errors,[]);
   }finally{await context.close()}
  }
  console.log('PASS: fitted multilingual timeline labels, accessible short intervals, proportional lanes and no-canvas fallback');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
