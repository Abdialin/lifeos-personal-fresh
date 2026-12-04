'use strict';
// Authenticated disposable synthetic service or explicit loopback only.
// Browser API writes are blocked; the synthetic server state is compared read-only.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const hosted='https://lifeos-synthetic-testing-preview.onrender.com',origin=process.env.LIFEOS_SYNTHETIC_TEST_ORIGIN||hosted,url=new URL(origin);
if(origin!==hosted&&!(url.protocol==='http:'&&url.hostname==='127.0.0.1'&&url.port&&url.pathname==='/'&&!url.search&&!url.hash))throw Error('Synthetic service or explicit loopback only');
if(!process.env.LIFEOS_SYNTHETIC_CREDENTIALS_FILE||!process.env.LIFEOS_SYNTHETIC_EVIDENCE_DIR)throw Error('Synthetic credentials and a new evidence directory are required');
const credentials=JSON.parse(fs.readFileSync(process.env.LIFEOS_SYNTHETIC_CREDENTIALS_FILE,'utf8')),output=process.env.LIFEOS_SYNTHETIC_EVIDENCE_DIR;
fs.mkdirSync(output,{recursive:true});
const digest=x=>crypto.createHash('sha256').update(x).digest('hex');
(async()=>{const browser=await chromium.launch({headless:true,proxy:origin===hosted&&process.env.HTTPS_PROXY?{server:process.env.HTTPS_PROXY}:undefined});try{
for(const mode of ['seed','agenda'])for(const theme of ['dark','light']){
 const viewport=theme==='dark'?{width:393,height:780}:{width:320,height:480},context=await browser.newContext({viewport,isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm',ignoreHTTPSErrors:origin===hosted}),page=await context.newPage(),errors=[];
 try{
  page.setDefaultTimeout(20000);page.on('pageerror',e=>errors.push(e.message));
  await context.route('**/*',route=>{const req=route.request(),u=new URL(req.url());if(u.origin!==origin||(u.pathname.startsWith('/api/')&&req.method()!=='GET'))return route.abort();if(u.pathname==='/api/state')return route.fulfill({status:200,json:{revision:0,data:null}});return route.continue()});
  const fixed=new Date('2026-11-26T16:00:00+01:00');await page.clock.install({time:fixed});await page.clock.setFixedTime(fixed);
  await page.addInitScript(mode=>{
   if(mode==='seed'){localStorage.setItem('lifeos-seed-test-fixture','1');return}
   if(localStorage.getItem('hosted-agenda-check-fixture'))return;
   const t=x=>Date.parse('2026-11-26T'+x+'+01:00'),start=t('08:00:00'),end=t('09:00:00');
   const sessions=[{id:'history',name:'Synthetic history',status:'finished',createdAt:start,startAt:start,endAt:end,segments:[{start,end}],precision:'measured'}];
   const schedule=[{id:'routine',name:'Synthetic reading routine',startAt:t('09:00:00'),endAt:t('10:00:00'),status:'planned',sessionId:null,idealProposalId:'approved-routine'},
     {id:'ongoing',name:'Synthetic appointment',startAt:t('15:30:00'),endAt:t('16:30:00'),status:'planned',sessionId:null}];
   const todos=[{id:'todo',name:'Synthetic assignment',due:'2026-11-26',done:false}];
   localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions,events:[],schedule,todos}));
   localStorage.setItem('hosted-agenda-check-fixture','1');
  },mode);
  assert.equal((await context.request.get(origin+'/healthz')).status(),200);await page.goto(origin+'/login',{waitUntil:'domcontentloaded',timeout:90000});
  assert.match(await page.locator('body').innerText(),/Do not enter your personal LifeOS credentials/i);
  await page.locator('#username').fill(credentials.username);await page.locator('#password').fill(credentials.password);await page.getByRole('button',{name:'Sign in securely'}).click();
  await page.waitForFunction(()=>document.body?.classList.contains('lo-ca-ready')&&window.lifeosReadOnlyWorkspace&&window.lifeosTodayPreviewCanSeed,null,{timeout:60000});
  assert.match(await page.locator('#lifeos-synthetic-banner').innerText(),/Synthetic test data only/);
  const asset=await context.request.get(origin+'/index.html');assert.equal(asset.status(),200);assert.equal(digest(await asset.body()),digest(fs.readFileSync('index.html')),'Hosted index matches candidate');
  const server=async()=>{const r=await context.request.get(origin+'/api/state',{headers:{'X-LifeOS-Token':credentials.token}});assert.equal(r.status(),200);return r.json()},serverBefore=await server();
  if(theme==='light')await page.locator('#todayAPlus .ap-header button').click();
  if(mode==='seed'){
   assert(await page.evaluate(()=>window.lifeosTodayPreviewCanSeed()),'Demo seed fixture starts empty');
   const before=await page.evaluate(()=>window.lifeosReadOnlyWorkspace()),copies=await page.evaluate(()=>['lifeos-v4-stage21-atomic','lifeos-live-v1','lifeos-v4-stage11-outbox','lifeos-v4-sync-meta'].map(k=>localStorage.getItem(k)));
   await page.evaluate(()=>{window.__seedSetItem=Storage.prototype.setItem;Storage.prototype.setItem=function(key,value){if(key==='lifeos-v4-stage21-atomic')throw Error('synthetic rejected checkpoint');return window.__seedSetItem.call(this,key,value)}});
   try{page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Load synthetic test records'}).click();assert.match(await page.locator('#todayAPlus .ap-note [role="status"]').innerText(),/not added/i)}finally{await page.evaluate(()=>{Storage.prototype.setItem=window.__seedSetItem;delete window.__seedSetItem})}
   assert.deepEqual(await page.evaluate(()=>window.lifeosReadOnlyWorkspace()),before,'Rejected seed preserves memory');
   assert.deepEqual(await page.evaluate(()=>['lifeos-v4-stage21-atomic','lifeos-live-v1','lifeos-v4-stage11-outbox','lifeos-v4-sync-meta'].map(k=>localStorage.getItem(k))),copies,'Rejected seed preserves recovery copies');
   fs.writeFileSync(path.join(output,'seed-rejected-'+theme+'.png'),await page.screenshot(),{flag:'wx'});
   page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Load synthetic test records'}).click();
   await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace().todos.length===2);
   const saved=await page.evaluate(()=>window.lifeosReadOnlyWorkspace());assert.equal(saved.sessions.length,5);assert.equal(saved.schedule.length,2);
   await page.reload({waitUntil:'domcontentloaded',timeout:90000});await page.waitForFunction(()=>document.body?.classList.contains('lo-ca-ready')&&window.lifeosReadOnlyWorkspace,null,{timeout:60000});
   assert.deepEqual(await page.evaluate(()=>window.lifeosReadOnlyWorkspace()),saved,'Successful sample seed survives reload');
  }else{
   const before=await page.evaluate(()=>window.lifeosReadOnlyWorkspace());
   await page.locator('#apTab2').click();
   const routine=page.locator('#apPage2 [data-ap-live-routine="routine"]');await routine.waitFor({state:'attached'});
   const card=page.locator('#apPage2 .ap-v1-agenda-routines');assert.match(await card.innerText(),/Synthetic reading routine/);
   const ongoing=page.locator('#apPage2 [data-ap-detail="plan"][data-ap-key="ongoing"]').first();assert.match(await ongoing.innerText(),/unverified/i);
   await ongoing.click();assert.match(await page.locator('#caDialogBody').innerText(),/Synthetic appointment/);await page.locator('#loCADialog [data-ca-close]').last().click();
   await routine.scrollIntoViewIfNeeded();await routine.check();await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace().schedule.find(x=>x.id==='routine')?.status==='completed');
   const saved=await page.evaluate(()=>window.lifeosReadOnlyWorkspace());assert.deepEqual(saved.sessions,before.sessions);assert.deepEqual(saved.todos,before.todos);
   await routine.scrollIntoViewIfNeeded();fs.writeFileSync(path.join(output,'agenda-routine-'+theme+'.png'),await page.screenshot(),{flag:'wx'});
   await page.reload({waitUntil:'domcontentloaded',timeout:90000});await page.waitForFunction(()=>document.body?.classList.contains('lo-ca-ready')&&window.lifeosReadOnlyWorkspace,null,{timeout:60000});
   assert.equal((await page.evaluate(()=>window.lifeosReadOnlyWorkspace())).schedule.find(x=>x.id==='routine').status,'completed','Routine confirmation survives reload');
  }
  assert.deepEqual(await server(),serverBefore,'Synthetic server state stays unchanged');assert.deepEqual(errors,[]);console.log('PASS: synthetic '+mode+' ('+theme+')');
 }finally{await context.close()}
}
}finally{await browser.close()}})().catch(e=>{let message=String(e.stack||e);for(const secret of Object.values(credentials))if(typeof secret==='string'&&secret)message=message.split(secret).join('[redacted]');console.error(message);process.exitCode=1});
