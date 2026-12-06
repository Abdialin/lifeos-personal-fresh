'use strict';
const {chromium}=require('playwright');
const {execFileSync}=require('node:child_process'),crypto=require('node:crypto'),assert=require('node:assert/strict'),readline=require('node:readline');
const base='https://lifeos-personal-v1-synthetic-verified.onrender.com';
const input=readline.createInterface({input:process.stdin,terminal:false});
input.once('line',async line=>{let secrets=JSON.parse(line);input.close();let browser;
try{
 browser=await chromium.launch({headless:true,proxy:process.env.HTTPS_PROXY?{server:process.env.HTTPS_PROXY}:undefined});
 const a=await browser.newContext(),b=await browser.newContext();
 const login=async c=>{let p=await c.newPage();await p.goto(base+'/login',{waitUntil:'domcontentloaded',timeout:90000});await p.locator('#username').fill(secrets.username);await p.locator('#password').fill(secrets.password);await p.getByRole('button',{name:'Sign in securely'}).click();await p.waitForFunction(()=>window.lifeosReadOnlyWorkspace&&document.body?.classList.contains('lo-ca-ready'),null,{timeout:60000});return p};
 let pageA=await login(a),pageB=await login(b);
 const cookies=await a.cookies(base);const signed=cookies.find(x=>x.httpOnly&&x.secure&&x.sameSite==='Strict');assert(signed,'Secure HttpOnly SameSite Strict session cookie');
 const state=async c=>(await c.request.get(base+'/api/state',{headers:{'X-LifeOS-Token':secrets.token}})).status();assert.equal(await state(a),200);assert.equal(await state(b),200);
 const digest=x=>crypto.createHash('sha256').update(x).digest('hex');
 for(const name of ['index.html','lifeos_unified_analytics.js','personal_day_intelligence_v170.js','personal_health_history_v10.js','personal_storage_rescue_v265.js','personal_exercise_transfer_v105.js','track_concept_a.js','personal_ongoing_timer_v86.js','personal_plan_evidence_v250.js','personal_activity_intelligence_v251.js']){let res=await a.request.get(base+'/'+name);assert.equal(res.status(),200,'Asset available: '+name);assert.equal(digest(await res.body()),digest(execFileSync('git',['show','b6f322e7d947402f96060f0687b13f52385a9162:'+name],{maxBuffer:10_000_000})),'Asset matches commit: '+name);console.log('PASS: deployed source matches '+name)}
 await pageA.goto(base+'/logout',{waitUntil:'domcontentloaded'});await pageA.locator('form[action="/logout"] button[type="submit"]').click();await pageA.waitForURL(/\/login/);await a.addCookies(cookies);assert.equal(await state(a),401,'Revoked copied session is refused');assert.equal(await state(b),200,'Independent session remains valid');
 console.log('PASS: secure synthetic sign-in, independent sessions, logout revocation and copied-cookie refusal');
 await a.close();await b.close();
}catch(e){let message=String(e?.stack||e);for(const x of Object.values(secrets))if(typeof x==='string'&&x)message=message.split(x).join('[redacted]');console.error(message);process.exitCode=1}finally{if(browser)await browser.close()}});
