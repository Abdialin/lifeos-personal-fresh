'use strict';
// Synthetic five-year history with exact sub-minute, overlap and source-index checks.
const assert=require('node:assert/strict'),A=require('../lifeos_unified_analytics.js');
const start=Date.UTC(2026,11,6),end=start+1000000,now=start+800000;
const sessions=Array.from({length:14600},(_,i)=>{const a=start-1825*86400000+i*3*3600000;return{id:'old-'+i,name:'Earlier',status:'finished',segments:[{start:a,end:a+3600000}]}});
sessions.push(
 {id:'overnight',name:'Overnight',status:'finished',segments:[{start:start-50000,end:start+100000}]},
 {id:'paused',name:'Paused and resumed',status:'finished',segments:[{start:start+100000,end:start+120123},{start:start+200000,end:start+250500}]},
 {id:'overlap',name:'Concurrent',status:'finished',segments:[{start:start+50000,end:start+150000}]},
 {id:'live',name:'Running',status:'running',segments:[{start:start+700000,end:null}]},
 {id:'invalid',name:'Unreadable',status:'paused',segments:[{start:start+100,end:null},{start:'bad',end:start+500}]}
);
const schedule=[{id:'p1',name:'Plan one',startAt:start,endAt:start+100000},{id:'p2',name:'Plan two',startAt:start+50000,endAt:start+150000},{id:'skip',status:'skipped',startAt:start,endAt:end}];
const workspace={sessions,schedule},before=JSON.stringify(workspace),result=A.summarize(workspace,{start,end,now,includeSourceIndex:true});
assert.equal(result.summedRecordedMs,370623);assert.equal(result.uniqueRecordedMs,300500);assert.equal(result.overlapRecordedMs,70123);
assert.equal(result.summedPlannedMs,200000);assert.equal(result.uniquePlannedMs,150000);assert.equal(result.plannedOverlapMs,50000);assert.equal(result.recordedDuringPlannedMs,150000);
assert.deepEqual(result.recorded.map(x=>x.sourceIndex),[14600,14601,14601,14602,14603]);assert.deepEqual(result.recorded.map(x=>x.end-x.start),[100000,20123,50500,100000,100000]);
assert.equal(JSON.stringify(workspace),before,'Analytics must not change source records');assert(A.summarize(workspace,{start,end,now}).recorded.every(x=>!Object.hasOwn(x,'sourceIndex')));
const sparse=[];sparse[2]={id:'sparse',name:'Sparse',status:'finished',segments:[{start:start+1,end:start+99}]};assert.equal(A.summarize({sessions:sparse},{start,end,now,includeSourceIndex:true}).recorded[0].sourceIndex,2);
assert.deepEqual(A.sessionIntervals({id:'paused',status:'paused',segments:[{start:'100',end:'120'},{start:130,end:null}]},200),[{start:100,end:120,name:'Activity',id:'paused'}]);
assert.equal(A.summarize({sessions:[]},{start,end,now}).uniqueRecordedMs,0);assert.throws(()=>A.summarize(workspace,{start,end:start,now}),RangeError);
console.log('PASS: five-year analytics retain exact intervals, pauses, overlap, plans, source identity and original records');
