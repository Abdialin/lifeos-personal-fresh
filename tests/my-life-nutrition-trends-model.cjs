'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),{trends}=require('../personal_nutrition_evidence_v1.js');
const now=new Date(2026,10,26,16).getTime(),meal=(id,date,extra={})=>({id,date,...extra}),water=(id,date,extra={})=>({id,date,...extra});
test('rolling local dates exclude examples and future records and preserve unknown days',()=>{
 const data={meals:[meal('a','2026-11-26',{calories:0.1,proteinGrams:20}),meal('b','2026-11-26',{calories:0.2}),meal('old','2026-11-19',{calories:250}),meal('sample','2026-11-25',{calories:999,source:'development-seed'}),meal('future','2026-11-27',{calories:999})],waterIntake:[water('w','2026-11-26',{ml:250})],nutritionSettings:{calories:2100}},before=structuredClone(data),result=trends(data,7,now);
 assert.equal(result.available,true);assert.equal(result.current.length,7);assert.equal(result.current[0].date,'2026-11-20');assert.equal(result.current.at(-1).date,'2026-11-26');assert.equal(result.previous.at(-1).date,'2026-11-19');assert.equal(result.current[0].metrics.calories.kind,'unknown');assert.equal(result.current.at(-1).metrics.calories.value,0.1+0.2);assert.deepEqual(result.summaries.calories.current,{kind:'recorded',value:0.1+0.2,recordedDays:1,days:7,known:2,count:2,partialDays:0});assert.equal(result.summaries.protein.current.kind,'partial');assert.equal(result.summaries.calories.previous.value,250);assert.equal(result.targets.calories.kind,'recorded');assert.deepEqual(data,before);
});
test('partial, malformed and duplicate records never become confident evidence',()=>{
 const data={meals:[meal('a','2026-11-26',{calories:100}),meal('b','2026-11-26',{})],waterIntake:[water('w','2026-11-26',{ml:250})],nutritionSettings:{exampleComparisonPreset:'demo',calories:2000}},result=trends(data,14,now);
 assert.equal(result.summaries.calories.current.kind,'partial');assert.equal(result.summaries.calories.current.known,1);assert.equal(result.summaries.calories.current.count,2);assert.equal(result.targets.calories.kind,'example');assert.equal(result.summaries.protein.current.kind,'unknown');
 const bad=structuredClone(data);bad.meals[0].calories='invalid';assert.equal(trends(bad,14,now).summaries.calories.current.kind,'review');assert.equal(trends(bad,14,now).summaries.water.current.value,250);
 const duplicate=structuredClone(data);duplicate.meals.push(meal('a','2026-11-25',{calories:5}));assert.equal(trends(duplicate,14,now).mealsAvailable,false);assert.equal(trends(duplicate,14,now).summaries.water.current.value,250);
 const badDate=structuredClone(data);badDate.waterIntake[0].date='2026-02-31';assert.equal(trends(badDate,14,now).waterAvailable,false);assert.equal(trends(badDate,14,now).summaries.calories.current.value,100);
});
test('30-day period crosses month and DST boundaries by local day, with no implicit zero intake',()=>{
 const data={meals:[],waterIntake:[],nutritionSettings:{}},result=trends(data,30,new Date(2026,10,2,12).getTime());assert.equal(result.current.length,30);assert.equal(result.current[0].date,'2026-10-04');assert.equal(result.current.at(-1).date,'2026-11-02');assert.equal(result.summaries.water.current.kind,'unknown');assert.equal(trends(data,28,now).available,false);assert.equal(trends(null,7,now).available,false);
});
test('invalid target settings are identified separately from unset targets',()=>{const result=trends({meals:[],waterIntake:[],nutritionSettings:[]},7,now);assert.equal(result.available,true);assert.equal(result.targets,null);assert.equal(result.summaries.calories.current.kind,'unknown')});
