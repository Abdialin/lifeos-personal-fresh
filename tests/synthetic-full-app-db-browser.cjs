'use strict';
// Actual LifeOS UI + a fresh disposable database. Local mode uses SQLite;
// optional one-time Neon mode is synthetic-only and separately guarded.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),crypto=require('node:crypto'),fs=require('node:fs'),net=require('node:net'),os=require('node:os'),path=require('node:path'),{spawn}=require('node:child_process');
const root=process.cwd(),username='synthetic_'+crypto.randomBytes(6).toString('hex'),password=crypto.randomBytes(24).toString('base64url'),token=crypto.randomBytes(32).toString('base64url');
async function port(){const s=net.createServer();await new Promise((ok,no)=>s.once('error',no).listen(0,'127.0.0.1',ok));const n=s.address().port;await new Promise((ok,no)=>s.close(e=>e?no(e):ok()));return n}
async function ready(server,origin){for(let i=0;i<120;i++){if(server.exitCode!==null)throw Error('Synthetic server exited');try{if((await fetch(origin+'/healthz')).ok)return}catch(_){}await new Promise(r=>setTimeout(r,100))}throw Error('Synthetic server did not start')}
async function startNeon(){
 if(process.env.LIFEOS_SYNTHETIC_VERIFY_ENABLED!=='1'||!process.env.NEON_API_KEY||!process.env.NEON_PROJECT_ID)throw Error('Explicit synthetic Neon binding required');
 const selection=process.env.LIFEOS_FULL_APP_REVISION_NEON||'0';if(!['0','1'].includes(selection))throw Error('Invalid synthetic full-app selection');
 const env={PATH:process.env.PATH,LANG:'C.UTF-8',PYTHONUNBUFFERED:'1',PYTHONDONTWRITEBYTECODE:'1',LIFEOS_FULL_APP_NEON:'1',LIFEOS_FULL_APP_REVISION_NEON:selection,LIFEOS_SYNTHETIC_VERIFY_ENABLED:'1',NEON_API_KEY:process.env.NEON_API_KEY,NEON_PROJECT_ID:process.env.NEON_PROJECT_ID};
 const child=spawn('python3',[path.join(root,'tests/synthetic_neon_full_browser_fixture.py')],{cwd:root,env,stdio:['pipe','pipe','ignore']});
 delete env.NEON_API_KEY;delete process.env.NEON_API_KEY;delete process.env.LIFEOS_DATABASE_URL;delete process.env.LIFEOS_TOKEN;delete process.env.LIFEOS_PASSWORD;delete process.env.LIFEOS_USERNAME;
 let buffer='',queued=[],waiters=[],ended=false;
 child.stdout.on('data',chunk=>{buffer+=chunk.toString('utf8');if(buffer.length>128){child.kill('SIGTERM');return}while(buffer.includes('\n')){const index=buffer.indexOf('\n'),line=buffer.slice(0,index).trim();buffer=buffer.slice(index+1);const waiter=waiters.shift();if(waiter)waiter(line);else queued.push(line)}});
 child.once('exit',()=>{ended=true;for(const waiter of waiters.splice(0))waiter(null)});
 const line=()=>new Promise((resolve,reject)=>{if(queued.length)return resolve(queued.shift());if(ended)return reject(Error('Synthetic fixture exited'));let timer;const receive=value=>{clearTimeout(timer);value===null?reject(Error('Synthetic fixture exited')):resolve(value)};waiters.push(receive);timer=setTimeout(()=>{const index=waiters.indexOf(receive);if(index>=0)waiters.splice(index,1);reject(Error('Synthetic fixture timed out'))},120000)});
 child.stdin.write(JSON.stringify({username,password,token})+'\n');
 try{
  const number=Number(await line());if(!Number.isInteger(number)||number<1||number>65535)throw Error('Invalid synthetic fixture port');const origin='http://127.0.0.1:'+number;
  return {origin,async restart(){child.stdin.write('restart\n');if(await line()!=='RESTARTED')throw Error('Synthetic restart was not confirmed')},async close(){if(!ended)child.stdin.end('stop\n');if(!ended)await new Promise(resolve=>{const timer=setTimeout(()=>{child.kill('SIGTERM');resolve()},5000);child.once('exit',()=>{clearTimeout(timer);resolve()})});if(child.exitCode!==0)throw Error('Synthetic fixture did not shut down cleanly')}};
 }catch(error){child.kill('SIGTERM');throw error}
}
async function start(){
 if(process.env.LIFEOS_FULL_APP_NEON==='1')return startNeon();
 const directory=fs.mkdtempSync(path.join(os.tmpdir(),'lifeos-full-browser-')),number=await port(),origin='http://127.0.0.1:'+number,postgres=process.env.LIFEOS_SYNTHETIC_LOCAL_PG_URL||'';
 if(postgres){const parsed=new URL(postgres);if(process.env.LIFEOS_SYNTHETIC_LOCAL_PG_CONFIRMED!=='1'||!['postgres:','postgresql:'].includes(parsed.protocol)||!['127.0.0.1','localhost'].includes(parsed.hostname)||parsed.pathname!=='/lifeos_browser_synthetic')throw Error('Only the explicitly selected disposable local PostgreSQL database may be used')}
 const env={PATH:process.env.PATH,LANG:'C.UTF-8',PYTHONUNBUFFERED:'1',PYTHONDONTWRITEBYTECODE:'1',PORT:String(number),LIFEOS_DB:path.join(directory,'synthetic.sqlite3'),LIFEOS_DATABASE_URL:postgres,LIFEOS_ACCOUNT_API_ENABLED:'0',LIFEOS_BETA_ACCOUNT_ENABLED:'0',LIFEOS_USERNAME:username,LIFEOS_PASSWORD:password,LIFEOS_TOKEN:token};
 let server;
 async function launch(){server=spawn('python3',[path.join(root,'server.py')],{cwd:root,env,stdio:'ignore'});await ready(server,origin)}
 async function stop(){if(server&&server.exitCode===null&&server.signalCode===null){server.kill('SIGTERM');await new Promise(resolve=>server.once('exit',resolve))}}
 try{await launch()}catch(error){await stop();fs.rmSync(directory,{recursive:true,force:true});throw error}return {origin,async restart(){await stop();await launch()},async close(){await stop();fs.rmSync(directory,{recursive:true,force:true})}};
}
async function login(browser,origin){
 const context=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true,acceptDownloads:true,timezoneId:'Europe/Stockholm'}),page=await context.newPage(),errors=[];
 page.on('pageerror',error=>errors.push(error.message));page.on('dialog',dialog=>dialog.accept());await context.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());
 const fixed=new Date('2026-11-26T00:15:00Z');await page.clock.install({time:fixed});await page.clock.setFixedTime(fixed);
 await page.addInitScript(()=>localStorage.setItem('lifeos-synthetic-fixture-seed-guard','1'));
 await page.goto(origin+'/login');await page.locator('#username').fill(username);await page.locator('#password').fill(password);await page.getByRole('button',{name:'Sign in securely'}).click();await page.waitForFunction(()=>document.body?.classList.contains('lo-ca-ready'));
 return {context,page,errors};
}
async function settings(page){
 await page.locator('#lifeosNavigation [data-view="schedule"]').click();await page.waitForSelector('#lifeosPlanOverview[data-ready="true"]');const menu=page.locator('.pov-settings');if(!(await menu.evaluate(n=>n.open)))await menu.locator('summary').click();await page.locator('[data-pov-settings]').click();await page.waitForFunction(()=>document.body.dataset.lifeosView==='settings');
 const cloud=page.locator('#cloudSyncPanel');if(await cloud.locator('.lo-advanced-toggle').getAttribute('aria-expanded')==='false')await cloud.locator('.lo-advanced-toggle').click();await page.locator('#syncToken').fill(token);
}
async function manual(page,name){
 await page.locator('#lifeosNavigation [data-view="tracking"]').click();await page.locator('[data-ca-tab="history"]').click();await page.locator('#caHistory [data-ca-sheet="past"]').click();const dialog=page.locator('#loCADialog'),times=await page.evaluate(()=>{const f=d=>new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16);return [f(new Date(Date.now()-7200000)),f(new Date(Date.now()-3600000))]});
 await dialog.locator('#caPastName').fill(name);await dialog.locator('#caPastStart').fill(times[0]);await dialog.locator('#caPastEnd').fill(times[1]);await dialog.locator('[data-ca-save-past]').click();await dialog.getByText('Activity saved',{exact:true}).waitFor();
 const record=await page.evaluate(name=>window.lifeosReadOnlyWorkspace().sessions.find(x=>x.name===name),name);await dialog.locator('[data-ca-close]').last().click();return record.id;
}
async function record(page,id){
 await page.locator('#lifeosNavigation [data-view="tracking"]').click();await page.locator('[data-ca-tab="history"]').click();await page.locator('#caHistory [data-ca-period="all"]').click();
 const days=await page.evaluate(value=>{
  const matches=window.lifeosReadOnlyWorkspace().sessions.filter(s=>s.id===value);
  if(matches.length!==1||!Number.isFinite(matches[0].startAt)||!Number.isFinite(matches[0].endAt))throw Error('Synthetic activity identity or timing is invalid');
  const key=t=>{const d=new Date(t);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')};
  return {start:key(matches[0].startAt),end:key(matches[0].endAt-1)};
 },id);
 const portions=page.locator('#caHistory [data-ca-sheet="record"][data-ca-id="'+id+'"]');
 await portions.first().waitFor({state:'attached'});
 const keys=await portions.evaluateAll(nodes=>nodes.map(node=>node.dataset.caDayKey));
 assert.notEqual(days.start,days.end,'The fixed fixture must cross local midnight');
 assert.deepEqual([...new Set(keys)].sort(),[days.start,days.end].sort(),'The one activity appears in both of its actual day groups');
 const entry=page.locator('#caHistory [data-ca-sheet="record"][data-ca-id="'+id+'"][data-ca-day-key="'+days.end+'"]');
 await entry.waitFor({state:'attached'});
 await entry.evaluate(node=>{for(let p=node.parentElement;p;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true});await entry.click();
}
async function synced(page,previous){await page.waitForFunction(previous=>{try{const x=JSON.parse(localStorage.getItem('lifeos-v4-stage21-atomic'));return x.meta.revision>previous&&!x.meta.dirty&&x.journal.length===0}catch(_){return false}},previous,{timeout:30000});return page.evaluate(()=>JSON.parse(localStorage.getItem('lifeos-v4-stage21-atomic')).meta.revision)}
async function remote(context,origin){const r=await context.request.get(origin+'/api/state',{headers:{'X-LifeOS-Token':token}});assert.equal(r.status(),200);return r.json()}
async function adopt(page){
 const downloads=[];page.on('download',download=>downloads.push(download));await settings(page);await page.locator('#connectSync').click();
 await page.waitForFunction(()=>/queue has no trusted base revision|server has saved data/.test(document.querySelector('#syncStatus')?.textContent||''),null,{timeout:20000});
 if((await page.locator('#syncStatus').innerText()).includes('queue has no trusted base revision')){
  await page.locator('#lo234-review').click();await page.waitForFunction(()=>!document.querySelector('#lo234-adopt-button')?.disabled);assert.equal(downloads.length,2);
  await page.locator('#lo234-adopt-button').click();await page.locator('#lo239-backups').check();await page.locator('#lo239-phrase').fill('RESTORE SERVER');await page.locator('#lo239-approve').click();await page.waitForFunction(()=>document.querySelector('#syncStatus')?.textContent.includes('Server history restored locally'));await page.locator('#connectSync').click();await page.waitForFunction(()=>document.querySelector('#syncStatus')?.textContent.includes('server has saved data'));
 }
 await page.locator('#pullSync').click();await page.waitForFunction(()=>document.querySelector('#syncStatus')?.textContent.includes('Loaded from server'));
}
(async()=>{
 let fixture,browser;const contexts=[];let stage='startup';
 try{
  fixture=await start();browser=await chromium.launch({headless:true});const a=await login(browser,fixture.origin),b=await login(browser,fixture.origin);contexts.push(a.context,b.context);
  const storageResponse=await a.context.request.get(fixture.origin+'/api/storage/status',{headers:{'X-LifeOS-Token':token}});
  assert.equal(storageResponse.status(),200);const storage=await storageResponse.json();
  assert.equal(storage.backend,process.env.LIFEOS_SYNTHETIC_LOCAL_PG_URL?'postgresql':'sqlite');assert.equal(storage.read_only,true);
  stage='create';const id=await manual(a.page,'Synthetic full-app activity');await settings(a.page);await a.page.locator('#connectSync').click();let revision=await synced(a.page,0);
  let saved=await remote(a.context,fixture.origin);assert(saved.data.sessions.some(x=>x.id===id&&x.name==='Synthetic full-app activity'));
  stage='second-device';await adopt(b.page);assert((await b.page.evaluate(()=>window.lifeosReadOnlyWorkspace())).sessions.some(x=>x.id===id));await b.page.reload();await b.page.waitForFunction(()=>window.lifeosReadOnlyWorkspace);assert((await b.page.evaluate(()=>window.lifeosReadOnlyWorkspace())).sessions.some(x=>x.id===id));
  let offline=true;await b.context.route(fixture.origin+'/api/state',route=>offline?route.abort('failed'):route.continue());const offlineId=await manual(b.page,'Synthetic offline activity');
  stage='edit';await record(a.page,id);await a.page.locator('#loCADialog [data-ca-edit-record="'+id+'"]').click();await a.page.locator('#caEditName').fill('Synthetic revised activity');await a.page.locator('#loCADialog [data-ca-save-edit]').click();await a.page.waitForFunction(id=>window.lifeosReadOnlyWorkspace().sessions.some(x=>x.id===id&&x.name==='Synthetic revised activity'),id);revision=await synced(a.page,revision);saved=await remote(a.context,fixture.origin);assert(saved.data.sessions.some(x=>x.id===id&&x.name==='Synthetic revised activity'));
  stage='delete';await record(a.page,id);await a.page.locator('#loCADialog [data-ca-delete-record="'+id+'"]').click();await a.page.locator('#loCADialog [data-ca-confirm-delete="'+id+'"]').click();const confirm=a.page.getByRole('dialog',{name:'Delete recorded activity?'});await confirm.waitFor({state:'visible'});await confirm.getByRole('button',{name:'Delete activity'}).click();await a.page.waitForFunction(id=>!window.lifeosReadOnlyWorkspace().sessions.some(x=>x.id===id),id);revision=await synced(a.page,revision);
  saved=await remote(a.context,fixture.origin);assert(!saved.data.sessions.some(x=>x.id===id||x.id===offlineId));
  stage='routine-save';await a.page.locator('#lifeosNavigation [data-view="life"]').click();await a.page.locator('#mlv1-hub [data-ml-open="overview"]').click();await a.page.locator('#mlv1-overview [data-ml-quick="routines"]').click();const form=a.page.locator('#personalLogForm');await form.waitFor({state:'visible'});await form.locator('#personalLogNotes').fill('Synthetic synced routine');await form.locator('button[type="submit"]').click();await a.page.waitForFunction(()=>window.lifeosReadOnlyWorkspace().personalLogs.some(x=>x.notes==='Synthetic synced routine'));revision=await synced(a.page,revision);saved=await remote(a.context,fixture.origin);assert.equal(saved.data.personalLogs.filter(x=>x.notes==='Synthetic synced routine').length,1,'Routine sync writes exactly one record');
  stage='restart';await fixture.restart();const afterRestart=await remote(a.context,fixture.origin);assert.equal(afterRestart.revision,saved.revision);assert.deepEqual(afterRestart.data,saved.data);await a.page.reload();await a.page.waitForFunction(()=>window.lifeosReadOnlyWorkspace?.().personalLogs?.some(x=>x.notes==='Synthetic synced routine'));assert.equal((await a.page.evaluate(()=>window.lifeosReadOnlyWorkspace())).personalLogs.filter(x=>x.notes==='Synthetic synced routine').length,1,'Routine persists locally after app restart and reload');
  stage='fresh-device';const c=await login(browser,fixture.origin);contexts.push(c.context);await adopt(c.page);assert.equal((await c.page.evaluate(()=>window.lifeosReadOnlyWorkspace())).personalLogs.filter(x=>x.notes==='Synthetic synced routine').length,1,'A fresh device can recover the same routine from the synthetic server');assert.deepEqual(c.errors,[]);
  stage='conflict';offline=false;await settings(b.page);await b.page.locator('#connectSync').click();await b.page.waitForFunction(()=>document.querySelector('#syncStatus')?.textContent.includes('SYNC CONFLICT'),null,{timeout:20000});
  assert((await b.page.evaluate(()=>window.lifeosReadOnlyWorkspace())).sessions.some(x=>x.id===offlineId));const final=await remote(a.context,fixture.origin);assert.deepEqual(final,afterRestart);
  stage='navigation';const beforeNavigation=await a.page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace()));
  for(const theme of ['dark','light']){
   if(theme==='light'){await a.page.locator('#lifeosNavigation [data-view="dashboard"]').click();await a.page.locator('#todayAPlus .ap-header button').first().click()}
   assert.equal(await a.page.locator('html').getAttribute('data-lifeos-theme'),theme);
   for(const size of [{width:320,height:480},{width:393,height:780}]){await a.page.setViewportSize(size);for(const view of ['dashboard','tracking','schedule','goals','analytics','life']){await a.page.locator('#lifeosNavigation [data-view="'+view+'"]').click();await a.page.waitForFunction(view=>document.body.dataset.lifeosView===view,view);assert(await a.page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'Synthetic mobile section must not overflow horizontally')}}
  }
  assert.equal(await a.page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),beforeNavigation,'Navigation must not change records');
  assert.deepEqual(a.errors,[]);assert.deepEqual(b.errors,[]);console.log('PASS: actual LifeOS browser creates, edits, deletes, reloads and detects conflicts against an isolated synthetic database');
 }catch(error){const frames=String(error?.stack||'').split('\n').map(line=>line.match(/synthetic-full-app-db-browser\.cjs:\d+:\d+/)?.[0]).filter(Boolean);console.error('Synthetic full-app browser verification failed at '+stage+' ('+error.name+').',frames.slice(0,3).join(', '));process.exitCode=1}
 finally{for(const context of contexts)await context.close();if(browser)await browser.close();if(fixture)await fixture.close()}
})().catch(error=>{console.error('Synthetic full-app fixture failed ('+error.name+').');process.exitCode=1});
