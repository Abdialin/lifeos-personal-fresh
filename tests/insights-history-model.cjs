'use strict';
// Raw, read-only local-day accounting for History / Day details.
const assert=require('node:assert/strict'),engine=require('../lifeos_unified_analytics.js'),live=require('../personal_insights_live_v1.js'),history=require('../personal_insights_history_v1.js');
process.env.TZ='Europe/Stockholm';
const at=(y,m,d,h=0,min=0,sec=0,ms=0)=>new Date(y,m-1,d,h,min,sec,ms).getTime(),seg=(start,end)=>({start,end}),make=(id,name,category,status,segments)=>({id,name,category,status,startAt:segments[0].start,endAt:status==='running'?null:segments.at(-1).end,segments}),classify=s=>({group:s.category||'Other / review'}),now=at(2026,11,26,16);
const records=[
 make('sleep','Sleep','Sleep','finished',[seg(at(2026,11,25,23,30),at(2026,11,26,0,30))]),
 make('study','Studying','University','finished',[seg(at(2026,11,26,9),at(2026,11,26,10))]),
 make('work','Work','Work & business','finished',[seg(at(2026,11,26,9,30),at(2026,11,26,10,30))]),
 make('pause','Study break','University','paused',[seg(at(2026,11,26,11),at(2026,11,26,11,30)),seg(at(2026,11,26,12),at(2026,11,26,12,30))]),
 make('prior','Prior study','University','finished',[seg(at(2026,11,19,8),at(2026,11,19,10))]),
 make('live','Prayer','Prayer','running',[seg(at(2026,11,26,15),null)]),
 {...make('sample','Example','Sleep','finished',[seg(at(2026,11,26,1),at(2026,11,26,8))]),isExample:true}
],workspace={sessions:records},before=JSON.stringify(workspace),args={now,live,engine,classify};
const week=history.build(workspace,args);assert.equal(week.available,true);assert.equal(week.start,at(2026,10,12));assert.equal(week.recordedMs,7*3600000);assert.equal(week.uniqueMs,6.5*3600000);assert.equal(week.overlapMs,.5*3600000);assert.equal(week.recordedDays,3);assert.equal(week.recordedWeeks,2);assert.equal(week.averageWeekMs,3.5*3600000,'The denominator is weeks with records, not unlogged weeks');assert.equal(week.highestDay.key,'2026-11-26');assert.equal(week.highestDay.recordedMs,4.5*3600000);assert.equal(week.highestDay.uniqueMs,4*3600000);assert.equal(week.highestDay.overlapMs,.5*3600000);assert.equal(week.highestDay.records.length,5);assert.equal(week.highestDay.records.find(x=>x.name==='Sleep').recordedMs,.5*3600000,'Overnight time belongs to each local day');assert.equal(week.highestDay.records.find(x=>x.name==='Study break').recordedMs,3600000,'Paused segments exclude the break');assert.equal(week.periods.length,2);assert.equal(week.chart.length,7);assert.equal(week.chart.filter(x=>x.recordedMs===null).length,5,'Unrecorded weeks are unknown, not zero behavior');assert.deepEqual(history.isoWeek(at(2026,11,26)),{year:2026,week:48});
const custom=history.build(workspace,{...args,mode:'custom',from:'2026-11-25',to:'2026-11-26'});assert.equal(custom.recordedMs,5*3600000);assert.equal(custom.uniqueMs,4.5*3600000);assert.equal(custom.recordedDays,2);assert.equal(custom.recordedWeeks,1);assert.equal(custom.averageWeekMs,5*3600000);
const clipped=history.build(workspace,{...args,mode:'custom',from:'2026-11-25',to:'2027-01-01'});assert.equal(clipped.end,now,'Future dates do not create future tracked time');assert.equal(clipped.displayEnd,at(2026,11,26));
for(const dates of [{from:'2026-02-30',to:'2026-03-01'},{from:'2026-11-26',to:'2026-11-25'},{from:'2026-11-27',to:'2026-11-28'}])assert.equal(history.build(workspace,{...args,mode:'custom',...dates}).available,false,'Invalid or wholly future ranges do not produce invented data');
const empty=history.build({sessions:[]},args);assert.equal(empty.recordedDays,0);assert.equal(empty.averageWeekMs,null);assert.equal(empty.highestDay,null);assert(empty.chart.every(x=>x.recordedMs===null));
const duplicate={sessions:[records[1],{...records[2],id:'study'}]},ambiguous=history.build(duplicate,args);assert(ambiguous.days[0].records.every(x=>!x.inspectable),'Duplicate IDs cannot open arbitrary records');
assert.equal(history.parseDay('2026-02-30'),null);assert.equal(history.dayKey(history.parseDay('2026-11-26')),'2026-11-26');assert.deepEqual(history.isoWeek(at(2021,1,1)),{year:2020,week:53});
const springNow=at(2026,3,29,4),spring=history.build({sessions:[make('spring','Sleep','Sleep','finished',[seg(at(2026,3,28,23,30),at(2026,3,29,3,30))])]},{now:springNow,live,engine,classify});assert.equal(spring.recordedMs,3*3600000);assert.equal(spring.days.find(x=>x.key==='2026-03-29').recordedMs,2.5*3600000);assert.equal(live.localDay(spring.days[0].start,1)-spring.days[0].start,23*3600000);
const fallNow=at(2026,10,25,4),fall=history.build({sessions:[make('fall','Sleep','Sleep','finished',[seg(Date.parse('2026-10-25T02:15:00+02:00'),Date.parse('2026-10-25T02:45:00+01:00'))])]},{now:fallNow,live,engine,classify});assert.equal(fall.recordedMs,90*60000);assert.equal(live.localDay(fall.days[0].start,1)-fall.days[0].start,25*3600000);
assert.equal(JSON.stringify(workspace),before,'History calculations never change saved records');
console.log('PASS: Insights History raw recorded, unique, overlap, explicit denominator, local days and DST');
