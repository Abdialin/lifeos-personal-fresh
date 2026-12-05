'use strict';
// All origins are intercepted. Only synthetic browser storage is used.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),path=require('node:path');
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  const cases=[
   {origin:'https://lifeos-today-aplus-preview.onrender.com',seed:false},
   {origin:'https://another-example.invalid',seed:false},
   {origin:'http://127.0.0.1:8123',seed:false},
   {origin:'http://127.0.0.1:8123',flag:true,seed:true},
   {origin:'https://lifeos-synthetic-testing-preview.onrender.com',seed:true},
   {origin:'https://lifeos-synthetic-testing-preview.onrender.com',existing:true,seed:false,blocked:true}
  ];
  for(const test of cases){
   const context=await browser.newContext(),page=await context.newPage();
   try{
    await context.route('**/*',route=>{
     const url=new URL(route.request().url());
     if(url.origin!==test.origin)return route.abort();
     if(url.pathname==='/bootstrap.js')return route.fulfill({path:path.resolve('synthetic_preview_bootstrap.js')});
     return route.fulfill({status:200,contentType:'text/html',body:'<!doctype html><html><head><script src="/bootstrap.js"></script></head><body><input type="file"></body></html>'});
    });
    await context.addInitScript(({flag,existing})=>{
     if(flag)globalThis.__LIFEOS_SYNTHETIC_TEST__=true;
     if(existing)localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions:[{id:'existing-synthetic'}]}));
    },test);
    await page.clock.install({time:new Date('2026-11-26T12:00:00Z')});await page.clock.setFixedTime(new Date('2026-11-26T12:00:00Z'));
    await page.goto(test.origin+'/');
    const state=await page.evaluate(()=>({marker:localStorage.getItem('lifeos-synthetic-render-marker'),workspace:localStorage.getItem('lifeos-live-v1'),disabled:document.querySelector('input[type=file]').disabled}));
    assert.equal(state.marker==='synthetic-only-v1',test.seed,'Samples must be seeded only on an explicitly synthetic origin');
    assert.equal(state.disabled,Boolean(test.seed||test.blocked),'File imports are blocked only in the synthetic demo');
    if(test.existing)assert.deepEqual(JSON.parse(state.workspace),{version:1,sessions:[{id:'existing-synthetic'}]},'Existing records are not replaced');
    if(!test.seed&&!test.existing)assert.equal(state.workspace,null,'An unrelated origin receives no synthetic workspace');
   }finally{await context.close()}
  }
  console.log('PASS: sample seeding and import restrictions stay on the designated synthetic origin');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
