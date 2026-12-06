'use strict';
// Offline synthetic fixture; no account, hosted service or personal data.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd(),origin='https://lifeos-today-aplus-preview.onrender.com';
const serve=route=>{const req=route.request(),u=new URL(req.url()),file=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));return u.origin===origin&&req.method()==='GET'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:'offline synthetic fixture'})};
(async()=>{const browser=await chromium.launch({headless:true});try{
 for(const theme of ['dark','light']){
  const context=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'}),page=await context.newPage(),errors=[];
  try{page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.dismiss());await page.route('**/*',serve);const fixed=new Date('2026-11-26T16:00:00+01:00');await page.clock.install({time:fixed});await page.clock.setFixedTime(fixed);
   await page.addInitScript(()=>{if(localStorage.getItem('category-checkpoint-fixture'))return;const start=Date.parse('2026-11-26T14:00:00+01:00'),end=Date.parse('2026-11-26T14:30:00+01:00');localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions:[{id:'reviewed',name:'Synthetic study',status:'finished',startAt:start,endAt:end,segments:[{start,end}]}],events:[],schedule:[],todos:[]}));localStorage.setItem('category-checkpoint-fixture','1')});
   await page.goto(origin+'/');await page.waitForFunction(()=>document.body?.classList.contains('lo-ca-ready')&&window.lifeosTodayAPlusSnapshot);if(theme==='light')await page.evaluate(()=>document.querySelector('.lifeos-theme-toggle').click());await page.locator('#apTab1').click();await page.locator('[data-ap-live-period="2"]').click();await page.locator('svg [data-ap-detail="record"][data-ap-key="reviewed"]').first().click();await page.locator('#caTodayCategory').selectOption({label:'Fitness'});
   const before=await page.evaluate(()=>window.lifeosReadOnlyWorkspace()),changed=await page.evaluate(()=>{const w=JSON.parse(localStorage.getItem('lifeos-live-v1'));w.sessions.push({...w.sessions[0],id:'other-writer',name:'Other synthetic writer'});const raw=JSON.stringify(w);localStorage.setItem('lifeos-live-v1',raw);return raw}),checkpoint=await page.evaluate(()=>localStorage.getItem('lifeos-v4-stage21-atomic'));
   await page.locator('[data-ca-category-save]').click();assert.equal(await page.evaluate(()=>localStorage.getItem('lifeos-live-v1')),changed,'Category save must not overwrite a changed browser copy');assert.equal(await page.evaluate(()=>localStorage.getItem('lifeos-v4-stage21-atomic')),checkpoint,'A changed copy must not be replaced by the checkpoint');assert.deepEqual(await page.evaluate(()=>window.lifeosReadOnlyWorkspace()),before);assert.match(await page.locator('#caCategoryMessage').innerText(),/review|changed|not saved/i);assert.deepEqual(errors,[]);console.log('PASS: changed mirror blocks category correction ('+theme+')');
  }finally{await context.close()}
 }
 }finally{await browser.close()}})().catch(error=>{console.error(error);process.exitCode=1});
