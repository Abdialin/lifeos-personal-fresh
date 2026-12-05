'use strict';
// Isolated synthetic browser origin only. No LifeOS personal storage is opened.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),crypto=require('node:crypto'),path=require('node:path');
const origin='https://account-vault-fixture.invalid',random=()=>crypto.randomBytes(24).toString('base64url');
(async()=>{
 const browser=await chromium.launch({headless:true}),context=await browser.newContext(),page=await context.newPage();
 try{
  await context.route('**/*',route=>{
   const u=new URL(route.request().url());if(u.origin!==origin)return route.abort();
   if(u.pathname==='/personal_account_vault_v1.js')return route.fulfill({path:path.resolve('personal_account_vault_v1.js')});
   if(u.pathname==='/')return route.fulfill({status:200,contentType:'text/html',body:'<!doctype html><script src="/personal_account_vault_v1.js"></script>'});
   return route.abort();
  });
  await page.goto(origin+'/');
  await page.evaluate(()=>localStorage.setItem('lifeos-live-v1','synthetic-legacy-sentinel'));
  const credentials={alice:random(),bob:random(),charlie:random(),dave:random(),wrong:random()};
  const result=await page.evaluate(async passwords=>{
   let stage='initial';
   const check=(condition,message)=>{if(!condition)throw Error(message)};
   const rejected=async(action,code)=>{try{await action();return false}catch(error){return error?.code===code}};
   try{
    const api=window.LifeOSAccountVaultV1;
    stage='missing';check(await rejected(()=>api.unlock('alice',passwords.alice),'unavailable'),'Missing vault must fail closed');
    stage='create';let alice=await api.create('alice',passwords.alice,'synthetic-alice-draft'),bob=await api.create('bob',passwords.bob,'synthetic-bob-draft');
    check(await rejected(()=>api.create('alice',passwords.alice,'replacement'),'exists'),'Duplicate creation must not overwrite');
    check((await alice.read()).data==='synthetic-alice-draft'&&(await bob.read()).data==='synthetic-bob-draft','Accounts must remain separate');
    check(await rejected(()=>api.unlock('alice',passwords.wrong),'unavailable'),'Wrong password must not open vault');
    check(localStorage.length===1&&localStorage.getItem('lifeos-live-v1')==='synthetic-legacy-sentinel'&&sessionStorage.length===0,'Vault must leave existing browser data untouched');
    alice.close();bob.close();
    return {ok:true};
   }catch(error){return {ok:false,stage,code:typeof error?.code==='string'&&/^[a-z-]+$/.test(error.code)?error.code:'check-failed'}}
  },credentials);
  assert.equal(result.ok,true,JSON.stringify(result));
  await page.reload();
  const resumed=await page.evaluate(async passwords=>{
   let stage='resume';const check=(condition,message)=>{if(!condition)throw Error(message)};
   const rejected=async(action,code)=>{try{await action();return false}catch(error){return error?.code===code}};
   const db=()=>new Promise((resolve,reject)=>{const request=indexedDB.open('lifeos-account-vault-prototype-v1',1);request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(Error('open failed'))});
   const all=async()=>{const d=await db();try{return await new Promise((resolve,reject)=>{const tx=d.transaction('vaults','readonly'),r=tx.objectStore('vaults').getAll();r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(Error('read failed'))})}finally{d.close()}};
   try{
    const api=window.LifeOSAccountVaultV1,alice=await api.unlock('alice',passwords.alice),otherTab=await api.unlock('alice',passwords.alice),bob=await api.unlock('bob',passwords.bob);
    check((await alice.read()).data==='synthetic-alice-draft'&&(await bob.read()).data==='synthetic-bob-draft','Encrypted drafts must survive reload');
    stage='concurrency';const pair=await Promise.allSettled([alice.save(1,'synthetic-alice-first'),otherTab.save(1,'synthetic-alice-second')]);
    check(pair.filter(x=>x.status==='fulfilled').length===1&&pair.filter(x=>x.status==='rejected'&&x.reason.code==='conflict').length===1,'Only one concurrent draft may commit');
    const winner=pair[0].status==='fulfilled'?alice:otherTab,current=await winner.read();check(current.revision===2,'Committed local revision must advance');
    const pending=winner.save(current.revision,'synthetic-alice-final');let busy=false;try{winner.close()}catch(error){busy=error.code==='busy'}
    check(busy,'Closing must wait for an in-flight local write');await pending;
    stage='capacity';check(await rejected(()=>winner.save(3,'x'.repeat(8000001)),'invalid'),'Oversized draft must be refused');
    check((await winner.read()).data==='synthetic-alice-final'&&(await bob.read()).data==='synthetic-bob-draft','Refused save must preserve both accounts');
    stage='confidentiality';const rows=await all(),serialized=JSON.stringify(rows,(_k,v)=>ArrayBuffer.isView(v)?Array.from(v):v);
    check(rows.length===2&&!serialized.includes('synthetic-alice')&&!serialized.includes('synthetic-bob')&&!serialized.includes(passwords.alice),'Stored records must not contain plaintext drafts or passwords');
    stage='tamper';const charlie=await api.create('charlie',passwords.charlie,'synthetic-charlie-draft');
    const owner=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('lifeos-account-vault-v1\0charlie'))),x=>x.toString(16).padStart(2,'0')).join('');
    const d=await db();let damaged;
    try{await new Promise((resolve,reject)=>{const tx=d.transaction('vaults','readwrite'),store=tx.objectStore('vaults'),r=store.get(owner);r.onsuccess=()=>{const row=r.result;row.ciphertext[0]^=1;damaged=Array.from(row.ciphertext);store.put(row)};tx.oncomplete=resolve;tx.onabort=tx.onerror=()=>reject(Error('synthetic tamper failed'))})}finally{d.close()}
    check(await rejected(()=>charlie.read(),'unavailable'),'Corrupt ciphertext must not decrypt');
    check(await rejected(()=>charlie.save(1,'replacement'),'conflict'),'Corrupt ciphertext must not be overwritten');
    const after=(await all()).find(x=>x.id===owner);check(JSON.stringify(Array.from(after.ciphertext))===JSON.stringify(damaged),'Corrupt original must remain unchanged');
    stage='rollback';const dave=await api.create('dave',passwords.dave,'synthetic-earlier-draft');
    const daveId=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('lifeos-account-vault-v1\0dave'))),x=>x.toString(16).padStart(2,'0')).join('');
    const older=(await all()).find(x=>x.id===daveId);await dave.save(1,'synthetic-newer-draft');check((await dave.read()).revision===2,'Newer draft must be observed before rollback');
    const rollbackDb=await db();try{await new Promise((resolve,reject)=>{const tx=rollbackDb.transaction('vaults','readwrite');tx.objectStore('vaults').put(older);tx.oncomplete=resolve;tx.onabort=tx.onerror=()=>reject(Error('synthetic rollback fixture failed'))})}finally{rollbackDb.close()}
    check(await rejected(()=>dave.read(),'unavailable'),'A live handle must refuse a rolled-back valid ciphertext');
    check(await rejected(()=>dave.save(2,'replacement'),'conflict'),'A rolled-back ciphertext must not be overwritten');
    check((await all()).find(x=>x.id===daveId).revision===1,'The rolled-back record must be left intact for review');
    check((await bob.read()).data==='synthetic-bob-draft','Rollback must not change another account');dave.close();
    check(localStorage.getItem('lifeos-live-v1')==='synthetic-legacy-sentinel','Existing browser data must survive all vault operations');winner.close();bob.close();charlie.close();return {ok:true};
   }catch(error){return {ok:false,stage,code:typeof error?.code==='string'&&/^[a-z-]+$/.test(error.code)?error.code:'check-failed'}}
  },credentials);
  assert.equal(resumed.ok,true,JSON.stringify(resumed));
  const incompatible=await browser.newContext(),incompatiblePage=await incompatible.newPage();
  try{
   await incompatible.route('**/*',route=>{const u=new URL(route.request().url());if(u.origin!==origin)return route.abort();if(u.pathname==='/personal_account_vault_v1.js')return route.fulfill({path:path.resolve('personal_account_vault_v1.js')});if(u.pathname==='/')return route.fulfill({status:200,contentType:'text/html',body:'<!doctype html><script src="/personal_account_vault_v1.js"></script>'});return route.abort()});
   await incompatiblePage.goto(origin+'/');
   const protectedSchema=await incompatiblePage.evaluate(async password=>{
    const existing=await new Promise((resolve,reject)=>{const r=indexedDB.open('lifeos-account-vault-prototype-v1',1);r.onupgradeneeded=()=>r.result.createObjectStore('vaults',{keyPath:'unexpected'});r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(Error('setup'))});existing.close();
    let refused=false;try{await LifeOSAccountVaultV1.create('alice',password,'synthetic-data')}catch(error){refused=error.code==='unavailable'}
    const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('lifeos-account-vault-prototype-v1',1);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(Error('inspect'))});
    const tx=db.transaction('vaults','readonly'),store=tx.objectStore('vaults'),keyPath=store.keyPath,count=await new Promise((resolve,reject)=>{const r=store.count();r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(Error('count'))});db.close();return refused&&keyPath==='unexpected'&&count===0;
   },credentials.alice);assert(protectedSchema,'An unknown local schema must not be modified');
  }finally{await incompatible.close()}
  console.log('PASS: encrypted synthetic local drafts survive reload, reject wrong passwords, concurrent writes and corruption');
  console.log('NOTE: prototype is unmounted and does not isolate the existing app or solve account recovery.');
 }finally{await context.close();await browser.close()}
})().catch(error=>{console.error('Synthetic account vault verification failed:',error.message);process.exitCode=1});
