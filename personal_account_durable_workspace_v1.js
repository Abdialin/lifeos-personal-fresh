/* Experimental encrypted account workspace journal. NOT mounted in LifeOS.
 * Requires a separately reviewed account identity, recovery and legacy-store
 * integration before it can be used with any personal data.
 */
(function(root,factory){
 const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.LifeOSAccountDurableWorkspaceV1=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(root){
'use strict';
class JournalError extends Error{constructor(code,message){super(message);this.name='JournalError';this.code=code}}
const fail=(code,message)=>{throw new JournalError(code,message)};
function dependencies(options){
 if(!root.crypto?.subtle||!root.crypto?.randomUUID||!root.TextEncoder||!root.LifeOSAccountVaultV1||!root.LifeOSAccountWorkspaceClientV1?.encodeWorkspace||typeof options?.request!=='function')
  fail('unavailable','Account workspace dependencies are unavailable');
 if(typeof options.accountId!=='string'||!/^[a-f0-9]{32}$/.test(options.accountId))fail('invalid','A verified account identity is required');
 if(typeof options.vaultSecret!=='string'||!/^lifeos-vault-[A-Za-z0-9_-]{43}$/.test(options.vaultSecret))fail('invalid','A separate local recovery secret is required');
 return {vault:root.LifeOSAccountVaultV1,encode:root.LifeOSAccountWorkspaceClientV1.encodeWorkspace,request:options.request,accountId:options.accountId};
}
function snapshot(codec,value){
 if(value===null)return 'null';
 try{return codec(value)}catch(_){fail('invalid','Invalid account workspace')}
}
function parsedSnapshot(codec,value){
 if(typeof value!=='string')fail('invalid','Saved account draft requires review');
 try{const item=JSON.parse(value);if(snapshot(codec,item)!==value)throw Error();return item}
 catch(_){fail('invalid','Saved account draft requires review')}
}
async function digest(value){
 const bytes=new root.TextEncoder().encode(value),hash=await root.crypto.subtle.digest('SHA-256',bytes);
 return Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
}
function checkRemote(codec,result){
 if(!result||!Number.isSafeInteger(result.revision)||result.revision<0||(result.revision===0&&result.data!==null)||(result.revision>0&&result.data===null))
  fail('unavailable','Saved account workspace could not be verified');
 return {revision:result.revision,json:snapshot(codec,result.data)};
}
function pendingValue(doc){
 const value=doc.pending.snapshot;if(value===null)return doc.draft;if(typeof value==='string')return value;
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).sort().join(',')!=='middle,prefix,suffix'||
  !Number.isSafeInteger(value.prefix)||value.prefix<0||!Number.isSafeInteger(value.suffix)||value.suffix<0||
  value.prefix+value.suffix>doc.draft.length||typeof value.middle!=='string')fail('invalid','Saved account operation requires review');
 return doc.draft.slice(0,value.prefix)+value.middle+doc.draft.slice(doc.draft.length-value.suffix);
}
function pendingPatch(previous,next){
 if(previous===next)return null;
 let prefix=0,endPrevious=previous.length,endNext=next.length;
 while(prefix<endPrevious&&prefix<endNext&&previous.charCodeAt(prefix)===next.charCodeAt(prefix))prefix++;
 while(endPrevious>prefix&&endNext>prefix&&previous.charCodeAt(endPrevious-1)===next.charCodeAt(endNext-1)){endPrevious--;endNext--}
 const patch={prefix,suffix:next.length-endNext,middle:previous.slice(prefix,endPrevious)};
 return JSON.stringify(patch).length<JSON.stringify(previous).length?patch:previous;
}
function checkDocument(codec,text){
 let d;try{d=JSON.parse(text)}catch(_){fail('invalid','Saved account draft requires review')}
 if(!d||typeof d!=='object'||Array.isArray(d)||Object.keys(d).sort().join(',')!=='baseHash,draft,format,pending,serverRevision'||d.format!==1||
  !Number.isSafeInteger(d.serverRevision)||d.serverRevision<0||typeof d.baseHash!=='string'||!/^[a-f0-9]{64}$/.test(d.baseHash))
  fail('invalid','Saved account draft requires review');
 parsedSnapshot(codec,d.draft);
 if(d.pending!==null){
  const p=d.pending;if(!p||typeof p!=='object'||Array.isArray(p)||Object.keys(p).sort().join(',')!=='operationId,revision,snapshot'||p.revision!==d.serverRevision||
   typeof p.operationId!=='string'||!/^[A-Za-z0-9_-]{16,100}$/.test(p.operationId))
   fail('invalid','Saved account operation requires review');
  const candidate=pendingValue(d);if(parsedSnapshot(codec,candidate)===null)fail('invalid','Saved account operation requires review');
 }
 return d;
}
function mount(deps,vault){
 let active=true,busy=0,inflight=null;
 const begin=()=>{if(!active)fail('closed','Account workspace is closed');busy++};
 async function read(){const row=await vault.read();return {revision:row.revision,doc:checkDocument(deps.encode,row.data)}}
 async function write(row,doc){await vault.save(row.revision,JSON.stringify(doc))}
 async function describe(row){return {localRevision:row.revision,serverRevision:row.doc.serverRevision,draft:parsedSnapshot(deps.encode,row.doc.draft),dirty:(await digest(row.doc.draft))!==row.doc.baseHash,pending:row.doc.pending!==null}}
 async function state(){begin();try{return await describe(await read())}finally{busy--}}
 async function edit(expectedLocalRevision,value){
  if(!Number.isSafeInteger(expectedLocalRevision)||expectedLocalRevision<1)fail('invalid','A reviewed local draft revision is required');
  begin();try{
   const next=snapshot(deps.encode,value);if(next==='null')fail('invalid','An account workspace is required');
   const row=await read();if(row.revision!==expectedLocalRevision)fail('conflict','The local account draft changed; your edit was not saved');
   const doc=row.doc,p=doc.pending;
   if(p){const prior=pendingValue(doc);p.snapshot=pendingPatch(prior,next)}
   doc.draft=next;await write(row,doc);return await describe(await read());
  }finally{busy--}
 }
 async function applyAcknowledgement(attempt,revision){
  const baseHash=await digest(attempt.json);
  for(let tries=0;tries<3;tries++){
   const row=await read(),doc=row.doc,p=doc.pending;
   if(!p){if(doc.serverRevision===revision&&doc.baseHash===baseHash)return await describe(row);fail('conflict','The local account draft changed; review is required')}
   const pendingJson=pendingValue(doc);
   if(p.operationId!==attempt.operationId||p.revision!==attempt.revision||pendingJson!==attempt.json)
    fail('conflict','The local account operation changed; review is required');
   doc.serverRevision=revision;doc.baseHash=baseHash;doc.pending=null;
   try{await write(row,doc);return await describe(await read())}
   catch(error){if(error?.code!=='conflict')throw error}
  }
  fail('conflict','The local account draft changed; retry after review');
 }
 async function performSync(){
  let row=await read(),doc=row.doc;
  if(!doc.pending){
   if((await digest(doc.draft))===doc.baseHash)return {outcome:'clean',...(await describe(row))};
   const operationId=root.crypto.randomUUID().replaceAll('-','');
   if(!/^[A-Za-z0-9_-]{16,100}$/.test(operationId))fail('unavailable','Secure operation IDs are unavailable');
   doc.pending={revision:doc.serverRevision,operationId,snapshot:null};await write(row,doc);row=await read();doc=row.doc;
   if(!doc.pending)return {outcome:'resolved-elsewhere',...(await describe(row))};
  }
  const p=doc.pending,attempt={revision:p.revision,operationId:p.operationId,json:pendingValue(doc)};
  let result;
  try{result=await deps.request('/workspace/bound','PUT',{accountId:deps.accountId,revision:attempt.revision,operationId:attempt.operationId,data:parsedSnapshot(deps.encode,attempt.json)})}
  catch(error){if(error?.status===409)fail('conflict','The server workspace changed; the local operation is preserved');fail('uncertain','The account save was not confirmed; the local operation is preserved')}
  if(result?.ok===false)fail('conflict','The server workspace changed; the local operation is preserved');
  if(!result||result.ok!==true||result.revision!==attempt.revision+1)fail('uncertain','The account save was not confirmed; the local operation is preserved');
  return {outcome:'saved',...(await applyAcknowledgement(attempt,result.revision))};
 }
 function sync(){
  if(inflight)return inflight;begin();
  inflight=Promise.resolve().then(performSync).finally(()=>{busy--;inflight=null});return inflight;
 }
 async function inspectConflict(){begin();try{const remote=checkRemote(deps.encode,await deps.request('/workspace/read','POST',{accountId:deps.accountId}));return {revision:remote.revision,data:parsedSnapshot(deps.encode,remote.json)}}finally{busy--}}
 function close(){if(busy)fail('busy','Wait for the account operation to finish');vault.close();active=false;return true}
 return {state,edit,sync,inspectConflict,close};
}
async function createNew(options){
 const deps=dependencies(options);let remote;
 try{const profile=await deps.request('/profile','GET');if(profile?.accountId!==deps.accountId)throw Error('identity');remote=checkRemote(deps.encode,await deps.request('/workspace/read','POST',{accountId:deps.accountId}))}
 catch(_){fail('unavailable','Account workspace could not be opened; no local draft was created')}
 const doc={format:1,serverRevision:remote.revision,baseHash:await digest(remote.json),draft:remote.json,pending:null};
 const vault=await deps.vault.create('account_'+deps.accountId,options.vaultSecret,JSON.stringify(doc));return mount(deps,vault);
}
async function openExisting(options){
 const deps=dependencies(options),vault=await deps.vault.unlock('account_'+deps.accountId,options.vaultSecret);
 try{const row=await vault.read();checkDocument(deps.encode,row.data)}catch(error){vault.close();throw error}
 return mount(deps,vault);
}
function generateRecoverySecret(){
 if(!root.crypto?.getRandomValues||typeof root.btoa!=='function')fail('unavailable','Secure recovery secret generation is unavailable');
 const bytes=root.crypto.getRandomValues(new Uint8Array(32));let binary='';for(const value of bytes)binary+=String.fromCharCode(value);
 const result='lifeos-vault-'+root.btoa(binary).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');bytes.fill(0);return result;
}
return {createNew,openExisting,generateRecoverySecret,JournalError};
});
