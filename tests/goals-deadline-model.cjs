'use strict';
// User-entered deadlines use inclusive local calendar dates, not 24-hour guesses.
process.env.TZ='Europe/Stockholm';
const assert=require('node:assert/strict'),api=require('../personal_progress.js');
assert.equal(typeof api.goalDeadlineBoundary,'function');
const boundary=value=>api.goalDeadlineBoundary(value),spring=boundary('2026-03-29'),autumn=boundary('2026-10-25');
assert.equal(spring.ok,true);assert.equal(spring.end-spring.start,23*3600000);assert.equal(autumn.end-autumn.start,25*3600000);
for(const value of [undefined,null,''])assert.deepEqual(boundary(value),{ok:true,start:null,end:null});
for(const value of ['2026-02-30','2026-13-01','2026-2-03','not-a-date',42])assert.equal(boundary(value).ok,false,'Malformed deadline needs review');
const at=Date.parse('2026-11-26T16:00:00+01:00'),later=Date.parse('2026-11-27T12:00:00+01:00'),goal={id:'study',name:'Study',category:'sessions',match:'Study',unit:'hours',target:10,goalDeadlineV1:'2026-11-26'},row=value=>({value,records:1});
assert.equal(api.goalPace(goal,row(9),at).code,'below_pace','Pace uses the explicitly shortened local week');
assert.equal(api.goalPace(goal,row(9.5),at).code,'on_pace');assert.equal(api.goalPace(goal,row(9),later).code,'deadline_review','A passed deadline asks for review, not an invented failure');assert.equal(api.goalPace(goal,row(10),later).code,'reached','Recorded evidence can establish the target was reached');
assert.equal(api.goalPace({...goal,goalDeadlineV1:'2026-02-30'},row(9),at).code,'rule_review');
const before={name:'Study',category:'sessions',match:'Study',unit:'hours',target:10},after={...before,goalDeadlineV1:'2026-11-26'},changed={...after,goalDefinitionHistoryV1:[{version:1,at,before,after}]};
assert.equal(api.goalRuleForRange(changed,at-1000,at).goal.goalDeadlineV1,undefined);assert.equal(api.goalRuleForRange(changed,at,at+1000).goal.goalDeadlineV1,'2026-11-26');
process.env.TZ='Pacific/Apia';assert.equal(boundary('2011-12-30').ok,false,'An entirely skipped civil date is not silently moved');
console.log('PASS: goal deadlines preserve local day lengths, historic rules and unknown completion');
