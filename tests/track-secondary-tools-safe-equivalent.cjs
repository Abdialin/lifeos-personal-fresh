'use strict';
// Current Settings equivalents of the legacy Track tools, with offline synthetic data.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd(),origin='https://lifeos-today-aplus-preview.onrender.com';
const serve=route=>{const req=route.request(),u=new URL(req.url()),file=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));return u.origin===origin&&req.method()==='GET'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:'offline synthetic fixture'})};
const now=new Date('2026-11-26T16:00:00+01:00'),at=t=>Date.parse('2026-11-26T'+t+':00+01:00');
const finished=(id,name,start,end)=>({id,name,status:'finished',startAt:at(start),endAt:at(end),segments:[{start:at(start),end:at(end)}]});
(async()=>{const browser=await chromium.launch({headless:true});try{
 for(const theme of ['dark','light'])for(const size of [{width:393,height:780},{width:320,height:480}]){
  const completeRestore=theme==='light'&&size.width===320;
  const sessions=[finished('kept','Existing synthetic activity','12:00','13:00')];
  if(!completeRestore)sessions.push({id:'running',name:'Synthetic timer',status:'running',startAt:at('15:00'),endAt:null,segments:[{start:at('15:00'),end:null}]});
  const fixture={version:1,sessions,events:[],schedule:[],todos:[{id:'keep-task',name:'Synthetic task',done:false}]};
  const legacy={version:1,sessions:[finished('legacy','Earlier synthetic activity','10:00','11:00')],events:[],schedule:[],todos:[]};
  const context=await browser.newContext({viewport:size,isMobile:true,hasTouch:true,acceptDownloads:true,timezoneId:'Europe/Stockholm'}),page=await context.newPage(),errors=[];
  try{
   page.setDefaultTimeout(10000);page.on('pageerror',e=>errors.push(e.message));page.on('dialog',dialog=>dialog.accept());await page.route('**/*',serve);await page.clock.install({time:now});await page.clock.setFixedTime(now);
   await page.addInitScript(data=>{if(!localStorage.getItem('track-tools-safe-fixture')){localStorage.setItem('track-tools-safe-fixture','1');localStorage.setItem('lifeos-live-v1',JSON.stringify(data))}},fixture);
   await page.goto(origin+'/');await page.waitForFunction(()=>document.body?.classList.contains('lo-ca-ready')&&window.lifeosReadOnlyWorkspace&&document.getElementById('lo14SettingsHub'));
   if(theme==='light')await page.evaluate(()=>document.querySelector('.lifeos-theme-toggle').click());
   const before=await page.evaluate(()=>window.lifeosReadOnlyWorkspace());
   await page.locator('#lifeosNavigation [data-view="life"]').click();await page.locator('#mlv1-hub [data-ml-open="settings"]').click();await page.locator('#mlv1-settings [data-ml-settings-target="advanced"]').click();await page.waitForFunction(()=>document.body.dataset.lifeosView==='settings');
   for(const id of ['connectedDatabasePanel','cloudSyncPanel']){
    const panel=page.locator('#'+id),toggle=panel.locator('.lo-advanced-toggle');assert(await panel.isVisible(),id+' should be in Settings');assert(await toggle.isVisible(),id+' disclosure should be visible');
    const initial=await toggle.getAttribute('aria-expanded');assert.equal(initial,'false',id+' starts collapsed');await toggle.scrollIntoViewIfNeeded();
    const rect=await toggle.evaluate(n=>{const r=n.getBoundingClientRect(),nav=document.getElementById('lifeosNavigation').getBoundingClientRect(),hit=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2);return{width:r.width,height:r.height,top:r.top,bottom:r.bottom,nav:nav.top,hit:hit===n||n.contains(hit)}});
    assert(rect.width>=44&&rect.height>=44&&rect.top>=0&&rect.bottom<=rect.nav+1&&rect.hit,'Disclosure must be reachable: '+JSON.stringify({id,theme,size,rect}));
    await toggle.click();assert.equal(await toggle.getAttribute('aria-expanded'),'true');await toggle.click();assert.equal(await toggle.getAttribute('aria-expanded'),'false');
   }
   await page.locator('#cloudSyncPanel .lo-advanced-toggle').click();const recovery=page.locator('#recoveryTools');if(!(await recovery.evaluate(n=>n.open)))await recovery.locator('summary').first().click();
   const file=page.locator('#lifeosV150File');await file.waitFor({state:'visible'});
   await page.evaluate(()=>{sessionStorage.setItem('lifeos-private-sync-token-tab-v1','synthetic-secret-not-real');document.querySelector('#syncToken').value='synthetic-secret-not-real'});
   const summary=page.locator('#lifeosV150LegacyExport > summary');await summary.scrollIntoViewIfNeeded();const geometry=await summary.evaluate(n=>{const r=n.getBoundingClientRect(),nav=document.getElementById('lifeosNavigation').getBoundingClientRect(),hit=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2);return{width:r.width,height:r.height,top:r.top,bottom:r.bottom,nav:nav.top,hit:hit===n||n.contains(hit)}});
   assert(geometry.width>=44&&geometry.height>=44&&geometry.top>=0&&geometry.bottom<=geometry.nav+1&&geometry.hit,'Legacy export disclosure must be reachable: '+JSON.stringify({theme,size,geometry}));
   await summary.click();
   if(process.env.TRACK_TOOLS_CAPTURE_DIR&&size.width===393){fs.mkdirSync(process.env.TRACK_TOOLS_CAPTURE_DIR,{recursive:true});await page.locator('#lifeosV150LegacyExportButton').scrollIntoViewIfNeeded();await page.screenshot({path:path.join(process.env.TRACK_TOOLS_CAPTURE_DIR,'legacy-export-'+theme+'.png')});}
   for(const id of ['lifeosV150Backup','lifeosV150LegacyExportButton']){
    const contrast=await page.locator('#'+id).evaluate(node=>{const parse=x=>{const n=x.match(/[\d.]+/g).map(Number);return [n[0],n[1],n[2],n.length>3?n[3]:1]},over=(f,b)=>{const a=f[3]+b[3]*(1-f[3]);return a?[0,1,2].map(i=>(f[i]*f[3]+b[i]*b[3]*(1-f[3]))/a).concat(a):[0,0,0,0]};let bg=[0,0,0,0];for(let el=node;el&&bg[3]<.999;el=el.parentElement)bg=over(bg,parse(getComputedStyle(el).backgroundColor));bg=over(bg,[255,255,255,1]);const lum=c=>c.slice(0,3).map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4}).reduce((n,x,i)=>n+x*[.2126,.7152,.0722][i],0),a=lum(parse(getComputedStyle(node).color)),b=lum(bg);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05)});
    assert(contrast>=4.5,'Recovery export text needs readable contrast: '+JSON.stringify({id,theme,size,contrast}));
   }
   const rawDownload=page.waitForEvent('download');await page.locator('#lifeosV150LegacyExportButton').click();
   const raw=JSON.parse(fs.readFileSync(await (await rawDownload).path(),'utf8'));assert.equal(raw.version,1,'Legacy export remains workspace JSON');assert.deepEqual(raw.sessions,before.sessions);assert.deepEqual(raw.todos,before.todos);assert(!JSON.stringify(raw).includes('synthetic-secret-not-real'),'Raw export excludes the sync token');
   assert.match(await page.locator('#lifeosV150LegacyExportStatus').innerText(),/download requested/i);
   await page.evaluate(()=>{window.__backupHandler=document.getElementById('backup').onclick;document.getElementById('backup').onclick=null});await page.locator('#lifeosV150LegacyExportButton').click();assert.match(await page.locator('#lifeosV150LegacyExportStatus').innerText(),/unavailable/i);await page.evaluate(()=>{document.getElementById('backup').onclick=window.__backupHandler;delete window.__backupHandler});
   await page.evaluate(()=>{window.LifeOSNative={}});await page.locator('#lifeosV150LegacyExportButton').click();assert.match(await page.locator('#lifeosV150LegacyExportStatus').innerText(),/browser.*Android/i);await page.evaluate(()=>{delete window.LifeOSNative});
   const download=page.waitForEvent('download');await page.locator('#lifeosV150Backup').click();const saved=JSON.parse(fs.readFileSync(await (await download).path(),'utf8'));
   assert.equal(saved.format,'lifeos-recovery-v1');assert(saved.workspace.sessions.some(s=>s.id==='kept'),'Backup contains the existing record');assert(!JSON.stringify(saved).includes('synthetic-secret-not-real'),'Recovery bundle excludes the sync token');
   const checkpoint=await page.evaluate(()=>localStorage.getItem('lifeos-v4-stage21-atomic'));
   await file.setInputFiles({name:'legacy-synthetic.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(legacy))});
   await page.waitForFunction(()=>/After safe merge|Cannot prepare restoration/.test(document.getElementById('lifeosV150Preview')?.textContent||''));assert.match(await page.locator('#lifeosV150Preview').innerText(),/After safe merge/,'Legacy workspace JSON should be reviewable');
   assert.equal(await page.evaluate(()=>localStorage.getItem('lifeos-v4-stage21-atomic')),checkpoint,'Review alone does not write');assert.deepEqual(await page.evaluate(()=>window.lifeosReadOnlyWorkspace()),before,'Review retains current records and running timers');
   if(completeRestore){await page.locator('#lifeosV150ConfirmBackup').check();await page.locator('#lifeosV150Commit').click();await page.waitForFunction(()=>document.getElementById('lifeosV150Preview')?.textContent.includes('RESTORED AND VERIFIED LOCALLY'));}
   await page.reload();await page.waitForFunction(()=>document.body?.classList.contains('lo-ca-ready')&&window.lifeosReadOnlyWorkspace);const after=await page.evaluate(()=>window.lifeosReadOnlyWorkspace());
   assert.deepEqual(after.sessions.find(s=>s.id==='kept'),before.sessions.find(s=>s.id==='kept'));assert.deepEqual(after.todos,before.todos);
   if(completeRestore)assert.deepEqual(after.sessions.find(s=>s.id==='legacy'),legacy.sessions[0],'Confirmed merge adds the legacy activity');
   else{assert.deepEqual(after.sessions.find(s=>s.id==='running'),before.sessions.find(s=>s.id==='running'));assert(!after.sessions.some(s=>s.id==='legacy'),'Unconfirmed review imports nothing')}
   await page.evaluate(()=>{const b=document.getElementById('backup');window.__staleExportCalls=0;b.onclick=()=>window.__staleExportCalls++;window.dispatchEvent(new StorageEvent('storage',{key:'lifeos-v4-stage21-atomic',newValue:'different-synthetic-checkpoint',storageArea:localStorage}));document.getElementById('lifeosV150LegacyExportButton').click()});
   assert.equal(await page.evaluate(()=>window.__staleExportCalls),0,'A stale tab cannot export an apparently current raw workspace');assert.match(await page.locator('#lifeosV150LegacyExportStatus').textContent(),/older records.*full recovery backup/i);
   assert.deepEqual(errors,[]);console.log('PASS: Settings tools and '+(completeRestore?'confirmed legacy merge':'unconfirmed legacy review')+' ('+theme+', '+size.width+'x'+size.height+')');
  }finally{await context.close()}
 }
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
