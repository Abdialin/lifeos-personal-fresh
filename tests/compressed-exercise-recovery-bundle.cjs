'use strict';
// Reviewed recovery of synthetic exercise details; all traffic is intercepted.
const {chromium}=require('playwright'),pako=require('pako'),codec=require('../personal_compressed_checkpoint_v1.js'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd(),origin='https://lifeos-preview.local',key='lifeos.personal.exercise-progress.v100';
const serve=route=>{const req=route.request(),u=new URL(req.url()),f=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));return u.origin===origin&&req.method()==='GET'&&f.startsWith(root+path.sep)&&fs.existsSync(f)&&fs.statSync(f).isFile()?route.fulfill({path:f}):route.fulfill({status:404,body:'offline synthetic fixture'})};
(async()=>{const browser=await chromium.launch({headless:true});try{
 for(const mode of ['normal','race','stale','workout-changed','blocked','duplicate-workout','rejected','uncertain'])for(const theme of (mode==='normal'?['dark','light']:['dark'])){
  const context=await browser.newContext({viewport:theme==='dark'?{width:320,height:480}:{width:393,height:780},isMobile:true,hasTouch:true}),page=await context.newPage(),errors=[];page.setDefaultTimeout(10000);
  try{
   page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());await page.route('**/*',serve);
   await page.addInitScript(({key,mode})=>{if(localStorage.getItem('exercise-recovery-fixture'))return;const workout={id:'w',date:'2026-11-25',type:'Gym',minutes:60},entry={id:'existing',workoutId:'w',exercise:'Original',date:'2026-11-25',sets:3,reps:5,load:20,legacy:{keep:true}};localStorage.setItem(key,JSON.stringify([entry]));localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions:[],events:[],schedule:[],todos:[],goals:[],workouts:mode==='duplicate-workout'?[workout,{...workout}]:[workout],meals:[],personalLogs:[]}));localStorage.setItem('exercise-recovery-fixture','1')},{key,mode});
   await page.goto(origin+'/');await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace&&document.body?.classList.contains('lo-ca-ready'));
   if(theme==='light')await page.evaluate(()=>document.querySelector('.lifeos-theme-toggle').click());
   await page.locator('#lifeosNavigation [data-view="schedule"]').click();await page.waitForSelector('#lifeosPlanOverview[data-ready="true"]');await page.locator('.pov-settings summary').click();await page.locator('[data-pov-settings]').click();await page.waitForFunction(()=>document.body.dataset.lifeosView==='settings');
   const cloud=page.locator('#cloudSyncPanel'),toggle=cloud.locator('.lo-advanced-toggle');if(await toggle.getAttribute('aria-expanded')==='false')await toggle.click();if(!await page.locator('#recoveryTools').evaluate(el=>el.open))await page.locator('#recoveryTools > summary').click();
   const transfer=page.locator('#recoveryTools #lo105-transfer');await transfer.waitFor({state:'visible',timeout:5000});await transfer.locator('summary').click();
   const beforeWorkout=await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace().workouts));let before=await page.evaluate(key=>localStorage.getItem(key),key);
   const rows=[{id:'incoming',workoutId:'w',exercise:'Squat',date:'2026-11-25',sets:3,reps:8,load:30},{id:'existing',workoutId:'w',exercise:'Conflicting original',date:'2026-11-25',sets:1,reps:1,load:null},{id:'unmatched',workoutId:'missing',exercise:'Missing workout',date:'2026-11-25',sets:3,reps:8,load:30},{id:'unknown',workoutId:'w',exercise:'Future fields',date:'2026-11-25',sets:3,reps:8,load:30,future:{preserve:true}},{id:' ',workoutId:'w',exercise:'Invalid ID',date:'2026-11-25',sets:3,reps:8,load:30},{id:'numeric-string',workoutId:'w',exercise:'Old value',date:'2026-11-25',sets:'3',reps:8,load:30}];
   const bundle={format:'lifeos-recovery-v1',workspace:{version:1,sessions:[],events:[],schedule:[],todos:[]},localPreferencesRaw:{exerciseProgress:JSON.stringify(rows)}};
   if(mode==='race'){
    await page.evaluate(()=>{const original=File.prototype.text;File.prototype.text=function(){const result=original.call(this);return this.name==='slow.json'?new Promise((resolve,reject)=>setTimeout(()=>result.then(resolve,reject),900)):result}});
    const slow=structuredClone(bundle);slow.localPreferencesRaw.exerciseProgress=JSON.stringify([{...rows[0],id:'older-file'}]);
    await page.locator('#lo105-file').setInputFiles({name:'slow.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(codec.packBundle(slow,pako)))});
   }
   await page.locator('#lo105-file').setInputFiles({name:'synthetic-recovery.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(codec.packBundle(bundle,pako)))});
   await page.waitForFunction(()=>/supplied|need review|Unsupported/.test(document.getElementById('lo105-review')?.textContent+' '+document.getElementById('lo105-message')?.textContent));
   assert.equal(await page.evaluate(key=>localStorage.getItem(key),key),before,'Review does not change saved details');
   const review=page.locator('#lo105-review');if(mode==='duplicate-workout'){assert.equal(await review.locator('input').count(),0,'Ambiguous workout IDs cannot be imported');assert.equal(await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace().workouts)),beforeWorkout);assert.deepEqual(errors,[]);continue}
   assert.match(await review.innerText(),/6 supplied · 1 eligible · 1 without matching workouts · 1 duplicates · 3 invalid/);
   if(mode==='normal'&&process.env.EXERCISE_RECOVERY_CAPTURE_DIR){fs.mkdirSync(process.env.EXERCISE_RECOVERY_CAPTURE_DIR,{recursive:true});await review.scrollIntoViewIfNeeded();await page.screenshot({path:path.join(process.env.EXERCISE_RECOVERY_CAPTURE_DIR,'exercise-recovery-'+theme+'.png')})}
   if(mode==='race'){await page.waitForTimeout(1200);assert.equal(await review.locator('input[value="older-file"]').count(),0,'An older file read cannot replace the latest review')}
   await review.locator('input[value="incoming"]').check();
   if(mode==='stale')before=await page.evaluate(key=>{const rows=JSON.parse(localStorage.getItem(key));rows.push({...rows[0],id:'newer'});const raw=JSON.stringify(rows);localStorage.setItem(key,raw);return raw},key);
   if(mode==='workout-changed')await page.evaluate(()=>{window.originalSyntheticWorkspace=window.lifeosReadOnlyWorkspace;window.lifeosReadOnlyWorkspace=()=>{const copy=window.originalSyntheticWorkspace();copy.workouts[0].date='2026-11-26';return copy}});
   if(mode==='blocked')await page.evaluate(()=>{window.lifeosRecoveryBlocked=true});
   if(mode==='rejected'||mode==='uncertain')await page.evaluate(({key,mode})=>{const old=Storage.prototype.setItem;window.restoreSyntheticExerciseWrite=()=>Storage.prototype.setItem=old;Storage.prototype.setItem=function(k,v){if(k!==key)return old.call(this,k,v);if(mode==='rejected')throw Error('synthetic prewrite failure');old.call(this,k,v);throw Error('synthetic postwrite failure')}},{key,mode});
   await review.getByRole('button',{name:'Import selected matched details'}).click();if(mode==='rejected'||mode==='uncertain')await page.evaluate(()=>window.restoreSyntheticExerciseWrite());
   const after=await page.evaluate(key=>localStorage.getItem(key),key),message=await page.locator('#lo105-message').textContent();
   if(mode==='normal'||mode==='race'){assert.match(message,/saved locally/i);const saved=JSON.parse(after);assert.deepEqual(saved[0],JSON.parse(before)[0]);assert.deepEqual(saved[1],rows[0]);await page.reload();await page.waitForFunction(()=>document.getElementById('lo105-file'));assert.equal(await page.evaluate(key=>localStorage.getItem(key),key),after)}
   else if(mode==='uncertain'){assert.match(message,/could not be verified/i);assert.equal(JSON.parse(after)[1].id,'incoming');await review.getByRole('button',{name:'Import selected matched details'}).click();assert.equal(await page.evaluate(key=>localStorage.getItem(key),key),after)}
   else{assert.equal(after,before,mode+' leaves existing bytes intact');assert.match(message,mode==='blocked'?/recovery review/i:/changed|not saved/i)}
   if(mode==='workout-changed')await page.evaluate(()=>{window.lifeosReadOnlyWorkspace=window.originalSyntheticWorkspace;delete window.originalSyntheticWorkspace});
   if(mode==='blocked')await page.evaluate(()=>{window.lifeosRecoveryBlocked=false});
   assert.equal(await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace().workouts)),beforeWorkout,'Recovery never changes workouts');assert.deepEqual(errors,[]);
  }finally{await context.close()}
 }
 console.log('PASS: compressed bundle  reviewed recovery of matching exercise details preserves existing and unknown records, rejects stale or ambiguous data, and handles failed writes');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
