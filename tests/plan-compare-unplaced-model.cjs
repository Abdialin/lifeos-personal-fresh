'use strict';
// An unreadable saved plan could belong to any week; partial totals must not
// be presented as a complete schedule. No saved record is changed.
process.env.TZ='Europe/Stockholm';
const assert=require('node:assert/strict');
const analytics=require('../lifeos_unified_analytics.js');
global.LifeOSUnifiedAnalytics=analytics;
global.LifeOSPersonalPlanner=require('../personal_predictive_planner.js');
const api=require('../personal_plan_concept_a.js');
const at=s=>new Date(s).getTime(),now=at('2026-11-26T16:00:00'),from=api.week(now);
const known={id:'known',name:'Known plan',status:'planned',startAt:at('2026-11-26T18:00:00'),endAt:at('2026-11-26T19:00:00')};
const unknown={id:'unknown',name:'Unplaced plan',status:'planned',startAt:'unreadable',endAt:null};
const record={id:'record',name:'Study',status:'finished',startAt:at('2026-11-26T09:00:00'),endAt:at('2026-11-26T10:00:00'),segments:[{start:at('2026-11-26T09:00:00'),end:at('2026-11-26T10:00:00')}]};
const w={sessions:[record],schedule:[known,unknown],idealRoutines:[]},before=JSON.stringify(w),m=api.compareModel(w,from,7,now);
assert.equal(m.totals.planned,null,'An unplaced plan must withhold the incomplete planned total');
assert(m.series.every(d=>d.planned===null),'Daily planned totals must also be unavailable');
assert(m.planTimeUnavailable&&m.planTimeUnplaced,'The user can be directed to saved plans needing review');
assert.equal(m.totals.reality,3600000,'Valid recorded time stays available');
assert.equal(JSON.stringify(w),before,'Comparison never rewrites saved records');
const cancelled=api.compareModel({...w,schedule:[known,{...unknown,status:'cancelled'}]},from,7,now);
assert.equal(cancelled.totals.planned,3600000,'A cancelled unplaced plan does not hide known totals');
for(const inspect of [undefined,()=>{throw Error('unavailable')}]){
 global.LifeOSUnifiedAnalytics={...analytics,unplacedPlans:inspect};
 try{const unavailable=api.compareModel({...w,schedule:[known]},from,7,now);assert.equal(unavailable.totals.planned,null,'Missing time validation must not produce an authoritative total');assert(unavailable.planTimeUnavailable&&!unavailable.planTimeUnplaced)}finally{global.LifeOSUnifiedAnalytics=analytics}
}
const malformed=api.compareModel({...w,schedule:'unreadable'},from,7,now);assert.equal(malformed.totals.planned,null);assert.equal(malformed.totals.reality,3600000);
console.log('PASS: Compare withholds incomplete planned totals and preserves recorded data');
