'use strict';
// Priority and notes are descriptive; they must not recalculate historical goals.
process.env.TZ='Europe/Stockholm';
const assert=require('node:assert/strict'),api=require('../personal_progress.js');
const blank={priority:null,notes:''},first={priority:'high',notes:'Focus on the assignment.\r\nKeep the original line endings.'},second={priority:'medium',notes:'Revised note'},at=Date.parse('2026-11-26T16:00:00+01:00'),goal={id:'study',name:'Study',category:'sessions',match:'Study',unit:'hours',target:4,goalMetadataV1:second,goalMetadataHistoryV1:[{version:1,at:at-1000,before:blank,after:first},{version:1,at,before:first,after:second}]},before=JSON.stringify(goal);
assert.deepEqual(api.goalMetadataState({}).metadata,blank);assert.deepEqual(api.goalMetadataState(goal).metadata,second);assert.equal(api.goalMetadataState(goal).recordedHistory,true);
for(const bad of [{priority:'urgent',notes:''},{priority:'high',notes:5},{priority:'low',notes:'a'.repeat(301)},{priority:'high',notes:'',unexpected:'preserve'}])assert.equal(api.goalMetadataState({goalMetadataV1:bad}).ok,false);
assert.equal(api.goalMetadataState({...goal,goalMetadataV1:first}).ok,false,'Current metadata must match the saved history');
assert.equal(api.goalMetadataState({...goal,goalMetadataHistoryV1:[goal.goalMetadataHistoryV1[0],{...goal.goalMetadataHistoryV1[1],before:blank}]}).ok,false,'Broken metadata revisions need review');
assert.equal(api.goalMetadataState({...goal,goalMetadataHistoryV1:{}}).ok,false);
assert.deepEqual(api.goalRuleSnapshot(goal),api.goalRuleSnapshot({...goal,goalMetadataV1:first}),'Metadata is not part of a counting rule');
assert.deepEqual(api.goalPace(goal,{value:3,records:1},at),api.goalPace({...goal,goalMetadataV1:first},{value:3,records:1},at));
assert.equal(JSON.stringify(goal),before,'Reading metadata does not mutate stored records');
console.log('PASS: goal priority and notes preserve revisions without changing counting rules');
