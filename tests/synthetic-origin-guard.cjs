'use strict';
// Entirely intercepted origins: no hosted service or personal data is touched.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs');
const source=fs.readFileSync('synthetic_preview_bootstrap.js','utf8');
const allowed=[
 'https://lifeos-synthetic-testing-preview.onrender.com',
 'https://lifeos-personal-v1-synthetic-candidate.onrender.com',
 'https://lifeos-personal-v1-synthetic-verified.onrender.com'
];
const denied=[
 'https://lifeos-today-aplus-preview.onrender.com',
 'https://lifeos-personal-v1-synthetic-verified.onrender.com.attacker.invalid',
 'https://example.invalid','http://localhost:9000'
];
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  for(const origin of [...allowed,...denied]){
   const context=await browser.newContext(),page=await context.newPage();
   try{
    await context.route('**/*',route=>route.fulfill({status:200,contentType:'text/html',body:'<!doctype html><html><head><script>'+source+'</script></head><body><div id="lifeos-synthetic-banner" role="status" hidden>Synthetic demo</div><input id="before" type="file"></body></html>'}));
    const fixed=new Date('2026-11-26T16:00:00+01:00');await page.clock.install({time:fixed});await page.clock.setFixedTime(fixed);await page.goto(origin+'/');
    await page.evaluate(()=>{const n=document.createElement('input');n.id='later';n.type='file';document.body.append(n)});
    const state=await page.evaluate(()=>({marker:localStorage.getItem('lifeos-synthetic-render-marker'),workspace:JSON.parse(localStorage.getItem('lifeos-live-v1')||'null'),before:document.getElementById('before').disabled,later:document.getElementById('later').disabled,bannerHidden:document.getElementById('lifeos-synthetic-banner').hidden}));
    if(allowed.includes(origin)){
     assert.equal(state.marker,'synthetic-only-v1','Allowed test origin must seed and mark synthetic records: '+origin);
     assert(state.workspace.sessions.length>=5&&state.workspace.sessions.every(x=>x.source==='development-seed'),'Only synthetic activities must be seeded');
     assert(state.before&&state.later,'Existing and dynamically added file imports must be disabled: '+origin);assert.equal(state.bannerHidden,false,'Synthetic warning is visible on the permitted demo');
    }else{
     assert.equal(state.marker,null,'Other origins must never be seeded');assert.equal(state.workspace,null);
     assert.equal(state.before,false);assert.equal(state.later,false,'Other origins retain their existing import functionality');assert.equal(state.bannerHidden,true,'The demo warning is hidden outside synthetic origins');
    }
   }finally{await context.close()}
  }
  for(const origin of allowed){
   const context=await browser.newContext(),page=await context.newPage();
   try{
    await context.route('**/*',route=>route.fulfill({status:200,contentType:'text/html',body:'<!doctype html><html><head><script>'+source+'</script></head><body><div id="lifeos-synthetic-banner" role="status" hidden>Synthetic demo</div><input id="before" type="file"></body></html>'}));
    await page.addInitScript(()=>localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions:[],events:[],todos:[{id:'preexisting-synthetic'}]})));
    await page.goto(origin+'/');const state=await page.evaluate(()=>({workspace:JSON.parse(localStorage.getItem('lifeos-live-v1')),marker:localStorage.getItem('lifeos-synthetic-render-marker'),disabled:document.getElementById('before').disabled}));
    assert.equal(state.workspace.todos[0].id,'preexisting-synthetic','Existing work is not overwritten');assert.equal(state.marker,null);assert(state.disabled);
   }finally{await context.close()}
  }
  console.log('PASS: exact synthetic-origin seeding, import protection, dynamic controls and pre-existing-data preservation');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
