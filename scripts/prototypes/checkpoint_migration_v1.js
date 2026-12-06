/* Synthetic-only migration experiment. Not mounted by the LifeOS app.
 * Same-tab compare/readback is NOT an atomic cross-tab compare-and-swap.
 * Never use on personal data until all writers share a proven lock/transaction. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.LifeOSCheckpointMigrationPrototype=factory()})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 function prepare({storage,key,current,compact,codec,compression}){
  if(!storage||typeof key!=='string'||!key||!current||!compact?.equal||!compact?.unpack||!codec?.pack||!codec?.unpack)throw Error('Migration review is unavailable');
  const original=storage.getItem(key);if(typeof original!=='string'||!original)throw Error('No current checkpoint to review');
  const record=JSON.parse(original);if(!record||![1,2].includes(record.format))throw Error('Unsupported original checkpoint');
  const expanded=record.format===2?compact.unpack(record):record;
  if(!compact.equal(expanded.workspace,current.workspace)||!compact.equal(expanded.journal,current.journal)||!compact.equal(expanded.meta,current.meta))throw Error('Active records, pending journal or sync metadata differ from the checkpoint');
  const candidate=JSON.stringify(codec.pack(record,compression));
  if(!compact.equal(codec.unpack(JSON.parse(candidate),compression),record))throw Error('Compressed checkpoint did not round-trip');
  return Object.freeze({original,candidate,originalChars:original.length,candidateChars:candidate.length});
 }
 function apply({storage,key,plan,backupVerified,approved,blocked,compact,codec,compression}){
  if(backupVerified!==true||approved!==true)return {ok:false,reason:'backup or approval missing'};
  if(!storage||typeof key!=='string'||!plan||typeof plan.original!=='string'||typeof plan.candidate!=='string'||!compact?.equal||!codec?.unpack)return {ok:false,reason:'invalid review'};
  try{
   if(typeof blocked!=='function'||blocked())return {ok:false,reason:'sync or recovery needs review'};
   if(storage.getItem(key)!==plan.original)return {ok:false,reason:'checkpoint changed'};
   if(!compact.equal(codec.unpack(JSON.parse(plan.candidate),compression),JSON.parse(plan.original)))return {ok:false,reason:'reviewed candidate changed'};
  }catch(_){return {ok:false,reason:'review could not be verified'}}
  try{storage.setItem(key,plan.candidate)}catch(_){
   try{return storage.getItem(key)===plan.original?{ok:false,reason:'write failed'}:{ok:false,uncertain:true,reason:'write outcome uncertain'}}catch(_){return {ok:false,uncertain:true,reason:'write outcome uncertain'}}
  }
  try{
   if(storage.getItem(key)!==plan.candidate)return {ok:false,uncertain:true,reason:'readback differs'};
   return {ok:true};
  }catch(_){return {ok:false,uncertain:true,reason:'readback unavailable'}}
 }
 return Object.freeze({prepare,apply});
});
