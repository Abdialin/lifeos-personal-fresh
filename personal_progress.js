/* LifeOS Personal: conservative progress summaries from optional manual logs.
   These are counts of logs, never additional tracked time. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.LifeOSPersonalProgress=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
function summarize(logs,from,to){
 const inRange=(Array.isArray(logs)?logs:[]).filter(x=>x&&typeof x.date==='string'&&x.date>=from&&x.date<=to);
 const q=inRange.filter(x=>x.category==='Quran');
 const classify=x=>String(x.unit||'').toLowerCase().trim();
 const sum=(arr)=>arr.reduce((a,x)=>a+(Number.isFinite(x.quantity)&&x.quantity>=0?x.quantity:0),0);
 const newPages=q.filter(x=>['new pages','memorized pages'].includes(classify(x)));
 const revision=q.filter(x=>['revision pages','reviewed pages'].includes(classify(x)));
 const uncategorized=q.filter(x=>!['new pages','memorized pages','revision pages','reviewed pages'].includes(classify(x)));
 const sleep=inRange.filter(x=>x.category==='Sleep');
 const measuredSleep=sleep.filter(x=>Number.isFinite(x.minutes)&&x.minutes>=0&&x.precision==='measured');
 const estimatedSleep=sleep.filter(x=>Number.isFinite(x.minutes)&&x.minutes>=0&&x.precision==='estimated');
 const average=arr=>arr.length?Math.round(arr.reduce((a,x)=>a+x.minutes,0)/arr.length):null;
 return {quran:{newPages:sum(newPages),revisionPages:sum(revision),uncategorizedLogs:uncategorized.length,days:new Set(q.map(x=>x.date)).size},sleep:{logs:sleep.length,measuredCount:measuredSleep.length,measuredAverageMinutes:average(measuredSleep),estimatedCount:estimatedSleep.length,estimatedAverageMinutes:average(estimatedSleep)},note:'Manual personal logs are not added to timer totals; unknown durations are excluded from averages.'};
}
// A local calendar week may contain 167 or 169 hours at a clock change.
function localGoalWeek(at){
 if(!Number.isFinite(at))return null;
 const start=new Date(at);if(!Number.isFinite(start.getTime()))return null;
 start.setHours(0,0,0,0);start.setDate(start.getDate()-(start.getDay()+6)%7);
 const end=new Date(start);end.setDate(end.getDate()+7);
 return {start:start.getTime(),end:end.getTime()};
}
function goalPace(goal,evidence,at=Date.now()){
 const result=(code,label)=>({code,label});
 if(!goal||typeof goal!=='object'||Array.isArray(goal))return result('status_review','Status needs review');
 const rawStatus=goal.status,status=rawStatus==null||rawStatus===''?'active':typeof rawStatus==='string'?rawStatus.trim().toLowerCase():'unknown';
 if(status==='paused')return result('paused','Paused');
 if(status!=='active')return result('status_review','Status needs review');
 const rawTarget=goal.target,target=(typeof rawTarget==='number'||typeof rawTarget==='string'&&rawTarget.trim())?Number(rawTarget):NaN;
 if(!Number.isFinite(target)||target<=0)return result('target_unset','Target not set');
 const norm=value=>typeof value==='string'?value.trim().toLowerCase():'',period=goal.period==null||goal.period===''?'weekly':norm(goal.period),recurrence=goal.recurrence==null||goal.recurrence===''?'weekly':norm(goal.recurrence),frequency=goal.frequency==null||goal.frequency===''?'weekly':norm(goal.frequency),category=norm(goal.category),unit=norm(goal.unit);
 const allowed={fitness:['sessions','hours'],meals:['sessions'],personal:['sessions','quantity'],habit:['sessions','hours','quantity'],sessions:['sessions','hours']};
 const matching=category==='sessions'?norm(goal.match||goal.name):['personal','habit'].includes(category)?norm(goal.match):'ok';
 const hasBoundary=['deadline','dueDate','startDate','endDate','startAt','endAt'].some(key=>goal[key]!=null&&goal[key]!=='');
 if(!['week','weekly'].includes(period)||!['week','weekly'].includes(recurrence)||!['week','weekly'].includes(frequency)||hasBoundary||!allowed[category]?.includes(unit)||!matching||(unit==='quantity'&&!norm(goal.quantityUnit)))return result('rule_review','Counting rule needs review');
 const value=evidence?.value,records=evidence?.records,week=localGoalWeek(at);
 if(!week||!Number.isFinite(value)||value<0||!Number.isSafeInteger(records)||records<0||(value>0&&records===0))return result('evidence_review','Recorded evidence needs review');
 if(value>=target)return result('reached','Target reached');
 if(value===0||records===0)return result('no_evidence','No recorded progress');
 const elapsed=Math.max(0,Math.min(1,(at-week.start)/(week.end-week.start)));
 return value/target>=elapsed?result('on_pace','On recorded pace'):result('below_pace','Below recorded pace');
}
return{summarize,localGoalWeek,goalPace};
});
