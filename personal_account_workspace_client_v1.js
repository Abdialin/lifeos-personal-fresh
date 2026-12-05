/* Experimental account workspace synchronization core.
 *
 * Memory-only and intentionally not mounted in the application. The caller must
 * supply an authenticated request function and protect the account's browser
 * data before enabling this in a real workspace. A pending operation is never
 * silently replaced or discarded after an uncertain response.
 */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.LifeOSAccountWorkspaceClientV1=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
class WorkspaceError extends Error{constructor(code,message){super(message);this.name='WorkspaceError';this.code=code}}
function encode(value){
  const ancestors=new Set();
  function inspect(item){
    if(item===null||typeof item==='string'||typeof item==='boolean')return;
    if(typeof item==='number'&&Number.isFinite(item))return;
    if(typeof item!=='object'||ancestors.has(item))throw Error('Non-JSON value');
    const array=Array.isArray(item),proto=Object.getPrototypeOf(item);
    if((array&&proto!==Array.prototype)||(!array&&proto!==Object.prototype&&proto!==null)||Object.getOwnPropertySymbols(item).length)throw Error('Non-JSON object');
    ancestors.add(item);
    const descriptors=Object.getOwnPropertyDescriptors(item),keys=Object.keys(descriptors);
    if(array){
      if(keys.length!==item.length+1)throw Error('Sparse or extended array');
      for(let i=0;i<item.length;i++)if(!Object.hasOwn(descriptors,String(i)))throw Error('Sparse array');
    }
    for(const key of keys){
      if(array&&key==='length')continue;
      const descriptor=descriptors[key];
      if(!descriptor.enumerable||!Object.hasOwn(descriptor,'value'))throw Error('Non-JSON property');
      inspect(descriptor.value);
    }
    ancestors.delete(item);
  }
  try{inspect(value);return JSON.stringify(value)}
  catch(_){throw new WorkspaceError('invalid','Workspace must contain serializable JSON')}
}
function validData(value){
  if(!value||typeof value!=='object'||Array.isArray(value))throw new WorkspaceError('invalid','Invalid workspace');
  const json=encode(value); // Inspect property descriptors before reading fields.
  if(!Object.hasOwn(value,'version')||value.version!==1)throw new WorkspaceError('invalid','Invalid workspace');
  for(const name of ['sessions','schedule','workouts','meals','habitChecks'])
    if(Object.hasOwn(value,name)&&!Array.isArray(value[name]))throw new WorkspaceError('invalid','Invalid workspace collection');
  return json;
}
function validRemote(result){
  if(!result||!Number.isSafeInteger(result.revision)||result.revision<0||
      (result.revision===0&&result.data!==null)||(result.revision>0&&result.data===null))
    throw new WorkspaceError('response','Workspace response was not confirmed');
  return {revision:result.revision,json:result.data===null?'null':validData(result.data)};
}
function randomId(){
  if(!globalThis.crypto||typeof globalThis.crypto.randomUUID!=='function')throw new WorkspaceError('unavailable','Secure operation IDs are unavailable');
  return globalThis.crypto.randomUUID().replaceAll('-','');
}
function create(request,options={}){
  if(typeof request!=='function')throw new WorkspaceError('invalid','Authenticated request function required');
  const operationId=options.operationId||randomId;
  if(typeof operationId!=='function')throw new WorkspaceError('invalid','Operation ID generator required');
  let phase='closed',revision=null,baseline='null',draft='null',pending=null,inflight=null;
  const dirty=()=>draft!==baseline;
  function state(){return {phase,revision,dirty:dirty(),pending:pending!==null,data:JSON.parse(draft)}}
  async function open(){
    if(phase!=='closed')throw new WorkspaceError('state','Workspace is already open or loading');
    phase='loading';
    try{
      const remote=validRemote(await request('/workspace','GET'));
      revision=remote.revision;baseline=remote.json;draft=remote.json;phase='clean';return state();
    }catch(error){phase='closed';throw new WorkspaceError('unavailable','Workspace could not be opened; no data was changed')}
  }
  function edit(value){
    if(['closed','loading'].includes(phase))throw new WorkspaceError('state','Open the workspace before editing');
    draft=validData(value);
    if(!pending)phase=dirty()?'dirty':'clean';
    return state();
  }
  function save(){
    if(inflight)return inflight;
    if(['closed','loading'].includes(phase))throw new WorkspaceError('state','Open the workspace before saving');
    if(phase==='conflict')throw new WorkspaceError('conflict','Review the conflicting workspace before saving');
    if(!pending&&!dirty())return Promise.resolve(state());
    if(!pending){
      const id=operationId();
      if(typeof id!=='string'||!/^[A-Za-z0-9_-]{16,100}$/.test(id))throw new WorkspaceError('unavailable','Secure operation ID could not be generated');
      pending={revision,json:draft,operationId:id};
    }
    phase='saving';
    const attempt=pending;
    inflight=(async()=>{
      try{
        const result=await Promise.resolve().then(()=>request('/workspace','PUT',{revision:attempt.revision,data:JSON.parse(attempt.json),operationId:attempt.operationId}));
        if(result&&result.ok===false&&Number.isSafeInteger(result.revision)&&result.revision>=0){phase='conflict';throw new WorkspaceError('conflict','Workspace changed elsewhere; no local edits were discarded')}
        if(!result||result.ok!==true||result.revision!==attempt.revision+1){phase='uncertain';throw new WorkspaceError('uncertain','Save was not confirmed; retry the same operation')}
        revision=result.revision;baseline=attempt.json;pending=null;phase=dirty()?'dirty':'clean';return state();
      }catch(error){
        if(error instanceof WorkspaceError&&['conflict','uncertain'].includes(error.code))throw error;
        if(error&&error.status===409){phase='conflict';throw new WorkspaceError('conflict','Workspace changed elsewhere; no local edits were discarded')}
        phase='uncertain';throw new WorkspaceError('uncertain','Save was not confirmed; retry the same operation after checking access');
      }finally{inflight=null}
    })();
    return inflight;
  }
  async function inspectConflict(){
    if(phase!=='conflict')throw new WorkspaceError('state','No conflicting workspace is awaiting review');
    try{const remote=validRemote(await request('/workspace','GET'));return {revision:remote.revision,data:JSON.parse(remote.json)}}
    catch(_){throw new WorkspaceError('unavailable','Could not inspect the saved workspace; local edits are unchanged')}
  }
  function close(){
    if(['loading','saving'].includes(phase)||pending||dirty())throw new WorkspaceError('unsaved','Workspace has unsaved or unconfirmed data');
    revision=null;baseline='null';draft='null';phase='closed';return state();
  }
  return {open,edit,save,state,inspectConflict,close};
}
return {create,WorkspaceError,encodeWorkspace:validData};
});
