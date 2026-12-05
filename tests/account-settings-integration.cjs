'use strict';
// Current opt-in account panel with mocked synthetic HTTP; not full workspace sync.
const { chromium }=require('playwright');
const assert=require('node:assert/strict'),path=require('node:path');
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  for(const mode of ['legacy','postgres']){
   const context=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true});
   try{
    const page=await context.newPage();
    await page.route('https://synthetic.invalid/**',route=>route.fulfill({status:200,contentType:'text/html',body:'<main><div id="lo14SettingsHub"></div><div id="lo32FriendHub"></div></main>'}));
    await page.goto('https://synthetic.invalid/');
    await page.evaluate(mode=>{
     window.fx={mode,calls:[],migration:0};window.confirm=()=>true;
     window.LifeOSMigrationV119={mount:()=>window.fx.migration++,clear:()=>{}};
     window.fetch=async(url,options={})=>{
      const target=String(url),method=options.method||'GET';let body=null;
      if(options.body)body=JSON.parse(options.body);window.fx.calls.push({target,method,body});
      let response={};
      if(target.endsWith('/status'))response=mode==='postgres'?{enabled:true,capabilities:['profile-security-v1']}:{enabled:true};
      else if(target.endsWith('/register'))response={created:true};
      else if(target.endsWith('/login')){if(window.fx.delayLogin)await new Promise(resolve=>window.fx.releaseLogin=resolve);response={token:'synthetic-token-never-real',expiresIn:43200}}
      else if(target.endsWith('/profile')&&method==='GET')response={username:'synthetic_user',displayName:'Synthetic',revision:1};
      else if(target.endsWith('/profile')&&method==='PUT'){if(window.fx.rejectProfile)return new Response('{}',{status:403});response={ok:true,revision:2}}
      else if(target.endsWith('/password'))response={changed:true,sessionsRevoked:true,recoveryCodesInvalidated:true};
      else if(target.endsWith('/logout'))response={signedOut:true};
      else return new Response('{}',{status:404});
      return new Response(JSON.stringify(response),{status:200,headers:{'Content-Type':'application/json'}});
     };
    },mode);
    await page.addScriptTag({path:path.resolve('personal_account_settings_v1.js')});
    await page.addScriptTag({path:path.resolve('personal_account_friends_v118.js')});
    await page.locator('#lo118-account').waitFor({state:'attached'});
    await page.waitForFunction(()=>!document.querySelector('#lo118-account').hidden);
    await page.locator('#lo118-account summary').first().click();
    await page.locator('#lo118-name').fill('synthetic_user');await page.locator('#lo118-pass').fill('synthetic-password-only');
    if(mode==='postgres')await page.locator('#lo118-display').fill('Synthetic');
    await page.locator('#lo118-register').click();
    await page.waitForFunction(()=>document.querySelector('#lo118-status')?.textContent.includes('account created'));
    const fields=await page.evaluate(()=>window.fx.calls.find(x=>x.target.endsWith('/register')).body);
    assert.deepEqual(Object.keys(fields).sort(),mode==='postgres'?['displayName','password','username']:['password','username']);
    assert.equal(await page.locator('#lo118-pass').inputValue(),'');
    await page.locator('#lo118-pass').fill('synthetic-password-only');await page.locator('#lo118-login').click();
    await page.waitForFunction(()=>!document.querySelector('#lo118-logged').hidden);
    if(mode==='legacy'){
     assert.equal(await page.locator('#lo118-social').isHidden(),false,'Legacy Friends remains available');
     assert.equal(await page.evaluate(()=>window.fx.migration),1);
    }else{
     assert.equal(await page.locator('#lo118-social').isHidden(),true,'Unsupported PostgreSQL Friends actions stay hidden');
     await page.locator('[data-account-display]').waitFor({state:'visible'});
     await page.waitForFunction(()=>document.querySelector('[data-account-display]')?.value==='Synthetic');
     assert.equal(await page.evaluate(()=>window.fx.migration),0,'Legacy migration cannot silently run in PostgreSQL mode');
     await page.locator('[data-account-display]').fill('Edited synthetic');await page.locator('[data-account-save]').click();
     await page.locator('[data-account-status]').getByText('Profile saved.').waitFor();
     await page.locator('.lo-account-settings summary').first().click();
     await page.locator('[data-account-current]').fill('synthetic-password-only');await page.locator('[data-account-new]').fill('synthetic-new-password');await page.locator('[data-account-confirm]').fill('synthetic-new-password');
     await page.locator('[data-account-password]').click();
     await page.waitForFunction(()=>document.querySelector('#lo118-status')?.textContent.includes('Password changed'));
     assert.equal(await page.locator('.lo-account-settings').count(),0,'Password change destroys account controls');
     assert.equal(await page.locator('#lo118-auth').isHidden(),false,'Password change requires sign-in');
     assert.equal(await page.locator('#lo118-recovery-disclosure').isHidden(),false,'Recovery is available while signed out');
     await page.locator('#lo118-pass').fill('synthetic-new-password');await page.locator('#lo118-login').click();
     await page.waitForFunction(()=>document.querySelector('[data-account-display]')?.value==='Synthetic');
     await page.evaluate(()=>window.fx.rejectProfile=true);await page.locator('[data-account-display]').fill('Revoked edit');await page.locator('[data-account-save]').click();
     await page.waitForFunction(()=>document.querySelector('#lo118-status')?.textContent.includes('was revoked'));
     assert.equal(await page.locator('.lo-account-settings').count(),0,'Revoked sessions clear account controls');
     await page.evaluate(()=>window.fx.rejectProfile=false);await page.locator('#lo118-pass').fill('synthetic-new-password');await page.locator('#lo118-login').click();
     await page.waitForFunction(()=>document.querySelector('[data-account-display]')?.value==='Synthetic');
     await page.evaluate(()=>{window.realNow=Date.now;Date.now=()=>window.realNow()+13*60*60*1000});
     await page.locator('[data-account-display]').fill('Expired edit');await page.locator('[data-account-save]').click();
     await page.waitForFunction(()=>document.querySelector('#lo118-status')?.textContent.includes('session expired'));
     assert.equal(await page.locator('.lo-account-settings').count(),0,'Expired sessions clear account controls');
     await page.evaluate(()=>{Date.now=window.realNow});
     await page.evaluate(()=>{window.fx.delayLogin=true});await page.locator('#lo118-pass').fill('synthetic-password-only');await page.locator('#lo118-login').click();
     await page.waitForFunction(()=>typeof window.fx.releaseLogin==='function');await page.evaluate(()=>{window.dispatchEvent(new Event('pagehide'));window.fx.releaseLogin()});
     await page.waitForFunction(()=>window.fx.calls.some(call=>call.target.endsWith('/logout')));
     assert.equal(await page.locator('#lo118-auth').isHidden(),false,'A late login cannot restore a signed-out view');
     assert.equal(await page.locator('.lo-account-settings').count(),0,'A late login cannot remount private account controls');
    }
    await page.evaluate(()=>window.dispatchEvent(new Event('pagehide')));
    assert.equal(await page.locator('.lo-account-settings').count(),0);
    assert.deepEqual(await page.evaluate(()=>[localStorage.length,sessionStorage.length]),[0,0]);
   }finally{await context.close()}
  }
  console.log('PASS: capability-gated profile security and legacy account/Friends compatibility');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
