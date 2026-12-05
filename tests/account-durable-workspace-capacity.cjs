'use strict';
// Synthetic storage-pressure test for the unmounted encrypted journal.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),crypto=require('node:crypto'),path=require('node:path');
const origin='https://account-journal-capacity.invalid',vaultSecret='lifeos-vault-'+crypto.randomBytes(32).toString('base64url');
(async()=>{const browser=await chromium.launch({headless:true}),context=await browser.newContext(),page=await context.newPage();try{
 await context.route('**/*',route=>{const u=new URL(route.request().url());if(u.origin!==origin)return route.abort();if(['/personal_account_vault_v1.js','/personal_account_workspace_client_v1.js','/personal_account_durable_workspace_v1.js'].includes(u.pathname))return route.fulfill({path:path.resolve('.'+u.pathname)});if(u.pathname==='/')return route.fulfill({status:200,contentType:'text/html',body:'<!doctype html><script src="/personal_account_vault_v1.js"></script><script src="/personal_account_workspace_client_v1.js"></script><script src="/personal_account_durable_workspace_v1.js"></script>'});return route.abort()});
 await page.goto(origin+'/');
 const result=await page.evaluate(async vaultSecret=>{
  const sessions=Array.from({length:14600},(_,i)=>({id:'s'+i,name:'Synthetic recorded activity '+i,category:'study',status:'finished',startAt:1600000000000+i*7200000,endAt:1600003600000+i*7200000,segments:[{start:1600000000000+i*7200000,end:1600003600000+i*7200000}],notes:'Synthetic multi-year load sample only.'}));
  const schedule=Array.from({length:3650},(_,i)=>({id:'p'+i,name:'Synthetic commitment',startAt:1600000000000+i*86400000,endAt:1600003600000+i*86400000}));
  const meals=Array.from({length:3650},(_,i)=>({id:'m'+i,name:'Synthetic meal',createdAt:1600000000000+i*86400000}));
  const original={version:1,sessions,schedule,meals,workouts:Array.from({length:609},(_,i)=>({id:'w'+i,name:'Synthetic workout'})),habitChecks:Array.from({length:1825},(_,i)=>({id:'h'+i,date:'2026-01-01'})),goals:[],idealRoutines:[]};
  let server={revision:0,data:null},writes=0,lose=true;const receipts=new Map();
  const accountId='f'.repeat(32);
  async function request(path,method,body){if(path==='/profile')return {accountId};if(body.accountId!==accountId)throw Error('identity');if(path==='/workspace/read')return server;if(path!=='/workspace/bound'||method!=='PUT')throw Error('route');const old=receipts.get(body.operationId);if(old){if(JSON.stringify(body)!==old.request)throw Error('replay changed');return {ok:true,revision:old.revision,replayed:true}};if(body.revision!==server.revision){const e=Error('conflict');e.status=409;throw e}server={revision:server.revision+1,data:body.data};writes++;receipts.set(body.operationId,{revision:server.revision,request:JSON.stringify(body)});if(lose){lose=false;throw Error('synthetic acknowledgement lost')}return {ok:true,revision:server.revision}}
  const start=performance.now(),journal=await LifeOSAccountDurableWorkspaceV1.createNew({accountId,vaultSecret,request});await journal.edit((await journal.state()).localRevision,original);
  let uncertain=false;try{await journal.sync()}catch(error){uncertain=error.code==='uncertain'}
  const changed=structuredClone(original);changed.sessions[0].name='Synthetic later edit';await journal.edit((await journal.state()).localRevision,changed);
  const alternate=structuredClone(original);for(const row of alternate.sessions){row.name='Different synthetic '+row.id;row.notes='Another synthetic record.'}for(const row of alternate.schedule)row.name='Different synthetic plan';for(const row of alternate.meals)row.name='Different synthetic meal';for(const row of alternate.workouts)row.name='Different synthetic workout';for(const row of alternate.habitChecks)row.date='2025-01-01';
  let refused=false;try{await journal.edit((await journal.state()).localRevision,alternate)}catch(error){refused=error.code==='invalid'}
  const retained=await journal.state();await journal.sync();await journal.sync();const final=await journal.state();journal.close();
  const reopened=await LifeOSAccountDurableWorkspaceV1.openExisting({accountId,vaultSecret,request}),again=await reopened.state();reopened.close();
  return {bytes:new TextEncoder().encode(JSON.stringify(original)).length,uncertain,refused,retained:retained.draft.sessions[0].name,retainedPending:retained.pending,writes,serverRevision:server.revision,serverName:server.data.sessions[0].name,finalDirty:final.dirty,finalPending:final.pending,reopenedName:again.draft.sessions[0].name,elapsedMs:Math.round(performance.now()-start)};
 },vaultSecret);
 assert.equal(result.bytes,4282692);assert.equal(result.uncertain,true);assert.equal(result.refused,true);assert.equal(result.retained,'Synthetic later edit');assert.equal(result.retainedPending,true);assert.equal(result.writes,2);assert.equal(result.serverRevision,2);assert.equal(result.serverName,'Synthetic later edit');assert.equal(result.finalDirty,false);assert.equal(result.finalPending,false);assert.equal(result.reopenedName,'Synthetic later edit');
 console.log(JSON.stringify({bytes:result.bytes,elapsedMs:result.elapsedMs,note:'Synthetic Chromium journal: a small concurrent edit succeeded, while a substantially different large draft was refused safely; not full app or Android'}));
 console.log('PASS: encrypted multi-year journal preserves its pending snapshot under storage pressure');
 }finally{await context.close();await browser.close()}})().catch(error=>{console.error('Synthetic durable journal capacity verification failed:',error.name);process.exitCode=1});
