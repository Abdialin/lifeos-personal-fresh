'use strict';
// Isolated component only. No account, personal data or network is contacted.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  const page=await browser.newPage({viewport:{width:393,height:780},isMobile:true,hasTouch:true});
  await page.route('https://synthetic.invalid/**', route=>route.fulfill({status:200,contentType:'text/html',body:'<main id="host"></main>'}));
  await page.goto('https://synthetic.invalid/');
  await page.addScriptTag({path:path.resolve('personal_account_settings_v1.js')});
  await page.evaluate(()=>{
   window.fixture={profile:{username:'synthetic_user',displayName:'Original',revision:1},mode:'ok',calls:[],confirmed:true,invalidations:[]};
   window.make=()=>LifeOSAccountSettingsV1.mount(document.querySelector('#host'),{
    confirmRecovery:()=>window.fixture.confirmed,
    onSessionInvalidated:message=>window.fixture.invalidations.push(message),
    request:async(path,method='GET',body)=>{
     window.fixture.calls.push({path,method});
     if(path==='/profile'&&method==='GET'){if(window.fixture.mode==='profile-network')throw Error('do-not-display-test-secret');return {...window.fixture.profile}}
     if(path==='/profile'&&method==='PUT'){
      if(window.fixture.mode==='conflict'){window.fixture.profile={...window.fixture.profile,displayName:'Changed elsewhere',revision:2};const error=new Error('not-for-display');error.status=409;throw error}
      if(window.fixture.mode==='network')throw Error('do-not-display-test-secret');
      window.fixture.profile={...window.fixture.profile,displayName:body.displayName,revision:body.revision+1};return {ok:true,revision:body.revision+1};
     }
     if(path==='/recovery/codes')return {codes:Array.from({length:8},(_,i)=>'lifeos-'+String(i).repeat(25))};
     if(path==='/password'){
      if(window.fixture.mode==='network')throw Error('do-not-display-test-secret');
      return {changed:true,sessionsRevoked:true,recoveryCodesInvalidated:true};
     }
     throw Error('unexpected');
    }
   });
   window.component=window.make();
  });
  const display=page.locator('[data-account-display]'), status=page.locator('[data-account-status]');
  await page.waitForFunction(()=>document.querySelector('[data-account-status]')?.textContent==='Profile loaded.');
  assert.equal(await display.inputValue(),'Original');
  await display.fill('My draft');await page.evaluate(()=>window.fixture.mode='conflict');
  await page.locator('[data-account-save]').click();await status.getByText(/changed elsewhere/).waitFor();
  assert.equal(await display.inputValue(),'My draft');
  await page.evaluate(()=>window.fixture.mode='ok');await page.locator('[data-account-reload]').click();
  await status.getByText(/Your edit remains/).waitFor();
  assert.equal(await display.inputValue(),'My draft');assert.match(await page.locator('[data-account-server]').innerText(),/Changed elsewhere/);
  await page.locator('[data-account-save]').click();await status.getByText('Profile saved.').waitFor();
  assert.equal(await page.evaluate(()=>window.fixture.profile.displayName),'My draft');
  await page.locator('summary').nth(1).click();await page.locator('[data-account-code-password]').fill('synthetic-password-only');
  await page.evaluate(()=>window.fixture.confirmed=false);const before=await page.evaluate(()=>window.fixture.calls.length);
  await page.locator('[data-account-codes]').click();assert.equal(await page.evaluate(()=>window.fixture.calls.length),before);
  await page.evaluate(()=>window.fixture.confirmed=true);await page.locator('[data-account-codes]').click();
  await status.getByText(/Save these codes privately/).waitFor();
  assert.equal((await page.locator('[data-account-code-output]').inputValue()).split('\n').length,8);
  assert.equal(await page.locator('[data-account-code-password]').inputValue(),'');
  await page.locator('summary').first().click();
  await page.locator('[data-account-current]').fill('synthetic-password-only');
  await page.locator('[data-account-new]').fill('synthetic-new-password');await page.locator('[data-account-confirm]').fill('different-password');
  const beforeMismatch=await page.evaluate(()=>window.fixture.calls.length);
  await page.locator('[data-account-password]').click();assert.equal(await page.evaluate(()=>window.fixture.calls.length),beforeMismatch);
  await page.locator('[data-account-confirm]').fill('synthetic-new-password');await page.evaluate(()=>window.fixture.mode='network');
  await page.locator('[data-account-password]').click();await status.getByText(/not confirmed/).waitFor();
  assert.equal(await page.locator('[data-account-current]').inputValue(),'');assert.equal(await page.locator('[data-account-new]').inputValue(),'');
  assert(!((await status.innerText()).includes('do-not-display-test-secret')));
  await page.locator('[data-account-current]').fill('synthetic-password-only');await page.locator('[data-account-new]').fill('synthetic-new-password');await page.locator('[data-account-confirm]').fill('synthetic-new-password');
  await page.evaluate(()=>window.fixture.mode='ok');await page.locator('[data-account-password]').click();
  await page.waitForFunction(()=>window.fixture.invalidations.length===1);
  assert.equal(await page.locator('.lo-account-settings').count(),0,'Successful password change clears the component and recovery codes');
  assert.match(await page.evaluate(()=>window.fixture.invalidations[0]),/All sessions/);
  await page.evaluate(()=>{window.fixture.mode='ok';window.component=window.make()});
  await page.waitForFunction(()=>document.querySelector('[data-account-status]')?.textContent==='Profile loaded.');
  await page.evaluate(()=>window.component.destroy());assert.equal(await page.locator('.lo-account-settings').count(),0);
  await page.evaluate(()=>{window.fixture.mode='profile-network';window.component=window.make()});
  await status.getByText(/Could not load the profile/).waitFor();
  assert(await page.locator('[data-account-display]').isDisabled());assert(await page.locator('[data-account-reload]').isVisible());
  await page.evaluate(()=>window.fixture.mode='ok');await page.locator('[data-account-reload]').click();await status.getByText('Profile loaded.').waitFor();
  assert.equal(await page.locator('[data-account-display]').inputValue(),'My draft');await page.evaluate(()=>window.component.destroy());
  await page.evaluate(()=>{window.delayed=LifeOSAccountSettingsV1.mount(document.querySelector('#host'),{confirmRecovery:()=>true,onSessionInvalidated:()=>{},request:()=>new Promise(resolve=>window.finishDelayed=resolve)});window.delayed.destroy();window.finishDelayed({username:'late',displayName:'late',revision:1})});
  await page.waitForTimeout(20);assert.equal(await page.locator('.lo-account-settings').count(),0,'A late response cannot restore a signed-out view');
  await page.evaluate(()=>{
   window.recoveryCalls=0;window.recoveryMode='network';window.recovered=[];
   window.recovery=LifeOSAccountSettingsV1.mountRecovery(document.querySelector('#host'),{
    confirmRecovery:()=>true,onRecovered:message=>window.recovered.push(message),
    request:async()=>{window.recoveryCalls++;if(window.recoveryMode==='network')throw Error('do-not-display-test-secret');return {recovered:true,sessionsRevoked:true,recoveryCodesInvalidated:true}}
   });
  });
  async function fillRecovery(){await page.locator('[data-recovery-user]').fill('synthetic_user');await page.locator('[data-recovery-code]').fill('lifeos-'+'0'.repeat(25));await page.locator('[data-recovery-new]').fill('synthetic-new-password');await page.locator('[data-recovery-confirm]').fill('synthetic-new-password')}
  await fillRecovery();await page.locator('[data-recovery-submit]').click();await page.locator('[data-recovery-status]').getByText(/not confirmed/).waitFor();
  assert.equal(await page.locator('[data-recovery-code]').inputValue(),'');assert.equal(await page.locator('[data-recovery-new]').inputValue(),'');
  assert(!((await page.locator('[data-recovery-status]').innerText()).includes('do-not-display-test-secret')));
  await page.evaluate(()=>window.recoveryMode='ok');await fillRecovery();await page.locator('[data-recovery-submit]').click();
  await page.waitForFunction(()=>window.recovered.length===1);assert.equal(await page.locator('.lo-account-recovery').count(),0);
  assert.deepEqual(await page.evaluate(()=>[localStorage.length,sessionStorage.length]),[0,0],'Credentials and recovery codes are never persisted');
  console.log('PASS: isolated account settings preserve conflicts and handle password/recovery operations safely');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
