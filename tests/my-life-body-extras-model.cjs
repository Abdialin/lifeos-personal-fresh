'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),{bodyExtras,bodyTrendModel}=require('../personal_my_life_hub_v1.js');
const now=new Date(2026,10,26,16).getTime(),row=(id,date,extra={})=>({id,date,...extra});
test('muscle mass is recorded and BMI uses only weight and height saved together',()=>{
 const workspace={bodyMetrics:[row('old','2026-11-20',{weightKg:80,heightCm:180,muscleMassKg:60.5}),row('separate-height','2026-11-24',{heightCm:170}),row('separate-weight','2026-11-25',{weightKg:70}),row('example','2026-11-26',{weightKg:30,heightCm:120,muscleMassKg:20,source:'development-seed'}),row('future','2026-11-27',{weightKg:30,heightCm:120,muscleMassKg:20})]},before=structuredClone(workspace),result=bodyExtras(workspace,now);assert.equal(result.available,true);assert.equal(result.muscleMassKg.value,60.5);assert.equal(result.bmi.date,'2026-11-20');assert(Math.abs(result.bmi.value-80/(1.8**2))<1e-10);assert.equal(bodyTrendModel(workspace,'month',now,'muscleMassKg').latest.value,60.5);assert.deepEqual(workspace,before);
 assert.equal(bodyExtras({bodyMetrics:[row('height','2026-11-24',{heightCm:180}),row('weight','2026-11-25',{weightKg:80})]},now).bmi.kind,'none');assert.equal(bodyExtras({bodyMetrics:[]},now).muscleMassKg.kind,'none');
});
test('ambiguous, invalid or non-finite readings are withheld without changing records',()=>{
 assert.equal(bodyExtras({bodyMetrics:[row('a','2026-11-25',{muscleMassKg:60}),row('b','2026-11-25',{muscleMassKg:61})]},now).muscleMassKg.kind,'review');assert.equal(bodyExtras({bodyMetrics:[row('a','2026-11-25',{weightKg:80,heightCm:'bad'})]},now).bmi.kind,'review');assert.equal(bodyExtras({bodyMetrics:[row('a','2026-11-25',{weightKg:80,heightCm:1e-300})]},now).bmi.kind,'review');assert.equal(bodyExtras({bodyMetrics:[row('a','2026-11-25',{muscleMassKg:'old-format'})]},now).muscleMassKg.kind,'review');assert.equal(bodyExtras({bodyMetrics:[row('x','2026-11-25'),row('x','2026-11-24')]},now).available,false);
 assert.equal(bodyTrendModel({bodyMetrics:[row('a','2026-11-25',{muscleMassKg:true})]},'month',now,'muscleMassKg').available,false);
});
