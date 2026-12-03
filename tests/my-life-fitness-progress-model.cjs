'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {bodyTrendModel}=require('../personal_my_life_hub_v1.js');
const now=new Date(2026,10,26,16).getTime(),row=(id,date,weightKg,extra={})=>({id,date,weightKg,...extra});
test('periods use recorded calendar dates and exclude examples and future entries',()=>{
 const workspace={bodyMetrics:[row('old','2026-11-01',81),row('a','2026-11-20',80,{bodyFatPct:22,waistCm:85.1}),row('b','2026-11-25',78.45,{bodyFatPct:19.5,waistCm:84.2}),row('example','2026-11-24',34,{source:'development-seed'}),row('future','2026-11-27',31)]},before=structuredClone(workspace);
 const week=bodyTrendModel(workspace,'week',now),month=bodyTrendModel(workspace,'month',now);assert.equal(week.start,'2026-11-20');assert.equal(week.end,'2026-11-26');assert.deepEqual(week.rows,[{date:'2026-11-20',value:80},{date:'2026-11-25',value:78.45}]);assert.equal(week.latest.value,78.45);assert(Math.abs(week.change-(-1.55))<1e-8);assert.equal(month.rows.length,3);assert.equal(bodyTrendModel(workspace,'week',now,'bodyFatPct').latest.value,19.5);assert.equal(bodyTrendModel(workspace,'week',now,'waistCm').latest.value,84.2);assert.equal(bodyTrendModel(workspace,'week',now,'unknown').available,false);assert.deepEqual(workspace,before);
});
test('ambiguous IDs, dates and unordered same-day weights remain reviewable',()=>{
 assert.equal(bodyTrendModel({bodyMetrics:[row('x','2026-11-20',80),row('x','2026-11-25',78)]},'week',now).available,false);
 assert.equal(bodyTrendModel({bodyMetrics:[row('x','2026-02-30',80)]},'year',now).available,false);
 assert.equal(bodyTrendModel({bodyMetrics:[row('a','2026-11-25',80),row('b','2026-11-25',79)]},'week',now).available,false);
 const ordered=bodyTrendModel({bodyMetrics:[row('a','2026-11-25',80,{createdAt:1}),row('b','2026-11-25',79,{createdAt:2})]},'week',now);assert.equal(ordered.latest.value,79);assert.equal(ordered.change,null);
 assert.equal(bodyTrendModel({bodyMetrics:[row('a','2026-11-25',0)]},'week',now).available,false);const invalidFat={bodyMetrics:[row('a','2026-11-25',78,{bodyFatPct:110})]};assert.equal(bodyTrendModel(invalidFat,'week',now,'bodyFatPct').available,false);assert.equal(bodyTrendModel(invalidFat,'week',now,'weightKg').available,true);
});
test('empty data and local daylight-saving boundaries do not invent measurements',()=>{
 assert.deepEqual(bodyTrendModel({bodyMetrics:[]},'week',new Date(2026,2,9,12).getTime()).rows,[]);assert.equal(bodyTrendModel({bodyMetrics:[]},'week',new Date(2026,2,9,12).getTime()).start,'2026-03-03');assert.equal(bodyTrendModel(null,'week',now).available,false);
});
test('exercise summaries use unique linked self-reports without treating plans as workouts',()=>{
 const progress=require('../personal_exercise_progress_v100.js'),{exerciseSummary}=require('../personal_my_life_hub_v1.js'),workout={id:'w',date:'2026-11-25',type:'Gym'},entry={id:'e',workoutId:'w',date:'2026-11-25',exercise:'Squat',sets:3,reps:8,load:20},workspace={workouts:[workout]},state={ok:true,records:[entry,{...entry,id:'e2',exercise:'Row',sets:2,reps:10,load:null},{...entry,id:'sample',source:'development-seed'},{...entry,id:'future',date:'2026-11-27'}]},before=structuredClone([workspace,state]);
 const result=exerciseSummary(workspace,state,'week',now,progress);assert.deepEqual(result,{available:true,entries:2,workouts:1,volume:480,partial:true});assert.deepEqual([workspace,state],before);
 assert.equal(exerciseSummary({workouts:[workout,{...workout}]},state,'week',now,progress).available,false);assert.equal(exerciseSummary({workouts:[{...workout,date:'2026-11-24'}]},state,'week',now,progress).available,false);assert.equal(exerciseSummary(workspace,{ok:false},'week',now,progress).available,false);
 assert.deepEqual(exerciseSummary(workspace,{ok:true,records:[]},'week',now,progress),{available:true,entries:0,workouts:0,volume:null,partial:false});
});

test('workout-embedded and legacy self-reported exercises contribute without inventing time',()=>{
 const progress=require('../personal_exercise_progress_v100.js'),exercises=require('../personal_workout_exercises_v1.js'),{exerciseSummary}=require('../personal_my_life_hub_v1.js');
 const entry={name:'Bench',sets:3,reps:8,load:20,unknown:'keep'},workout={id:'w',date:'2026-11-25',exerciseEntriesV1:[entry]},legacy={id:'e',workoutId:'w',date:'2026-11-25',exercise:'Row',sets:2,reps:10,load:null},workspace={workouts:[workout,{id:'future',date:'2026-11-27',exerciseEntriesV1:[entry]},{id:'sample',date:'2026-11-25',source:'development-seed',exerciseEntriesV1:[entry]}]},state={ok:true,records:[legacy]},before=structuredClone([workspace,state]);
 assert.deepEqual(exerciseSummary(workspace,state,'week',now,progress,exercises),{available:true,entries:2,workouts:1,volume:480,partial:true});assert.deepEqual([workspace,state],before);
 assert.equal(exerciseSummary({workouts:[{...workout,exerciseEntriesV1:null}]},{ok:true,records:[]},'week',now,progress,exercises).available,false);
 assert.equal(exerciseSummary({workouts:[workout,{...workout}]},{ok:true,records:[]},'week',now,progress,exercises).available,false);
 assert.equal(exerciseSummary({workouts:[{...workout,id:''}]},{ok:true,records:[]},'week',now,progress,exercises).available,false);
});
