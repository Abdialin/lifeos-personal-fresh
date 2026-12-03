'use strict';
// Isolated synthetic files, workouts and browser-local storage only.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd(),origin='https://lifeos-today-aplus-preview.onrender.com',key='lifeos.personal.exercise-progress.v100';
const serve=route=>{const req=route.request(),url=new URL(req.url()),file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));return url.origin===origin&&req.method()==='GET'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:'synthetic fixture'})};
(async()=>{const browser=await chromium.launch({headless:true});try{
 for(const mode of (process.env.PROGRESS_TRANSFER_CASE?[process.env.PROGRESS_TRANSFER_CASE]:['normal','stale','invalid','duplicate-workout','rejected','uncertain'])){
  const context=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true}),page=await context.newPage(),errors=[];page.setDefaultTimeout(8000);
  try{
   page.on('pageerror',e=>errors.push(e.message));await page.route('**/*',serve);await page.addInitScript(({key,mode})=>{if(localStorage.getItem('progress-transfer-fixture'))return;const workout={id:'w',date:'2026-11-25',type:'Gym',minutes:60},entry={id:'existing',workoutId:'w',exercise:'Original',date:'2026-11-25',sets:3,reps:5,load:20,legacy:{keep:true}};localStorage.setItem(key,JSON.stringify([mode==='invalid'?{...entry,sets:0}:entry]));localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions:[],events:[],schedule:[],todos:[],goals:[],workouts:mode==='duplicate-workout'?[workout,{...workout}]:[workout],meals:[],personalLogs:[]}));localStorage.setItem('progress-transfer-fixture','1')},{key,mode});
   await page.goto(origin+'/');await page.waitForFunction(()=>document.body.classList.contains('lo-ca-ready')&&document.getElementById('lo105-file'));await page.evaluate(()=>window.confirm=()=>true);let before=await page.evaluate(key=>localStorage.getItem(key),key),workoutBefore=await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace().workouts));
   if(mode==='normal'){await page.evaluate(()=>document.getElementById('lo105-export').click());assert.match(await page.locator('#lo105-message').textContent(),/cannot be represented.*recovery/i,'Transfer does not silently strip unknown fields')}
   const payload={format:'lifeos.exercise-progress.v105',version:1,scope:'exercise-progress-only',entries:[{id:'incoming',workoutId:'w',exercise:'Squat',date:'2026-11-25',sets:3,reps:8,load:30}]};await page.locator('#lo105-file').setInputFiles({name:'synthetic.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(payload))});
   if(mode==='invalid'){await page.waitForFunction(()=>/need review/i.test(document.getElementById('lo105-message').textContent));assert.equal(await page.evaluate(key=>localStorage.getItem(key),key),before)}
   else if(mode==='duplicate-workout'){await page.waitForFunction(()=>/1 without matching workouts/.test(document.getElementById('lo105-review').textContent));assert.equal(await page.locator('#lo105-review input').count(),0);assert.equal(await page.evaluate(key=>localStorage.getItem(key),key),before)}
   else{
    await page.waitForFunction(()=>document.querySelector('#lo105-review input[value="incoming"]'));await page.evaluate(()=>document.querySelector('#lo105-review input[value="incoming"]').checked=true);
    if(mode==='stale')before=await page.evaluate(key=>{const rows=JSON.parse(localStorage.getItem(key));rows.push({...rows[0],id:'newer'});const raw=JSON.stringify(rows);localStorage.setItem(key,raw);return raw},key);
    if(mode==='rejected'||mode==='uncertain')await page.evaluate(({key,mode})=>{const original=Storage.prototype.setItem;window.restoreProgressTransfer=()=>Storage.prototype.setItem=original;Storage.prototype.setItem=function(k,v){if(k!==key)return original.call(this,k,v);if(mode==='rejected')throw Error('synthetic prewrite failure');original.call(this,k,v);throw Error('synthetic postwrite failure')}},{key,mode});
    await page.evaluate(()=>document.querySelector('#lo105-review button').click());if(mode==='rejected'||mode==='uncertain')await page.evaluate(()=>window.restoreProgressTransfer());const after=await page.evaluate(key=>localStorage.getItem(key),key),message=await page.locator('#lo105-message').textContent();
    if(mode==='normal'){assert.match(message,/saved locally/i);const rows=JSON.parse(after);assert.deepEqual(rows[0],JSON.parse(before)[0]);assert.equal(rows[1].id,'incoming');await page.reload();await page.waitForFunction(()=>document.getElementById('lo105-file'));assert.equal(await page.evaluate(key=>localStorage.getItem(key),key),after)}
    else if(mode==='uncertain'){assert.match(message,/could not be verified/i);assert.equal(JSON.parse(after)[1].id,'incoming');await page.evaluate(()=>document.querySelector('#lo105-review button').click());assert.equal(await page.evaluate(key=>localStorage.getItem(key),key),after)}
    else{assert.equal(after,before,mode+' preserves the reviewed or newer bytes');assert.match(message,/changed|not saved/i)}
   }
   assert.equal(await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace().workouts)),workoutBefore,'Import never changes workouts');assert.deepEqual(errors,[]);
  }finally{await context.close()}
 }
 console.log('PASS: Exercise transfer preserves unknown, unsupported, newer and uncertain records and rejects ambiguous workout links');
 }finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
