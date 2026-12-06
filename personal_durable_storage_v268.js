/* LifeOS V268 — verified IndexedDB secondary recovery store.
 * Non-authoritative during migration: never replaces the current canonical
 * localStorage checkpoint, never changes server data, never deletes sessions.
 * A future release can switch the authoritative commit to this transaction. */
(function(root){
 'use strict';
 const DB='lifeos-personal-durable-v1',STORE='checkpoints',KEY='canonical';
 const status={available:false,savedAt:null,verified:false,error:null};
 let dbPromise=null,busy=Promise.resolve();
 const ensure=()=>{
  if(!root.indexedDB)return Promise.reject(new Error('IndexedDB unavailable in this Android WebView'));
  if(dbPromise)return dbPromise;
  dbPromise=new Promise((resolve,reject)=>{
   const request=root.indexedDB.open(DB,1);
   request.onupgradeneeded=()=>{const db=request.result;if(!db.objectStoreNames.contains(STORE))db.createObjectStore(STORE)};
   request.onerror=()=>reject(request.error||new Error('IndexedDB open failed'));
   request.onsuccess=()=>resolve(request.result);
  }).catch(err=>{dbPromise=null;throw err});
  return dbPromise;
 };
 const get=async()=>{
  const db=await ensure();return new Promise((resolve,reject)=>{
   const tx=db.transaction(STORE,'readonly'),req=tx.objectStore(STORE).get(KEY);
   req.onsuccess=()=>resolve(req.result||null);
   req.onerror=()=>reject(req.error||new Error('Recovery lookup failed'));
   tx.onabort=()=>reject(tx.error||new Error('Recovery lookup aborted'));
  });
 };
 // Compare and write within one readwrite transaction. IndexedDB serializes
 // these transactions across tabs, unlike a separate read followed by put.
 const putIfCurrent=async (value,previousRaw)=>{
  const db=await ensure();return new Promise((resolve,reject)=>{
   const tx=db.transaction(STORE,'readwrite'),store=tx.objectStore(STORE);
   let failure=null,result=null;
   tx.oncomplete=()=>resolve(result);
   tx.onabort=()=>reject(failure||tx.error||new Error('Recovery write aborted'));
   tx.onerror=()=>reject(failure||tx.error||new Error('Recovery write failed'));
   const request=store.get(KEY);
   request.onerror=()=>{failure=request.error||new Error('Recovery lookup failed')};
   request.onsuccess=()=>{
    try{
     const prior=request.result;
     if(prior?.raw===value.raw){result=prior;return}
     if(prior){
      const priorAt=Number(prior.committedAt);
      if(typeof prior.raw!=='string'||!Number.isFinite(priorAt))throw new Error('Existing recovery copy needs review');
      if(previousRaw!==undefined){
       if(prior.raw!==previousRaw)throw new Error('Recovery copies have diverged; review both copies');
      }else if(priorAt>=value.committedAt)throw new Error('Recovery copy has a newer or ambiguous timestamp; review both copies');
     }
     store.put(value,KEY);
     result=value;
    }catch(error){failure=error;try{tx.abort()}catch(_){}}
   };
  });
 };
 async function copyCheckpoint(raw,previousRaw){
  if(typeof raw!=='string'||!raw.length)throw new Error('Canonical checkpoint missing');
  const record=JSON.parse(raw);
  if(!record||![1,2,3].includes(record.format))throw new Error('Invalid canonical checkpoint');
  const checked=record.format===3?root.LifeOSCompactRecovery?.unpack?.(record):record;
  if(!checked?.workspace||!checked.meta)throw new Error('Invalid canonical checkpoint');
  const timestamp=Number(record.committedAt)||0;
  if(previousRaw!==undefined&&previousRaw!==null&&typeof previousRaw!=='string')throw new Error('Invalid recovery predecessor');
  // An exact predecessor proves lineage even when two saves share a clock tick.
  // Without that proof, ambiguous timestamps or divergent copies fail closed.
  await putIfCurrent({raw,savedAt:Date.now(),committedAt:timestamp},previousRaw);
  const saved=await get();
  if(saved?.raw!==raw)throw new Error('IndexedDB read-back differs from checkpoint');
  status.available=true;status.savedAt=saved.savedAt;status.verified=true;status.error=null;
  return true;
 }
 function reportFailure(error){
  status.available=false;status.verified=false;status.error=String(error?.message||error||'Secondary recovery copy failed');
  try{if(typeof root.dispatchEvent==='function'&&typeof root.CustomEvent==='function')root.dispatchEvent(new root.CustomEvent('lifeos-secondary-recovery-failed'))}catch(_){}
 }
 function scheduleCheckpoint(raw,previousRaw){
  // Explicitly a secondary recovery copy. Primary save still succeeds/fails
  // based solely on its synchronous canonical checkpoint transaction.
  busy=busy.catch(()=>{}).then(()=>copyCheckpoint(raw,previousRaw)).catch(e=>{reportFailure(e);return false});
  return busy;
 }
 function inspect(){return {...status,backend:'IndexedDB',authority:'secondary',database:DB}}
 root.LifeOSDurableV268={scheduleCheckpoint,copyCheckpoint,get,inspect,reportFailure};
 if(root.document){
  const initial=()=>{
   // Only shadow a validated pre-existing checkpoint; do not initialize blank data.
   try{const raw=root.localStorage?.getItem('lifeos-v4-stage21-atomic');if(raw)scheduleCheckpoint(raw)}catch(e){status.error=String(e.message||e)}
  };
  if(root.document.readyState==='loading')root.document.addEventListener('DOMContentLoaded',initial,{once:true});else initial();
 }
})(typeof window!=='undefined'?window:globalThis);
