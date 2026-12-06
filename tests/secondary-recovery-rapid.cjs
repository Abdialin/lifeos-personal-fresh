'use strict';
// A fresh, intercepted browser profile with synthetic activity records only.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd(),origin='https://synthetic.invalid';
const serve=route=>{const req=route.request(),url=new URL(req.url()),file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));return url.origin===origin&&req.method()==='GET'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:'offline synthetic fixture'})};
(async()=>{
 const browser=await chromium.launch({headless:true}),context=await browser.newContext({viewport:{width:393,height:780},timezoneId:'Europe/Stockholm'}),page=await context.newPage();
 try{
  await page.route('**/*',serve);
  const fixed=new Date('2026-11-26T16:00:00+01:00');await page.clock.install({time:fixed});await page.clock.setFixedTime(fixed);
  await page.addInitScript(()=>{localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions:[],events:[],schedule:[],todos:[]}))});
  await page.goto(origin+'/');await page.waitForFunction(()=>document.body.classList.contains('lo-ca-ready')&&window.lifeosReadOnlyWorkspace&&window.LifeOSDurableV268);
  const result=await page.evaluate(async()=>{
   const begin=name=>{const input=document.getElementById('customName'),button=document.getElementById('startCustom');input.value=name;button.click();return button.dataset.lifeosStartResult==='saved'};
   const first=begin('Synthetic one'),second=begin('Synthetic two');
   const raw=localStorage.getItem('lifeos-v4-stage21-atomic');
   const copied=await window.LifeOSDurableV268.scheduleCheckpoint(raw);
   return {first,second,copied,canonical:raw,backup:await window.LifeOSDurableV268.get(),status:window.LifeOSDurableV268.inspect(),names:window.lifeosReadOnlyWorkspace().sessions.map(s=>s.name)};
  });
  assert(result.first&&result.second,'Both synthetic activities should save successfully');
  assert(result.names.includes('Synthetic one')&&result.names.includes('Synthetic two'),'Both activities remain in the primary workspace');
  assert(result.copied&&result.status.verified&&!result.status.error,'Same-clock legitimate saves should not spuriously report that secondary recovery failed');
  assert.equal(result.backup.raw,result.canonical,'Secondary copy must match the latest complete canonical checkpoint');
  console.log('PASS: rapid same-clock activity saves preserve both primary and secondary copies');
 }finally{await context.close();await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
