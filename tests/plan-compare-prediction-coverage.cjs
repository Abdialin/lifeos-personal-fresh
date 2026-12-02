'use strict';
// A supported pattern on one weekday is not evidence of zero activity on the
// other weekdays, nor of a complete prediction for the entire period.
process.env.TZ='Europe/Stockholm';
const assert=require('node:assert/strict');
global.LifeOSUnifiedAnalytics=require('../lifeos_unified_analytics.js');
global.LifeOSPersonalPlanner=require('../personal_predictive_planner.js');
const api=require('../personal_plan_concept_a.js'),now=new Date('2026-11-26T16:00:00').getTime(),from=api.week(now);
function history(complete){const rows=[];for(let i=1;i<=28;i++){const day=api.shift(from,-i),start=day+9*3600000,end=start+3600000,name=complete?'Daily study':new Date(day).getDay()===1?'Monday study':'One-off activity '+i;rows.push({id:'history-'+i,name,status:'finished',startAt:start,endAt:end,segments:[{start,end}]})}return rows}
const w={sessions:history(false),schedule:[],idealRoutines:[]},before=JSON.stringify(w),partial=api.compareModel(w,from,7,now);
assert(partial.forecast.available,'A repeated Monday has a reviewable pattern');assert.equal(partial.series[0].predicted,3600000);assert(partial.series.slice(1).every(d=>d.predicted===null),'Days with no supported pattern are unknown, not zero');assert.equal(partial.totals.predicted,null,'A partial set of daily patterns is not a full-period total');assert(partial.predictionIncomplete);assert.equal(JSON.stringify(w),before);
const complete=api.compareModel({...w,sessions:history(true)},from,7,now);assert(complete.forecast.available);assert(complete.series.every(d=>d.predicted===3600000));assert.equal(complete.totals.predicted,7*3600000);assert(!complete.predictionIncomplete);
for(const days of [14,30]){const model=api.compareModel(w,from,days,now);assert(model.predictionIncomplete);assert.equal(model.totals.predicted,null);assert(model.series.some(d=>d.predicted===null))}
const engine=global.LifeOSPersonalPlanner;for(const replacement of [undefined,{historicalSuggestions(){throw Error('unavailable')}}]){global.LifeOSPersonalPlanner=replacement;try{const unavailable=api.compareModel(w,from,7,now);assert.equal(unavailable.totals.predicted,null);assert(unavailable.series.every(d=>d.predicted===null));assert(!unavailable.forecast.available)}finally{global.LifeOSPersonalPlanner=engine}}
console.log('PASS: Compare prediction days and totals require sufficient period coverage');
