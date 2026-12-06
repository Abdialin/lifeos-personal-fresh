'use strict';
const assert=require('node:assert/strict'),api=require('../personal_workout_exercises_v1.js');
assert.deepEqual(api.clean({name:'  Bench press ',sets:'3',reps:'8',load:'32.5'}),{name:'Bench press',sets:3,reps:8,load:32.5});
assert.deepEqual(api.clean({name:'Push-up',sets:2,reps:12,load:''}),{name:'Push-up',sets:2,reps:12,load:null});
for(const row of [null,{}, {name:'',sets:1,reps:1}, {name:'A',sets:'',reps:1}, {name:'A',sets:21,reps:1}, {name:'A',sets:1,reps:1.5}, {name:'A',sets:1,reps:1,load:-1}, {name:'A',sets:1,reps:1,load:1001}])assert.equal(api.clean(row),null);
assert.deepEqual(api.inspect({}),{ok:true,entries:[]});
const original={exerciseEntriesV1:[{name:'Squat',sets:3,reps:5,load:40,unknown:{preserve:true}}]};assert.deepEqual(api.inspect(original).entries,original.exerciseEntriesV1);assert.deepEqual(original.exerciseEntriesV1[0].unknown,{preserve:true});
for(const value of [null,'future-format',[{name:'Squat',sets:0,reps:5}],Array.from({length:31},()=>({name:'Squat',sets:1,reps:1}))])assert.equal(api.inspect({exerciseEntriesV1:value}).ok,false);
console.log('PASS: workout exercise validation retains unsupported and unknown data');
