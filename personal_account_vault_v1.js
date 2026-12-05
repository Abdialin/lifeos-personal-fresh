/* Experimental encrypted account-local draft vault. NOT mounted in LifeOS.
 * It does not isolate the existing localStorage workspace, sync to the server,
 * or solve password changes / account recovery. Do not enable for user data.
 */
(function(root,factory){
  const api=factory(root);
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.LifeOSAccountVaultV1=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(root){
'use strict';
const DB='lifeos-account-vault-prototype-v1',STORE='vaults',ITERATIONS=600000,MAX_BYTES=8000000;
class VaultError extends Error{constructor(code,message){super(message);this.name='VaultError';this.code=code}}
const fail=(code,message)=>{throw new VaultError(code,message)};
function services(){
 if(!root.indexedDB||!root.crypto?.subtle||!root.crypto?.getRandomValues||!root.TextEncoder||!root.TextDecoder)
  fail('unavailable','Secure local storage is unavailable');
 return {idb:root.indexedDB,crypto:root.crypto,encoder:new root.TextEncoder()};
}
function validate(owner,password){
 if(typeof owner!=='string'||(!/^[a-z][a-z0-9_]{2,29}$/.test(owner)&&!/^account_[a-f0-9]{32}$/.test(owner))||typeof password!=='string'||password.length<12||password.length>128)
  fail('invalid','Invalid local account credentials');
}
function bytes(value){
 if(value instanceof ArrayBuffer)return new Uint8Array(value);
 if(ArrayBuffer.isView(value))return new Uint8Array(value.buffer,value.byteOffset,value.byteLength);
 return null;
}
function same(a,b){const x=bytes(a),y=bytes(b);return !!x&&!!y&&x.length===y.length&&x.every((v,i)=>v===y[i])}
function sameRecord(a,b){
 return !!a&&!!b&&Object.keys(a).sort().join(',')==='ciphertext,format,id,iv,revision,salt'&&
  a.id===b.id&&a.format===b.format&&a.revision===b.revision&&same(a.salt,b.salt)&&same(a.iv,b.iv)&&same(a.ciphertext,b.ciphertext);
}
function random(crypto,n){return crypto.getRandomValues(new Uint8Array(n))}
async function idFor(svc,owner){
 const digest=await svc.crypto.subtle.digest('SHA-256',svc.encoder.encode('lifeos-account-vault-v1\0'+owner));
 return Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
}
async function derive(svc,password,salt){
 const material=await svc.crypto.subtle.importKey('raw',svc.encoder.encode(password),'PBKDF2',false,['deriveKey']);
 return svc.crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:ITERATIONS},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
function additional(svc,id,revision){return svc.encoder.encode('lifeos-account-vault-v1\0'+id+'\0'+revision)}
function plaintext(svc,value){
 if(typeof value!=='string')fail('invalid','A serialized account draft is required');
 const encoded=svc.encoder.encode(value);if(!encoded.length||encoded.length>MAX_BYTES)fail('invalid','Account draft exceeds the local size limit');return encoded;
}
function openDatabase(svc,allowCreate){
 return new Promise((resolve,reject)=>{
  let done=false;const request=svc.idb.open(DB,1);
  const refuse=()=>{if(!done){done=true;reject(new VaultError('unavailable','Local account storage could not be opened'))}};
  request.onupgradeneeded=event=>{
   if(done||event.oldVersion!==0||!allowCreate){request.transaction.abort();return}
   request.result.createObjectStore(STORE,{keyPath:'id'});
  };
  request.onblocked=refuse;request.onerror=refuse;
  request.onsuccess=()=>{
   const db=request.result;if(done){db.close();return}
   try{if(db.version!==1||db.objectStoreNames.length!==1||!db.objectStoreNames.contains(STORE))throw Error();
    const store=db.transaction(STORE,'readonly').objectStore(STORE);if(store.keyPath!=='id'||store.indexNames.length!==0)throw Error();
   }catch(_){db.close();refuse();return}
   done=true;resolve(db);
  };
 });
}
function fetchRecord(db,id){
 return new Promise((resolve,reject)=>{
  let value;const tx=db.transaction(STORE,'readonly'),request=tx.objectStore(STORE).get(id);
  request.onsuccess=()=>{value=request.result};
  tx.oncomplete=()=>resolve(value||null);
  tx.onabort=tx.onerror=()=>reject(new VaultError('unavailable','Local account draft could not be read'));
 });
}
function validRecord(row,id){
 const salt=bytes(row?.salt),iv=bytes(row?.iv),cipher=bytes(row?.ciphertext);
 if(!row||Object.keys(row).sort().join(',')!=='ciphertext,format,id,iv,revision,salt'||row.id!==id||row.format!==1||!Number.isSafeInteger(row.revision)||row.revision<1||
  !salt||salt.length!==16||!iv||iv.length!==12||!cipher||cipher.length<17||cipher.length>MAX_BYTES+16)
  fail('unavailable','Local account draft requires review');
 return row;
}
async function decrypt(svc,key,id,row){
 validRecord(row,id);
 try{
  const raw=await svc.crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(row.iv),additionalData:additional(svc,id,row.revision),tagLength:128},key,bytes(row.ciphertext));
  return new root.TextDecoder('utf-8',{fatal:true}).decode(raw);
 }catch(_){fail('unavailable','Local account draft could not be unlocked or requires review')}
}
async function encrypted(svc,key,id,revision,salt,value){
 const iv=random(svc.crypto,12),encoded=plaintext(svc,value);
 const cipher=await svc.crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:additional(svc,id,revision),tagLength:128},key,encoded);
 return {id,format:1,revision,salt:new Uint8Array(salt),iv,ciphertext:new Uint8Array(cipher)};
}
function createRecord(db,row){
 return new Promise((resolve,reject)=>{
  let duplicate=false;const tx=db.transaction(STORE,'readwrite'),request=tx.objectStore(STORE).add(row);
  request.onerror=()=>{duplicate=request.error?.name==='ConstraintError'};
  tx.oncomplete=()=>resolve(true);
  tx.onabort=tx.onerror=()=>reject(new VaultError(duplicate?'exists':'unconfirmed',duplicate?'Local account draft already exists':'Local draft creation was not confirmed'));
 });
}
function compareAndSave(db,row,proof){
 return new Promise((resolve,reject)=>{
  let conflict=false;const tx=db.transaction(STORE,'readwrite'),store=tx.objectStore(STORE),request=store.get(row.id);
  request.onsuccess=()=>{const old=request.result;if(!sameRecord(old,proof)){conflict=true;tx.abort();return}store.put(row)};
  tx.oncomplete=()=>resolve(true);
  tx.onabort=tx.onerror=()=>reject(new VaultError(conflict?'conflict':'unconfirmed',conflict?'Local draft changed elsewhere; nothing was replaced':'Local draft save was not confirmed'));
 });
}
function handle(svc,id,key,salt,initial){
 let active=true,busy=0,proof=initial;
 const begin=()=>{if(!active)fail('closed','Local account vault is closed');busy++};
 async function read(){
  begin();let db;
  try{db=await openDatabase(svc,false);const row=validRecord(await fetchRecord(db,id),id);if(!same(row.salt,salt))fail('unavailable','Local account draft requires review');
   // A live handle must never accept an older valid ciphertext, or a different
   // ciphertext at the same revision, after it has already observed newer data.
   // This cannot detect a rollback made before a new handle is unlocked.
   if(proof&&(row.revision<proof.revision||(row.revision===proof.revision&&!sameRecord(row,proof))))fail('unavailable','Local account draft changed or was rolled back; review is required');
   const data=await decrypt(svc,key,id,row);proof=row;return {revision:row.revision,data}}
  finally{if(db)db.close();busy--}
 }
 async function save(expected,value){
  if(!Number.isSafeInteger(expected)||expected<1||expected>=Number.MAX_SAFE_INTEGER)fail('invalid','Invalid local draft revision');
  begin();let db;
  try{const observed=proof;if(!observed||observed.revision!==expected)fail('conflict','Read the current local draft before saving');const row=await encrypted(svc,key,id,expected+1,salt,value);db=await openDatabase(svc,false);await compareAndSave(db,row,observed);if(!sameRecord(await fetchRecord(db,id),row))fail('unconfirmed','Local draft save could not be verified');proof=row;return {revision:row.revision}}
  finally{if(db)db.close();busy--}
 }
 function close(){if(busy)fail('busy','Wait for the local draft operation to finish');active=false;key=null;return true}
 return {read,save,close};
}
async function create(owner,password,value){
 validate(owner,password);const svc=services(),id=await idFor(svc,owner),salt=random(svc.crypto,16),key=await derive(svc,password,salt);
 const row=await encrypted(svc,key,id,1,salt,value),db=await openDatabase(svc,true);
 try{await createRecord(db,row);if(!sameRecord(await fetchRecord(db,id),row))fail('unconfirmed','Local draft creation could not be verified')}finally{db.close()}
 return handle(svc,id,key,salt,row);
}
async function unlock(owner,password){
 validate(owner,password);const svc=services(),id=await idFor(svc,owner),db=await openDatabase(svc,false);let row;
 try{row=validRecord(await fetchRecord(db,id),id)}finally{db.close()}
 const salt=new Uint8Array(bytes(row.salt)),key=await derive(svc,password,salt);await decrypt(svc,key,id,row);
 return handle(svc,id,key,salt,row);
}
return {create,unlock,VaultError};
});
