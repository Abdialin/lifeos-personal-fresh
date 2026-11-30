process.env.TZ='Europe/Stockholm';
const assert=require('node:assert/strict');
global.LifeOSUnifiedAnalytics=require('../lifeos_unified_analytics.js');
global.LifeOSPersonalPlanner=require('../personal_predictive_planner.js');
const api=require('../personal_plan_concept_a.js');
const t=s=>new Date(s).getTime(),now=t('2026-11-26T16:00:00');
const earlyDay=new Date(api.day('0099-02-17'));assert.equal(earlyDay.getFullYear(),99,'Local dates must not shift years 1–99 into the twentieth century');assert.equal(earlyDay.getMonth(),1);assert.equal(earlyDay.getDate(),17);
const tasks=api.taskGroups([
 {id:'late',name:'Late',due:'2026-11-25'},
 {id:'late-today',name:'Past deadline',due:'2026-11-26',dueTime:'12:00'},
 {id:'late-precise',name:'Past precise deadline',due:'2026-11-26',dueTime:'15:59:59.999'},
 {id:'today-precise',name:'Upcoming precise deadline',due:'2026-11-26',dueTime:'16:00:00.001'},
 {id:'today',name:'Today',due:'2026-11-26'},
 {id:'future',name:'Future',due:'2026-11-27'},
 {id:'none',name:'No date'},
 {id:'done',name:'Done',done:true}
],now);
assert.deepEqual(tasks.overdue.map(x=>x.id),['late','late-today','late-precise']);
assert.deepEqual(tasks.today.map(x=>x.id),['today-precise','today']);assert.deepEqual(tasks.upcoming.map(x=>x.id),['future']);assert.equal(tasks.anytime[0].id,'none');assert.equal(tasks.completed[0].id,'done');
const original={name:'Gym',seriesId:'series-test',startAt:t('2026-12-01T18:00:00'),endAt:t('2026-12-01T19:00:00'),until:'2026-12-15',frequency:'weekly',reminder:true};
const generated=api.series(original,[],now);assert.equal(generated.length,3);assert.deepEqual(generated.map(x=>new Date(x.startAt).getDate()),[1,8,15]);
assert.throws(()=>api.series(original,generated,now),/already been saved/);
assert.throws(()=>api.series(original,[{id:'series-test-2026-12-01',status:'skipped'}],now),/identifier already exists/);
assert.throws(()=>api.series({...original,seriesId:'other'},generated,now),/overlaps/);
assert.throws(()=>api.series({...original,until:'2026-11-30'},[],now),/end date/);
const monthly=api.series({...original,seriesId:'monthly',startAt:t('2027-01-31T18:00:00'),endAt:t('2027-01-31T19:00:00'),until:'2027-03-31',frequency:'monthly'},[],now);assert.deepEqual(monthly.map(x=>new Date(x.startAt).getMonth()),[0,2]);
assert.throws(()=>api.series({...original,seriesId:'dst',startAt:t('2027-03-27T02:30:00'),endAt:t('2027-03-27T03:30:00'),until:'2027-03-28',frequency:'daily'},[],now),/clock change/);
assert.throws(()=>api.series({...original,seriesId:'dst-repeat-start',startAt:t('2027-10-30T02:30:00'),endAt:t('2027-10-30T03:30:00'),until:'2027-10-31',frequency:'daily'},[],now),/ambiguous.*clock change/);
assert.throws(()=>api.series({...original,seriesId:'dst-repeat-end',startAt:t('2027-10-30T01:30:00'),endAt:t('2027-10-30T02:30:00'),until:'2027-10-31',frequency:'daily'},[],now),/ambiguous.*clock change/);
assert.throws(()=>api.series({...original,seriesId:'dst-second-instance',startAt:Date.parse('2027-10-31T02:30:00+01:00'),endAt:Date.parse('2027-10-31T03:30:00+01:00'),until:'2027-10-31',frequency:'daily'},[],now),/ambiguous.*clock change/);
process.env.TZ='Australia/Lord_Howe';
assert.throws(()=>api.series({...original,seriesId:'half-hour-repeat',startAt:Date.parse('2026-04-04T01:45:00+11:00'),endAt:Date.parse('2026-04-04T02:15:00+11:00'),until:'2026-04-05',frequency:'daily'},[],Date.parse('2026-01-01T00:00:00+11:00')),/ambiguous.*clock change/);
process.env.TZ='Europe/Stockholm';
const day=api.day('2026-11-24'),sessions=[{id:'paused',name:'Study',status:'finished',startAt:day+9*3600000,endAt:day+11*3600000,segments:[{start:day+9*3600000,end:day+10*3600000},{start:day+10.5*3600000,end:day+11*3600000}]},{id:'overlap',name:'Work',status:'finished',startAt:day+9.5*3600000,endAt:day+10.5*3600000,segments:[{start:day+9.5*3600000,end:day+10.5*3600000}]}];
const w={sessions,schedule:[{id:'p',name:'Study',startAt:day+12*3600000,endAt:day+13*3600000,status:'planned'}],idealRoutines:[]};
const model=api.compareModel(w,api.week(now),7,now);assert.equal(model.totals.reality,2*3600000);assert.equal(model.totals.planned,3600000);assert.equal(model.totals.ideal,null);assert.equal(model.totals.predicted,null);assert.equal(model.series.at(-1).reality,null);
// An uncertain recurring local time must not become a complete ideal total.
for(const scenario of [
 {zone:'Europe/Stockholm',date:'2026-03-29T12:00:00',start:'02:30',duration:30},
 {zone:'Europe/Stockholm',date:'2026-10-25T12:00:00',start:'02:30',duration:30},
 {zone:'Europe/Stockholm',date:'2026-10-25T12:00:00',start:'01:30',duration:60},
 {zone:'Australia/Lord_Howe',date:'2026-04-05T12:00:00',start:'01:40',duration:30},
 {zone:'America/New_York',date:'2026-11-01T12:00:00',start:'01:30',duration:30}
]){
 process.env.TZ=scenario.zone;const at=t(scenario.date),week=api.week(at),routines=[{id:'uncertain',name:'Uncertain',dayOfWeek:0,start:scenario.start,durationMinutes:scenario.duration},{id:'safe',name:'Safe',dayOfWeek:0,start:'05:00',durationMinutes:30}],workspace={sessions:[],schedule:[],idealRoutines:routines};
 const before=JSON.stringify(workspace),m=api.compareModel(workspace,week,7,at);assert(m.idealUnavailable&&m.idealIssue.includes('clock-change'));assert.equal(m.totals.ideal,null);assert(m.series.every(d=>d.ideal===null));assert.deepEqual(m.idealRows.map(row=>row.name),['Safe']);assert.equal(JSON.stringify(workspace),before,'Clock review is read-only');
 const following=api.compareModel(workspace,api.shift(week,7),7,api.shift(at,7));assert(!following.idealUnavailable);assert.equal(following.totals.ideal,(scenario.duration+30)*60000,'An ordinary week keeps its complete ideal');
}
process.env.TZ='Europe/Stockholm';
{const engine=require('../ideal_planning.js'),saved=engine.clockIssue;delete engine.clockIssue;try{const r={id:'ordinary',name:'Ordinary',dayOfWeek:4,start:'09:00',durationMinutes:60},m=api.compareModel({sessions:[],schedule:[],idealRoutines:[r]},api.week(now),7,now);assert(m.idealUnavailable&&m.idealIssue.includes('validation is unavailable'));assert.equal(m.totals.ideal,null)}finally{engine.clockIssue=saved}}
assert.deepEqual(api.chartScale([]).ticks,[1,0.75,0.5,0.25,0]);
for(const h of [0.1,1,2,3.8,7,10,23,25]){const scale=api.chartScale([{reality:h*3600000}]);assert(scale.maxMs>=h*3600000);assert.equal(scale.ticks.length,5);assert.equal(scale.ticks[4],0);assert.equal(scale.ticks[0]*3600000,scale.maxMs)}
const assigned=api.lanes([{start:0,end:20},{start:10,end:15},{start:20,end:30}]);assert.deepEqual(assigned.map(x=>x.lanes),[2,2,1]);assert.equal(assigned[0].end,20);
const forecastFrom=t('2026-11-23T00:00:00'),history=[];
for(let d=1;d<=28;d++){const dayStart=api.shift(forecastFrom,-d),a=dayStart+9*3600000;history.push({id:'h'+d,name:'Study',status:'finished',startAt:a,endAt:a+2*3600000,segments:[{start:a,end:a+3600000}]})}
const forecast=api.forecasts({sessions:history,schedule:[]},forecastFrom,api.shift(forecastFrom,30),now);assert.equal(forecast.available,true);assert(forecast.rows.length>=28);assert(forecast.rows.every(x=>x.durationMinutes===undefined||x.durationMinutes===60));assert(forecast.rows.every(x=>x.endAt-x.startAt===3600000),'Prediction uses active time, not pause duration');
const examples=history.map(s=>({...s,seedBatch:'sample'}));assert.equal(api.forecasts({sessions:examples},forecastFrom,api.shift(forecastFrom,7),now).available,false);
console.log('PASS: Plan groups, safe recurring series, DST, overlap lanes, raw accounting and evidence-based forecasts');
