const assert=require('node:assert/strict');
const A=require('./lifeos_unified_analytics.js');
const h=3600000,now=10*h;
const s=(start,end)=>({startAt:start,endAt:end});
let x=A.summarize({sessions:[s(0,2*h),s(h,3*h)]},{start:0,end:4*h,now});
assert.equal(x.summedRecordedMs,4*h);assert.equal(x.uniqueRecordedMs,3*h);assert.equal(x.overlapRecordedMs,h);
x=A.summarize({sessions:[{status:'running',segments:[{start:7*h,end:null}]}]},{start:6*h,end:11*h,now});
assert.equal(x.summedRecordedMs,3*h);
x=A.summarize({sessions:[{status:'paused',segments:[{start:0,end:h},{start:2*h,end:3*h}]}]},{start:0,end:4*h,now});
assert.equal(x.summedRecordedMs,2*h);
x=A.summarize({sessions:[{segments:[]}]},{start:0,end:4*h,now});assert.equal(x.summedRecordedMs,0);
x=A.summarize({schedule:[{startAt:0,endAt:2*h}]},{start:0,end:4*h,now});assert.equal(x.summedPlannedMs,2*h);assert.equal(x.summedRecordedMs,0);
const day=A.localDayBounds(2026,11,11);assert.ok(day.end>day.start);
x=A.summarize({sessions:[{status:'running',startAt:7*h}]},{start:6*h,end:11*h,now});assert.equal(x.summedRecordedMs,3*h);
x=A.summarize({sessions:[{status:'finished',segments:[{start:8*h,end:12*h}]}]},{start:0,end:13*h,now});assert.equal(x.summedRecordedMs,2*h);
x=A.summarize({schedule:[{startAt:11*h,endAt:12*h}]},{start:0,end:13*h,now});assert.equal(x.summedPlannedMs,h);
x=A.summarize({sessions:[{status:'running',segments:[{start:11*h,end:null}]}]},{start:11*h,end:13*h,now});assert.equal(x.summedRecordedMs,0);
const ambiguous={sessions:[
 {id:'same',name:'First',status:'finished',segments:[{start:-h,end:h}]},
 {id:'same',name:'Second',status:'paused',segments:[{start:h,end:2*h},{start:2.5*h,end:3.5*h}]},
 {name:'Missing ID',status:'finished',segments:[{start:2*h,end:4*h}]}
],schedule:[{id:'plan',startAt:0,endAt:h}]};
const originalAmbiguous=JSON.stringify(ambiguous),plain=A.summarize(ambiguous,{start:0,end:3*h,now}),sourced=A.summarize(ambiguous,{start:0,end:3*h,now,includeSourceIndex:true});
assert.deepEqual(sourced.recorded.map(row=>row.sourceIndex),[0,1,1,2],'Each clipped interval retains its actual input position even when IDs collide or are missing');
assert.deepEqual({...sourced,recorded:sourced.recorded.map(({sourceIndex,...row})=>row)},plain,'Opt-in source association must not change intervals, planned data or raw-duration accounting');
assert(plain.recorded.every(row=>!('sourceIndex' in row)),'Default analytics output remains unchanged');
assert.equal(JSON.stringify(ambiguous),originalAmbiguous,'Source association is read-only');
const linkedWorkspace={schedule:[{id:'p',sessionId:'s'}],sessions:[{id:'s',plannedId:'p',status:'finished'}]},linkedBefore=JSON.stringify(linkedWorkspace);
assert.equal(A.planLinkIndex(linkedWorkspace).inspect(linkedWorkspace.schedule[0]).status,'linked');
const reverseOnly={schedule:[{id:'p',sessionId:null}],sessions:[{id:'s',plannedId:'p',status:'finished'}]};assert.equal(A.planLinkIndex(reverseOnly).inspect(reverseOnly.schedule[0]).status,'activity-only');
const sharedSession={schedule:[{id:'p',sessionId:'s'},{id:'q',sessionId:'s'}],sessions:[{id:'s',plannedId:'p',status:'finished'}]};assert.equal(A.planLinkIndex(sharedSession).inspect(sharedSession.schedule[0]).status,'ambiguous');assert.equal(A.planLinkIndex(sharedSession).inspect(sharedSession.schedule[1]).status,'ambiguous');
const sharedPlan={schedule:[{id:'p',sessionId:'s'}],sessions:[{id:'s',plannedId:'p',status:'finished'},{id:'t',plannedId:'p',status:'finished'}]};assert.equal(A.planLinkIndex(sharedPlan).inspect(sharedPlan.schedule[0]).status,'ambiguous');
const duplicateSession={schedule:[{id:'p',sessionId:'s'}],sessions:[{id:'s',status:'finished'},{id:'s',status:'finished'}]};assert.equal(A.planLinkIndex(duplicateSession).inspect(duplicateSession.schedule[0]).status,'ambiguous');
assert.equal(A.planLinkIndex({schedule:[{id:'p',sessionId:'missing'}],sessions:[]}).inspect({id:'p',sessionId:'missing'}).status,'ambiguous');assert.equal(JSON.stringify(linkedWorkspace),linkedBefore,'Inspecting plan links must not modify saved records');
console.log('Unified Analytics regression: PASS');
