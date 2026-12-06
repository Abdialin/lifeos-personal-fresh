'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),{overview,waterOverview}=require('../personal_nutrition_evidence_v1.js');
const now=new Date(2026,10,26,16).getTime(),meal=(id,date,extra={})=>({id,date,name:'Synthetic meal',...extra}),water=(id,date,extra={})=>({id,date,...extra});
test('empty intake and unset targets remain unknown rather than zero',()=>{
 const data={meals:[],waterIntake:[],nutritionSettings:{}},before=structuredClone(data),result=overview(data,now);assert.equal(result.available,true);assert.equal(result.metrics.calories.kind,'unknown');assert.equal(result.hydration.kind,'unknown');assert.equal(result.targets.calories.kind,'none');assert.equal(result.meals.length,0);assert.deepEqual(data,before);
});
test('today uses raw recorded values while excluding marked examples and future records',()=>{
 const data={meals:[meal('one','2026-11-26',{calories:0.1,proteinGrams:20}),meal('two','2026-11-26',{calories:0.2}),meal('old','2026-11-25',{calories:99}),meal('sample','2026-11-26',{calories:999,source:'development-seed'}),meal('future','2026-11-27',{calories:999})],waterIntake:[water('one','2026-11-26',{ml:250}),water('sample','2026-11-26',{ml:900,assumed:true}),water('future','2026-11-27',{ml:900})],nutritionSettings:{calories:2200,protein:100,waterMl:2000}},before=structuredClone(data),result=overview(data,now);
 assert.equal(result.available,true);assert.equal(result.meals.length,2);assert.equal(result.metrics.calories.kind,'recorded');assert.equal(result.metrics.calories.value,0.1+0.2);assert.deepEqual(result.metrics.protein,{kind:'partial',value:20,known:1,count:2});assert.equal(result.metrics.carbs.kind,'unknown');assert.equal(result.hydration.value,250);assert.deepEqual(result.targets.calories,{kind:'recorded',value:2200});assert.deepEqual(data,before);
});
test('partial, malformed or ambiguous entries never become confident totals',()=>{
 const base={meals:[meal('one','2026-11-26',{calories:500}),meal('two','2026-11-26',{})],waterIntake:[water('w1','2026-11-26',{ml:250}),water('w2','2026-11-26',{})],nutritionSettings:{}};let result=overview(base,now);assert.deepEqual(result.metrics.calories,{kind:'partial',value:500,known:1,count:2});assert.equal(result.hydration.kind,'partial');
 for(const bad of [true,'unsupported',-1,Infinity]){const data=structuredClone(base);data.meals[0].calories=bad;assert.equal(overview(data,now).metrics.calories.kind,'review')}
 const badWater=structuredClone(base);badWater.waterIntake[0].ml=0;assert.equal(overview(badWater,now).hydration.kind,'review');const duplicate=structuredClone(base);duplicate.meals.push(meal('one','2026-11-25',{calories:100}));assert.equal(overview(duplicate,now).available,false);const missing=structuredClone(base);delete missing.meals[0].id;assert.equal(overview(missing,now).available,false);const undated=structuredClone(base);undated.meals[0].date='invalid';assert.equal(overview(undated,now).available,false);
});
test('example targets remain marked for review and unsupported settings are not guessed',()=>{
 const data={meals:[],waterIntake:[],nutritionSettings:{calories:2100,waterMl:2100,protein:'bad',carbs:0,exampleComparisonPreset:'illustrative-six-week-preview',unknown:'keep'}},before=structuredClone(data),result=overview(data,now);assert.deepEqual(result.targets.calories,{kind:'example',value:2100});assert.equal(result.targets.protein.kind,'review');assert.equal(result.targets.carbs.kind,'none');assert.deepEqual(data,before);assert.equal(overview({...data,nutritionSettings:[]},now).available,false);
});

test('valid water evidence remains available when unrelated meals or goals need review',()=>{
 const data={meals:[{id:'duplicate'},{id:'duplicate'}],waterIntake:[water('w','2026-11-26',{ml:250})],nutritionSettings:[]},before=structuredClone(data),result=waterOverview(data,now);assert.equal(result.available,true);assert.equal(result.hydration.value,250);assert.equal(result.targets.waterMl.kind,'review');assert.deepEqual(data,before);assert.equal(waterOverview({...data,waterIntake:[...data.waterIntake,...data.waterIntake]},now).available,false);
});

test('explicit target corrections take precedence without relabeling other examples',()=>{
 const settings={calories:2100,protein:100,waterMl:2000,exampleComparisonPreset:'demo',userEditedTargetsV1:{calories:true,protein:false,waterMl:'unknown'}},model=require('../personal_nutrition_evidence_v1.js').targetModel(settings);assert.equal(model.fields.calories.kind,'recorded');assert.equal(model.fields.protein.kind,'example');assert.equal(model.fields.waterMl.kind,'review');assert.equal(model.fields.carbs.kind,'none');assert.equal(require('../personal_nutrition_evidence_v1.js').targetModel([]).available,false);
});

test('unsupported target ranges remain reviewable without invalid proportions',()=>{const api=require('../personal_nutrition_evidence_v1.js'),model=api.targetModel({calories:10001,protein:1e308,meals:1.5});assert.equal(model.fields.calories.kind,'review');assert.equal(model.fields.protein.kind,'review');assert.equal(model.fields.meals.kind,'review')});

test('shared target evidence loads before its Nutrition and Insights consumers',()=>{const html=require('node:fs').readFileSync('index.html','utf8'),index=html.indexOf('personal_nutrition_evidence_v1.js');assert(index>=0);for(const file of ['personal_nutrition_explorer_v25.js','personal_nutrition_library_v28.js','personal_lifestyle_insights_v31.js'])assert(index<html.indexOf(file),file+' must see the target model at startup')});
