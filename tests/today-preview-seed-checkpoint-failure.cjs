'use strict';
// Offline, empty synthetic Preview workspace; all network requests are intercepted.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd(),origin='https://lifeos-today-aplus-preview.onrender.com';
const serve=route=>{const req=route.request(),url=new URL(req.url()),file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));return url.origin===origin&&req.method()==='GET'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:'offline synthetic fixture'})};
(async()=>{const browser=await chromium.launch({headless:true}),context=await browser.newContext({viewport:{width:393,height:780},timezoneId:'UTC'}),page=await context.newPage(),errors=[];try{
 page.on('pageerror',error=>errors.push(error.message));await page.route('**/*',serve);await page.clock.install({time:new Date('2026-11-26T16:00:00Z')});await page.clock.setFixedTime(new Date('2026-11-26T16:00:00Z'));
 await page.goto(origin+'/');await page.waitForFunction(()=>window.lifeosTodayPreviewCanSeed&&window.lifeosReadOnlyWorkspace&&document.body?.classList.contains('lo-ca-ready'));
 assert.equal(await page.evaluate(()=>window.lifeosTodayPreviewCanSeed()),true,'The workspace starts genuinely empty');
 const before=await page.evaluate(()=>window.lifeosReadOnlyWorkspace()),copies=await page.evaluate(()=>['lifeos-v4-stage21-atomic','lifeos-live-v1','lifeos-v4-stage11-outbox','lifeos-v4-sync-meta'].map(k=>localStorage.getItem(k)));
 const result=await page.evaluate(()=>{const original=Storage.prototype.setItem;Storage.prototype.setItem=function(key,value){if(key==='lifeos-v4-stage21-atomic')throw Error('synthetic rejected checkpoint');return original.call(this,key,value)};try{return window.lifeosSeedTodayPreview()}finally{Storage.prototype.setItem=original}});
 assert.equal(result,false,'A rejected checkpoint must report failure');assert.deepEqual(await page.evaluate(()=>window.lifeosReadOnlyWorkspace()),before,'A rejected sample seed must not leave partial records in memory');assert.deepEqual(await page.evaluate(()=>['lifeos-v4-stage21-atomic','lifeos-live-v1','lifeos-v4-stage11-outbox','lifeos-v4-sync-meta'].map(k=>localStorage.getItem(k))),copies,'A rejected seed leaves recovery copies unchanged');assert.deepEqual(errors,[]);
 console.log('PASS: rejected synthetic Preview seed leaves all records and recovery copies unchanged');
 }finally{await context.close();await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
