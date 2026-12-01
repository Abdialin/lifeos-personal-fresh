'use strict';
process.env.TZ = 'Europe/Stockholm';
const assert = require('node:assert/strict');
const A = require('../lifeos_unified_analytics.js');
const h = 3600000, m = 60000, now = 12*h;
const session = (id,name,segments,extra={}) => ({id,name,status:'finished',startAt:segments[0].start,endAt:segments.at(-1).end,segments,...extra});
const source = {sessions:[
  session('a','Study',[{start:0,end:20*m+1},{start:30*m,end:60*m+2}]),
  session('b','Study',[{start:h,end:2*h+3}]),
  session('overnight','Sleep',[{start:2*h,end:4*h}]),
  session('sample','Study',[{start:0,end:h}],{source:'assumed-demo'}),
  session('sample-flag','Study',[{start:0,end:h}],{developmentExample:true}),
  session('sample-import','Study',[{start:0,end:h}],{source:'imported-example'}),
  session('future','Study',[{start:10*h,end:13*h}]),
  session('dup','Study',[{start:0,end:h}]),session('dup','Sleep',[{start:0,end:h}]),
  session('bad','Study',[{start:0,end:20*m},{start:10*m,end:40*m}]),
  session('invalid','Study',[{start:0,end:20*m},{start:'invalid',end:30*m}]),
  {id:'active',name:'Study',status:'running',segments:[{start:3*h,end:null}]}
]};
const before = JSON.stringify(source);
const result = A.activityAverages(source,{start:0,end:12*h,now});
assert.equal(result.excluded,4,'Duplicate identifiers and malformed segments are excluded');
const study = result.activities.find(x=>x.name==='Study');
assert.equal(study.sessions,2);assert.equal(study.totalMs,110*m+6);assert.equal(study.averageMs,(110*m+6)/2);
assert.equal(result.activities.find(x=>x.name==='Sleep').averageMs,2*h);
const clipped=A.activityAverages(source,{start:3*h,end:4*h,now});
assert.equal(clipped.activities.length,1);assert.equal(clipped.activities[0].name,'Sleep');assert.equal(clipped.activities[0].averageMs,h);
assert.deepEqual(A.activityAverages(source,{start:5*h,end:5*h,now}).activities,[]);
assert.throws(()=>A.activityAverages(source,{start:2,end:1,now}),RangeError);
// An unreadable finished segment must not disappear silently when the saved
// bounds leave open the possibility that it belongs to the selected period.
const damaged={sessions:[
 {id:'broken-in-window',name:'Study',status:'finished',startAt:h,endAt:3*h,segments:[{start:h,end:null}]},
 {id:'broken-unknown-start',name:'Study',status:'finished',endAt:3*h,segments:[{start:'invalid',end:null}]},
 {id:'broken-after-valid',name:'Study',status:'finished',startAt:0,endAt:3*h,segments:[{start:0,end:h},{start:2*h,end:null}]},
 {id:'broken-before',name:'Study',status:'finished',startAt:0,endAt:2*h,segments:[{start:0,end:null}]},
 {id:'broken-after',name:'Study',status:'finished',startAt:4*h,endAt:5*h,segments:[{start:4*h,end:null}]},
 {id:'empty-segments',name:'Study',status:'finished',startAt:h,endAt:3*h,segments:[]},
 {id:'null-segments',name:'Study',status:'finished',startAt:2*h,endAt:3*h,segments:null},
 {id:'object-segments',name:'Study',status:'finished',startAt:2*h,endAt:3*h,segments:{}},
 {id:'null-before',name:'Study',status:'finished',startAt:0,endAt:2*h,segments:null},
 {id:'legacy',name:'Legacy',status:'finished',startAt:2*h,endAt:3*h},
 session('valid','Study',[{start:2*h,end:3*h}])
]};
const damagedBefore=JSON.stringify(damaged),damagedResult=A.activityAverages(damaged,{start:2*h,end:4*h,now});
assert.equal(damagedResult.excluded,6,'Potentially relevant unreadable segments require review even with no readable segment in the period');
assert.equal(damagedResult.activities.length,2);assert.equal(damagedResult.activities.find(x=>x.name==='Study').averageMs,h);assert.equal(damagedResult.activities.find(x=>x.name==='Legacy').averageMs,h,'Legacy records without a segments field still use their saved start and end');
assert.equal(A.activityAverages(damaged,{start:2*h,end:2*h,now}).excluded,0,'An empty period has no intersecting records');
assert.equal(JSON.stringify(damaged),damagedBefore,'Incomplete records remain untouched');
for(const [year,month,day,hours] of [[2026,3,29,23],[2026,10,25,25]]){
 const bounds=A.localDayBounds(year,month,day),complete=bounds.end+1;
 assert.equal(bounds.end-bounds.start,hours*h,'Local calendar-day length follows daylight-saving transitions');
 const dayRecord=session('day','Sleep',[{start:bounds.start,end:bounds.end}]);
 const dayResult=A.activityAverages({sessions:[dayRecord]},{...bounds,now:complete});
 assert.equal(dayResult.activities[0].averageMs,hours*h);
}
assert.equal(JSON.stringify(source),before,'Average calculations must be read-only');
console.log('PASS: per-activity raw averages, pauses, period clipping and unsafe-record exclusion');
