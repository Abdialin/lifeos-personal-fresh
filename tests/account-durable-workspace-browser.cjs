'use strict';
// Unmounted account journal on an isolated synthetic browser origin and fake API.
// This does not open LifeOS data, contact Neon, or verify the full application.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),crypto=require('node:crypto'),path=require('node:path');
const origin='https://account-journal-fixture.invalid',vaultSecret='lifeos-vault-'+crypto.randomBytes(32).toString('base64url');
const data=name=>({version:1,sessions:[{id:name,name}],schedule:[],workouts:[],meals:[],habitChecks:[]});
let server={revision:0,data:null},writes=0,requests=0,secretExposed=false,offline=false,lose=false,hold=false,releaseHold=null,seenHold=null;
const receipts=new Map();let held=new Promise(resolve=>{seenHold=resolve});
(async()=>{
 const browser=await chromium.launch({headless:true}),context=await browser.newContext(),page=await context.newPage();
 try{
  await context.route('**/*',async route=>{
   const req=route.request(),u=new URL(req.url());if(u.origin!==origin)return route.abort();
   if(['/personal_account_vault_v1.js','/personal_account_workspace_client_v1.js','/personal_account_durable_workspace_v1.js'].includes(u.pathname))return route.fulfill({path:path.resolve('.'+u.pathname)});
   if(u.pathname==='/')return route.fulfill({status:200,contentType:'text/html',body:'<!doctype html><script src="/personal_account_vault_v1.js"></script><script src="/personal_account_workspace_client_v1.js"></script><script src="/personal_account_durable_workspace_v1.js"></script><script>window.requestFor=id=>async(path,method,body)=>{const r=await fetch(path,{method,headers:{"Content-Type":"application/json","X-Synthetic-Account":id},body:body===undefined?undefined:JSON.stringify(body)});if(!r.ok){const e=Error("request failed");e.status=r.status;throw e}return r.json()};window.requestWorkspace=window.requestFor("a".repeat(32))</script>'});
   if(!['/profile','/workspace/read','/workspace/bound'].includes(u.pathname))return route.abort();
   requests++;if(offline)return route.abort('failed');
   const accountId=req.headers()['x-synthetic-account'];
   if(u.pathname==='/profile')return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({accountId})});
   const body=req.postDataJSON();if(JSON.stringify(body).includes(vaultSecret))secretExposed=true;if(body.accountId!==accountId)return route.fulfill({status:403,body:'identity mismatch'});
   if(u.pathname==='/workspace/read')return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(server)});
   const original=receipts.get(body.operationId);
   if(original){if(JSON.stringify(body)!==original.request)return route.fulfill({status:409,body:'conflict'});return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:true,revision:original.revision,replayed:true})})}
   if(body.revision!==server.revision)return route.fulfill({status:409,body:'conflict'});
   server={revision:server.revision+1,data:body.data};writes++;receipts.set(body.operationId,{request:JSON.stringify(body),revision:server.revision});
   if(lose){lose=false;return route.abort('failed')}
   if(hold){hold=false;await new Promise(resolve=>{releaseHold=resolve;seenHold()})}
   return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:true,revision:server.revision})});
  });
  await page.goto(origin+'/');await page.evaluate(()=>localStorage.setItem('lifeos-live-v1','synthetic-legacy-sentinel'));
  assert(await page.evaluate(()=>/^lifeos-vault-[A-Za-z0-9_-]{43}$/.test(LifeOSAccountDurableWorkspaceV1.generateRecoverySecret())),'A cryptographically generated separate recovery secret must be available');
  await page.evaluate(async({vaultSecret,value})=>{window.journal=await LifeOSAccountDurableWorkspaceV1.createNew({accountId:'a'.repeat(32),vaultSecret,request:window.requestWorkspace});await window.journal.edit((await window.journal.state()).localRevision,value);window.journal.close()},{vaultSecret,value:data('first')});
  offline=true;const beforeOffline=requests;await page.reload();
  const reopened=await page.evaluate(async vaultSecret=>{
   let wrong=false;try{await LifeOSAccountDurableWorkspaceV1.openExisting({accountId:'a'.repeat(32),vaultSecret:'lifeos-vault-'+'x'.repeat(43),request:window.requestWorkspace})}catch(error){wrong=error.code==='unavailable'}
   window.journal=await LifeOSAccountDurableWorkspaceV1.openExisting({accountId:'a'.repeat(32),vaultSecret,request:window.requestWorkspace});const state=await window.journal.state();return {wrong,dirty:state.dirty,pending:state.pending,name:state.draft.sessions[0].name};
  },vaultSecret);
  assert.deepEqual(reopened,{wrong:true,dirty:true,pending:false,name:'first'});assert.equal(requests,beforeOffline,'Opening the encrypted local draft must work offline');
  offline=false;lose=true;
  const uncertain=await page.evaluate(async()=>{let code='';try{await window.journal.sync()}catch(error){code=error.code}const state=await window.journal.state();return {code,dirty:state.dirty,pending:state.pending}});
  assert.deepEqual(uncertain,{code:'uncertain',dirty:true,pending:true});assert.equal(writes,1);assert.equal(server.revision,1);
  await page.evaluate(async value=>{await window.journal.edit((await window.journal.state()).localRevision,value);window.journal.close()},data('later'));
  await page.reload();
  const replay=await page.evaluate(async vaultSecret=>{window.journal=await LifeOSAccountDurableWorkspaceV1.openExisting({accountId:'a'.repeat(32),vaultSecret,request:window.requestWorkspace});const before=await window.journal.state(),saved=await window.journal.sync();return {beforePending:before.pending,outcome:saved.outcome,dirty:saved.dirty,pending:saved.pending,name:saved.draft.sessions[0].name}},vaultSecret);
  assert.deepEqual(replay,{beforePending:true,outcome:'saved',dirty:true,pending:false,name:'later'});assert.equal(writes,1);
  await page.evaluate(()=>window.journal.sync());assert.equal(writes,2);assert.equal(server.data.sessions[0].name,'later');
  await page.evaluate(value=>window.journal.state().then(state=>window.journal.edit(state.localRevision,value)),data('in-flight'));hold=true;
  await page.evaluate(()=>{window.inflight=window.journal.sync()});
  let timer;try{await Promise.race([held,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Synthetic in-flight request timed out')),15000)})])}finally{clearTimeout(timer)}
  assert(await page.evaluate(()=>{try{window.journal.close();return false}catch(error){return error.code==='busy'}}),'Closing during a network operation must be refused');
  const other=await context.newPage();await other.goto(origin+'/');
  const second=await other.evaluate(async({vaultSecret,value})=>{window.journal=await LifeOSAccountDurableWorkspaceV1.openExisting({accountId:'a'.repeat(32),vaultSecret,request:window.requestWorkspace});await window.journal.edit((await window.journal.state()).localRevision,value);const result=await window.journal.sync();window.journal.close();return {dirty:result.dirty,pending:result.pending,name:result.draft.sessions[0].name}},{vaultSecret,value:data('while-saving')});
  assert.deepEqual(second,{dirty:true,pending:false,name:'while-saving'});
  releaseHold();const afterHold=await page.evaluate(async()=>{const result=await window.inflight;return {outcome:result.outcome,dirty:result.dirty,pending:result.pending,name:result.draft.sessions[0].name}});
  assert.deepEqual(afterHold,{outcome:'saved',dirty:true,pending:false,name:'while-saving'});assert.equal(writes,3);
  await page.evaluate(()=>window.journal.sync());assert.equal(writes,4);assert.equal(server.data.sessions[0].name,'while-saving');
  await other.close();
  server={revision:server.revision+1,data:data('remote-change')};
  await page.evaluate(value=>window.journal.state().then(state=>window.journal.edit(state.localRevision,value)),data('local-draft'));
  const conflict=await page.evaluate(async()=>{let code='';try{await window.journal.sync()}catch(error){code=error.code}const saved=await window.journal.inspectConflict(),local=await window.journal.state();return {code,remote:saved.data.sessions[0].name,local:local.draft.sessions[0].name,pending:local.pending}});
  assert.deepEqual(conflict,{code:'conflict',remote:'remote-change',local:'local-draft',pending:true});assert.equal(writes,4);assert.equal(server.data.sessions[0].name,'remote-change');
  await page.evaluate(()=>window.journal.close());await page.reload();
  const retained=await page.evaluate(async vaultSecret=>{window.journal=await LifeOSAccountDurableWorkspaceV1.openExisting({accountId:'a'.repeat(32),vaultSecret,request:window.requestWorkspace});const state=await window.journal.state();window.journal.close();return {name:state.draft.sessions[0].name,pending:state.pending}},vaultSecret);
  assert.deepEqual(retained,{name:'local-draft',pending:true});
  const beforeAckWrites=writes;
  const failedAck=await page.evaluate(async({vaultSecret,value})=>{
   const original=LifeOSAccountVaultV1;let calls=0;
   window.LifeOSAccountVaultV1={...original,create:async(...args)=>{const vault=await original.create(...args),save=vault.save;vault.save=async(...input)=>{calls++;if(calls===3)throw new original.VaultError('unconfirmed','Synthetic local acknowledgement failure');return save(...input)};return vault}};
   const journal=await LifeOSAccountDurableWorkspaceV1.createNew({accountId:'b'.repeat(32),vaultSecret,request:window.requestFor('b'.repeat(32))});window.LifeOSAccountVaultV1=original;
   await journal.edit((await journal.state()).localRevision,value);let code='';try{await journal.sync()}catch(error){code=error.code}const before=await journal.state(),after=await journal.sync();journal.close();
   return {code,beforePending:before.pending,beforeName:before.draft.sessions[0].name,afterPending:after.pending,afterDirty:after.dirty};
  },{vaultSecret,value:data('ack-retry')});
  assert.deepEqual(failedAck,{code:'unconfirmed',beforePending:true,beforeName:'ack-retry',afterPending:false,afterDirty:false});assert.equal(writes,beforeAckWrites+1,'A failed local acknowledgement must not duplicate the server write');
  assert.equal(await page.evaluate(()=>localStorage.getItem('lifeos-live-v1')),'synthetic-legacy-sentinel','Existing synthetic browser data must remain unchanged');
  lose=true;const beforeUnicode=writes;
  const unicode=await page.evaluate(async({vaultSecret,first,next})=>{let journal=await LifeOSAccountDurableWorkspaceV1.createNew({accountId:'c'.repeat(32),vaultSecret,request:window.requestFor('c'.repeat(32))});await journal.edit((await journal.state()).localRevision,first);try{await journal.sync()}catch(error){if(error.code!=='uncertain')throw error}await journal.edit((await journal.state()).localRevision,next);journal.close();journal=await LifeOSAccountDurableWorkspaceV1.openExisting({accountId:'c'.repeat(32),vaultSecret,request:window.requestFor('c'.repeat(32))});const replay=await journal.sync();await journal.sync();const last=await journal.state();journal.close();return {dirty:replay.dirty,name:last.draft.sessions[0].name}},{vaultSecret,first:data('Read 🧠 alpha'),next:data('Read 🧩 beta')});
  assert.deepEqual(unicode,{dirty:true,name:'Read 🧩 beta'});assert.equal(writes,beforeUnicode+2);assert.equal(server.data.sessions[0].name,'Read 🧩 beta');
  const staleLocal=await page.evaluate(async({vaultSecret,first,second})=>{
   const a=await LifeOSAccountDurableWorkspaceV1.createNew({accountId:'d'.repeat(32),vaultSecret,request:window.requestFor('d'.repeat(32))}),b=await LifeOSAccountDurableWorkspaceV1.openExisting({accountId:'d'.repeat(32),vaultSecret,request:window.requestFor('d'.repeat(32))});
   const sa=await a.state(),sb=await b.state();await a.edit(sa.localRevision,first);let code='';try{await b.edit(sb.localRevision,second)}catch(error){code=error.code}
   const current=await a.state();a.close();b.close();return {code,saved:current.draft.sessions[0].name,unsaved:second.sessions[0].name};
  },{vaultSecret,first:data('first-tab'),second:data('stale-tab')});
  assert.deepEqual(staleLocal,{code:'conflict',saved:'first-tab',unsaved:'stale-tab'});
  const malformed=await page.evaluate(async vaultSecret=>{
   const broken=JSON.stringify({format:1,serverRevision:0,baseHash:'0'.repeat(64),draft:'null',pending:{revision:0,operationId:'synthetic-operation-malformed',snapshot:{prefix:999,suffix:0,middle:''}}});
   let v=await LifeOSAccountVaultV1.create('account_'+'e'.repeat(32),vaultSecret,broken);v.close();let code='';try{await LifeOSAccountDurableWorkspaceV1.openExisting({accountId:'e'.repeat(32),vaultSecret,request:window.requestFor('e'.repeat(32))})}catch(error){code=error.code}
   v=await LifeOSAccountVaultV1.unlock('account_'+'e'.repeat(32),vaultSecret);const saved=await v.read();v.close();return {code,preserved:saved.data===broken};
  },vaultSecret);assert.deepEqual(malformed,{code:'invalid',preserved:true});
  const beforeIdentityWrites=writes;
  const identity=await page.evaluate(async({vaultSecret,value})=>{
   let current='f'.repeat(32);const request=(...args)=>window.requestFor(current)(...args);
   const journal=await LifeOSAccountDurableWorkspaceV1.createNew({accountId:'f'.repeat(32),vaultSecret,request});const state=await journal.state();await journal.edit(state.localRevision,value);
   current='b'.repeat(32);let code='';try{await journal.sync()}catch(error){code=error.code}const after=await journal.state();journal.close();
   let creation='';try{await LifeOSAccountDurableWorkspaceV1.createNew({accountId:'9'.repeat(32),vaultSecret,request})}catch(error){creation=error.code}
   return {code,pending:after.pending,name:after.draft.sessions[0].name,creation};
  },{vaultSecret,value:data('identity-bound-draft')});
  assert.deepEqual(identity,{code:'uncertain',pending:true,name:'identity-bound-draft',creation:'unavailable'});assert.equal(writes,beforeIdentityWrites,'A changed account session must not write another account workspace');
  assert.equal(secretExposed,false,'The local recovery secret must never be sent to the server');
  console.log('PASS: encrypted synthetic journal survives offline reload, lost acknowledgements, concurrent edits and server conflicts');
  console.log('NOTE: unmounted prototype; full-app storage isolation and recovery remain unverified.');
 }finally{if(releaseHold)releaseHold();await context.close();await browser.close()}
})().catch(error=>{console.error('Synthetic durable account journal verification failed:',error.name);process.exitCode=1});
