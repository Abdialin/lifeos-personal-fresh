'use strict';
// Minutes use the same raw, unique recorded intervals as hour targets.
process.env.TZ='Europe/Stockholm';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),progress=require('../personal_progress.js');
const fixed=Date.parse('2026-11-26T16:00:00+01:00');class FixedDate extends Date{constructor(...args){super(...(args.length?args:[fixed]))}static now(){return fixed}}
const context={window:{LifeOSPersonalProgress:progress},document:{readyState:'loading',addEventListener(){}},Date:FixedDate,console,setTimeout};vm.runInNewContext(fs.readFileSync(require.resolve('../personal_goals_visual_v161.js'),'utf8'),context);const engine=context.window.LifeOSGoalEvidenceV175;
const stamp=s=>Date.parse(s+'+01:00'),session=(id,name,parts)=>({id,name,status:'finished',startAt:stamp(parts[0][0]),endAt:stamp(parts.at(-1)[1]),segments:parts.map(([start,end])=>({start:stamp(start),end:stamp(end)}))});
const sessions=[session('a','Study',[['2026-11-26T09:00:00','2026-11-26T10:00:00'],['2026-11-26T10:15:00','2026-11-26T11:00:00']]),session('b','Study',[['2026-11-26T09:30:00','2026-11-26T10:30:00']]),session('night','Study',[['2026-11-25T23:30:00','2026-11-26T00:30:00']])];
const base={id:'study',name:'Study minutes',category:'sessions',match:'Study',unit:'minutes',target:180},w={goals:[base],sessions,events:[],schedule:[],todos:[],personalLogs:[]},before=JSON.stringify(w),r=engine.rows(w)[0];
assert.equal(r.cur.value,180,'Overlapping active segments count once, including the overnight interval');assert.equal(r.cur.rawMinutes,225,'Raw duration retains all overlapping active segments');assert.equal(engine.assessGoal(r).code,'reached');assert.equal(engine.unit(base),'minutes');assert.equal(engine.rows({...w,goals:[{...base,goalPeriodV1:'daily'}]})[0].cur.value,150,'An overnight interval is clipped at the local day boundary');assert.equal(engine.rows({...w,goals:[{...base,unit:'hours',target:3}]})[0].cur.value,3,'Minute and hour targets use the same evidence');
const gym1=session('gym1','Gym',[['2026-11-26T09:00:00','2026-11-26T10:00:00']]),gym2=session('gym2','Gym',[['2026-11-26T09:30:00','2026-11-26T10:30:00']]),fitness={id:'fitness',name:'Gym minutes',category:'fitness',unit:'minutes',target:120};const fw={...w,goals:[fitness],sessions:[gym1,gym2],workouts:[{id:'linked',sessionId:'gym1',date:'2026-11-26',minutes:60},{id:'manual',date:'2026-11-26',minutes:20}]};assert.equal(engine.rows(fw)[0].cur.value,110,'Linked workouts are not counted twice and manual minutes remain explicit');
const personal={id:'personal',name:'Reading minutes',category:'personal',match:'Reading',unit:'minutes',target:60},pw={...w,goals:[personal],sessions:[],personalLogs:[{id:'p1',date:'2026-11-26',category:'Reading',minutes:30},{id:'p2',date:'2026-11-26',category:'Reading',minutes:null}]};assert.equal(engine.rows(pw)[0].cur.value,30,'Only explicitly recorded manual minutes count');assert.equal(engine.rows({...pw,personalLogs:[...pw.personalLogs,{id:'bad',date:'2026-11-26',category:'Reading',minutes:'invalid'}]})[0].cur.unavailable,true,'Malformed duration is withheld for review');
const habit={id:'habit',name:'Study habit',category:'habit',match:'Study',unit:'minutes',target:240},hw={...w,goals:[habit],personalLogs:[{id:'linked-log',sessionId:'a',date:'2026-11-26',category:'Study',minutes:90},{id:'manual-log',date:'2026-11-26',category:'Study',minutes:30}]};assert.equal(engine.rows(hw)[0].cur.value,210,'Linked manual logs do not double-count tracked minutes');
assert.equal(JSON.stringify(w),before,'Calculating goal minutes never alters source records');
assert.equal(engine.rows({...fw,workouts:[{id:'bad',date:'2026-11-26',minutes:20,durationMinutes:25}]})[0].cur.unavailable,true,'Conflicting manual workout durations require review');
for(const minutes of [-1,true,{},'invalid'])assert.equal(engine.rows({...pw,personalLogs:[{date:'2026-11-26',category:'Reading',minutes}]})[0].cur.unavailable,true,'Invalid personal duration needs review: '+String(minutes));
assert.equal(engine.rows({...hw,personalLogs:[{date:'2026-11-26',category:'Study',minutes:-1}]})[0].cur.unavailable,true,'Invalid habit duration needs review');
assert.equal(engine.rows({...fw,workouts:[{id:'linked',sessionId:'gym1',date:'2026-11-26',minutes:'invalid'}]})[0].cur.value,90,'A linked timer supplies its own duration without double counting the workout');
assert.equal(engine.rows({...w,sessions:[...sessions,{...sessions[0],id:'example',isExample:true}]})[0].cur.value,180,'Example activity is excluded');
assert.equal(engine.assessGoal(engine.rows({...w,goals:[{...base,category:'meals'}]})[0]).code,'rule_review','Meals cannot be silently converted into a duration');
const fractional=session('fractional','Study',[['2026-11-26T12:00:00','2026-11-26T12:00:31']]);assert(Math.abs(engine.rows({...w,sessions:[fractional]})[0].cur.value-31/60)<1e-9,'Raw fractional minutes are not rounded during aggregation');

