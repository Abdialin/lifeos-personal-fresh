const assert=require('node:assert/strict');
const integrity=require('./personal_cross_section_integrity_v206.js');
const fs=require('node:fs'),vm=require('node:vm');
const t=Date.now(),h=3600000;
const live={id:'s1',name:'Gym',status:'finished',segments:[{start:t-h,end:t}]};
const w={sessions:[live],workouts:[{id:'w1',sessionId:'s1',minutes:60}],
 meals:[{id:'m1',sessionId:'no-longer-present'}],schedule:[],habitChecks:[{id:'h1',evidenceType:'session',evidenceSourceId:'s1'}]};
let r=integrity.inspect(w,t);
assert.equal(r.summary.activities,1);assert.equal(r.summary.invalidIntervals,0);
const orphanPlans=integrity.inspect({...w,schedule:[{id:'p1',sessionId:'missing'}]},t);
assert.equal(orphanPlans.summary.orphanPlanLinks,1);
assert.equal(orphanPlans.counts.schedule.orphanSessionLinks,1);
const corrupt=integrity.inspect({sessions:{not:'an array'},workouts:null,meals:false,schedule:'invalid',habitChecks:5},t);
assert.equal(corrupt.summary.activities,0);
assert.equal(corrupt.summary.issues,0);
assert.equal(r.counts.meals.orphanLinks,1);assert.equal(r.summary.missingHabitEvidence,0);
assert.equal(integrity.duration(live,t).ms,h);
assert.equal(integrity.duration({status:'paused',segments:[{start:t-h,end:null}]},t).malformed,true);
w.workouts.push({id:'w2',sessionId:'s1'});
r=integrity.inspect(w,t);assert.equal(r.summary.linkedWorkoutDuplicates,1);
w.sessions.push({...live});r=integrity.inspect(w,t);assert.equal(r.counts.sessions.duplicates,1);
// Verify the public evidence calculation, not a particular source expression:
// one linked hour plus an independent 30-minute workout is 1.5 hours, not two.
const context={window:{LifeOSPersonalProgress:require('./personal_progress.js')},document:{readyState:'loading',addEventListener(){}},Date,console,setTimeout};
vm.runInNewContext(fs.readFileSync('./personal_goals_visual_v161.js','utf8'),context);
const goal={id:'fitness',name:'Fitness',category:'fitness',unit:'hours',target:3},session={id:'fitness-session',name:'Gym',status:'finished',startAt:t-h,endAt:t,segments:[{start:t-h,end:t}]};
const evidence={sessions:[session],workouts:[{id:'linked',sessionId:'fitness-session',minutes:60},{id:'manual',endAt:t-1000,minutes:30}]},snapshot=JSON.stringify(evidence),engine=context.window.LifeOSGoalEvidenceV175;
assert.equal(engine.measure(goal,evidence,t-2*h,t+1).value,1.5,'Fitness hours use recorded duration and deduplicate linked workouts');
assert.equal(engine.measure({...goal,unit:'minutes'},evidence,t-2*h,t+1).value,90,'Minute and hour targets use the same recorded evidence');
assert.equal(engine.measure({...goal,unit:'sessions'},evidence,t-2*h,t+1).value,2,'Session goals count records rather than hours');
assert.equal(JSON.stringify(evidence),snapshot,'Calculating fitness evidence leaves the original records unchanged');
assert.ok(!/localStorage\.setItem|fetch\(|mutate\(/.test(require('node:fs').readFileSync('./personal_cross_section_integrity_v206.js','utf8')));
console.log('V206 cross-section integrity and fitness-hour rules PASS');
