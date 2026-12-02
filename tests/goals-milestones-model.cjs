'use strict';
// Synthetic milestone snapshots: no completion is inferred from activity.
const assert=require('node:assert/strict'),api=require('../personal_progress.js');
const state=goal=>api.goalMilestoneState(goal),a={id:'one',title:'Four sessions',completed:false},b={id:'two',title:'Eight sessions',completed:false},done={...a,completed:true};
assert.deepEqual(state({}).items,[]);assert.equal(state({}).recordedHistory,false);
const goal={id:'goal',goalMilestonesV1:[done,b],goalMilestoneHistoryV1:[{version:1,at:10,before:[],after:[a]},{version:1,at:20,before:[a],after:[a,b]},{version:1,at:30,before:[a,b],after:[done,b]}]},before=JSON.stringify(goal);
assert.equal(state(goal).ok,true);assert.equal(state(goal).items.filter(x=>x.completed).length,1);assert.equal(state(goal).recordedHistory,true);assert.equal(JSON.stringify(goal),before,'Reading milestones never mutates the goal');
assert.equal(state({...goal,goalMilestonesV1:[a,b]}).ok,false,'A current state that differs from its saved audit needs review');
assert.equal(state({...goal,goalMilestonesV1:[done,done]}).ok,false,'Duplicate milestone IDs are ambiguous');
assert.equal(state({...goal,goalMilestonesV1:[{...done,completed:'yes'}]}).ok,false,'Unknown completion state is not guessed');
assert.equal(state({...goal,goalMilestonesV1:[{...done,title:' ' }]}).ok,false);
assert.equal(state({...goal,goalMilestoneHistoryV1:{}}).ok,false);
assert.equal(state({...goal,goalMilestoneHistoryV1:[goal.goalMilestoneHistoryV1[0],{...goal.goalMilestoneHistoryV1[1],at:10}]}).ok,false,'Timestamps must remain ordered');
assert.equal(state({...goal,goalMilestoneHistoryV1:[goal.goalMilestoneHistoryV1[0],{...goal.goalMilestoneHistoryV1[1],before:[]}]}).ok,false,'A broken history chain is withheld');
assert.equal(state({goalMilestonesV1:[a]}).ok,true,'A valid imported explicit snapshot can be reviewed without invented history');
assert.equal(state({goalMilestonesV1:null}).ok,false);assert.equal(state(null).ok,false);
console.log('PASS: explicit milestones validate snapshots and preserve revision histories');
