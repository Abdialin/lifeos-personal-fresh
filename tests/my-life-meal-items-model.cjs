'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),api=require('../personal_meal_items_v1.js');
test('absent items are empty, while ambiguous saved items are never replaced',()=>{
 assert.deepEqual(api.inspect({}),{ok:true,items:[]});for(const value of [null,{},[{}],[{name:'',calories:10}],[{name:'Meal',calories:'unsupported'}],[{name:'Meal',proteinGrams:-1}],Array.from({length:51},()=>({name:'Meal'}))])assert.equal(api.inspect({mealItemsV1:value}).ok,false);
});
test('item edits retain unknown fields and raw values unless explicitly changed',()=>{
 const original={name:'Rice',portion:'150 g',calories:'248.125',proteinGrams:4.25,legacy:{keep:[1,'x']}},snapshot=structuredClone(original),fields=api.fields(original),out=api.materialize({...fields,portion:'180 g'},original,fields);assert.equal(out.ok,true);assert.equal(out.item.calories,'248.125');assert.equal(out.item.proteinGrams,4.25);assert.deepEqual(out.item.legacy,original.legacy);assert.equal(out.item.portion,'180 g');assert.deepEqual(original,snapshot);
 const inspected=api.inspect({mealItemsV1:[original]});inspected.items[0].legacy.keep[0]=99;assert.deepEqual(original,snapshot,'Read-only inspection must not expose saved references');
});
test('partial values stay partial, raw totals are aggregated before presentation',()=>{
 const items=[{name:'A',calories:0.1,proteinGrams:4},{name:'B',calories:0.2}];const result=api.summary(items);assert.equal(result.ok,true);assert.deepEqual(result.totals.calories,{value:0.1+0.2,known:2,count:2,complete:true});assert.deepEqual(result.totals.proteinGrams,{value:4,known:1,count:2,complete:false});assert.deepEqual(result.totals.carbsGrams,{value:null,known:0,count:2,complete:false});assert.equal(api.summary([]).totals.calories.complete,false);
});
test('new and edited item drafts reject invalid amounts without mutating originals',()=>{
 const blank={name:'Soup',portion:'1 bowl',calories:'120',proteinGrams:'',carbsGrams:'5.5',fatGrams:'0'},out=api.materialize(blank);assert.equal(out.ok,true);assert.equal(out.item.calories,120);assert.equal(out.item.proteinGrams,null);for(const bad of [{...blank,name:' '},{...blank,calories:'-1'},{...blank,proteinGrams:'Infinity'},{...blank,carbsGrams:'1001'}])assert.equal(api.materialize(bad).ok,false);
});

test('meal item model loads before history renders stored item details',()=>{const html=require('node:fs').readFileSync('index.html','utf8');assert(html.indexOf('personal_meal_items_v1.js')>=0&&html.indexOf('personal_meal_items_v1.js')<html.indexOf('personal_health_history_v10.js'))});
