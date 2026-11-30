'use strict';
// Pure, synthetic evidence: a recommendation must be justified by raw data.
const assert=require('node:assert/strict'),A=require('../lifeos_unified_analytics.js');
const minute=60000,day=86400000,now=Date.parse('2026-11-30T16:00:00Z'),start=Date.parse('2026-11-01T00:00:00Z');
function pair(id,daysAgo,active,planned,options={}){
 const at=Date.parse('2026-11-30T08:00:00Z')-daysAgo*day,pause=options.pause||0,first=Math.min(active,30*minute),segments=pause?[{start:at,end:at+first},{start:at+first+pause,end:at+active+pause}]:[{start:at,end:at+active}],session={id:'s'+id,name:options.name||'Study',status:'finished',createdAt:at,startAt:at,endAt:at+active+pause,segments,plannedId:'p'+id,...options.session},plan={id:'p'+id,name:options.name||'Study',startAt:at,endAt:at+planned,status:'finished',sessionId:'s'+id,...options.plan};return {session,plan};
}
function workspace(pairs){return {sessions:pairs.map(p=>p.session),schedule:pairs.map(p=>p.plan)}}
function evaluate(pairs,options={}){return A.planDurationPatterns(workspace(pairs),{start,end:now,now,...options})}
const exact=[pair(1,1,65*minute,60*minute,{pause:10*minute}),pair(2,2,65*minute,60*minute),pair(3,3,65*minute,60*minute),pair(4,4,60*minute,60*minute)];
assert.deepEqual(evaluate(exact).map(x=>({name:x.name,eligible:x.eligible,longer:x.longer,days:x.days})),[{name:'Study',eligible:4,longer:3,days:3}]);
assert.equal(evaluate([pair(1,1,65*minute-1,60*minute),pair(2,2,65*minute,60*minute),pair(3,3,65*minute,60*minute)]).length,0,'The five-minute threshold uses raw milliseconds');
assert.equal(evaluate([pair(1,1,65*minute,60*minute),pair(2,1,65*minute,60*minute),pair(3,1,65*minute,60*minute)]).length,0,'Three sessions on one day do not establish a multi-day pattern');
assert.equal(evaluate([...exact,pair(5,5,60*minute,60*minute),pair(6,6,60*minute,60*minute)]).length,0,'A minority of longer sessions is not described as a pattern');
assert.equal(evaluate([...exact,pair(5,5,60*minute,60*minute)]).length,1,'The stated 60% threshold includes its exact boundary');
assert.equal(evaluate([exact[0],exact[1],pair(3,3,65*minute,60*minute,{session:{source:'assumed-demo'}})]).length,0,'Marked examples are not evidence');
assert.equal(evaluate([exact[0],exact[1],pair(3,3,65*minute,60*minute,{plan:{isExample:true}})]).length,0,'A marked example plan is not evidence');
assert.equal(evaluate([exact[0],exact[1],pair(3,3,65*minute,60*minute,{plan:{sessionId:null}})]).length,0,'A one-sided plan link is not treated as verified evidence');
assert.equal(evaluate([exact[0],exact[1],pair(3,3,65*minute,60*minute,{plan:{status:'cancelled'}})]).length,0,'Cancelled plans do not support a suggestion');
assert.equal(evaluate([exact[0],exact[1],pair(3,3,65*minute,60*minute,{session:{endAt:now+1}})]).length,0,'Future finishes are excluded');
assert.equal(evaluate([exact[0],exact[1],pair(3,30,65*minute,60*minute)]).length,0,'Finished sessions before the requested window are excluded');
const duplicatePlan=workspace(exact.slice(0,3));duplicatePlan.schedule.push({...duplicatePlan.schedule[2],id:'another'});assert.equal(A.planDurationPatterns(duplicatePlan,{start,end:now,now}).length,0,'Ambiguous links fail closed');
const invalid=workspace(exact.slice(0,3));invalid.sessions[2]={...invalid.sessions[2],segments:[{start:invalid.sessions[2].startAt,end:invalid.sessions[2].endAt},{start:invalid.sessions[2].startAt+minute,end:invalid.sessions[2].endAt}]};assert.equal(A.planDurationPatterns(invalid,{start,end:now,now}).length,0,'Overlapping segments are not counted twice');
const input=workspace(exact),before=JSON.stringify(input);evaluate(exact);assert.equal(JSON.stringify(input),before,'Analysis is read-only');
assert.deepEqual(A.planDurationPatterns({sessions:[],schedule:[]},{start,end:now,now}),[]);assert.throws(()=>A.planDurationPatterns(input,{start:now,end:start,now}),RangeError);
if(process.env.TZ==='Europe/Stockholm'){
 const starts=['2026-10-25T00:05:00+02:00','2026-10-25T01:05:00+02:00','2026-10-25T03:05:00+01:00'].map(Date.parse),pairs=starts.map((at,i)=>({session:{id:'dst-s'+i,name:'Night study',status:'finished',createdAt:at,startAt:at,endAt:at+65*minute,segments:[{start:at,end:at+65*minute}],plannedId:'dst-p'+i},plan:{id:'dst-p'+i,status:'finished',startAt:at,endAt:at+60*minute,sessionId:'dst-s'+i}})),finish=Date.parse('2026-10-26T00:00:00+01:00');
 assert.equal(A.planDurationPatterns(workspace(pairs),{start:Date.parse('2026-10-20T00:00:00+02:00'),end:finish,now:finish}).length,0,'Separate UTC dates and the repeated hour are still one local day');
}
console.log('PASS: cautious duration patterns require distinct days, verified current plans and raw evidence');
