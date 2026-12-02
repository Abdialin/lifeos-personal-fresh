'use strict';
// Synthetic goal revisions; no workspace or user records are written.
process.env.TZ='Europe/Stockholm';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),progress=require('../personal_progress.js');
const fixed=Date.parse('2026-11-26T16:00:00+01:00');class FixedDate extends Date{constructor(...a){super(...(a.length?a:[fixed]))}static now(){return fixed}}
const context={window:{LifeOSPersonalProgress:progress},document:{readyState:'loading',addEventListener(){}},Date:FixedDate,console,setTimeout};vm.runInNewContext(fs.readFileSync(require.resolve('../personal_goals_visual_v161.js'),'utf8'),context);const engine=context.window.LifeOSGoalEvidenceV175;
const old={name:'Study',category:'sessions',match:'Study',unit:'hours',target:2,quantityUnit:null},updated={...old,match:'Exam study',target:5},at=Date.parse('2026-11-26T12:00:00+01:00'),goal={id:'goal',...updated,goalDefinitionHistoryV1:[{version:1,at,before:old,after:updated}]};
const session=(id,name,start,end)=>({id,name,status:'finished',startAt:Date.parse(start),endAt:Date.parse(end),segments:[{start:Date.parse(start),end:Date.parse(end)}]});
const workspace={goals:[goal],sessions:[session('last','Study','2026-11-19T09:00:00+01:00','2026-11-19T11:00:00+01:00'),session('current','Exam study','2026-11-26T13:00:00+01:00','2026-11-26T14:00:00+01:00')],events:[],schedule:[],todos:[]},before=JSON.stringify(workspace),row=engine.rows(workspace)[0];
assert.equal(row.prev.value,2);assert.equal(row.prev.target,2,'A finished week uses its actual previous target');assert.equal(row.prev.records,1);assert.equal(row.cur.unavailable,true);assert(Number.isNaN(row.cur.value),'A midweek rule change is not fabricated as zero progress');assert.equal(engine.assessGoal(row).code,'rule_review');
const after=engine.measure(goal,workspace,at,Date.parse('2026-11-27T00:00:00+01:00'));assert.equal(after.value,1,'A period beginning at the edit uses the new matching rule');
const malformed={...goal,goalDefinitionHistoryV1:{broken:true}};assert.equal(engine.measure(malformed,workspace,at,at+3600000).unavailable,true,'Broken history is withheld');assert.equal(JSON.stringify(workspace),before,'Reading historical goals preserves the original workspace');
console.log('PASS: goal evidence and prior targets respect saved rule revisions');
