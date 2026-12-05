'use strict';
// Synthetic local records only: every request is intercepted.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd(),origin='https://lifeos-synthetic-testing-preview.onrender.com',normalOrigin='http://lifeos.local';
const serve=route=>{const request=route.request(),url=new URL(request.url()),file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));return [origin,normalOrigin].includes(url.origin)&&request.method()==='GET'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:'offline Today fixture'})};
(async()=>{
 const browser=await chromium.launch({headless:true});
 async function open(populated,site=origin,when='2026-11-26T16:00:00+01:00'){
  const context=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.route('**/*',serve);await page.clock.install({time:new Date(when)});await page.clock.setFixedTime(new Date(when));
  await page.addInitScript(populated=>{const historic=populated==='historic',goalsOnly=populated==='goals-only',start=Date.parse(historic?'2026-11-25T12:00:00+01:00':'2026-11-26T15:00:00+01:00'),end=historic?start+3600000:null,sessions=populated&&!goalsOnly?[{id:'synthetic',name:'Research project',category:'Work & business',status:historic?'finished':'running',createdAt:start,startAt:start,endAt:end,segments:[{start,end}],precision:'measured'}]:[],goals=goalsOnly?[{id:'existing-goal',name:'Saved goal',category:'sessions',match:'Reading',unit:'hours',target:2}]:[];localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions,events:[],schedule:[],todos:[],goals}))},populated);
  await page.goto(site+'/');await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace&&document.body.classList.contains('lo-ca-ready'));return {context,page,errors};
 }
 try{
  const {context,page,errors}=await open(true);try{
   const before=await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),checkpoint=await page.evaluate(()=>localStorage.getItem('lifeos-v4-stage21-atomic'));
   const note=page.locator('#todayAPlus .ap-note');assert.equal(await note.locator('xpath=..').getAttribute('class'),'ap-header-meta','The compact populated Preview indicator belongs in the Today header');assert((await note.innerText()).includes('Test Preview'));assert((await note.textContent()).includes('Isolated Preview · test records only'));
   const fullDate=await page.locator('#apDate .ap-v1-sr-only').textContent();assert(fullDate.includes('Thursday')&&fullDate.includes('26 November'),'The compact date retains the full weekday and month for assistive technology');
   for(const theme of ['dark','light']){
    if(theme==='light')await page.evaluate(()=>document.querySelector('.lifeos-theme-toggle').click());
    for(const width of [320,345,360,374,375,384,390,393,412]){
     await page.setViewportSize({width,height:780});
     await page.waitForFunction(w=>{const note=document.querySelector('#todayAPlus .ap-note');return w>=320?note.parentElement.classList.contains('ap-header-meta'):note.parentElement.id==='todayAPlus'},width,{timeout:5000});
     await page.evaluate(()=>window.scrollTo(0,0));
     for(const font of ['','Arial, sans-serif','monospace','DejaVu Sans, sans-serif','Liberation Sans, sans-serif']){
      await page.locator('#todayAPlus').evaluate((node,value)=>node.style.fontFamily=value,font);
      for(const [index,name] of ['Overview','Timeline','Agenda','Review'].entries()){
       await page.locator('#apTab'+index).evaluate(node=>node.click());
       assert.equal(await page.locator('#todayAPlus .ap-header h2').textContent(),'Today – '+name,'The heading follows the selected subsection');
       assert.equal(await page.locator('#apTab'+index).getAttribute('aria-selected'),'true');
       const layout=await page.evaluate(()=>{
        const rect=node=>{const r=node.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height}}, title=document.querySelector('#todayAPlus .ap-header h2'), note=document.querySelector('#todayAPlus .ap-note'), date=document.getElementById('apDate'), clock=document.getElementById('apClock'), theme=document.querySelector('#todayAPlus .ap-header button'), header=document.querySelector('#todayAPlus .ap-header');
        return {title:rect(title),titleFont:parseFloat(getComputedStyle(title).fontSize),note:rect(note),noteFont:parseFloat(getComputedStyle(note).fontSize),date:rect(date),dateFont:parseFloat(getComputedStyle(date).fontSize),clock:rect(clock),clockFont:parseFloat(getComputedStyle(clock).fontSize),theme:rect(theme),globals:[...document.querySelectorAll('.ap-compact-brand button')].map(rect),header:rect(header),titleClipped:title.scrollWidth>title.clientWidth+1,dateClipped:date.scrollWidth>date.clientWidth+1,noteClipped:note.scrollWidth>note.clientWidth+1,clockClipped:clock.scrollWidth>clock.clientWidth+1,overflow:document.documentElement.scrollWidth>innerWidth+1};
       });
       const overlaps=(a,b)=>a.left<b.right-1&&b.left<a.right-1&&a.top<b.bottom-1&&b.top<a.bottom-1;
       const pairs=[[layout.title,layout.date],[layout.title,layout.clock],[layout.title,layout.theme],[layout.date,layout.clock],[layout.date,layout.theme],[layout.clock,layout.theme]];
       if(width>=320)pairs.push([layout.title,layout.note],[layout.date,layout.note],[layout.clock,layout.note],[layout.theme,layout.note]);
       for(const global of layout.globals)for(const component of [layout.title,layout.note,layout.date,layout.clock,layout.theme])pairs.push([component,global]);
       if(width>=360)assert(await page.locator('#todayAPlus .ap-header-section').evaluate(node=>getComputedStyle(node).position!=='absolute'),'The selected subsection remains visibly named when space permits');
       if(width>=320&&name==='Overview')assert(await page.locator('#todayAPlus .ap-header-section').evaluate(node=>getComputedStyle(node).position!=='absolute')&&layout.titleFont>=16,'The Overview heading remains visibly named at narrow widths');
       if(width>=360)assert(layout.titleFont>=18&&layout.title.height<=layout.titleFont*1.3&&Math.max(layout.date.top,layout.note.top,layout.clock.top)<Math.min(layout.date.bottom,layout.note.bottom,layout.clock.bottom),'The title and date/Preview/clock each fit on one readable line: '+JSON.stringify({theme,width,font,name,layout}));
       if(width>=320)assert(layout.dateFont>=12&&layout.noteFont>=12,'The date and Preview identifier are readable at mobile widths: '+JSON.stringify({theme,width,font,name,layout}));
       if(width===393&&!font&&name==='Overview'){const contrast=await page.locator('#apDate').evaluate(node=>{const lum=value=>value.match(/[\d.]+/g).slice(0,3).map(Number).map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4}).reduce((sum,x,i)=>sum+x*[.2126,.7152,.0722][i],0),a=lum(getComputedStyle(node).color),b=lum(getComputedStyle(document.body).backgroundColor);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05)});assert(contrast>=4.5,'The header date needs readable contrast: '+JSON.stringify({theme,contrast}))}
       if(width<360){assert(layout.noteFont>=12&&layout.clockFont>=13&&Math.max(layout.date.top,layout.note.top,layout.clock.top)<Math.min(layout.date.bottom,layout.note.bottom,layout.clock.bottom),'The compact date, Preview label and clock share one readable line on narrow screens: '+JSON.stringify({theme,width,font,name,layout}));assert(await note.locator('.ap-preview-narrow').isVisible(),'The narrow header still visibly identifies Preview');assert((await note.textContent()).includes('Isolated Preview · test records only'),'The complete isolation notice remains available to assistive technology')}
       if(width===320&&!font){const contrast=await note.evaluate(node=>{const lum=value=>value.match(/[\d.]+/g).slice(0,3).map(Number).map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4}).reduce((sum,x,i)=>sum+x*[.2126,.7152,.0722][i],0),a=lum(getComputedStyle(node).color),b=lum(getComputedStyle(document.body).backgroundColor);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05)});assert(contrast>=4.5,'The narrow Preview identifier remains readable: '+JSON.stringify({theme,name,contrast}))}
       assert(!layout.overflow&&!layout.titleClipped&&!layout.dateClipped&&!layout.noteClipped&&!layout.clockClipped&&pairs.every(([a,b])=>!overlaps(a,b)),'Header text must remain readable and non-overlapping: '+JSON.stringify({theme,width,font,name,layout}));
       assert.equal(await page.locator('#apDate > [aria-hidden="true"]:visible').count(),1,'Exactly one visual date variant is shown');
       if(process.env.TODAY_NARROW_HEADER_CAPTURE&&width===360&&!font){await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));fs.mkdirSync('docs/design/today/current',{recursive:true});await page.screenshot({path:'docs/design/today/current/v1-narrow-header-'+name.toLowerCase()+'-'+theme+'.png'})}
       if(process.env.TODAY_ULTRA_NARROW_HEADER_CAPTURE&&width===320&&!font){await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));fs.mkdirSync('docs/design/today/current',{recursive:true});await page.screenshot({path:'docs/design/today/current/v1-ultra-narrow-header-'+name.toLowerCase()+'-'+theme+'.png'})}
       if(process.env.TODAY_HEADER_TEXT_CAPTURE&&[320,360].includes(width)&&!font){await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));fs.mkdirSync('docs/design/today/current',{recursive:true});await page.screenshot({path:'docs/design/today/current/v1-header-text-'+name.toLowerCase()+'-'+width+'-'+theme+'.png'})}
      }
      for(const selector of ['.ap-notifications','.ap-compact-brand button:not(.ap-notifications)']){
       const g=await page.locator(selector).evaluate(node=>{const r=node.getBoundingClientRect(),hit=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2);return {width:r.width,height:r.height,hit:hit===node||node.contains(hit)}});
       assert(g.width>=44&&g.height>=44&&g.hit,'Global header action remains reachable: '+JSON.stringify({theme,width,font,selector,g}));
      }
     }
    }
    await page.locator('#todayAPlus').evaluate(node=>node.style.fontFamily='');
    const contrast=await note.evaluate(node=>{const lum=value=>value.match(/[\d.]+/g).slice(0,3).map(Number).map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4}).reduce((sum,x,i)=>sum+x*[.2126,.7152,.0722][i],0),a=lum(getComputedStyle(node).color),b=lum(getComputedStyle(document.body).backgroundColor);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05)});
    assert(contrast>=4.5,'The Preview label needs readable contrast: '+JSON.stringify({theme,contrast}));
   }
   await page.setViewportSize({width:393,height:780});await page.evaluate(()=>window.scrollTo(0,0));
   await page.locator('#apTab0').click();await page.locator('#apTab0').focus();await page.keyboard.press('End');
   assert.equal(await page.locator('#todayAPlus .ap-header h2').textContent(),'Today – Review');assert.equal(await page.evaluate(()=>document.activeElement.id),'apTab3');
   await page.keyboard.press('Home');assert.equal(await page.locator('#todayAPlus .ap-header h2').textContent(),'Today – Overview');
   await page.keyboard.press('ArrowRight');assert.equal(await page.locator('#todayAPlus .ap-header h2').textContent(),'Today – Timeline');
   await page.setViewportSize({width:320,height:780});assert.equal(await page.getByRole('heading',{name:'Today – Timeline'}).count(),1,'The narrow visual heading retains its full accessible name');
   await page.setViewportSize({width:393,height:780});await page.locator('#apTab3').click();
   const recovery=await page.evaluate(()=>{const original=window.lifeosTodayAPlusSnapshot,node=document.querySelector('#todayAPlus .ap-note');window.lifeosTodayAPlusSnapshot=()=>{throw new Error('synthetic snapshot failure')};try{document.querySelector('#apPage3 [data-ap-review-shift="-1"]').click()}finally{window.lifeosTodayAPlusSnapshot=original}const warning={text:node.innerText,parent:node.parentElement.id,compact:node.classList.contains('ap-compact-note')};document.querySelector('#apPage3 [data-ap-review-shift="-1"]').click();return {warning,restored:node.innerText}});assert.deepEqual(recovery.warning,{text:'Live data unavailable. No records changed.',parent:'todayAPlus',compact:false},'An unavailable-data warning remains visible in full');assert(recovery.restored.includes('Test Preview'),'The Preview indicator returns after data becomes available');
   assert.equal(await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),before);assert.equal(await page.evaluate(()=>localStorage.getItem('lifeos-v4-stage21-atomic')),checkpoint);assert.deepEqual(errors,[]);
  }finally{await context.close()}
  const normal=await open(true,normalOrigin);try{
   const before=await normal.page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace()));
   for(const theme of ['dark','light']){
    if(theme==='light')await normal.page.evaluate(()=>document.querySelector('.lifeos-theme-toggle').click());
    for(const width of [320,360,375,393,768,1280]){
     await normal.page.setViewportSize({width,height:780});
     for(const [index,name] of ['Overview','Timeline','Agenda','Review'].entries()){
      await normal.page.locator('#apTab'+index).evaluate(node=>node.click());
      assert.equal(await normal.page.getByRole('heading',{name:'Today – '+name}).count(),1);
      const layout=await normal.page.evaluate(()=>{const title=document.querySelector('#todayAPlus .ap-header h2'),date=document.getElementById('apDate'),clock=document.getElementById('apClock');return {titleHeight:title.getBoundingClientRect().height,titleFont:parseFloat(getComputedStyle(title).fontSize),dateFont:parseFloat(getComputedStyle(date).fontSize),titleClipped:title.scrollWidth>title.clientWidth+1,dateClipped:date.scrollWidth>date.clientWidth+1,clockClipped:clock.scrollWidth>clock.clientWidth+1,overflow:document.documentElement.scrollWidth>innerWidth+1}});
      assert(!layout.titleClipped&&!layout.dateClipped&&!layout.clockClipped&&!layout.overflow,'The heading and clock remain readable on the normal origin: '+JSON.stringify({theme,width,name,layout}));
      assert.equal(await normal.page.locator('#apDate > [aria-hidden="true"]:visible').count(),1,'Exactly one visual date variant is shown at each width');
      if(width>=360&&width<=750)assert(layout.titleFont>=18&&layout.titleHeight<=layout.titleFont*1.3,'The full subsection heading also stays on one line on the normal origin: '+JSON.stringify({theme,width,name,layout}));
      if(width>=320&&width<=750)assert(layout.dateFont>=12,'The normal-origin date also remains readable: '+JSON.stringify({theme,width,name,layout}));
     }
    }
   }
   assert.equal(await normal.page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),before);assert.deepEqual(normal.errors,[]);
  }finally{await normal.context.close()}
  const longDate=await open('historic',origin,'2026-09-30T23:59:00+02:00');try{
   const p=longDate.page,before=await p.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),expectedDate=await p.evaluate(()=>({wide:new Date().toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short'}),narrow:new Date().toLocaleDateString('en-GB',{day:'numeric',month:'short'}).replace(/\bSept\b/,'Sep')}));assert.equal(expectedDate.narrow,'30 Sep');assert((await p.locator('#apDate .ap-v1-sr-only').textContent()).includes('Wednesday 30 September'));
   for(const theme of ['dark','light']){
    if(theme==='light')await p.evaluate(()=>document.querySelector('.lifeos-theme-toggle').click());
    for(const width of [320,345,360,374,375,384,385,389,390,393,411,412]){
     await p.setViewportSize({width,height:780});
     for(const font of ['','Arial, sans-serif','monospace','DejaVu Sans, sans-serif','Liberation Sans, sans-serif']){
      await p.locator('#todayAPlus').evaluate((node,value)=>node.style.fontFamily=value,font);
      const layout=await p.evaluate(()=>{
       const rect=node=>{const r=node.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom}},date=document.getElementById('apDate'),note=document.querySelector('#todayAPlus .ap-note'),clock=document.getElementById('apClock'),visible=[...date.querySelectorAll('[aria-hidden="true"]')].filter(x=>x.getClientRects().length);
       return {date:rect(date),note:rect(note),clock:rect(clock),dateClipped:date.scrollWidth>date.clientWidth+1,noteClipped:note.scrollWidth>note.clientWidth+1,clockClipped:clock.scrollWidth>clock.clientWidth+1,visible:visible.map(x=>x.textContent),overflow:document.documentElement.scrollWidth>innerWidth+1};
      });
      const sameLine=Math.max(layout.date.top,layout.note.top,layout.clock.top)<Math.min(layout.date.bottom,layout.note.bottom,layout.clock.bottom),ordered=layout.date.right<=layout.note.left+1&&layout.note.right<=layout.clock.left+1;
      assert(sameLine&&ordered&&!layout.dateClipped&&!layout.noteClipped&&!layout.clockClipped&&!layout.overflow&&layout.visible.length===1,'Long month dates, Preview and clock must remain on one line: '+JSON.stringify({theme,width,font,layout}));
      if(width>=320&&width<=384)assert.equal(layout.visible[0],expectedDate.narrow,'The narrow date stays legible without losing the full accessible date');
      if(width>=385&&width<=411&&expectedDate.wide.length>10)assert.equal(layout.visible[0],expectedDate.narrow,'The compact Preview uses the shorter long-month date');
      if(width>=412)assert.equal(layout.visible[0],expectedDate.wide,'Wider screens retain the abbreviated weekday');
      if(process.env.TODAY_HEADER_TEXT_CAPTURE&&width===320&&!font){await p.evaluate(()=>document.activeElement?.blur());fs.mkdirSync('docs/design/today/current',{recursive:true});await p.screenshot({path:'docs/design/today/current/v1-header-text-september-320-'+theme+'.png'})}
      if(process.env.TODAY_LONG_DATE_CAPTURE&&width===393&&!font){await p.evaluate(()=>document.activeElement?.blur());fs.mkdirSync('docs/design/today/current',{recursive:true});await p.screenshot({path:'docs/design/today/current/v1-header-long-date-'+theme+'.png'})}
     }
    }
   }
   await p.locator('#todayAPlus').evaluate(node=>node.style.fontFamily='');await p.setViewportSize({width:393,height:780});await p.clock.setFixedTime(new Date('2026-10-01T00:00:00+02:00'));await p.waitForFunction(()=>document.querySelector('#apDate .ap-v1-sr-only')?.textContent.includes('1 October'));assert(!(await p.locator('#apDate').evaluate(node=>node.classList.contains('ap-date-long'))),'The long-date fallback clears at the next local day');assert(await p.locator('#apDate .ap-date-wide').isVisible(),'The abbreviated weekday returns when the date fits');
   assert.equal(await p.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),before);assert.deepEqual(longDate.errors,[]);
  }finally{await longDate.context.close()}
  const longNormal=await open('historic',normalOrigin,'2026-09-30T23:59:00+02:00');try{
   const p=longNormal.page,before=await p.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace()));
   for(const theme of ['dark','light']){if(theme==='light')await p.evaluate(()=>document.querySelector('.lifeos-theme-toggle').click());for(const width of [320,360,385,390,393,411,412]){await p.setViewportSize({width,height:780});for(const font of ['','monospace','DejaVu Sans, sans-serif']){await p.locator('#todayAPlus').evaluate((node,value)=>node.style.fontFamily=value,font);const layout=await p.evaluate(()=>{const date=document.getElementById('apDate'),clock=document.getElementById('apClock'),a=date.getBoundingClientRect(),b=clock.getBoundingClientRect();return {date:{left:a.left,right:a.right,top:a.top,bottom:a.bottom},clock:{left:b.left,right:b.right,top:b.top,bottom:b.bottom},dateClipped:date.scrollWidth>date.clientWidth+1,clockClipped:clock.scrollWidth>clock.clientWidth+1,overflow:document.documentElement.scrollWidth>innerWidth+1}});assert(layout.date.right<=layout.clock.left+1&&Math.max(layout.date.top,layout.clock.top)<Math.min(layout.date.bottom,layout.clock.bottom)&&!layout.dateClipped&&!layout.clockClipped&&!layout.overflow,'The normal-origin long date and clock remain readable: '+JSON.stringify({theme,width,font,layout}));if(width>=385)assert(await p.locator('#apDate .ap-date-wide').isVisible(),'The normal origin can retain the weekday without a Preview badge')}}}
   assert.equal(await p.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),before);assert.deepEqual(longNormal.errors,[]);
  }finally{await longNormal.context.close()}
  const empty=await open(false);try{const note=empty.page.locator('#todayAPlus .ap-note');const seed=note.getByRole('button',{name:'Load synthetic test records'});await seed.waitFor({state:'visible'});const originalSeed=await seed.elementHandle();for(const size of [{width:320,height:600},{width:393,height:780}]){await empty.page.setViewportSize(size);assert((await note.innerText()).includes('Isolated Preview · test records only'));assert.equal(await note.locator('xpath=..').getAttribute('id'),'todayAPlus','An empty Preview retains its full safety notice and explicit sample-data action');assert(await seed.isVisible())}await seed.focus();await empty.page.waitForTimeout(1400);assert(await originalSeed.evaluate(node=>node.isConnected&&document.activeElement===node),'The seed action keeps keyboard focus across refreshes');assert.equal((await empty.page.evaluate(()=>window.lifeosReadOnlyWorkspace())).sessions.length,0);assert.deepEqual(empty.errors,[])}finally{await empty.context.close()}
  for(const mode of ['historic','goals-only']){const existing=await open(mode);try{const before=await existing.page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace()));for(const width of [320,393]){await existing.page.setViewportSize({width,height:780});assert.equal(await existing.page.getByRole('button',{name:'Load synthetic test records'}).count(),0,'A Preview with older or other saved records is not empty')}assert.equal(await existing.page.evaluate(()=>window.lifeosSeedTodayPreview()),false,'Direct sample seeding must also refuse an existing workspace');assert.equal(await existing.page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),before);assert.deepEqual(existing.errors,[])}finally{await existing.context.close()}}
  const demo=await open(true);try{await demo.page.goto(origin+'/?todayDemo=1');await demo.page.waitForSelector('#apTab0');await demo.page.setViewportSize({width:320,height:780});await demo.page.setViewportSize({width:393,height:780});await demo.page.waitForTimeout(300);assert.deepEqual(demo.errors,[],'Illustrative demo mode must survive width changes')}finally{await demo.context.close()}
  console.log('PASS: compact Preview identification, empty-state action, readable mobile header and unchanged records');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
