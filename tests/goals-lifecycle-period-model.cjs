'use strict';
// A goal's recorded evidence cannot be attributed to periods when its status is unknown or changed.
process.env.TZ='Europe/Stockholm';
const assert=require('node:assert/strict'),api=require('../personal_progress.js');
const at=Date.parse('2026-11-26T16:00:00+01:00'),week=api.localGoalPeriod('weekly',at),goal={name:'Study',category:'sessions',match:'Study',unit:'hours',target:4};
assert.equal(typeof api.goalLifecycleForRange,'function');assert.equal(api.goalLifecycleForRange(goal,week.start,week.end).ok,true);
const paused={...goal,status:'paused',goalLifecycleV1:[{at:at-2000,from:'active',to:'paused'}]},resumed={...goal,status:'active',goalLifecycleV1:[{at:at-2000,from:'active',to:'paused'},{at:at-1000,from:'paused',to:'active'}]};
assert.equal(api.goalLifecycleForRange(paused,week.start,week.end).ok,false);assert.equal(api.goalLifecycleForRange(resumed,week.start,week.end).ok,false);assert.equal(api.goalPace(resumed,{value:3,records:1},at).code,'status_review','A pause and resume within this week cannot appear as continuous goal progress');
const before=api.localGoalPeriod('weekly',at,-1);assert.equal(api.goalLifecycleForRange(resumed,before.start,before.end).ok,true,'A known earlier active period remains available');
assert.equal(api.goalLifecycleForRange({...goal,status:'archived'},before.start,before.end).ok,false,'An archived goal without lifecycle history cannot be placed retrospectively');
const archived={...goal,status:'archived',goalLifecycleV1:[{at:week.start,from:'active',to:'archived'}]};assert.equal(api.goalLifecycleForRange(archived,before.start,before.end).ok,true,'An archive exactly at the next boundary preserves the previous period');assert.equal(api.goalLifecycleForRange(archived,week.start,week.end).ok,false);
const malformed={...resumed,goalLifecycleV1:[{at:at-2000,from:'active',to:'paused'},{at:at-1000,from:'archived',to:'active'}]};assert.equal(api.goalLifecycleForRange(malformed,before.start,before.end).ok,false,'Broken lifecycle chains need review');
console.log('PASS: goal lifecycle history protects current and historical period evidence');
