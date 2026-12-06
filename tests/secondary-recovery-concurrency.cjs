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
  const stale=await second.evaluate(async r=>{
   let warnings=0;window.addEventListener('lifeos-secondary-recovery-failed',()=>warnings++);
   const result=await window.LifeOSDurableV268.scheduleCheckpoint(r);
   return {result,status:window.LifeOSDurableV268.inspect(),warnings};
  },old);
  assert.equal(stale.result,false,'An obsolete recovery snapshot must be reported as unsaved');
  assert.equal(stale.status.verified,false);assert(stale.status.error);assert.equal(stale.warnings,1);
  assert.equal((await first.evaluate(()=>window.LifeOSDurableV268.get())).raw,b,'Stale callback must not replace the newer recovery copy');
  assert.equal(await first.evaluate(r=>window.LifeOSDurableV268.copyCheckpoint(r),b),true);
  assert.equal((await first.evaluate(()=>window.LifeOSDurableV268.inspect())).error,null,'A verified identical copy clears stale error status');
  const child=raw(200,'same-time-descendant');
  assert.equal(await first.evaluate(([r,p])=>window.LifeOSDurableV268.copyCheckpoint(r,p),[child,b]),true,'Exact predecessor permits the next same-clock checkpoint');
  assert.equal((await first.evaluate(()=>window.LifeOSDurableV268.get())).raw,child);
  const oldBranchRejected=await second.evaluate(([r,p])=>window.LifeOSDurableV268.copyCheckpoint(r,p).then(()=>false,()=>true),[b,a]);
  assert(oldBranchRejected,'A stale competing lineage must not replace the newer recovery copy');
  assert.equal((await first.evaluate(()=>window.LifeOSDurableV268.get())).raw,child);
  await first.reload();await first.addScriptTag({path:source});
  assert.equal((await first.evaluate(()=>window.LifeOSDurableV268.get() )).raw,child,'Verified recovery copy must persist across reload');
  const failed=await first.evaluate(async r=>{
   const original=IDBObjectStore.prototype.put;
   IDBObjectStore.prototype.put=function(){throw new Error('Synthetic interrupted transaction')};
   try{return await window.LifeOSDurableV268.copyCheckpoint(r).then(()=>false,()=>true)}finally{IDBObjectStore.prototype.put=original}
  },raw(300,'uncommitted'));
  assert(failed,'Interrupted IndexedDB transaction must be reported');
  assert.equal((await first.evaluate(()=>window.LifeOSDurableV268.get() )).raw,child,'Failed write must not damage the last recovery copy');
  console.log('PASS: competing secondary snapshots, equal-time ambiguity, restart, and interrupted writes preserve the last verified copy');
 }finally{await context.close();await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
