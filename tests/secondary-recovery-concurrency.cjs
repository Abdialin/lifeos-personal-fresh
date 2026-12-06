'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium}=require('playwright');
const source=path.resolve('personal_durable_storage_v268.js');
const raw=(at,name)=>JSON.stringify({format:1,workspace:{version:1,sessions:[{id:name}],events:[]},journal:[],meta:{revision:null,dirty:true},committedAt:at});
(async()=>{
 const browser=await chromium.launch({headless:true});
 const context=await browser.newContext();
 try{
  await context.route('https://synthetic.invalid/**',route=>route.fulfill({status:200,contentType:'text/html',body:'<!doctype html><title>Synthetic recovery test</title>'}));
  const first=await context.newPage(),second=await context.newPage();
  for(const p of [first,second]){await p.goto('https://synthetic.invalid/');await p.addScriptTag({path:source})}
  const a=raw(100,'one'),b=raw(200,'two'),old=raw(150,'old');
  assert.equal(await first.evaluate(r=>window.LifeOSDurableV268.copyCheckpoint(r),a),true);
  const contenders=await Promise.allSettled([
   first.evaluate(r=>window.LifeOSDurableV268.copyCheckpoint(r),b),
   second.evaluate(r=>window.LifeOSDurableV268.copyCheckpoint(r),old)
  ]);
  assert.equal((await first.evaluate(()=>window.LifeOSDurableV268.get())).raw,b,'Concurrent delayed snapshot must not replace newer backup');
  assert(contenders.some(x=>x.status==='fulfilled'),'The newest copy should succeed');
  assert.equal(await first.evaluate(r=>window.LifeOSDurableV268.copyCheckpoint(r),b),true,'Identical copies are idempotent');
  const sameTime=raw(200,'different-at-same-time');
  const conflict=await first.evaluate(r=>window.LifeOSDurableV268.copyCheckpoint(r).then(()=>false,()=>true),sameTime);
  assert(conflict,'Different snapshots with identical timestamps must be reported as ambiguous');
  assert.equal((await first.evaluate(()=>window.LifeOSDurableV268.get())).raw,b,'Ambiguous write must retain prior recovery copy');
  await first.reload();await first.addScriptTag({path:source});
  assert.equal((await first.evaluate(()=>window.LifeOSDurableV268.get())).raw,b,'Verified recovery copy must persist across reload');
  const failed=await first.evaluate(async r=>{
   const original=IDBObjectStore.prototype.put;
   IDBObjectStore.prototype.put=function(){throw new Error('Synthetic interrupted transaction')};
   try{return await window.LifeOSDurableV268.copyCheckpoint(r).then(()=>false,()=>true)}finally{IDBObjectStore.prototype.put=original}
  },raw(300,'uncommitted'));
  assert(failed,'Interrupted IndexedDB transaction must be reported');
  assert.equal((await first.evaluate(()=>window.LifeOSDurableV268.get())).raw,b,'Failed write must not damage the last recovery copy');
  console.log('PASS: competing secondary snapshots, equal-time ambiguity, restart, and interrupted writes preserve the last verified copy');
 }finally{await context.close();await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
