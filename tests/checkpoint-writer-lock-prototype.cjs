'use strict';
// Entirely synthetic, intercepted tabs. Older non-cooperating writers remain unsafe.
const assert=require('node:assert/strict'),path=require('node:path'),{chromium}=require('playwright');
const prototype=require('../scripts/prototypes/checkpoint_writer_lock_v1');
(async()=>{
 const unavailable=prototype.create(null);assert.equal(await unavailable.claim(),false);assert.equal(unavailable.inspect(),'unavailable');
 const browser=await chromium.launch({headless:true}),context=await browser.newContext(),first=await context.newPage(),second=await context.newPage();
 try{
  await context.route('https://synthetic.invalid/**',r=>r.fulfill({status:200,contentType:'text/html',body:'<!doctype html><title>Synthetic lock</title>'}));
  for(const page of [first,second]){await page.goto('https://synthetic.invalid/');await page.addScriptTag({path:path.resolve('scripts/prototypes/checkpoint_writer_lock_v1.js')});await page.evaluate(()=>window.lock=window.LifeOSCheckpointLockPrototype.create(navigator.locks))}
  assert(await first.evaluate(()=>window.lock.claim()),'First cooperating tab must acquire the lock');
  assert.equal(await second.evaluate(()=>window.lock.claim()),false,'Second tab must be read-only while the lock is held');
  assert.equal(await second.evaluate(()=>window.lock.replace(localStorage,'synthetic-checkpoint',null,'unsafe')),false);
  assert(await first.evaluate(()=>window.lock.replace(localStorage,'synthetic-checkpoint',null,'first')));
  await first.close();
  assert(await second.evaluate(()=>window.lock.claim()),'A closed tab must release its browser lock');
  assert.equal(await second.evaluate(()=>window.lock.replace(localStorage,'synthetic-checkpoint',null,'stale')),false,'A stale expected checkpoint cannot overwrite a newer copy');
  assert(await second.evaluate(()=>window.lock.replace(localStorage,'synthetic-checkpoint','first','second')));
  assert.equal(await second.evaluate(()=>localStorage.getItem('synthetic-checkpoint')),'second');
  assert(await second.evaluate(()=>window.lock.release()));
  console.log('PASS: synthetic cooperating tabs, unavailable lock, stale checkpoint and tab-close release; old clients remain unprotected');
 }finally{await context.close();await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
