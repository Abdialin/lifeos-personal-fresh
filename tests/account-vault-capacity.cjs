'use strict';
// Five-year synthetic encrypted browser-vault test. No real records or account.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),crypto=require('node:crypto'),path=require('node:path');
const origin='https://account-vault-capacity.invalid',password=crypto.randomBytes(24).toString('base64url');
(async()=>{
 const browser=await chromium.launch({headless:true}),context=await browser.newContext(),page=await context.newPage();
 try{
  await context.route('**/*',route=>{const u=new URL(route.request().url());if(u.origin!==origin)return route.abort();if(u.pathname==='/personal_account_vault_v1.js')return route.fulfill({path:path.resolve('personal_account_vault_v1.js')});if(u.pathname==='/')return route.fulfill({status:200,contentType:'text/html',body:'<!doctype html><script src="/personal_account_vault_v1.js"></script>'});return route.abort()});
  await page.goto(origin+'/');
  const stored=await page.evaluate(async password=>{
   const sessions=Array.from({length:14600},(_,i)=>({id:'s'+i,name:'Synthetic recorded activity '+i,category:'study',status:'finished',startAt:1600000000000+i*7200000,endAt:1600003600000+i*7200000,segments:[{start:1600000000000+i*7200000,end:1600003600000+i*7200000}],notes:'Synthetic multi-year load sample only.'}));
   const schedule=Array.from({length:3650},(_,i)=>({id:'p'+i,name:'Synthetic commitment',startAt:1600000000000+i*86400000,endAt:1600003600000+i*86400000}));
   const meals=Array.from({length:3650},(_,i)=>({id:'m'+i,name:'Synthetic meal',createdAt:1600000000000+i*86400000}));
   const text=JSON.stringify({version:1,sessions,schedule,meals,workouts:Array.from({length:609},(_,i)=>({id:'w'+i,name:'Synthetic workout'})),habitChecks:Array.from({length:1825},(_,i)=>({id:'h'+i,date:'2026-01-01'})),goals:[],idealRoutines:[]});
   const encoded=new TextEncoder().encode(text),hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',encoded)),n=>n.toString(16).padStart(2,'0')).join('');
   const start=performance.now(),vault=await LifeOSAccountVaultV1.create('capacity',password,text),elapsed=Math.round(performance.now()-start);vault.close();
   return {hash,bytes:encoded.byteLength,createMs:elapsed};
  },password);
  await page.reload();
  const restored=await page.evaluate(async password=>{
   const start=performance.now(),vault=await LifeOSAccountVaultV1.unlock('capacity',password),result=await vault.read(),data=new TextEncoder().encode(result.data),hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),n=>n.toString(16).padStart(2,'0')).join('');vault.close();
   return {hash,bytes:data.byteLength,revision:result.revision,openMs:Math.round(performance.now()-start)};
  },password);
  assert.equal(stored.bytes,4282692);assert.equal(restored.bytes,stored.bytes);assert.equal(restored.hash,stored.hash);assert.equal(restored.revision,1);
  console.log(JSON.stringify({bytes:stored.bytes,createMs:stored.createMs,openMs:restored.openMs,note:'Synthetic headless Chromium; not full app, Android or network'}));
  console.log('PASS: encrypted five-year synthetic browser vault survives reload with identical data');
 }finally{await context.close();await browser.close()}
})().catch(error=>{console.error('Synthetic encrypted vault capacity verification failed:',error.name);process.exitCode=1});
