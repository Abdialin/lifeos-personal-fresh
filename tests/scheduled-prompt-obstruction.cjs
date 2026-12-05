'use strict';
// The starter generator uses Node's local timezone; match the UTC browser
// context and fixed timestamps even when this test runs on a non-UTC host.
process.env.TZ='UTC';
// Synthetic data and fully intercepted requests; this never connects to Preview.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const starter=require('../development_starter.js'),root=process.cwd();
const origin=process.env.SCHEDULED_PROMPT_ORIGIN||'https://lifeos-preview.local',fixed=new Date('2026-11-29T05:27:00Z');
const serve=route=>{
 const req=route.request(),url=new URL(req.url()),file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));
 return url.origin===origin&&req.method()==='GET'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:'offline synthetic prompt fixture'});
};
(async()=>{
 const browser=await chromium.launch({headless:true}),context=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true,timezoneId:'UTC'}),page=await context.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));await page.route('**/*',serve);await page.clock.install({time:fixed});await page.clock.setFixedTime(fixed);
 await page.addInitScript(data=>localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,...data})),starter.generate(fixed));
 try{
  await page.goto(origin+'/');await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace&&document.body.classList.contains('lo-ca-ready'));
  const dock=page.locator('#lo76-activation-dock');await dock.waitFor({state:'visible'});const before=await page.evaluate(()=>window.lifeosReadOnlyWorkspace());
  const checkToday=async theme=>{
   for(const tab of [0,1,2,3]){
    await page.locator('#apTab'+tab).click();
    await page.waitForFunction(i=>{const dock=document.getElementById('lo76-activation-dock'),panel=document.getElementById('apPage'+i);return dock?.parentElement?.id==='todayAPlus'&&!panel.hidden&&!!(dock.compareDocumentPosition(panel)&Node.DOCUMENT_POSITION_FOLLOWING)&&getComputedStyle(dock).position==='static'},tab,{timeout:8000});
    for(const size of [{width:320,height:600},{width:393,height:460},{width:393,height:780}]){
     await page.setViewportSize(size);await dock.locator('[data-v76="start"]').evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
     const layout=await page.evaluate(i=>{const dock=document.getElementById('lo76-activation-dock'),a=dock.getBoundingClientRect(),b=document.getElementById('apPage'+i).getBoundingClientRect(),button=dock.querySelector('[data-v76="start"]'),c=button.getBoundingClientRect(),hit=document.elementFromPoint((c.left+c.right)/2,(c.top+c.bottom)/2);return {dockBottom:a.bottom,panelTop:b.top,width:c.width,height:c.height,top:c.top,bottom:c.bottom,hit:hit===button||button.contains(hit)}},tab);
     assert(layout.dockBottom<=layout.panelTop+1&&layout.width>=44&&layout.height>=44&&layout.top>=0&&layout.bottom<=size.height&&layout.hit,'The prompt and Today content remain reachable: '+JSON.stringify({theme,tab,size,layout}));
    }
    if(process.env.SCHEDULED_PROMPT_CAPTURE){fs.mkdirSync('docs/design/today/current',{recursive:true});await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));await page.screenshot({path:'docs/design/today/current/v1-scheduled-prompt-today-'+['overview','timeline','agenda','review'][tab]+'-'+theme+'.png'})}
   }
  };
  await checkToday('dark');
  await page.locator('#lifeosNavigation [data-view="schedule"]').click();await page.waitForSelector('#lifeosPlanOverview[data-ready="true"]');
  await page.locator('.pov-settings summary').click();await page.locator('.pov-settings [data-v136-tab="more"]').click();await page.locator('[data-v136-screen="more"] > details > summary').click();
  await page.locator('#lo12DevDetails > summary').click({timeout:8000});assert(await page.locator('#lo12DevDetails').evaluate(el=>el.open),'Plan tools can be opened while a scheduled prompt is pending');
  const back=page.locator('#lifeosScheduledPromptReturn');
  const checkReturn=async theme=>{await back.waitFor({state:'visible'});const position=await back.evaluate(el=>{const r=el.getBoundingClientRect(),hit=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2),style=getComputedStyle(el),lum=value=>value.match(/[\d.]+/g).slice(0,3).map(Number).map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4}).reduce((n,x,i)=>n+x*[.2126,.7152,.0722][i],0),fg=lum(style.color),bg=lum(style.backgroundColor);return {width:r.width,height:r.height,hit:el===hit||el.contains(hit),contrast:(Math.max(fg,bg)+.05)/(Math.min(fg,bg)+.05)}});assert(position.width>=44&&position.height>=44&&position.hit&&position.contrast>=4.5,'The return control is reachable: '+JSON.stringify({theme,position}));if(process.env.SCHEDULED_PROMPT_CAPTURE){fs.mkdirSync('docs/design/today/current',{recursive:true});await page.screenshot({path:'docs/design/today/current/v1-scheduled-prompt-return-'+theme+'.png'})}await back.click();await page.waitForFunction(()=>document.getElementById('lo76-activation-dock')?.contains(document.activeElement))};
  await checkReturn('dark');
  for(const theme of ['dark','light']){
   if(theme==='light'){await page.locator('#lifeosNavigation [data-view="dashboard"]').click();await page.locator('#todayAPlus .ap-header button').click();await checkToday('light')}
   for(const view of ['tracking','schedule','goals','analytics','life']){
    await page.locator('#lifeosNavigation [data-view="'+view+'"]').click();await page.waitForFunction(view=>document.body.dataset.lifeosView===view&&document.getElementById('lo76-activation-dock')?.parentElement?.id==='lifeosScheduledPromptSlot',view);
    for(const size of [{width:320,height:600},{width:393,height:460},{width:393,height:780}]){
     await page.setViewportSize(size);await dock.locator('[data-v76="start"]').evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
     const info=await dock.evaluate(el=>{const a=el.getBoundingClientRect(),button=el.querySelector('[data-v76="start"]'),b=button.getBoundingClientRect(),hit=document.elementFromPoint((b.left+b.right)/2,(b.top+b.bottom)/2),style=getComputedStyle(button),lum=value=>value.match(/[\d.]+/g).slice(0,3).map(Number).map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4}).reduce((n,x,i)=>n+x*[.2126,.7152,.0722][i],0),fg=lum(style.color),bg=lum(style.backgroundColor);return {position:getComputedStyle(el).position,display:getComputedStyle(el).display,visibility:getComputedStyle(el).visibility,hidden:el.hidden,parentDisplay:getComputedStyle(el.parentElement).display,width:b.width,height:b.height,top:b.top,bottom:b.bottom,hit:hit===button||button.contains(hit),contrast:(Math.max(fg,bg)+.05)/(Math.min(fg,bg)+.05),dockTop:a.top}});
     assert(info.position==='static'&&info.width>=44&&info.height>=44&&info.top>=0&&info.bottom<=size.height&&info.hit&&info.contrast>=4.5,'The scheduled action is in flow and reachable: '+JSON.stringify({theme,view,size,info}));
     assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
     // A static grid item can still have a stacking order; verify that a
     // prompt at the bottom of the document cannot intercept navigation.
     await page.evaluate(()=>window.scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'}));
     await page.waitForFunction(height=>{const nav=document.getElementById('lifeosNavigation'),v=window.visualViewport;return innerHeight===height&&nav&&v&&Math.abs(nav.getBoundingClientRect().bottom-(v.offsetTop+v.height))<2},size.height);
     const navigation=await page.evaluate(()=>[...document.querySelectorAll('#lifeosNavigation [data-view]')].map(button=>{const r=button.getBoundingClientRect(),hit=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2);return {view:button.dataset.view,hit:hit===button||button.contains(hit),x:(r.left+r.right)/2,y:(r.top+r.bottom)/2,innerHeight,visualHeight:window.visualViewport?.height,visualTop:window.visualViewport?.offsetTop,hitTag:hit?.tagName,hitId:hit?.id,hitClass:hit?.className,hitData:hit?.dataset?.v76}}));
     assert.equal(navigation.length,6);assert(navigation.every(button=>button.hit),'A scheduled prompt must not cover bottom navigation: '+JSON.stringify({theme,view,size,navigation}));
    }
   }
   await page.locator('#lifeosNavigation [data-view="schedule"]').click();await page.setViewportSize({width:393,height:780});await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
   if(process.env.SCHEDULED_PROMPT_CAPTURE){fs.mkdirSync('docs/design/today/current',{recursive:true});await page.screenshot({path:'docs/design/today/current/v1-scheduled-prompt-plan-'+theme+'.png'})}
   if(theme==='light'){await page.evaluate(()=>window.scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'}));await checkReturn(theme)}
  }
  assert.deepEqual(await page.evaluate(()=>window.lifeosReadOnlyWorkspace()),before,'Navigation and inspecting tools do not alter records');
  {
   const combo=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true,timezoneId:'UTC'}),tab=await combo.newPage(),problems=[];tab.on('pageerror',e=>problems.push(e.message));await tab.route('**/*',serve);await tab.clock.install({time:fixed});await tab.clock.setFixedTime(fixed);await tab.addInitScript(at=>{const start=at-600000;localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions:[{id:'live',name:'Synthetic live activity',status:'running',startAt:start,createdAt:start,endAt:null,segments:[{start,end:null}]}],events:[],todos:[],schedule:[{id:'pending',name:'Synthetic commitment',status:'planned',startAt:at-60000,endAt:at+3600000,sessionId:null,reminder:false}]}))},+fixed);
   try{
    await tab.goto(origin+'/');await tab.waitForFunction(()=>window.lifeosReadOnlyWorkspace&&document.body.classList.contains('lo-ca-ready'));const original=JSON.stringify(await tab.evaluate(()=>window.lifeosReadOnlyWorkspace()));await tab.locator('#apTab2').click();
    await tab.waitForFunction(()=>{const timer=document.getElementById('lo86-timer'),inline=document.querySelector('#apPage2:not([hidden]) #apAgendaLiveDetails>summary'),nav=document.getElementById('lifeosNavigation'),bottom=nav?Math.min(innerHeight,nav.getBoundingClientRect().top):innerHeight,visible=node=>{if(!node)return false;const r=node.getBoundingClientRect(),s=getComputedStyle(node);return s.display!=='none'&&s.visibility!=='hidden'&&r.width>0&&r.height>0&&r.top>=0&&r.bottom<=bottom};return visible(timer)||visible(inline)});
    await tab.evaluate(()=>window.scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'}));await tab.locator('#lo86-timer').waitFor({state:'visible'});await tab.waitForFunction(()=>parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--lo86-timer-height'))>0);
    // Hiding the timer briefly makes ResizeObserver report zero. Keep the last
    // usable height so a prompt appearing in the next frame cannot sit beneath it.
    const hiddenHeight=await tab.evaluate(async()=>{const timer=document.getElementById('lo86-timer');timer.style.setProperty('display','none','important');await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));const value=parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--lo86-timer-height'));timer.style.removeProperty('display');return value});assert(hiddenHeight>0,'A hidden timer must not replace its usable height with zero: '+hiddenHeight);
    for(const theme of ['dark','light']){
     if(theme==='light')await tab.locator('#todayAPlus .ap-header button').click();
     for(const size of [{width:393,height:460},{width:393,height:780}]){
      await tab.setViewportSize(size);await tab.evaluate(()=>window.scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'}));const back=tab.locator('#todayPendingPromptReturn');await back.waitFor({state:'visible'});await tab.locator('#lo86-timer').waitFor({state:'visible'});
      const layout=await tab.evaluate(()=>{const a=document.getElementById('lo86-timer').getBoundingClientRect();document.documentElement.style.setProperty('--lo86-timer-height','0px');const button=document.getElementById('todayPendingPromptReturn'),b=button.getBoundingClientRect(),hit=document.elementFromPoint((b.left+b.right)/2,(b.top+b.bottom)/2);document.documentElement.style.setProperty('--lo86-timer-height',Math.ceil(a.height)+'px');return {timerBottom:a.bottom,returnTop:b.top,returnBottom:b.bottom,hit:button===hit||button.contains(hit)}});
      assert(layout.returnTop>=layout.timerBottom-1&&layout.returnBottom<=size.height&&layout.hit,'The live timer must not cover the return action: '+JSON.stringify({theme,size,layout}));
      if(size.height===460){await tab.locator('#lo86-toggle').click();const expanded=await tab.evaluate(()=>{const a=document.getElementById('lo86-timer').getBoundingClientRect(),button=document.getElementById('todayPendingPromptReturn'),b=button.getBoundingClientRect(),nav=document.getElementById('lifeosNavigation').getBoundingClientRect(),hit=document.elementFromPoint((b.left+b.right)/2,(b.top+b.bottom)/2);return {timerBottom:a.bottom,returnTop:b.top,returnBottom:b.bottom,navTop:nav.top,hit:button===hit||button.contains(hit)}});assert(expanded.returnTop>=expanded.timerBottom-1&&expanded.returnBottom<=expanded.navTop&&expanded.hit,'Expanded timer controls must leave the return action reachable: '+JSON.stringify({theme,size,expanded}));if(process.env.SCHEDULED_PROMPT_CAPTURE){fs.mkdirSync('docs/design/today/current',{recursive:true});await tab.screenshot({path:'docs/design/today/current/v1-scheduled-prompt-timer-expanded-'+theme+'.png'})}await tab.locator('#lo86-toggle').click()}
      if(process.env.SCHEDULED_PROMPT_CAPTURE&&size.height===460){fs.mkdirSync('docs/design/today/current',{recursive:true});await tab.screenshot({path:'docs/design/today/current/v1-scheduled-prompt-timer-'+theme+'.png'})}
      await back.click();await tab.waitForFunction(()=>document.getElementById('lo76-activation-dock')?.contains(document.activeElement));
     }
    }
    assert.equal(JSON.stringify(await tab.evaluate(()=>window.lifeosReadOnlyWorkspace())),original);assert.deepEqual(problems,[]);
   }finally{await combo.close()}
  }
  const selected=before.schedule.find(p=>p.status==='planned'&&p.startAt===Date.parse('2026-11-29T05:30:00Z'));assert(selected);
  await dock.locator('[data-v76="start"]').click();await page.waitForFunction(id=>window.lifeosReadOnlyWorkspace().schedule.find(p=>p.id===id)?.status==='started',selected.id);
  const after=await page.evaluate(()=>window.lifeosReadOnlyWorkspace()),started=after.schedule.find(p=>p.id===selected.id);assert.equal(after.sessions.length,before.sessions.length+1);assert(after.sessions.some(s=>s.id===started.sessionId),'Start uses the existing tracking engine');
  await page.reload();await page.waitForFunction(id=>window.lifeosReadOnlyWorkspace?.().schedule.find(p=>p.id===id)?.status==='started',selected.id);assert.equal((await page.evaluate(()=>window.lifeosReadOnlyWorkspace())).sessions.length,after.sessions.length,'Reload does not duplicate the started session');assert.deepEqual(errors,[]);
  for(const action of ['snooze','dismiss']){
   const other=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true,timezoneId:'UTC'}),tab=await other.newPage(),problems=[];tab.on('pageerror',e=>problems.push(e.message));await tab.route('**/*',serve);await tab.clock.install({time:fixed});await tab.clock.setFixedTime(fixed);await tab.addInitScript(at=>localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions:[],events:[],todos:[],schedule:[{id:'pending',name:'Synthetic commitment',status:'planned',startAt:at-60000,endAt:at+3600000,sessionId:null,reminder:false}]})),+fixed);
   try{await tab.goto(origin+'/');await tab.waitForFunction(()=>window.lifeosReadOnlyWorkspace&&document.body.classList.contains('lo-ca-ready'));await tab.locator('#lifeosNavigation [data-view="schedule"]').click();await tab.waitForFunction(()=>document.getElementById('lo76-activation-dock')?.parentElement?.id==='lifeosScheduledPromptSlot'&&!document.getElementById('lo76-activation-dock').hidden);await tab.locator('#lo76-activation-dock [data-v76="'+action+'"]').click();await tab.waitForFunction(a=>{const p=window.lifeosReadOnlyWorkspace().schedule[0];return a==='snooze'?!!p.activationSnoozedUntilV76:!!p.activationDismissedAtV76},action);await tab.reload();await tab.waitForFunction(()=>window.lifeosReadOnlyWorkspace?.().schedule?.length===1&&document.getElementById('lo76-activation-dock')?.hidden);const saved=await tab.evaluate(()=>window.lifeosReadOnlyWorkspace());assert.equal(saved.sessions.length,0);assert(action==='snooze'?saved.schedule[0].activationSnoozedUntilV76:saved.schedule[0].activationDismissedAtV76,'The explicit action survives reload');assert.deepEqual(problems,[])}finally{await other.close()}
  }
  console.log('PASS: pending scheduled prompt stays in flow, Plan tools remain usable, and Start now persists');
 }finally{await context.close();await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
