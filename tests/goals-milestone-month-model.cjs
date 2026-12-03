'use strict';
const assert=require('node:assert/strict');
const model=require('../personal_progress.js');
const at=value=>new Date(value).getTime();
const now=at('2026-11-26T16:00:00');
const item=(id,completed,title=id)=>({id,title,completed});
const oneBefore=[item('first',false),item('second',false)];
const oneDone=[item('first',true),item('second',false)];
const renamed=[item('first',true,'Renamed'),item('second',false)];
const both=[item('first',true,'Renamed'),item('second',true)];
const goal={goalMilestonesV1:both,goalMilestoneHistoryV1:[
 {version:1,at:at('2026-10-31T23:00:00'),before:oneBefore,after:oneDone},
 {version:1,at:at('2026-11-05T12:00:00'),before:oneDone,after:renamed},
 {version:1,at:at('2026-11-20T12:00:00'),before:renamed,after:both}
]};
assert.deepEqual(model.goalMilestoneMonth(goal,now),{ok:true,completedThisMonth:1,unknownDates:0});
const legacy={goalMilestonesV1:[item('legacy',true),item('pending',false)]};
assert.deepEqual(model.goalMilestoneMonth(legacy,now),{ok:true,completedThisMonth:0,unknownDates:1},'An undated completed milestone is not assigned to this month');
const mark={version:1,at:at('2026-11-01T00:00:00'),before:[item('x',false)],after:[item('x',true)]};
assert.deepEqual(model.goalMilestoneMonth({goalMilestonesV1:mark.after,goalMilestoneHistoryV1:[mark]},now),{ok:true,completedThisMonth:1,unknownDates:0},'The local first instant of the month counts');
const threshold={id:'auto',title:'Threshold',completed:false,thresholdV1:{value:2,rule:{category:'sessions',name:'Study',unit:'hours',target:3}}};
assert.deepEqual(model.goalMilestoneMonth({goalMilestonesV1:[threshold]},now),{ok:true,completedThisMonth:0,unknownDates:0},'Recorded thresholds are not fabricated manual completions');
assert.equal(model.goalMilestoneMonth({...goal,goalMilestoneHistoryV1:[...goal.goalMilestoneHistoryV1,{version:1,at:at('2026-12-01T00:00:00'),before:both,after:both}]},now).ok,false,'Future history requires review');
assert.equal(model.goalMilestoneMonth({...goal,goalMilestoneHistoryV1:[{...mark,after:[item('x',false)]}]},now).ok,false,'Inconsistent saved history is not counted');
const unmarked=[item('x',false)],marked=[item('x',true)],remarked={goalMilestonesV1:marked,goalMilestoneHistoryV1:[{version:1,at:at('2026-10-20T12:00:00'),before:unmarked,after:marked},{version:1,at:at('2026-11-10T12:00:00'),before:marked,after:unmarked},{version:1,at:at('2026-11-21T12:00:00'),before:unmarked,after:marked}]};
assert.deepEqual(model.goalMilestoneMonth(remarked,now),{ok:true,completedThisMonth:1,unknownDates:0},'Use the latest explicit mark after an undo');
const converted={goalMilestonesV1:[item('auto',true,'Threshold')],goalMilestoneHistoryV1:[{version:1,at:at('2026-11-20T12:00:00'),before:[threshold],after:[item('auto',true,'Threshold')]}]};
assert.deepEqual(model.goalMilestoneMonth(converted,now),{ok:true,completedThisMonth:0,unknownDates:1},'Changing a recorded threshold into a completed manual item does not invent a completion date');
const priorTZ=process.env.TZ;try{process.env.TZ='America/Los_Angeles';const localNow=at('2026-11-26T16:00:00'),boundary={version:1,at:at('2026-10-31T23:30:00'),before:unmarked,after:marked};assert.equal(model.goalMilestoneMonth({goalMilestonesV1:marked,goalMilestoneHistoryV1:[boundary]},localNow).completedThisMonth,0,'The previous local month is not counted using UTC dates')}finally{if(priorTZ===undefined)delete process.env.TZ;else process.env.TZ=priorTZ}
console.log('PASS: monthly manual milestone counts use dated transitions and preserve unknown timing');
