'use strict';
// Only explicit matching units qualify for a quantity goal. All fixtures are synthetic.
process.env.TZ='Europe/Stockholm';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),progress=require('../personal_progress.js');
const fixed=Date.parse('2026-11-26T16:00:00+01:00');
class FixedDate extends Date{constructor(...args){super(...(args.length?args:[fixed]))}static now(){return fixed}}
const context={window:{LifeOSPersonalProgress:progress},document:{readyState:'loading',addEventListener(){}},Date:FixedDate,console,setTimeout};
vm.runInNewContext(fs.readFileSync(require.resolve('../personal_goals_visual_v161.js'),'utf8'),context);
const engine=context.window.LifeOSGoalEvidenceV175;
const goal={id:'reading',name:'Reading pages',category:'personal',match:'Reading',unit:'quantity',quantityUnit:'pages',target:20};
const log=(id,quantity,unit,extra={})=>({id,category:'Reading',date:'2026-11-26',quantity,unit,...extra});
const workspace={goals:[goal],sessions:[],personalLogs:[log('pages',4,'pages'),log('minutes',30,'minutes'),log('example',7,'pages',{isExample:true})]};
const before=JSON.stringify(workspace),row=engine.rows(workspace)[0];
assert.equal(row.cur.value,4,'Only the saved page quantity contributes to a page target');
assert.equal(row.cur.records,1,'A differently measured activity is not a qualifying page record');
assert.equal(row.cur.excluded,1,'Only the matching example is identified as an excluded example');
const unrelated=engine.rows({...workspace,personalLogs:[log('minutes',30,'minutes')]})[0];
assert.equal(unrelated.cur.records,0,'A different unit cannot make the page goal look recorded');
assert.equal(unrelated.cur.value,0);
assert.equal(engine.assessGoal(unrelated).code,'no_evidence');
const explicitZero=engine.rows({...workspace,personalLogs:[log('zero',0,' PAGES ')]})[0].cur;assert.equal(explicitZero.value,0);assert.equal(explicitZero.records,1,'An explicit zero remains a recorded quantity');
const numericString=engine.rows({...workspace,personalLogs:[log('decimal','2.5','pages')]})[0].cur;assert.equal(numericString.value,2.5);assert.equal(numericString.records,1);
for(const invalidUnit of [null,0,{},'  ']){
 const invalidGoal={...goal,quantityUnit:invalidUnit};assert.equal(engine.rows({...workspace,goals:[invalidGoal],personalLogs:[]})[0].cur.unavailable,true,'A missing or malformed goal unit cannot produce a total');
}
assert.equal(engine.rows({...workspace,personalLogs:[log('minutes-only',null,'',{minutes:30})]})[0].cur.records,0,'A duration-only log is not quantity evidence');
for(const uncertain of [log('missing-unit',3,''),log('missing-quantity',null,'pages'),log('negative',-2,'pages'),log('bad-number','not a number','pages'),log('boolean',true,'pages')]){
 const result=engine.rows({...workspace,personalLogs:[log('known',4,'pages'),uncertain]})[0].cur;
 assert.equal(result.unavailable,true,'Ambiguous matching quantities must be reviewed rather than guessed: '+uncertain.id);
}
const unrelatedBad=engine.rows({...workspace,personalLogs:[log('known',4,'pages'),log('other','bad','minutes')]})[0].cur;
assert.equal(unrelatedBad.value,4,'A different explicit unit does not block this target');
assert.equal(unrelatedBad.records,1);
for(const uncertain of [log('undated',3,'pages',{date:'not a date'}),log('unknown-category',3,'pages',{category:''})]){
 assert.equal(engine.rows({...workspace,personalLogs:[log('known',4,'pages'),uncertain]})[0].cur.unavailable,true,'An unplaceable or unclassified quantity may belong to the goal');
}
const outside=engine.rows({...workspace,personalLogs:[log('known',4,'pages'),log('future',8,'pages',{date:'2026-12-12'}),log('example-bad',3,'pages',{date:'invalid',isExample:true})]})[0].cur;
assert.equal(outside.value,4,'A dated later entry and an invalid example do not affect this period');
const futureUnknown=engine.rows({...workspace,personalLogs:[log('known',4,'pages'),log('future-unknown',3,'pages',{date:'2026-12-12',category:''})]})[0].cur;
assert.equal(futureUnknown.value,4,'An unclassified entry definitely outside the selected period does not block the current total');
const habit={...goal,id:'habit-reading',category:'habit'},habitWorkspace={...workspace,goals:[habit],sessions:[{id:'timer',name:'Reading',status:'finished',startAt:Date.parse('2026-11-26T10:00:00+01:00'),endAt:Date.parse('2026-11-26T11:00:00+01:00'),segments:[{start:Date.parse('2026-11-26T10:00:00+01:00'),end:Date.parse('2026-11-26T11:00:00+01:00')}]}]};
const habitRow=engine.rows(habitWorkspace)[0];assert.equal(habitRow.cur.value,4);assert.equal(habitRow.cur.records,1);assert.equal(habitRow.cur.excluded,1,'Timer duration and different units do not become page evidence');
for(const uncertain of [log('habit-missing-unit',3,''),log('habit-missing-quantity',null,'pages'),log('habit-negative',-2,'pages')]){
 assert.equal(engine.rows({...habitWorkspace,personalLogs:[log('known',4,'pages'),uncertain]})[0].cur.unavailable,true,'Habit quantities need the same unit and amount checks');
}
assert.equal(engine.rows({...habitWorkspace,personalLogs:[log('known',4,'pages'),log('habit-undated',3,'pages',{date:'invalid'})]})[0].cur.unavailable,true,'An unplaceable habit quantity requires review');
assert.equal(JSON.stringify(workspace),before,'Reviewing evidence never changes saved records');
console.log('PASS: quantity goals count only records in the selected unit and preserve source records');
