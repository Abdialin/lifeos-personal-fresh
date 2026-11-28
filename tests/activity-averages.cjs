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
for(const [year,month,day,hours] of [[2026,3,29,23],[2026,10,25,25]]){
 const bounds=A.localDayBounds(year,month,day),complete=bounds.end+1;
 assert.equal(bounds.end-bounds.start,hours*h,'Local calendar-day length follows daylight-saving transitions');
 const dayRecord=session('day','Sleep',[{start:bounds.start,end:bounds.end}]);
 const dayResult=A.activityAverages({sessions:[dayRecord]},{...bounds,now:complete});
 assert.equal(dayResult.activities[0].averageMs,hours*h);
}
assert.equal(JSON.stringify(source),before,'Average calculations must be read-only');
console.log('PASS: per-activity raw averages, pauses, period clipping and unsafe-record exclusion');
