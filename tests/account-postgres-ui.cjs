'use strict';
// Real account-panel UI + local disposable PostgreSQL. The full LifeOS app
// remains blocked in account mode; this test does not claim workspace sync.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),crypto=require('node:crypto'),path=require('node:path'),{spawn}=require('node:child_process');
const origin='https://synthetic.invalid',random=()=>crypto.randomBytes(24).toString('base64url');
async function startFixture(){
 const neon=process.env.LIFEOS_ACCOUNT_UI_NEON==='1';
 if(neon?process.env.LIFEOS_SYNTHETIC_VERIFY_ENABLED!=='1':process.env.LIFEOS_TEST_DISPOSABLE_POSTGRES!=='1')throw Error('Explicit synthetic database opt-in required');
 const username='demo-'+crypto.randomBytes(6).toString('hex'),password=random();
 const childEnv={...process.env},helper=neon?'tests/account_neon_browser_fixture.py':'tests/account_pg_browser_fixture.py';
 const child=spawn('python3',[path.resolve(helper)],{cwd:process.cwd(),env:childEnv,stdio:['pipe','pipe','ignore']});
 delete childEnv.NEON_API_KEY;
 for(const name of ['NEON_API_KEY','LIFEOS_DATABASE_URL','LIFEOS_TOKEN','LIFEOS_PASSWORD','LIFEOS_USERNAME'])delete process.env[name];
 child.stdin.end(JSON.stringify({username,password})+'\n');
 let port;
 try{
  port=await new Promise((resolve,reject)=>{
   let output='';const timer=setTimeout(()=>reject(Error('Disposable fixture startup timed out')),120000);
   child.stdout.on('data',data=>{output+=data.toString('utf8');if(output.length>64){clearTimeout(timer);return reject(Error('Invalid fixture startup response'))}if(output.includes('\n')){clearTimeout(timer);const n=Number(output.trim());Number.isInteger(n)&&n>0&&n<65536?resolve(n):reject(Error('Invalid fixture port'))}});
   child.once('exit',()=>{clearTimeout(timer);reject(Error('Disposable fixture exited before readiness'))});
  });
  const local='http://127.0.0.1:'+port;
  const response=await fetch(local+'/login',{method:'POST',redirect:'manual',headers:{Origin:local,'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({username,password})});
  const cookie=(response.headers.get('set-cookie')||'').split(';')[0];
  if(response.status!==303||!/^lifeos_browser_v153=/.test(cookie))throw Error('Disposable fixture login failed');
  return {child,local,cookie};
 }catch(error){child.kill('SIGTERM');throw error}
}
async function openPanel(browser,fixture){
 const context=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true}),page=await context.newPage(),errors=[];
 page.on('pageerror',error=>errors.push(error.message));page.on('dialog',dialog=>dialog.accept());
 await context.addInitScript(()=>localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions:[{id:'synthetic-legacy-sentinel'}]})));
 await context.route('**/*',async route=>{
  const req=route.request(),url=new URL(req.url());
  if(url.origin!==origin)return route.abort();
  if(url.pathname.startsWith('/api/account/v117/')){
   const headers={...req.headers(),cookie:fixture.cookie,origin,'sec-fetch-site':'same-origin'};
   try{const response=await route.fetch({url:fixture.local+url.pathname+url.search,headers});return route.fulfill({response})}catch{return route.abort()}
  }
  if(url.pathname==='/personal_account_settings_v1.js'||url.pathname==='/personal_account_friends_v118.js')return route.fulfill({path:path.resolve('.'+url.pathname)});
  if(url.pathname==='/')return route.fulfill({status:200,contentType:'text/html',body:'<!doctype html><main><div id="lo14SettingsHub"></div><div id="lo32FriendHub"></div></main><script src="/personal_account_settings_v1.js"></script><script src="/personal_account_friends_v118.js"></script>'});
  return route.abort();
 });
 await page.goto(origin+'/');await page.waitForFunction(()=>document.querySelector('#lo118-account')&&!document.querySelector('#lo118-account').hidden);
 await page.locator('#lo118-account summary').first().click();
 return {context,page,errors};
}
async function register(page,user,password,display){
 await page.locator('#lo118-name').fill(user);await page.locator('#lo118-display').fill(display);await page.locator('#lo118-pass').fill(password);await page.locator('#lo118-register').click();
 await page.waitForFunction(()=>document.querySelector('#lo118-status')?.textContent.includes('account created'));
}
async function login(page,user,password){
 await page.locator('#lo118-name').fill(user);await page.locator('#lo118-pass').fill(password);await page.locator('#lo118-login').click();
 await page.waitForFunction(()=>document.querySelector('[data-account-status]')?.textContent==='Profile loaded.');
}
(async()=>{
 let fixture,browser;const contexts=[];
 try{
  fixture=await startFixture();browser=await chromium.launch({headless:true});
  const a=await openPanel(browser,fixture),b=await openPanel(browser,fixture);contexts.push(a.context,b.context);
  const alice='alice_'+crypto.randomBytes(5).toString('hex'),bob='bob_'+crypto.randomBytes(5).toString('hex');
  const alicePassword=random(),bobPassword=random(),recoveredPassword=random();
  await register(a.page,alice,alicePassword,'Synthetic Alice');await register(b.page,bob,bobPassword,'Synthetic Bob');
  await login(a.page,alice,alicePassword);await login(b.page,bob,bobPassword);
  assert.equal(await a.page.locator('[data-account-display]').inputValue(),'Synthetic Alice');
  assert.equal(await b.page.locator('[data-account-display]').inputValue(),'Synthetic Bob');
  await a.page.locator('[data-account-display]').fill('Alice updated');await a.page.locator('[data-account-save]').click();await a.page.locator('[data-account-status]').getByText('Profile saved.').waitFor();
  assert.equal(await b.page.locator('[data-account-display]').inputValue(),'Synthetic Bob','Another account is unchanged');
  await b.page.locator('#lo118-logout').click();await login(b.page,alice,alicePassword);
  await b.page.locator('[data-account-display]').fill('Alice from second browser');await b.page.locator('[data-account-save]').click();await b.page.locator('[data-account-status]').getByText('Profile saved.').waitFor();
  await a.page.locator('[data-account-display]').fill('Unsaved Alice draft');await a.page.locator('[data-account-save]').click();await a.page.locator('[data-account-status]').getByText(/changed elsewhere/).waitFor();
  assert.equal(await a.page.locator('[data-account-display]').inputValue(),'Unsaved Alice draft');
  await a.page.locator('[data-account-reload]').click();await a.page.locator('[data-account-status]').getByText(/Your edit remains/).waitFor();
  assert.match(await a.page.locator('[data-account-server]').innerText(),/Alice from second browser/);
  assert.equal(await a.page.locator('[data-account-display]').inputValue(),'Unsaved Alice draft');
  await b.page.locator('.lo-account-settings summary').nth(1).click();await b.page.locator('[data-account-code-password]').fill(alicePassword);await b.page.locator('[data-account-codes]').click();
  await b.page.locator('[data-account-status]').getByText(/Save these codes privately/).waitFor();
  const codes=(await b.page.locator('[data-account-code-output]').inputValue()).split('\n');assert.equal(codes.length,8);
  await b.page.locator('#lo118-logout').click();await b.page.locator('#lo118-recovery-disclosure summary').click();
  await b.page.locator('[data-recovery-user]').fill(alice);await b.page.locator('[data-recovery-code]').fill(codes[0]);
  await b.page.locator('[data-recovery-new]').fill(recoveredPassword);await b.page.locator('[data-recovery-confirm]').fill(recoveredPassword);await b.page.locator('[data-recovery-submit]').click();
  await b.page.waitForFunction(()=>document.querySelector('#lo118-status')?.textContent.includes('Account recovered'));
  await a.page.locator('[data-account-save]').click();await a.page.waitForFunction(()=>document.querySelector('#lo118-status')?.textContent.includes('was revoked'));
  assert.equal(await a.page.locator('.lo-account-settings').count(),0,'Recovery revokes another browser session');
  await login(b.page,alice,recoveredPassword);assert.equal(await b.page.locator('[data-account-display]').inputValue(),'Alice from second browser');
  await b.page.locator('#lo118-logout').click();await login(b.page,bob,bobPassword);assert.equal(await b.page.locator('[data-account-display]').inputValue(),'Synthetic Bob');
  for(const item of [a,b]){
   assert.deepEqual(await item.page.evaluate(()=>JSON.parse(localStorage.getItem('lifeos-live-v1'))),{version:1,sessions:[{id:'synthetic-legacy-sentinel'}]});
   assert.deepEqual(item.errors,[]);
  }
 }finally{
  for(const context of contexts)await context.close();if(browser)await browser.close();
  if(fixture?.child){
   const child=fixture.child;
   const result=child.exitCode!==null||child.signalCode!==null?{code:child.exitCode,signal:child.signalCode}:await new Promise(resolve=>{
    const timer=setTimeout(()=>{child.kill('SIGKILL');resolve({code:null,signal:'timeout'})},5000);
    child.once('exit',(code,signal)=>{clearTimeout(timer);resolve({code,signal})});child.kill('SIGTERM');
   });
   if(result.code!==0)throw Error('Synthetic fixture did not shut down cleanly');
  }
 }
 console.log('PASS: account profile conflicts, recovery and session revocation through browser UI and '+(process.env.LIFEOS_ACCOUNT_UI_NEON==='1'?'synthetic Neon':'disposable PostgreSQL'));
 console.log('NOTE: the full LifeOS account workspace, offline sync and hosted deployment remain unverified.');
})().catch(error=>{const frames=String(error?.stack||'').split('\n').slice(1).map(line=>line.match(/account-postgres-ui\.cjs:\d+:\d+/)?.[0]).filter(Boolean);console.error('Disposable account browser integration failed; details withheld.',frames.join(', '));process.exitCode=1});