assert.equal(engine.rows(pw)[0].cur.records,1,'Unknown manual durations are excluded from duration averages');
assert.equal(engine.rows({...fw,workouts:[{id:'unknown',date:'2026-11-26',minutes:null}]})[0].cur.records,2,'Unknown manual workout durations do not dilute duration averages');
const linkedNight=session('linked-night','Coaching',[['2026-11-25T23:30:00','2026-11-26T00:30:00']]),linkedNightWorkspace={...w,sessions:[linkedNight],workouts:[{id:'night-workout',sessionId:'linked-night',date:'2026-11-26',minutes:60}]};
assert.equal(engine.measure(fitness,linkedNightWorkspace,stamp('2026-11-25T00:00:00'),stamp('2026-11-26T00:00:00')).value,30,'A linked workout identifies fitness on both sides of midnight, even when its name is generic');

assert.equal(engine.measure(fitness,linkedNightWorkspace,stamp('2026-11-26T00:00:00'),stamp('2026-11-27T00:00:00')).value,30);
assert.equal(engine.measure({...fitness,unit:'hours'},linkedNightWorkspace,stamp('2026-11-25T00:00:00'),stamp('2026-11-26T00:00:00')).value,.5,'Existing hour targets also preserve linked overnight evidence');
assert.equal(engine.measure({...fitness,unit:'sessions'},linkedNightWorkspace,stamp('2026-11-25T00:00:00'),stamp('2026-11-26T00:00:00')).value,0,'Session-count goals only count completed sessions');
const anonymous={...gym1};delete anonymous.id;assert.equal(engine.measure(fitness,{...w,sessions:[anonymous],workouts:[{id:'outside',date:'2026-11-25',minutes:45}]},stamp('2026-11-26T00:00:00'),stamp('2026-11-27T00:00:00')).value,60,'An unlinked workout outside the period is not attached to an anonymous timer');
assert.equal(engine.rows(pw)[0].cur.unknownDuration,1,'Unknown personal durations are identified without being counted');
assert.equal(engine.rows(pw)[0].cur.excluded,0,'Unknown durations are not mislabeled as example records');
assert.equal(engine.rows({...fw,workouts:[{id:'unknown',date:'2026-11-26',minutes:null}]})[0].cur.unknownDuration,1);
assert.equal(engine.rows({...hw,personalLogs:[{id:'unknown',date:'2026-11-26',category:'Study',minutes:null}]})[0].cur.unknownDuration,1);
console.log('PASS: minute goals use raw unique durations, day boundaries, explicit logs and linked-record deduplication');
