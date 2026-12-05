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
  if(['/personal_account_settings_v1.js','/personal_account_friends_v118.js','/personal_account_workspace_client_v1.js','/personal_account_vault_v1.js','/personal_account_durable_workspace_v1.js'].includes(url.pathname))return route.fulfill({path:path.resolve('.'+url.pathname)});
  if(url.pathname==='/')return route.fulfill({status:200,contentType:'text/html',body:'<!doctype html><main><div id="lo14SettingsHub"></div><div id="lo32FriendHub"></div></main><script src="/personal_account_settings_v1.js"></script><script src="/personal_account_friends_v118.js"></script><script src="/personal_account_workspace_client_v1.js"></script><script src="/personal_account_vault_v1.js"></script><script src="/personal_account_durable_workspace_v1.js"></script>'});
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
 try{await page.waitForFunction(()=>document.querySelector('[data-account-status]')?.textContent==='Profile loaded.')}catch(error){const value=await page.locator('#lo118-status').innerText();console.error('Synthetic login failure category:',/Too many attempts/i.test(value)?'rate-limited':/Invalid credentials/i.test(value)?'invalid-credentials':'other');throw error}
}
async function verifyWorkspaceClient(page,alice,alicePassword,bob,bobPassword){
 // The browser runs the unmounted sync core against the real HTTP account API.
 // This does not enable or test the full LifeOS workspace, offline persistence,
 // or local-storage isolation. Synthetic credentials and tokens stay in memory.
 await page.evaluate(async({alice,alicePassword,bob,bobPassword})=>{
  const check=(condition,message)=>{if(!condition)throw Error(message)};
  async function call(token,path,method='GET',body){
   const headers={'Content-Type':'application/json'};if(token)headers.Authorization='Bearer '+token;
   const response=await fetch('/api/account/v117'+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body)});
   if(!response.ok){const error=Error('Account request failed');error.status=response.status;throw error}
   return response.json();
  }
  const aliceToken=(await call(null,'/login','POST',{username:alice,password:alicePassword})).token;
  const bobToken=(await call(null,'/login','POST',{username:bob,password:bobPassword})).token;
  const aliceRequest=(path,method,body)=>call(aliceToken,path,method,body);
  const bobRequest=(path,method,body)=>call(bobToken,path,method,body);
  let lose=true;const uncertain=async(path,method,body)=>{const response=await aliceRequest(path,method,body);if(method==='PUT'&&lose){lose=false;throw Error('Synthetic lost acknowledgement')}return response};
  const first=LifeOSAccountWorkspaceClientV1.create(uncertain),stale=LifeOSAccountWorkspaceClientV1.create(aliceRequest),other=LifeOSAccountWorkspaceClientV1.create(bobRequest);
  await first.open();await stale.open();await other.open();
  const data=name=>({version:1,sessions:[{id:name,name}],schedule:[],workouts:[],meals:[],habitChecks:[]});
  first.edit(data('Alice original'));let uncertainSeen=false;try{await first.save()}catch(error){uncertainSeen=error.code==='uncertain'}
  check(uncertainSeen&&first.state().pending,'A lost acknowledgement must retain its operation');
  first.edit(data('Alice later'));await first.save();check(first.state().phase==='dirty','Later edits must remain unsaved after retry');
  stale.edit(data('Alice stale'));let conflict=false;try{await stale.save()}catch(error){conflict=error.code==='conflict'}
  check(conflict&&stale.state().data.sessions[0].name==='Alice stale','A stale browser must keep its draft');
  check((await stale.inspectConflict()).data.sessions[0].name==='Alice original','Review must show the saved workspace');
  await first.save();other.edit(data('Bob private'));await other.save();
  const a=await aliceRequest('/workspace','GET'),b=await bobRequest('/workspace','GET');
  check(a.revision===2&&a.data.sessions[0].name==='Alice later','Alice workspace must persist once per operation');
  check(b.revision===1&&b.data.sessions[0].name==='Bob private','Bob workspace must remain independent');
  const persisted=JSON.stringify([...Object.values(localStorage),...Object.values(sessionStorage)]);
  check(!persisted.includes(aliceToken)&&!persisted.includes(bobToken),'Account tokens must not enter browser storage');
 },{alice,alicePassword,bob,bobPassword});
}
async function verifyDurableWorkspace(page,bob,bobPassword){
 // The vault recovery secret is distinct from the server account password.
 // This unmounted fixture never reads the existing LifeOS local stores.
 const vaultSecret='lifeos-vault-'+crypto.randomBytes(32).toString('base64url'),nextPassword=random(),alice='durable_'+crypto.randomBytes(5).toString('hex'),alicePassword=random();
 await page.evaluate(async({alice,alicePassword,bob,bobPassword,vaultSecret,nextPassword})=>{
  const check=(condition,message)=>{if(!condition)throw Error(message)};
  async function call(token,path,method='GET',body){
   const headers={'Content-Type':'application/json'};if(token)headers.Authorization='Bearer '+token;
   const response=await fetch('/api/account/v117'+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body)});
   if(!response.ok){const error=Error('Account request failed');error.status=response.status;throw error}return response.json();
  }
  await call(null,'/register','POST',{username:alice,password:alicePassword,displayName:'Synthetic durable user'});
  let aliceToken=(await call(null,'/login','POST',{username:alice,password:alicePassword})).token;
  const bobToken=(await call(null,'/login','POST',{username:bob,password:bobPassword})).token;
  const accountId=(await call(aliceToken,'/profile')).accountId;
  let lose=true;const request=async(path,method,body)=>{const response=await call(aliceToken,path,method,body);if(method==='PUT'&&lose){lose=false;throw Error('Synthetic lost acknowledgement')}return response};
  let journal=await LifeOSAccountDurableWorkspaceV1.createNew({accountId,vaultSecret,request});
  const original=await journal.state();check(original.serverRevision===0&&original.draft===null,'Expected an empty synthetic account');
  const draft={version:1,sessions:[{id:'durable',name:'Synthetic durable draft'}],schedule:[],workouts:[],meals:[],habitChecks:[]};
  await journal.edit((await journal.state()).localRevision,draft);let uncertain=false;try{await journal.sync()}catch(error){uncertain=error.code==='uncertain'}
  check(uncertain&&(await journal.state()).pending,'Uncertain operation must be encrypted locally');journal.close();
  journal=await LifeOSAccountDurableWorkspaceV1.openExisting({accountId,vaultSecret,request});
  const saved=await journal.sync();check(saved.serverRevision===1&&!saved.pending&&!saved.dirty,'Replay must acknowledge the original operation once');
  const revised={...draft,sessions:[{id:'durable',name:'Synthetic draft before recovery'}]};await journal.edit((await journal.state()).localRevision,revised);
  const codes=Array.from({length:8},()=>{const bytes=crypto.getRandomValues(new Uint8Array(24));return 'lifeos-'+btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')});const recoveryStatus=await call(aliceToken,'/recovery/codes/status');await call(aliceToken,'/recovery/codes/prepared','POST',{currentPassword:alicePassword,expectedRevision:recoveryStatus.revision,codes});
  await call(null,'/recover','POST',{username:alice,code:codes[0],newPassword:nextPassword});
  let expired=false;try{await journal.sync()}catch(error){expired=error.code==='uncertain'}
  check(expired&&(await journal.state()).pending,'Revoked session must preserve the encrypted pending draft');journal.close();
  journal=await LifeOSAccountDurableWorkspaceV1.openExisting({accountId,vaultSecret,request});
  check((await journal.state()).draft.sessions[0].name==='Synthetic draft before recovery','Separate local recovery secret must reopen the draft');
  aliceToken=(await call(null,'/login','POST',{username:alice,password:nextPassword})).token;
  check((await call(aliceToken,'/profile')).accountId===accountId,'Recovery must preserve the account identity');
  const recovered=await journal.sync();check(recovered.serverRevision===2&&!recovered.pending&&!recovered.dirty,'Recovered session must synchronize the retained draft');journal.close();
  const a=await call(aliceToken,'/workspace'),b=await call(bobToken,'/workspace');
  check(a.revision===2&&a.data.sessions[0].name==='Synthetic draft before recovery','Alice recovered draft must persist');
  check(b.revision===1&&b.data.sessions[0].name==='Bob private','Bob workspace must remain independent');
  const stored=JSON.stringify([...Object.values(localStorage),...Object.values(sessionStorage)]);
  check(!stored.includes(aliceToken)&&!stored.includes(bobToken)&&!stored.includes(vaultSecret),'Tokens and local recovery secret must not enter browser key-value storage');
 },{alice,alicePassword,bob,bobPassword,vaultSecret,nextPassword});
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
  await b.page.locator('[data-account-code-ack]').check();await b.page.locator('[data-account-code-activate]').click();await b.page.locator('[data-account-status]').getByText(/New recovery codes activated/).waitFor();
  await b.page.locator('#lo118-logout').click();await b.page.locator('#lo118-recovery-disclosure summary').click();
  await b.page.locator('[data-recovery-user]').fill(alice);await b.page.locator('[data-recovery-code]').fill(codes[0]);
  await b.page.locator('[data-recovery-new]').fill(recoveredPassword);await b.page.locator('[data-recovery-confirm]').fill(recoveredPassword);await b.page.locator('[data-recovery-submit]').click();
  await b.page.waitForFunction(()=>document.querySelector('#lo118-status')?.textContent.includes('Account recovered'));
  await a.page.locator('[data-account-save]').click();await a.page.waitForFunction(()=>document.querySelector('#lo118-status')?.textContent.includes('was revoked'));
  assert.equal(await a.page.locator('.lo-account-settings').count(),0,'Recovery revokes another browser session');
  await login(b.page,alice,recoveredPassword);assert.equal(await b.page.locator('[data-account-display]').inputValue(),'Alice from second browser');
  // Simulate an interrupted sign-out at the browser boundary. The panel must
  // clear the local session while warning that server revocation is uncertain.
  const failLogout=route=>route.abort('failed');await b.context.route(origin+'/api/account/v117/logout',failLogout);
  await b.page.locator('#lo118-logout').click();await b.page.waitForFunction(()=>/Server sign-out was not confirmed/.test(document.querySelector('#lo118-status')?.textContent||''));
  assert(await b.page.locator('#lo118-auth').isVisible());assert.match(await b.page.locator('#lo118-status').innerText(),/may remain active until it expires/);
  await b.context.unroute(origin+'/api/account/v117/logout',failLogout);
  // A separate account keeps this password-change scenario below the real
  // per-account sign-in limit without relaxing the server's security controls.
  const carla='carla_'+crypto.randomBytes(5).toString('hex'),carlaPassword=random(),changedPassword=random();
  await register(b.page,carla,carlaPassword,'Synthetic Carla');
  await login(b.page,carla,carlaPassword);await login(a.page,carla,carlaPassword);
  await b.page.locator('.lo-account-settings summary').first().click();
  await b.page.locator('[data-account-current]').fill(carlaPassword);await b.page.locator('[data-account-new]').fill(changedPassword);await b.page.locator('[data-account-confirm]').fill(changedPassword);
  await b.page.locator('[data-account-password]').click();await b.page.waitForFunction(()=>document.querySelector('#lo118-status')?.textContent.includes('Password changed'));
  assert(await b.page.locator('#lo118-auth').isVisible(),'Password change signs out its own session');
  await a.page.locator('[data-account-display]').fill('Synthetic revoked draft');await a.page.locator('[data-account-save]').click();
  await a.page.waitForFunction(()=>document.querySelector('#lo118-status')?.textContent.includes('was revoked'));
  assert.equal(await a.page.locator('.lo-account-settings').count(),0,'Password change revokes another browser session');
  await a.page.locator('#lo118-pass').fill(carlaPassword);await a.page.locator('#lo118-login').click();
  await a.page.waitForFunction(()=>/Invalid credentials/.test(document.querySelector('#lo118-status')?.textContent||''));assert(await a.page.locator('#lo118-auth').isVisible());
  await login(b.page,carla,changedPassword);assert.equal(await b.page.locator('[data-account-display]').inputValue(),'Synthetic Carla');
  await b.page.locator('#lo118-logout').click();await b.page.waitForFunction(()=>/server session revoked/i.test(document.querySelector('#lo118-status')?.textContent||''));
  await login(b.page,bob,bobPassword);assert.equal(await b.page.locator('[data-account-display]').inputValue(),'Synthetic Bob');
  await verifyWorkspaceClient(a.page,alice,recoveredPassword,bob,bobPassword);
  await verifyDurableWorkspace(a.page,bob,bobPassword);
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
 console.log('PASS: account profile, recovery, session revocation and unmounted encrypted workspace journal through browser and '+(process.env.LIFEOS_ACCOUNT_UI_NEON==='1'?'synthetic Neon':'disposable PostgreSQL'));
 console.log('NOTE: the full LifeOS account workspace, offline sync and hosted deployment remain unverified.');
})().catch(error=>{const frames=String(error?.stack||'').split('\n').slice(1).map(line=>line.match(/account-postgres-ui\.cjs:\d+:\d+/)?.[0]).filter(Boolean);console.error('Disposable account browser integration failed; details withheld.',frames.join(', '));process.exitCode=1});
