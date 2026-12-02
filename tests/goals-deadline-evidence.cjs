'use strict';
// Synthetic activity is clipped to the deadline; later activity is not backdated.
process.env.TZ='Europe/Stockholm';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),progress=require('../personal_progress.js');
const fixed=Date.parse('2026-11-27T12:00:00+01:00');class FixedDate extends Date{constructor(...a){super(...(a.length?a:[fixed]))}static now(){return fixed}}
const context={window:{LifeOSPersonalProgress:progress},document:{readyState:'loading',addEventListener(){}},Date:FixedDate,console,setTimeout};vm.runInNewContext(fs.readFileSync(require.resolve('../personal_goals_visual_v161.js'),'utf8'),context);const engine=context.window.LifeOSGoalEvidenceV175;
const session=(id,start,end)=>({id,name:'Study',status:'finished',startAt:Date.parse(start),endAt:Date.parse(end),segments:[{start:Date.parse(start),end:Date.parse(end)}]});
const goal={id:'g',name:'Study',category:'sessions',match:'Study',unit:'hours',target:2,goalDeadlineV1:'2026-11-26'},w={goals:[goal],sessions:[session('overnight','2026-11-26T23:30:00+01:00','2026-11-27T01:30:00+01:00'),session('later','2026-11-27T09:00:00+01:00','2026-11-27T11:00:00+01:00')],events:[],schedule:[],todos:[]},before=JSON.stringify(w),row=engine.rows(w)[0];
assert.equal(row.cur.value,0.5,'Only active time before the local deadline is counted');assert.equal(row.cur.records,1);assert.equal(engine.assessGoal(row).code,'deadline_review','A deadline with insufficient logs is reviewable, not missed');
assert.equal(engine.measure({...goal,target:0.5},w,engine.monday(0),engine.monday(1)).value,0.5);assert.equal(engine.assessGoal({...row,g:{...goal,target:0.5},t:0.5}).code,'reached');
const sessionTarget={...goal,unit:'sessions',target:1},sessionRow=engine.rows({...w,goals:[sessionTarget]})[0];assert.equal(sessionRow.cur.value,0,'A session finished after the deadline is not counted as completed by that deadline');assert.equal(engine.assessGoal(sessionRow).code,'deadline_review');
const next=engine.measure(goal,w,engine.monday(1),engine.monday(2));assert.equal(next.unavailable,true,'A later week is not presented as zero progress');assert(Number.isNaN(next.value));
assert.equal(engine.measure({...goal,goalDeadlineV1:'2026-02-30'},w,engine.monday(0),engine.monday(1)).unavailable,true);assert.equal(engine.measure({...goal,goalDeadlineV1:null},w,engine.monday(0),engine.monday(1)).value,4,'Undated weekly goals keep their previous evidence');assert.equal(JSON.stringify(w),before);
const savedModel=context.window.LifeOSPersonalProgress;context.window.LifeOSPersonalProgress=undefined;assert.equal(engine.measure(goal,w,engine.monday(0),engine.monday(1)).unavailable,true,'Deadline evidence is withheld when the shared boundary model is unavailable');context.window.LifeOSPersonalProgress=savedModel;
console.log('PASS: goal evidence respects the local deadline and retains later activity unchanged');
