/* Synthetic test injection only. Not loaded or shipped by the application.
 * It does not solve migration, older open tabs, cross-tab atomicity or Android. */
(function(){
 'use strict';
 if(window.__LIFEOS_SYNTHETIC_LARGE_TEST__!==true)return;
 const key='lifeos-v4-stage21-atomic',get=Storage.prototype.getItem,set=Storage.prototype.setItem;
 let physical=null,logical=null;
 function own(storage,name){return storage===window.localStorage&&name===key}
 Storage.prototype.getItem=function(name){
  const value=get.call(this,name);if(!own(this,name)||value===null)return value;
  if(value===physical&&logical!==null)return logical;
  const parsed=JSON.parse(value);
  if(parsed.format===3){
   const decoded=window.LifeOSLargeCheckpointPrototype.unpack(parsed,window.pako);
   if(parsed.syntheticLogicalFormat===1){
    if(decoded.format!==2||!window.LifeOSCompactRecovery?.unpack)throw Error('Synthetic compact journal unavailable');
    const restored=window.LifeOSCompactRecovery.unpack(decoded);
    logical=JSON.stringify({format:1,workspace:restored.workspace,journal:restored.journal,meta:restored.meta,committedAt:restored.committedAt});
   }else if(parsed.syntheticLogicalFormat===undefined)logical=JSON.stringify(decoded);
   else throw Error('Unsupported synthetic logical checkpoint format');
  }else logical=value;
  physical=value;return logical;
 };
 Storage.prototype.setItem=function(name,value){
  if(!own(this,name))return set.call(this,name,value);
  const original=String(value),record=JSON.parse(original);
  try{
   let toCompress=record,logicalFormat;
   // TEST ONLY: reduce repeated full snapshot journals using the existing
   // reversible codec before gzip; the application still sees format 1.
   // Preserve unknown top-level fields by refusing to transform them.
   const expectedKeys=['format','workspace','journal','meta','committedAt'];
   if(record.format===1&&Object.keys(record).every(k=>expectedKeys.includes(k))&&window.LifeOSCompactRecovery?.pack){
    const codec=window.LifeOSCompactRecovery,compact=codec.pack(record.workspace,record.journal,record.meta);
    compact.committedAt=record.committedAt;
    const restored=codec.unpack(compact),roundtrip={format:1,workspace:restored.workspace,journal:restored.journal,meta:restored.meta,committedAt:restored.committedAt};
    if(!codec.equal(record,roundtrip))throw Error('Synthetic compact journal roundtrip mismatch');
    toCompress=compact;logicalFormat=1;
   }
   const envelope=window.LifeOSLargeCheckpointPrototype.pack(toCompress,window.pako);
   if(logicalFormat)envelope.syntheticLogicalFormat=logicalFormat;
   const packed=JSON.stringify(envelope);
   set.call(this,name,packed);physical=packed;logical=original;
   window.__lifeosSyntheticCheckpointFailure=null;
  }catch(error){
   // Test-only metadata: never log a checkpoint, record, credential or token.
   window.__lifeosSyntheticCheckpointFailure={name:String(error?.name||'Error'),message:String(error?.message||'').slice(0,120),logicalBytes:new TextEncoder().encode(original).length,format:record.format,journalEntries:Array.isArray(record.journal)?record.journal.length:null};
   throw error;
  }
 };
 window.__lifeosSyntheticPhysicalCheckpoint=()=>get.call(window.localStorage,key);
})();
