'use strict';
// This test starts only the demo launcher, a fresh SQLite file and synthetic data.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),crypto=require('node:crypto'),fs=require('node:fs'),net=require('node:net'),os=require('node:os'),path=require('node:path'),{spawn}=require('node:child_process');
const root=process.cwd(),secret=()=>crypto.randomBytes(24).toString('base64url');
async function port(){const server=net.createServer();await new Promise((resolve,reject)=>server.once('error',reject).listen(0,'127.0.0.1',resolve));const value=server.address().port;await new Promise(resolve=>server.close(resolve));return value}
async function ready(origin,server){for(let i=0;i<100;i++){if(server.exitCode!==null)throw Error('Synthetic server exited before becoming ready');try{if((await fetch(origin+'/healthz')).ok)return}catch(_){}await new Promise(resolve=>setTimeout(resolve,100))}throw Error('Synthetic server did not become ready')}
(async()=>{
 const blank=spawn('python3',[path.join(root,'scripts/run_synthetic_preview.py')],{cwd:root,env:{PATH:process.env.PATH},stdio:'ignore'});assert.notEqual(await new Promise(resolve=>blank.once('exit',resolve)),0,'Demo credentials are required');
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'lifeos-demo-test-')),sentinel=path.join(dir,'do-not-touch.sqlite3'),contents='synthetic existing database sentinel';fs.writeFileSync(sentinel,contents);
 const username='demo-'+secret().slice(0,8),password=secret(),token=secret(),servicePort=await port(),origin='http://127.0.0.1:'+servicePort;
 const env={PATH:process.env.PATH,PORT:String(servicePort),LIFEOS_DEMO_USERNAME:username,LIFEOS_DEMO_PASSWORD:password,LIFEOS_DEMO_TOKEN:token,
  LIFEOS_DB:sentinel,LIFEOS_DATABASE_URL:'postgresql://invalid.invalid/no-connection',LIFEOS_ACCOUNT_API_ENABLED:'1',LIFEOS_ACCOUNT_DB_PATH:sentinel,GOOGLE_CLIENT_ID:'synthetic-decoy',GOOGLE_CLIENT_SECRET:'synthetic-decoy'};
 const server=spawn('python3',[path.join(root,'scripts/run_synthetic_preview.py')],{cwd:root,env,stdio:'ignore'});let browser;
 try{
  await ready(origin,server);browser=await chromium.launch({headless:true});const context=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'}),page=await context.newPage(),errors=[];
  try{
   await context.addInitScript(()=>{globalThis.__LIFEOS_SYNTHETIC_TEST__=true});
   page.on('pageerror',error=>errors.push(error.message));await context.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());await page.clock.install({time:new Date('2026-11-26T16:00:00+01:00')});await page.clock.setFixedTime(new Date('2026-11-26T16:00:00+01:00'));
   await page.goto(origin+'/login');assert((await page.locator('body').innerText()).includes('Do not enter your personal LifeOS credentials'));assert.equal(await page.locator('a[href^="/account/"]').count(),0,'Disabled personal-account flows are not offered');await page.locator('#username').fill(username);await page.locator('#password').fill(password);await page.getByRole('button',{name:'Sign in securely'}).click();await page.waitForFunction(()=>document.body?.classList.contains('lo-ca-ready')&&window.lifeosReadOnlyWorkspace);
   const bootstrap=await context.request.get(origin+'/synthetic_preview_bootstrap.js');assert.equal(bootstrap.status(),200,'The explicitly routed demo bootstrap must be served');assert.match(bootstrap.headers()['content-type'],/javascript/);assert((await bootstrap.text()).includes('synthetic-only-v1'));
   assert((await page.locator('#lifeos-synthetic-banner').innerText()).includes('Synthetic test data only'));
   const before=await page.evaluate(()=>window.lifeosReadOnlyWorkspace());if(!(before.sessions.length>=5&&before.sessions.every(x=>x.source==='development-seed')))console.error('Synthetic seed diagnostic:',JSON.stringify(await page.evaluate(()=>({sessionCount:window.lifeosReadOnlyWorkspace().sessions.length,keys:Array.from({length:localStorage.length},(_,i)=>localStorage.key(i)),marker:localStorage.getItem('lifeos-synthetic-render-marker'),elapsed:Date.now()-new Date(new Date().setHours(0,0,0,0)).getTime()}))));assert(before.sessions.length>=5&&before.sessions.every(x=>x.source==='development-seed'),'Only the synthetic fixture is initially seeded');assert(before.todos.some(x=>x.id==='cloud-demo-task-1'));
   assert.equal(await page.evaluate(()=>localStorage.getItem('lifeos-synthetic-render-marker')),'synthetic-only-v1');
   assert(await page.locator('input[type="file"]').count()>0);assert(await page.locator('input[type="file"]').evaluateAll(nodes=>nodes.every(x=>x.disabled)),'Import controls are disabled in this demo');
   const headers={'X-LifeOS-Token':token},initial=await (await context.request.get(origin+'/api/state',{headers})).json();assert.equal(initial.data,null,'The demo server starts empty even when inherited database settings point elsewhere');
   const workspace=await page.evaluate(()=>JSON.parse(localStorage.getItem('lifeos-live-v1')));assert.equal(workspace.version,1);assert(Array.isArray(workspace.events));const seeded=await context.request.put(origin+'/api/state',{headers,data:{revision:0,data:workspace}});assert.equal(seeded.status(),200);assert.equal((await seeded.json()).revision,1);
   await page.evaluate(value=>{document.getElementById('syncToken').value=value;document.getElementById('connectSync').click()},token);await page.waitForFunction(()=>document.getElementById('syncStatus')?.textContent.includes('server has saved data'));
   page.on('dialog',dialog=>dialog.accept());await page.evaluate(()=>document.getElementById('pullSync').click());await page.waitForFunction(()=>document.getElementById('syncStatus')?.textContent.includes('Loaded from server'));
   await page.locator('#apTab2').click();const task=page.locator('#apPage2 [data-ap-live-todo="cloud-demo-task-1"]');await task.check();await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace().todos.find(x=>x.id==='cloud-demo-task-1')?.done);
   let remote;for(let i=0;i<100;i++){remote=await (await context.request.get(origin+'/api/state',{headers})).json();if(remote.data?.todos?.find(x=>x.id==='cloud-demo-task-1')?.done)break;await new Promise(resolve=>setTimeout(resolve,100))}
   assert(remote.data?.todos?.find(x=>x.id==='cloud-demo-task-1')?.done,'A synthetic task edit reaches only the disposable server');assert.equal(remote.data.sessions.length,before.sessions.length);
   for(const view of ['tracking','schedule','goals','analytics','life','dashboard']){
    await page.locator('#lifeosNavigation [data-view="'+view+'"]').click();await page.waitForFunction(v=>document.body.dataset.lifeosView===v,view);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    if(view==='tracking'){
     await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));await page.waitForFunction(()=>scrollY===0);
     const banner=await page.locator('#lifeos-synthetic-banner').evaluate(node=>{const r=node.getBoundingClientRect(),strip=getComputedStyle(document.body,'::before');return {top:r.top,bottom:r.bottom,strip:strip.position==='fixed'?parseFloat(strip.height)||0:0}});
     assert(banner.top>=banner.strip-1&&banner.bottom<=780,'The synthetic-only warning is not hidden beneath the Track status strip: '+JSON.stringify(banner));
    }
   }
   await page.reload();await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace?.().todos.find(x=>x.id==='cloud-demo-task-1')?.done);const after=await page.evaluate(()=>window.lifeosReadOnlyWorkspace());assert.equal(after.sessions.length,before.sessions.length,'Reload does not duplicate sample records');const logout=await context.request.get(origin+'/logout');assert((await logout.text()).includes('Test records may reset'),'Logout states the demo storage limit');assert.equal(fs.readFileSync(sentinel,'utf8'),contents,'Inherited database path is never read or overwritten');assert.deepEqual(errors,[]);
  }finally{await context.close()}
  // An existing LifeOS workspace on the same origin is not reseeded or erased.
  const old=await browser.newContext({viewport:{width:393,height:780}}),page2=await old.newPage();try{
   await old.addInitScript(()=>{globalThis.__LIFEOS_SYNTHETIC_TEST__=true});
   await old.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():route.abort());await page2.addInitScript(()=>localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions:[],events:[],schedule:[],todos:[{id:'synthetic-existing',name:'Existing test item',done:false}]})));
   await page2.goto(origin+'/login');await page2.locator('#username').fill(username);await page2.locator('#password').fill(password);await page2.getByRole('button',{name:'Sign in securely'}).click();await page2.waitForFunction(()=>window.lifeosReadOnlyWorkspace&&document.body.classList.contains('lo-ca-ready'));const saved=await page2.evaluate(()=>window.lifeosReadOnlyWorkspace());assert(saved.todos.some(x=>x.id==='synthetic-existing'));assert(!saved.todos.some(x=>x.id==='cloud-demo-task-1'));assert.equal(await page2.evaluate(()=>localStorage.getItem('lifeos-synthetic-render-marker')),null);
  }finally{await old.close()}
  console.log('PASS: synthetic-only server isolation, guarded seeding, file-import block, login, sync, navigation and reload');
 }finally{if(browser)await browser.close();server.kill('SIGTERM');await new Promise(resolve=>server.once('exit',resolve));fs.rmSync(dir,{recursive:true,force:true})}
})().catch(error=>{console.error(error);process.exitCode=1});
