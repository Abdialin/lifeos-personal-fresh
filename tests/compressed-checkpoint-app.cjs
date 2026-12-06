'use strict';
// Experimental format-3 integration against intercepted synthetic application assets only.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),pako=require('pako');
const codec=require('../personal_compressed_checkpoint_v1.js'),root=process.cwd(),origin='https://lifeos-format3.local',key='lifeos-v4-stage21-atomic';
const workspace={version:1,sessions:[],events:[],schedule:[],todos:[],goals:[],workouts:[],meals:[],habitDefinitions:[],habitChecks:[]},meta={revision:null,dirty:false};
const one={format:1,workspace,journal:[],meta,committedAt:1},two={format:2,workspace,journalCompact:[],meta,committedAt:1},three=codec.pack(two,pako);
async function run(browser,format,mode){
 const context=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true,acceptDownloads:true}),errors=[];
 const base=format===1?one:format===2?two:three,initial=mode==='corrupt'?{...base,payload:base.payload.slice(0,-8)+'AAAAAAAA'}:mode==='unknown-envelope'?{...base,unknownFuture:'keep'}:base,raw=JSON.stringify(initial);
 await context.addInitScript(({key,raw})=>{if(!localStorage.getItem('format3-fixture')){localStorage.setItem(key,raw);localStorage.setItem('format3-fixture','1')}},{key,raw});
 await context.route('**/*',route=>{const req=route.request(),u=new URL(req.url()),f=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));if(mode==='missing-codec'&&u.pathname.endsWith('/pako-2.1.0.min.js'))return route.fulfill({status:404});return u.origin===origin&&req.method()==='GET'&&f.startsWith(root+path.sep)&&fs.existsSync(f)&&fs.statSync(f).isFile()?route.fulfill({path:f}):route.fulfill({status:404,body:'offline synthetic fixture'})});
 const open=async()=>{const p=await context.newPage();p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.dismiss());await p.goto(origin+'/');await p.waitForFunction(()=>window.lifeosReadOnlyWorkspace&&document.body?.classList.contains('lo-ca-ready'));return p};
 try{
  const first=await open();
  if(mode==='corrupt'||mode==='missing-codec'||mode==='unknown-envelope'){
   await first.waitForFunction(()=>window.lifeosRecoveryBlocked===true);
   assert.equal(await first.evaluate(k=>localStorage.getItem(k),key),raw,'Unreadable compressed bytes remain intact');
   assert(await first.locator('#lifeosRecoveryWarning').isVisible());
   await first.evaluate(()=>{document.querySelector('#customName').value='Do not save';document.querySelector('#startCustom').click()});
   assert.equal(await first.evaluate(k=>localStorage.getItem(k),key),raw,'Blocked recovery cannot overwrite unreadable bytes');
   return;
  }
  assert.equal((await first.evaluate(()=>window.lifeosReadOnlyWorkspace())).sessions.length,0);
  const second=await open();
  await first.evaluate(()=>{document.querySelector('#customName').value='Synthetic compressed timer';document.querySelector('#startCustom').click()});
  await first.waitForFunction(()=>window.lifeosReadOnlyWorkspace().sessions.length===1);
  const saved=await first.evaluate(k=>{const raw=localStorage.getItem(k),item=JSON.parse(raw),unpacked=item.format===1?item:window.LifeOSCompactRecovery.unpack(item);return{raw,format:item.format,workspace:unpacked.workspace,journal:unpacked.journal,meta:unpacked.meta}},key);
  assert.equal(saved.format,format,'Existing checkpoints never migrate automatically');assert.equal(saved.workspace.sessions[0].name,'Synthetic compressed timer');
  await second.waitForFunction(()=>document.getElementById('status')?.textContent.includes('older data'));
  await second.evaluate(()=>{document.querySelector('#customName').value='Stale timer';document.querySelector('#startCustom').click()});
  assert.equal(await first.evaluate(k=>localStorage.getItem(k),key),saved.raw,'A stale tab cannot replace the saved checkpoint');
  await first.reload();await first.waitForFunction(()=>window.lifeosReadOnlyWorkspace?.().sessions.length===1);
  assert.equal((await first.evaluate(()=>window.lifeosReadOnlyWorkspace())).sessions[0].name,'Synthetic compressed timer');
  if(format===3){
   const downloadPromise=first.waitForEvent('download');await first.evaluate(()=>document.getElementById('exportRecovery').click());const download=await downloadPromise;
   const bundle=JSON.parse(fs.readFileSync(await download.path(),'utf8'));
   assert.equal(bundle.atomicCheckpoint.format,2,'Recovery export contains a backward-readable compact checkpoint');
   assert.equal(bundle.atomicCheckpointCompressedRaw,await first.evaluate(k=>localStorage.getItem(k),key),'Recovery export also preserves exact compressed bytes');
   assert.equal(bundle.workspace.sessions[0].name,'Synthetic compressed timer');
  }
  assert.deepEqual(errors,[]);
 }finally{await context.close()}
}
(async()=>{const browser=await chromium.launch({headless:true});try{for(const f of [1,2,3])await run(browser,f,'normal');await run(browser,3,'corrupt');await run(browser,3,'missing-codec');await run(browser,3,'unknown-envelope');console.log('PASS: synthetic format-3 app save, reload, stale-tab refusal, recovery export and fail-closed decoding; existing formats remain unchanged')}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
