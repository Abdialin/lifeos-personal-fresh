'use strict';
const assert=require('node:assert/strict');
const three=require('./personal_three_view_v57.js');
const planner=require('./personal_predictive_planner.js');
const predictor=require('./personal_predictive_preview_v56.js');
const timeline=require('./personal_activity_timeline_v54.js');
const anchor=new Date('2026-11-14T12:00:00').getTime(),baseline=new Date('2026-10-17T00:00:00');
const sessions=[];
for(let i=0;i<28;i++){const d=new Date(baseline);d.setDate(d.getDate()+i);d.setHours(9,0,0,0);const start=d.getTime();sessions.push({id:'s'+i,name:'Study',status:'finished',startAt:start,endAt:start+3600000,segments:[{start,end:start+3600000}]})}
const state={sessions,schedule:[],idealRoutines:[{id:'ideal-study',name:'Study target',dayOfWeek:0,start:'09:00',durationMinutes:60}]};
const result=three.compare(state,anchor,predictor,planner,timeline);
assert.equal(result.error,null);
assert.equal(result.reality.length,7);
assert.ok(result.predictions.length>0);
assert.ok(result.ideals.length>0);
assert.ok(result.predictions.every(p=>p.requiresApproval));
assert.ok(result.predictions.some(p=>p.idealConflicts.length>0));
const blank=three.compare({sessions:[],schedule:[],idealRoutines:[]},anchor,predictor,planner,timeline);
assert.equal(blank.predictions.length,0);
assert.equal(blank.ideals.length,0);
// A partial ideal set must not be treated as complete conflict evidence by
// comparison or by downstream recommendations and approvals.
for(const scenario of [
 {zone:'Europe/Stockholm',date:'2026-03-29',start:'02:30',duration:30},
 {zone:'Europe/Stockholm',date:'2026-10-25',start:'02:30',duration:30},
 {zone:'Australia/Lord_Howe',date:'2026-04-05',start:'01:40',duration:30},
 {zone:'America/New_York',date:'2026-11-01',start:'01:30',duration:30}
]){
 process.env.TZ=scenario.zone;const from=new Date(scenario.date+'T00:00:00').getTime(),next=new Date(from);next.setDate(next.getDate()+1);const beforeDay=new Date(from);beforeDay.setDate(beforeDay.getDate()-1);beforeDay.setHours(12,0,0,0);
 const workspace={sessions:[],schedule:[],idealRoutines:[{id:'uncertain',name:'Uncertain',dayOfWeek:0,start:scenario.start,durationMinutes:scenario.duration},{id:'safe',name:'Safe',dayOfWeek:0,start:'05:00',durationMinutes:30}]},before=JSON.stringify(workspace),issues=[];
 const ideal=three.idealOccurrences(workspace,from,next.getTime(),issues);assert.deepEqual(ideal.map(x=>x.name),['Safe']);assert.equal(issues.length,1);
 const projection=planner.build({routines:workspace.idealRoutines,schedule:[],sessions:[],from,to:next.getTime()});assert(projection.idealIncomplete&&projection.idealIssueCount>0);assert.deepEqual(projection.proposals.map(x=>x.name),['Safe']);assert(projection.proposals[0].idealIncomplete);assert.throws(()=>planner.approve(projection.proposals[0],[],'candidate',beforeDay.getTime()),/requires review/);
 const report=three.compare(workspace,beforeDay.getTime(),predictor,planner,timeline);assert.match(report.error,/clock-change or recovery review/);
 const improvement=require('./personal_schedule_improvement_v59.js').summarize(workspace,beforeDay.getTime(),{timeline,intelligence:{},comparison:three,predictor,planner});assert.match(improvement.error,/clock-change or recovery review/);assert.deepEqual(improvement.recommendations,[]);
 assert.equal(JSON.stringify(workspace),before,'Review does not change any saved records');
 const following=new Date(beforeDay);following.setDate(following.getDate()+7);assert.equal(three.compare(workspace,following.getTime(),predictor,planner,timeline).error,null,'An ordinary following week remains available');const nextWeek=new Date(from);nextWeek.setDate(nextWeek.getDate()+7);const nextEnd=new Date(nextWeek);nextEnd.setDate(nextEnd.getDate()+1);const ordinary=planner.build({routines:workspace.idealRoutines,schedule:[],sessions:[],from:nextWeek.getTime(),to:nextEnd.getTime()});assert(!ordinary.idealIncomplete);assert.equal(ordinary.proposals.length,2);
}
process.env.TZ='Europe/Stockholm';
{const engine=require('./ideal_planning.js'),saved=engine.clockIssue;delete engine.clockIssue;try{const issues=[],from=new Date('2026-11-15T00:00:00').getTime(),end=new Date('2026-11-16T00:00:00').getTime();assert.deepEqual(three.idealOccurrences(state,from,end,issues),[]);assert(issues.length,'Missing validation must not produce an unchecked ideal');const result=planner.build({routines:state.idealRoutines,from,to:end});assert(result.idealIncomplete);assert.deepEqual(result.proposals,[])}finally{engine.clockIssue=saved}}
{const malformed={sessions:[],schedule:[],idealRoutines:null},before=JSON.stringify(malformed);assert.match(three.compare(malformed,anchor,predictor,planner,timeline).error,/recovery review/);assert.equal(JSON.stringify(malformed),before)}
console.log('V57 comparison checks passed');
