'use strict';
// Disposable synthetic workspace; requests never reach the hosted Preview.
const { chromium } = require('playwright');
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const root=process.cwd(),origin='https://lifeos-today-aplus-preview.onrender.com';
const serve=route=>{const request=route.request(),url=new URL(request.url()),file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));return url.origin===origin&&request.method()==='GET'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:'offline recovery fixture'})};

(async()=>{
 const browser=await chromium.launch({headless:true}),context=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'}),page=await context.newPage(),errors=[];
 try{
  page.on('pageerror',error=>errors.push(error.message));await page.route('**/*',serve);const fixed=new Date('2026-11-26T16:00:00+01:00');await page.clock.install({time:fixed});await page.clock.setFixedTime(fixed);
  await page.addInitScript(()=>{if(localStorage.getItem('secondary-recovery-fixture'))return;const a=Date.parse('2026-11-26T08:00:00+01:00'),b=Date.parse('2026-11-26T09:00:00+01:00');localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions:[{id:'historical',name:'Synthetic earlier activity',status:'finished',createdAt:a,startAt:a,endAt:b,segments:[{start:a,end:b}]}],events:[{id:'historical-event',sessionId:'historical',type:'START',time:a}],schedule:[],todos:[]}));localStorage.setItem('secondary-recovery-fixture','1')});
  await page.goto(origin+'/');await page.waitForFunction(()=>document.body.classList.contains('lo-ca-ready')&&window.lifeosReadOnlyWorkspace&&window.LifeOSDurableV268?.reportFailure);await page.locator('#lifeosNavigation [data-view="tracking"]').click();await page.locator('#caLive [data-ca-quick-start="Work"]').waitFor({state:'visible'});
  const before=await page.evaluate(()=>({workspace:window.lifeosReadOnlyWorkspace(),raw:localStorage.getItem('lifeos-v4-stage21-atomic')}));
  await page.evaluate(()=>{window.__primarySetItem=Storage.prototype.setItem;Storage.prototype.setItem=function(key,value){if(key==='lifeos-v4-stage21-atomic')throw Error('Synthetic primary checkpoint failure');return window.__primarySetItem.call(this,key,value)}});
  try{await page.locator('#caLive [data-ca-quick-start="Work"]').click()}finally{await page.evaluate(()=>{Storage.prototype.setItem=window.__primarySetItem;delete window.__primarySetItem})}
  assert.deepEqual(await page.evaluate(()=>({workspace:window.lifeosReadOnlyWorkspace(),raw:localStorage.getItem('lifeos-v4-stage21-atomic')})),before,'A failed primary checkpoint leaves the historical workspace and checkpoint unchanged');
  await page.evaluate(()=>{window.__secondarySchedule=window.LifeOSDurableV268.scheduleCheckpoint;window.LifeOSDurableV268.scheduleCheckpoint=()=>{throw Error('Synthetic secondary recovery failure')}});
  try{await page.locator('#caLive [data-ca-quick-start="Work"]').click();await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace().sessions.some(x=>x.name==='Work'&&x.status==='running'))}
  finally{await page.evaluate(()=>{window.LifeOSDurableV268.scheduleCheckpoint=window.__secondarySchedule;delete window.__secondarySchedule})}
  const after=await page.evaluate(()=>({workspace:window.lifeosReadOnlyWorkspace(),checkpoint:JSON.parse(localStorage.getItem('lifeos-v4-stage21-atomic')),backup:window.LifeOSDurableV268.inspect()})),work=after.workspace.sessions.find(x=>x.name==='Work');
  assert(work&&after.workspace.sessions.filter(x=>x.name==='Work').length===1);assert.deepEqual(after.workspace.sessions.find(x=>x.id==='historical'),before.workspace.sessions[0]);assert(after.checkpoint.workspace.sessions.some(x=>x.id===work.id));assert(after.checkpoint.journal.some(x=>x.snapshot.sessions.some(s=>s.id===work.id)),'The saved session and pending sync snapshot remain together');assert.equal(after.backup.verified,false);assert(after.backup.error.includes('Synthetic secondary recovery failure'));
  const warning=page.locator('#lifeosSecondaryRecoveryWarning');await warning.waitFor({state:'visible'});assert((await warning.innerText()).includes('secondary recovery copy could not be saved'));assert((await page.locator('#status').innerText()).includes('secondary recovery copy'));assert(await warning.getByRole('button',{name:'Export recovery bundle'}).isEnabled());
  for(const theme of ['dark','light']){
   if(theme==='light')await page.evaluate(()=>document.querySelector('.lifeos-theme-toggle').click());
   for(const view of ['dashboard','tracking','schedule','goals','analytics','life']){
    await page.locator('#lifeosNavigation [data-view="'+view+'"]').click();await page.waitForFunction(value=>document.body.dataset.lifeosView===value,view);await warning.waitFor({state:'visible'});
    for(const size of [{width:320,height:600},{width:393,height:460},{width:393,height:780}]){
     await page.setViewportSize(size);
     if(view==='dashboard'){
      await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
      const layout=await page.evaluate(()=>{const warning=document.getElementById('lifeosSecondaryRecoveryWarning').getBoundingClientRect(),bar=document.querySelector('header.top .ap-compact-brand'),brand=bar.getBoundingClientRect(),title=document.querySelector('#todayAPlus .ap-header').getBoundingClientRect(),buttons=[...bar.querySelectorAll('button')].map(button=>{const r=button.getBoundingClientRect(),hit=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2);return {width:r.width,height:r.height,hit:hit===button||button.contains(hit)}});return {warningBottom:warning.bottom,brandTop:brand.top,brandBottom:brand.bottom,titleTop:title.top,buttons}});
      assert(layout.brandTop>=layout.warningBottom-1&&layout.titleTop>=layout.brandBottom-1&&layout.buttons.length===2&&layout.buttons.every(button=>button.width>=44&&button.height>=44&&button.hit),'The global controls must not cover a recovery notice or the Today heading: '+JSON.stringify({theme,size,layout}));
     }
     for(const button of [warning.getByRole('button',{name:'Export recovery bundle'}),warning.getByRole('button',{name:'Dismiss'})]){
      await button.scrollIntoViewIfNeeded();const g=await button.evaluate(node=>{const r=node.getBoundingClientRect(),nav=document.getElementById('lifeosNavigation').getBoundingClientRect(),hit=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2),style=getComputedStyle(node),lum=value=>value.match(/[\d.]+/g).slice(0,3).map(Number).map(x=>x/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4).reduce((n,x,i)=>n+x*[.2126,.7152,.0722][i],0),fg=lum(style.color),bg=lum(style.backgroundColor==='rgba(0, 0, 0, 0)'?getComputedStyle(node.parentElement).backgroundColor:style.backgroundColor);return {width:r.width,height:r.height,top:r.top,bottom:r.bottom,navTop:nav.top,hit:hit===node||node.contains(hit),contrast:(Math.max(fg,bg)+.05)/(Math.min(fg,bg)+.05)}});
      assert(g.width>=44&&g.height>=44&&g.top>=0&&g.bottom<=g.navTop+1&&g.hit&&g.contrast>=4.5,'Recovery actions stay reachable and readable: '+JSON.stringify({theme,view,size,g}));
     }
    }
   }
  }
  const [download]=await Promise.all([page.waitForEvent('download'),warning.getByRole('button',{name:'Export recovery bundle'}).click()]);const backup=JSON.parse(fs.readFileSync(await download.path(),'utf8'));assert(backup.atomicCheckpoint.workspace.sessions.some(x=>x.id===work.id));assert(backup.atomicCheckpoint.workspace.sessions.some(x=>x.id==='historical'));await page.waitForFunction(()=>document.querySelector('#lifeosSecondaryRecoveryWarning [role="status"]')?.textContent.includes('not verified'));
  await page.locator('#lifeosNavigation [data-view="tracking"]').click();await page.waitForFunction(()=>document.body.dataset.lifeosView==='tracking');assert.deepEqual(await page.evaluate(()=>window.lifeosReadOnlyWorkspace()),after.workspace,'Inspecting the warning, exporting and navigating do not modify records');
  await page.locator('#caLive [data-ca-act="pause"][data-ca-id="'+work.id+'"]').click();await page.waitForFunction(id=>window.lifeosReadOnlyWorkspace().sessions.find(x=>x.id===id)?.status==='paused',work.id);const paused=await page.evaluate(id=>window.lifeosReadOnlyWorkspace().sessions.find(x=>x.id===id),work.id);
  await page.reload();await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace&&document.body.classList.contains('lo-ca-ready'));const recovered=await page.evaluate(()=>window.lifeosReadOnlyWorkspace());assert.deepEqual(recovered.sessions.find(x=>x.id===work.id),paused);assert.deepEqual(recovered.sessions.find(x=>x.id==='historical'),before.workspace.sessions[0]);assert.equal(recovered.sessions.filter(x=>x.name==='Work').length,1);
  const asyncContext=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'}),asyncPage=await asyncContext.newPage();
  try{
   asyncPage.on('pageerror',error=>errors.push(error.message));await asyncPage.route('**/*',serve);await asyncPage.clock.install({time:fixed});await asyncPage.clock.setFixedTime(fixed);
   await asyncPage.addInitScript(()=>{Object.defineProperty(indexedDB,'open',{configurable:true,value:()=>{throw Error('Synthetic asynchronous IndexedDB failure')}});if(!localStorage.getItem('async-recovery-fixture')){localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions:[],events:[],schedule:[],todos:[]}));localStorage.setItem('async-recovery-fixture','1')}});
   await asyncPage.goto(origin+'/');await asyncPage.waitForFunction(()=>document.body.classList.contains('lo-ca-ready')&&window.lifeosReadOnlyWorkspace&&window.LifeOSDurableV268?.reportFailure);await asyncPage.locator('#lifeosNavigation [data-view="tracking"]').click();await asyncPage.locator('#caLive [data-ca-quick-start="Work"]').click();await asyncPage.waitForFunction(()=>window.lifeosReadOnlyWorkspace().sessions.some(x=>x.name==='Work'&&x.status==='running'));
   await asyncPage.waitForFunction(()=>window.LifeOSDurableV268.inspect().error?.includes('Synthetic asynchronous IndexedDB failure'));await asyncPage.locator('#lifeosSecondaryRecoveryWarning').waitFor({state:'visible'});const stored=await asyncPage.evaluate(()=>({workspace:window.lifeosReadOnlyWorkspace(),checkpoint:JSON.parse(localStorage.getItem('lifeos-v4-stage21-atomic'))}));assert.equal(stored.workspace.sessions.filter(x=>x.name==='Work').length,1);assert(stored.checkpoint.journal.some(x=>x.snapshot.sessions.some(s=>s.name==='Work')),'An asynchronous backup failure leaves the primary and pending snapshot intact');
  }finally{await asyncContext.close()}
  assert.deepEqual(errors,[]);
  console.log('PASS: secondary recovery failure cannot roll back a committed timer or lose its pending snapshot; primary failure still rolls back');
 }finally{await context.close();await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
