/* Isolated account settings component. No credentials or recovery codes are
 * persisted or logged. The caller owns the session and trusted HTTPS request. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.LifeOSAccountSettingsV1=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
function mount(host, options){
  if(!host||!options||typeof options.request!=='function'||typeof options.onSessionInvalidated!=='function')throw Error('Account settings unavailable');
  const section=host.ownerDocument.createElement('section');
  section.className='lo-account-settings';
  section.innerHTML='<h3>Profile and security</h3>'+
    '<p data-account-user></p><label>Display name<input data-account-display class="field" maxlength="80" autocomplete="name"></label>'+
    '<button type="button" class="btn primary" data-account-save>Save profile</button> '+
    '<button type="button" class="btn outline" data-account-reload hidden>Check saved profile</button><p data-account-server hidden></p>'+
    '<details><summary>Change password</summary><label>Current password<input data-account-current class="field" type="password" autocomplete="current-password" maxlength="128"></label>'+
    '<label>New password<input data-account-new class="field" type="password" autocomplete="new-password" minlength="12" maxlength="128"></label>'+
    '<label>Confirm new password<input data-account-confirm class="field" type="password" autocomplete="new-password" minlength="12" maxlength="128"></label>'+
    '<button type="button" class="btn primary" data-account-password>Change password</button></details>'+
    '<details><summary>Recovery codes</summary><p>Save new codes privately before activation. Previous codes remain valid until activation. Each code can be used once.</p>'+
    '<label>Current password<input data-account-code-password class="field" type="password" autocomplete="current-password" maxlength="128"></label>'+
    '<button type="button" class="btn outline" data-account-codes>Prepare recovery codes</button>'+
    '<label data-account-code-label hidden>Save these codes securely<textarea data-account-code-output class="field" readonly rows="8"></textarea></label>'+
    '<label data-account-code-ack-label hidden><input type="checkbox" data-account-code-ack> I saved these codes privately</label>'+
    '<button type="button" class="btn primary" data-account-code-activate hidden>Activate saved codes</button></details>'+
    '<p data-account-status role="status" aria-live="polite"></p>';
  host.append(section);
  const find=name=>section.querySelector('[data-account-'+name+']');
  const inputNames=['current','new','confirm','code-password'];
  let active=true,revision=null,profilePending=false,passwordPending=false,codesPending=false,preparedCodes=null;
  find('display').disabled=true;find('save').disabled=true;
  const isBusy=()=>profilePending||passwordPending||codesPending;
  function message(text){if(active)find('status').textContent=text}
  function clearPasswords(){for(const name of inputNames)find(name).value=''}
  function clearCodes(){preparedCodes=null;find('code-output').value='';find('code-label').hidden=true;find('code-ack').checked=false;find('code-ack-label').hidden=true;find('code-activate').hidden=true}
  async function recoveryRevision(codes){
    const encoder=new TextEncoder(),hashes=await Promise.all(codes.map(async code=>new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',encoder.encode(code)))));
    hashes.sort((a,b)=>{for(let i=0;i<a.length;i++)if(a[i]!==b[i])return a[i]-b[i];return 0});
    const all=new Uint8Array(hashes.length*32);hashes.forEach((value,i)=>all.set(value,i*32));
    return Array.from(new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',all)),value=>value.toString(16).padStart(2,'0')).join('');
  }
  function destroy(){if(!active)return;active=false;clearPasswords();clearCodes();section.remove()}
  function invalidate(messageText){destroy();options.onSessionInvalidated(messageText)}
  async function loadProfile(preserveDraft=false){
    if(!active||isBusy())return;
    const keepDraft=preserveDraft&&!find('display').disabled;
    profilePending=true;find('reload').disabled=true;
    try{
      const p=await options.request('/profile');
      if(!active)return;
      if(!p||typeof p.username!=='string'||typeof p.displayName!=='string'||!Number.isSafeInteger(p.revision)||p.revision<1)throw Error('Invalid response');
      revision=p.revision;find('user').textContent='Signed in as '+p.username;
      if(keepDraft){find('server').textContent='Saved display name: '+p.displayName;find('server').hidden=false;message('Saved profile checked. Your edit remains; save it only if you intend to replace the saved name.')}
      else{find('display').value=p.displayName;message('Profile loaded.')}
      find('reload').hidden=true;find('display').disabled=false;find('save').disabled=false;
    }catch(_){if(active)find('reload').hidden=false;message('Could not load the profile. Check your connection or sign in again.')}
    finally{profilePending=false;if(active)find('reload').disabled=false}
  }
  find('reload').onclick=()=>loadProfile(true);
  find('save').onclick=async()=>{
    if(!active||isBusy())return;
    const displayName=find('display').value.trim();
    if(!revision||!displayName||displayName.length>80){message('Enter a display name and load your profile before saving.');return}
    profilePending=true;find('save').disabled=true;find('display').disabled=true;
    try{
      const result=await options.request('/profile','PUT',{revision,displayName});
      if(!active)return;
      if(!result||result.ok!==true||!Number.isSafeInteger(result.revision)||result.revision<=revision)throw Error('Invalid response');
      revision=result.revision;find('reload').hidden=true;find('server').textContent='';find('server').hidden=true;message('Profile saved.');
    }catch(error){
      if(!active)return;
      find('reload').hidden=false;
      message(error&&error.status===409?'Profile changed elsewhere. Your edit is still here; check the saved profile before saving again.':'Save not confirmed. Your edit is still here; check the saved profile before trying again.');
      revision=null;
    }finally{profilePending=false;if(active){find('display').disabled=false;find('save').disabled=!revision}}
  };
  find('password').onclick=async()=>{
    if(!active||isBusy())return;
    const currentPassword=find('current').value,newPassword=find('new').value,confirm=find('confirm').value;
    if(newPassword.length<12||newPassword.length>128||newPassword!==confirm||!currentPassword){message('Enter your current password and matching new passwords of 12–128 characters.');return}
    passwordPending=true;find('password').disabled=true;clearPasswords();
    try{
      const result=await options.request('/password','POST',{currentPassword,newPassword});
      if(!active)return;
      if(!result||result.changed!==true||result.sessionsRevoked!==true||result.recoveryCodesInvalidated!==true)throw Error('Unconfirmed change');
      invalidate('Password changed. All sessions and old recovery codes were invalidated; sign in again and create new codes.');
    }catch(error){
      if(!active)return;
      message(error&&error.status===403?'The password or session was not accepted. Sign in again if needed.':'Password change was not confirmed. It may have succeeded: sign in with the new password before retrying.');
    }finally{passwordPending=false;if(active)find('password').disabled=false}
  };
  find('codes').onclick=async()=>{
    if(!active||isBusy())return;
    if(typeof options.confirmRecovery!=='function'||!options.confirmRecovery())return;
    codesPending=true;find('codes').disabled=true;
    try{
      const status=await options.request('/recovery/codes/status');
      if(!active)return;
      if(!status||typeof status.revision!=='string'||!/^[a-f0-9]{64}$/.test(status.revision)||!globalThis.crypto?.getRandomValues||!globalThis.crypto?.subtle||typeof globalThis.TextEncoder!=='function'||typeof globalThis.btoa!=='function')throw Error('Recovery setup unavailable');
      const codes=[];
      for(let i=0;i<8;i++){
        const bytes=globalThis.crypto.getRandomValues(new Uint8Array(24));let binary='';
        for(const value of bytes)binary+=String.fromCharCode(value);
        codes.push('lifeos-'+globalThis.btoa(binary).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,''));bytes.fill(0);
      }
      if(new Set(codes).size!==8)throw Error('Recovery setup unavailable');
      const desiredRevision=await recoveryRevision(codes);if(!active)return;
      clearCodes();preparedCodes={revision:status.revision,desiredRevision,codes};
      find('code-output').value=codes.join('\n');find('code-label').hidden=false;
      find('code-ack-label').hidden=false;find('code-activate').hidden=false;
      message('Save these codes privately before activation. Previous codes still work until activation.');
    }catch(error){
      if(active)message(error&&error.status===403?'The session was not accepted. Sign in again if needed.':'Recovery-code preparation failed. Existing codes were not changed.');
    }finally{codesPending=false;if(active)find('codes').disabled=false}
  };
  find('code-activate').onclick=async()=>{
    if(!active||isBusy())return;
    if(!preparedCodes||!find('code-ack').checked){message('Save the new codes privately and confirm before activation.');return}
    const currentPassword=find('code-password').value;
    if(!currentPassword){message('Enter your current password before activation.');return}
    codesPending=true;find('codes').disabled=true;find('code-activate').disabled=true;find('code-password').value='';
    try{
      const result=await options.request('/recovery/codes/prepared','POST',{currentPassword,expectedRevision:preparedCodes.revision,codes:preparedCodes.codes});
      if(!active)return;
      if(!result||result.ok!==true||result.revision!==preparedCodes.desiredRevision||typeof result.replayed!=='boolean')throw Error('Unconfirmed activation');
      preparedCodes=null;find('code-ack-label').hidden=true;find('code-activate').hidden=true;
      message('New recovery codes activated. Previous codes no longer work.');
    }catch(error){
      if(!active)return;
      message(error&&error.status===403?'The password or session was not accepted. Your prepared codes remain visible.':error&&error.status===409?'Recovery codes changed elsewhere. Keep your saved codes and prepare a new set after review.':'Activation was not confirmed. The new codes may be active; keep both old and new codes and retry.');
    }finally{codesPending=false;if(active){find('codes').disabled=false;find('code-activate').disabled=false}}
  };
  loadProfile();
  return {destroy};
}
function mountRecovery(host, options){
  if(!host||!options||typeof options.request!=='function'||typeof options.onRecovered!=='function')throw Error('Account recovery unavailable');
  const section=host.ownerDocument.createElement('section');
  section.className='lo-account-recovery';
  section.innerHTML='<h3>Recover account</h3><p>Use a previously saved recovery code. A successful recovery signs out all sessions and invalidates remaining codes.</p>'+
    '<label>Username<input data-recovery-user class="field" autocomplete="username" maxlength="30"></label>'+
    '<label>Recovery code<input data-recovery-code class="field" autocomplete="off" maxlength="110"></label>'+
    '<label>New password<input data-recovery-new class="field" type="password" autocomplete="new-password" minlength="12" maxlength="128"></label>'+
    '<label>Confirm new password<input data-recovery-confirm class="field" type="password" autocomplete="new-password" minlength="12" maxlength="128"></label>'+
    '<button type="button" class="btn primary" data-recovery-submit>Recover account</button><p data-recovery-status role="status" aria-live="polite"></p>';
  host.append(section);
  const find=name=>section.querySelector('[data-recovery-'+name+']');
  let active=true,pending=false;
  function clear(){for(const name of ['code','new','confirm'])find(name).value=''}
  function destroy(){if(!active)return;active=false;clear();section.remove()}
  find('submit').onclick=async()=>{
    if(!active||pending)return;
    const username=find('user').value.trim(),code=find('code').value.trim(),newPassword=find('new').value,confirm=find('confirm').value;
    if(!/^[a-z][a-z0-9_]{2,29}$/.test(username)||!/^lifeos-[A-Za-z0-9_-]{20,100}$/.test(code)||newPassword.length<12||newPassword.length>128||newPassword!==confirm){
      find('status').textContent='Enter your username, recovery code and matching new passwords of 12–128 characters.';return;
    }
    if(typeof options.confirmRecovery!=='function'||!options.confirmRecovery())return;
    pending=true;find('submit').disabled=true;clear();
    try{
      const result=await options.request('/recover','POST',{username,code,newPassword});
      if(!active)return;
      if(!result||result.recovered!==true||result.sessionsRevoked!==true||result.recoveryCodesInvalidated!==true)throw Error('Unconfirmed recovery');
      destroy();options.onRecovered('Account recovered. Sign in with your new password and create fresh recovery codes.');
    }catch(error){
      if(!active)return;
      find('status').textContent=error&&error.status===403?'The username or recovery code was not accepted.':'Recovery was not confirmed. The code may have been used; try signing in with the new password before retrying.';
    }finally{pending=false;if(active)find('submit').disabled=false}
  };
  return {destroy};
}
return {mount,mountRecovery};
});
