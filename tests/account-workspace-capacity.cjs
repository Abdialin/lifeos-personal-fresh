'use strict';
// Five-year synthetic fixture only. This measures the unmounted Node client,
// not browser storage, the full application, network or Neon performance.
const assert=require('node:assert/strict'),{performance}=require('node:perf_hooks');
const {create}=require('../personal_account_workspace_client_v1.js');
const sessions=Array.from({length:14600},(_,i)=>({id:'s'+i,name:'Synthetic recorded activity '+i,category:'study',status:'finished',startAt:1600000000000+i*7200000,endAt:1600003600000+i*7200000,segments:[{start:1600000000000+i*7200000,end:1600003600000+i*7200000}],notes:'Synthetic multi-year load sample only.'}));
const schedule=Array.from({length:3650},(_,i)=>({id:'p'+i,name:'Synthetic commitment',startAt:1600000000000+i*86400000,endAt:1600003600000+i*86400000}));
const meals=Array.from({length:3650},(_,i)=>({id:'m'+i,name:'Synthetic meal',createdAt:1600000000000+i*86400000}));
const data={version:1,sessions,schedule,meals,workouts:Array.from({length:609},(_,i)=>({id:'w'+i,name:'Synthetic workout'})),habitChecks:Array.from({length:1825},(_,i)=>({id:'h'+i,date:'2026-01-01'})),goals:[],idealRoutines:[]};
let remote=null,revision=0,writes=0;
const api=async(_path,method,body)=>{if(method==='GET')return {revision,data:remote};assert.equal(body.revision,revision);remote=body.data;revision++;writes++;return {ok:true,revision}};
(async()=>{
 const expected=JSON.stringify(data),client=create(api,{operationId:()=> 'synthetic-capacity-operation-001'});
 await client.open();if(global.gc)global.gc();const rss=process.memoryUsage().rss,start=performance.now();
 client.edit(data);const edited=performance.now();await client.save();const saved=performance.now();
 const second=create(api,{operationId:()=> 'synthetic-capacity-operation-002'}),loaded=await second.open();
 assert.equal(writes,1);assert.equal(loaded.revision,1);assert.equal(loaded.data.sessions.length,14600);assert.equal(JSON.stringify(loaded.data),expected);
 if(global.gc)global.gc();
 console.log(JSON.stringify({bytes:Buffer.byteLength(expected),sessions:sessions.length,plans:schedule.length,meals:meals.length,editMs:Math.round(edited-start),saveMs:Math.round(saved-edited),rssGrowthMB:Math.round((process.memoryUsage().rss-rss)/1048576),peakRssMB:Math.round(process.resourceUsage().maxRSS/1024),note:'Synthetic Node measurement; not browser, app, network or Neon'}));
 console.log('PASS: five-year synthetic account snapshot saves and reloads without losing records');
})().catch(error=>{console.error(error.message);process.exitCode=1});
