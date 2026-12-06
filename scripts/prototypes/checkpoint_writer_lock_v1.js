/* Synthetic-only writer-lock experiment. Not mounted by the LifeOS app.
 * It protects only cooperating tabs. Older application versions do not take
 * this lock, so it is insufficient by itself for a safe personal migration. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.LifeOSCheckpointLockPrototype=factory()})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 function create(manager,name='lifeos-checkpoint-prototype-v1'){
  let state='idle',pending=null,releaseGate=null;
  async function claim(){
   if(state==='held')return true;
   if(pending)return pending;
   if(!manager||typeof manager.request!=='function'){state='unavailable';return false}
   state='waiting';
   pending=new Promise(resolve=>{
    let signaled=false;
    try{
     Promise.resolve(manager.request(name,{mode:'exclusive',ifAvailable:true},async lock=>{
      if(!lock){state='contended';signaled=true;resolve(false);return}
      state='held';signaled=true;resolve(true);
      await new Promise(done=>{releaseGate=done});
      releaseGate=null;state='idle';
     })).catch(()=>{state='error';if(!signaled)resolve(false)});
    }catch(_){state='error';resolve(false)}
   });
   const result=await pending;pending=null;return result;
  }
  function release(){if(state!=='held'||!releaseGate)return false;state='releasing';releaseGate();return true}
  function replace(storage,key,expected,value){
   if(state!=='held'||!storage||typeof key!=='string'||typeof value!=='string')return false;
   try{if(storage.getItem(key)!==expected)return false;storage.setItem(key,value);return storage.getItem(key)===value}catch(_){return false}
  }
  return Object.freeze({claim,release,replace,inspect:()=>state});
 }
 return Object.freeze({create});
});
