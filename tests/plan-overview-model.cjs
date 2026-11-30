process.env.TZ='Europe/Stockholm';
const assert=require('node:assert/strict');
const {build}=require('../personal_plan_overview_v1.js');
const analytics=require('../lifeos_unified_analytics.js');
const at=Date.parse('2026-03-29T12:00:00+02:00');
const start=Date.parse('2026-03-28T23:30:00+01:00'),end=Date.parse('2026-03-29T03:30:00+02:00');
const s={id:'night',name:'Sleep',status:'finished',startAt:start,endAt:end,segments:[{start,end:Date.parse('2026-03-29T00:30:00+01:00')},{start:Date.parse('2026-03-29T01:30:00+01:00'),end}]};
const p={id:'p',name:'Sleep',status:'planned',startAt:start,endAt:end,sessionId:null};
const data={sessions:[s,{...s,id:'sample',source:'assumed-demo'}],schedule:[p,{...p,id:'cancel',status:'cancelled'},{id:'invalid',startAt:null,endAt:end}],todos:[null,{id:'bad',due:'2026-02-31'},{id:'today',due:'2026-03-29',done:false}]};
const snapshot=structuredClone(data),m=build(data,at,analytics,{habitDefinitions:[{id:'h'}],habitChecks:[null,{habitId:'h',date:'2026-03-30',done:true}]});
assert.equal(m.bounds.end-m.bounds.start,167*3600000,'Spring local week includes a 23-hour day');
assert.equal(m.days[6].end-m.days[6].start,23*3600000);
assert.equal(m.weekly.uniqueRecordedMs,2*3600000);assert.equal(m.weekly.uniquePlannedMs,3*3600000);
assert.equal(m.days[6].uniqueRecordedMs,1.5*3600000);assert.equal(m.days[6].uniquePlannedMs,2.5*3600000);
assert.equal(m.confirmed,0,'An unlinked matching recording is not assumed to complete a plan');
assert.deepEqual(m.habits,{total:1,checked:0},'Future habit checks are not counted as current progress');
const habitAt=Date.parse('2026-03-27T12:00:00+01:00'),habitRows={habitDefinitions:[{id:'h1'},{id:'h2'}],habitChecks:[{id:'shared',habitId:'h1',date:'2026-03-27',done:true},{id:'shared',habitId:'h2',date:'2026-03-26',done:true}]};
const ambiguousHabits=build(data,habitAt,analytics,habitRows);assert.equal(ambiguousHabits.habitValidationUnavailable,true,'Duplicate check IDs prevent a trustworthy weekly habit total');
const noCollision=build(data,habitAt,analytics,{...habitRows,habitChecks:habitRows.habitChecks.map((row,index)=>({...row,id:'unique-'+index}))});assert.equal(noCollision.habitValidationUnavailable,false,'Unique habit records remain countable');assert.deepEqual(noCollision.habits,{total:2,checked:2});
for(const [description,habitData] of [
 ['duplicate definitions',{...habitRows,habitDefinitions:[{id:'h1'},{id:'h1'}]}],
 ['duplicate habit/date checks',{habitDefinitions:[{id:'h1'}],habitChecks:[{id:'a',habitId:'h1',date:'2026-03-27',done:true},{id:'b',habitId:'h1',date:'2026-03-27',done:false}]}],
 ['missing check ID',{habitDefinitions:[{id:'h1'}],habitChecks:[{habitId:'h1',date:'2026-03-27',done:true}]}],
 ['orphaned completion',{habitDefinitions:[{id:'h1'}],habitChecks:[{id:'a',habitId:'missing',date:'2026-03-27',done:true}]}],
 ['unknown completion state',{habitDefinitions:[{id:'h1'}],habitChecks:[{id:'a',habitId:'h1',date:'2026-03-27',done:'false'}]}],
 ['malformed check storage',{habitDefinitions:[{id:'h1'}],habitChecks:{}}]
])assert.equal(build(data,habitAt,analytics,habitData).habitValidationUnavailable,true,description+' must not produce a confident total');
const futureOnly=build(data,habitAt,analytics,{habitDefinitions:[{id:'h1'}],habitChecks:[{id:'future',habitId:'h1',date:'2026-03-28',done:true}]});
assert.equal(futureOnly.habitValidationUnavailable,false);assert.deepEqual(futureOnly.habits,{total:1,checked:0},'Future checks do not inflate progress');
assert.equal(m.deadlines.length,1,'Invalid dates do not become deadlines');assert.deepEqual(data,snapshot,'Overview calculations are read-only');
const finished=build({...data,schedule:[{...p,sessionId:'night'}]},at,analytics);assert.equal(finished.confirmed,1,'An explicit link to a finished session is confirmed');
const noLinkIndex={...analytics};delete noLinkIndex.planLinkIndex;const unavailableLinks=build({...data,schedule:[{...p,sessionId:'night'}]},at,noLinkIndex);assert.equal(unavailableLinks.confirmed,0,'An unavailable link validator must not certify a linked outcome');assert.equal(unavailableLinks.linkValidationUnavailable,true,'The presentation must be able to distinguish unavailable evidence from zero confirmed plans');
const competing=build({...data,schedule:[{...p,id:'p1',sessionId:'night'},{...p,id:'p2',sessionId:'night'}]},at,analytics);assert.equal(competing.confirmed,0,'A single finished activity cannot confirm two plans');
for(const status of ['deleted',' Deleted ','SKIPPED','Cancelled'])assert.equal(build({...data,schedule:[{...p,status}]},at,analytics).weekPlans.length,0,status+' must not contribute to Plan Overview');
for(const startAt of [null,'',false,true,{},[]])assert.equal(build({...data,schedule:[{...p,startAt}]},at,analytics).weekPlans.length,0,'Invalid timestamps must not create Plan Overview entries');
const reverseOnly=build({...data,sessions:[{...s,plannedId:'p'}],schedule:[p]},at,analytics);assert.equal(reverseOnly.confirmed,0,'A one-sided activity reference does not establish the plan outcome');
const routine={...p,id:'routine',status:'completed',idealProposalId:'approved-routine',planOutcomeAuditV1:[{action:'routine-confirm',at:at-1,previousStatus:'planned',originalStartAt:p.startAt,originalEndAt:p.endAt,idealProposalId:'approved-routine'}]};
assert.equal(build({...data,schedule:[routine]},at,analytics).confirmed,1,'A user-confirmed routine is a confirmed plan, not tracked time');
assert.equal(build({...data,schedule:[{...routine,startAt:routine.startAt+60000}]},at,analytics).confirmed,0,'A changed routine occurrence must not reuse a prior confirmation');
const withoutRoutineCheck={...analytics};delete withoutRoutineCheck.routineConfirmationState;
assert.equal(build({...data,schedule:[routine]},at,withoutRoutineCheck).confirmed,0,'An unavailable confirmation validator must not silently certify a routine');
const many=Array.from({length:120},(_,i)=>({...p,id:'p'+i}));assert.equal(build({...data,schedule:many},at,analytics).conflicts.length,7140,'Every overlapping pair is counted in a high-volume day');
console.log('PASS: Plan Overview local-day boundaries, pauses, explicit evidence and read-only calculations');
