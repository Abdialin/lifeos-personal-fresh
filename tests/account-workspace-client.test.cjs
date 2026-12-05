'use strict';
// Synthetic in-memory account workspaces only; no provider, browser data or credentials.
const test=require('node:test'),assert=require('node:assert/strict');
const {create}=require('../personal_account_workspace_client_v1.js');
const clone=x=>JSON.parse(JSON.stringify(x));
const workspace=name=>({version:1,sessions:[{id:name,name}],schedule:[],workouts:[],meals:[],habitChecks:[]});
function fixture(){
 let saved=null,revision=0,count=0,lost=false,blocked=false;
 const receipts=new Map(),calls=[];
 async function request(path,method,body){
  assert.equal(path,'/workspace');
  if(method==='GET')return {revision,data:clone(saved)};
  calls.push(clone(body));
  if(blocked){const e=Error('expired');e.status=403;throw e}
  const old=receipts.get(body.operationId);
  if(old){assert.deepEqual(body,old.request);return {ok:true,revision:old.revision,replayed:true}}
  if(body.revision!==revision){const e=Error('conflict');e.status=409;throw e}
  saved=clone(body.data);revision++;count++;
  receipts.set(body.operationId,{request:clone(body),revision});
  if(lost){lost=false;throw Error('response was lost')}
  return {ok:true,revision};
 }
 return {request,calls,get saved(){return clone(saved)},get count(){return count},lose(){lost=true},block(v){blocked=v},external(value){saved=clone(value);revision++}};
}
let clientNumber=0;
function client(f){let n=0;const owner=++clientNumber;return create(f.request,{operationId:()=>('synthetic-client-'+owner+'-operation-'+String(++n).padStart(6,'0'))})}
test('loads, saves immutable snapshots and refuses to discard edits',async()=>{
 const f=fixture(),c=client(f);assert.deepEqual(await c.open(),{phase:'clean',revision:0,dirty:false,pending:false,data:null});
 const input=workspace('first');c.edit(input);input.sessions[0].name='outside mutation';
 assert.equal(c.state().data.sessions[0].name,'first');assert.throws(()=>c.close(),e=>e.code==='unsaved');
 assert.equal((await c.save()).phase,'clean');assert.equal(f.count,1);assert.equal(f.saved.sessions[0].name,'first');
 const leaked=c.state();leaked.data.sessions.length=0;assert.equal(c.state().data.sessions.length,1);
 c.close();const d=client(f);assert.equal((await d.open()).data.sessions[0].name,'first');
});
test('lost acknowledgement retries the exact operation, keeping later edits',async()=>{
 const f=fixture(),c=client(f);await c.open();c.edit(workspace('first'));f.lose();
 await assert.rejects(c.save(),e=>e.code==='uncertain');assert.equal(f.count,1);assert(c.state().pending);
 c.edit(workspace('second'));await c.save();assert.deepEqual(f.calls[1],f.calls[0]);assert.equal(f.count,1);
 assert.equal(c.state().phase,'dirty');assert.equal(c.state().data.sessions[0].name,'second');
 await c.save();assert.equal(f.count,2);assert.equal(f.saved.sessions[0].name,'second');
});
test('a stale device retains its draft and cannot overwrite before explicit review',async()=>{
 const f=fixture(),a=client(f),b=client(f);await a.open();await b.open();a.edit(workspace('device-a'));await a.save();b.edit(workspace('device-b'));
 await assert.rejects(b.save(),e=>e.code==='conflict');assert.equal(b.state().data.sessions[0].name,'device-b');
 assert.throws(()=>b.save(),e=>e.code==='conflict');const remote=await b.inspectConflict();assert.equal(remote.data.sessions[0].name,'device-a');
 remote.data.sessions[0].name='outside mutation';assert.equal(f.saved.sessions[0].name,'device-a');assert.throws(()=>b.close(),e=>e.code==='unsaved');
});
test('concurrent save calls share an operation and keep edits made while saving',async()=>{
 let release;const gate=new Promise(r=>release=r),f=fixture();
 const c=create(async(...args)=>{if(args[1]==='PUT')await gate;return f.request(...args)},{operationId:()=> 'synthetic-operation-pending'});
 await c.open();c.edit(workspace('first'));const one=c.save(),two=c.save();assert.equal(one,two);c.edit(workspace('later'));
 assert.throws(()=>c.close(),e=>e.code==='unsaved');release();await one;assert.equal(f.count,1);assert.equal(c.state().phase,'dirty');assert.equal(c.state().data.sessions[0].name,'later');
});
test('expired access and synchronous failures retain the pending operation',async()=>{
 const f=fixture();let calls=0;const c=create((...args)=>{if(args[1]==='PUT'&&calls++===0)throw Error('disconnected');return f.request(...args)},{operationId:()=> 'synthetic-operation-retry'});
 await c.open();c.edit(workspace('first'));await assert.rejects(c.save(),e=>e.code==='uncertain');
 f.block(true);await assert.rejects(c.save(),e=>e.code==='uncertain');assert(c.state().pending);assert.throws(()=>c.close(),e=>e.code==='unsaved');
 f.block(false);await c.save();assert.equal(f.count,1);assert.equal(c.state().phase,'clean');
});
test('invalid snapshots and unconfirmed responses never erase the local draft',async()=>{
 let put=0;const c=create(async(_p,method)=>method==='GET'?{revision:0,data:null}:(put++,{ok:true,revision:99}),{operationId:()=> 'synthetic-operation-invalid'});
 await c.open();assert.throws(()=>c.edit({version:1,sessions:[NaN]}),e=>e.code==='invalid');assert.throws(()=>c.edit({version:1,date:new Date()}),e=>e.code==='invalid');assert.throws(()=>c.edit({version:1,sessions:Array(1)}),e=>e.code==='invalid');
 let getterCalls=0;const getter={version:1};Object.defineProperty(getter,'sessions',{enumerable:true,get(){getterCalls++;return []}});
 assert.throws(()=>c.edit(getter),e=>e.code==='invalid');assert.equal(getterCalls,0,'Validation must not evaluate accessors');
 const cyclic={version:1};cyclic.extra=cyclic;assert.throws(()=>c.edit(cyclic),e=>e.code==='invalid');c.edit(workspace('keep'));
 await assert.rejects(c.save(),e=>e.code==='uncertain');assert.equal(c.state().data.sessions[0].name,'keep');assert(c.state().pending);assert.equal(put,1);
});
