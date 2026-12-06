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
  logical=parsed.format===3?JSON.stringify(window.LifeOSLargeCheckpointPrototype.unpack(parsed,window.pako)):value;
  physical=value;return logical;
 };
 Storage.prototype.setItem=function(name,value){
  if(!own(this,name))return set.call(this,name,value);
  const original=String(value),record=JSON.parse(original);
  try{
   const packed=JSON.stringify(window.LifeOSLargeCheckpointPrototype.pack(record,window.pako));
   set.call(this,name,packed);physical=packed;logical=original;
  }catch(error){
   // Test-only metadata: never log a checkpoint, record, credential or token.
   window.__lifeosSyntheticCheckpointFailure={name:String(error?.name||'Error'),message:String(error?.message||'').slice(0,120),logicalBytes:new TextEncoder().encode(original).length,format:record.format,journalEntries:Array.isArray(record.journal)?record.journal.length:null};
   throw error;
  }
 };
 window.__lifeosSyntheticPhysicalCheckpoint=()=>get.call(window.localStorage,key);
})();
