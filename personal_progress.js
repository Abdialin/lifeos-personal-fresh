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
// Preserve the exact supported counting rule when a user edits a goal. A
// period containing a rule change cannot be represented by one target.
const goalRuleFields=['name','category','match','unit','target','quantityUnit','period','recurrence','frequency','deadline','dueDate','startDate','endDate','startAt','endAt','goalDeadlineV1','goalPeriodV1','goalPeriodDaysV1','goalPeriodAnchorV1'];
function goalRuleSnapshot(goal){
 if(!goal||typeof goal!=='object'||Array.isArray(goal))return null;
 const result={};for(const key of goalRuleFields)if(Object.prototype.hasOwnProperty.call(goal,key))result[key]=goal[key];return result;
}
function validGoalRuleSnapshot(value){
 if(!value||typeof value!=='object'||Array.isArray(value))return false;
 return Object.keys(value).every(key=>goalRuleFields.includes(key)&&(value[key]===null||typeof value[key]==='string'||typeof value[key]==='number'&&Number.isFinite(value[key])));
}
function goalRuleForRange(goal,from,to){
 const fail=reason=>({ok:false,reason});
 if(!Number.isFinite(from)||!Number.isFinite(to)||to<=from)return fail('Goal period needs review.');
 let current=goalRuleSnapshot(goal);if(!validGoalRuleSnapshot(current))return fail('Saved goal rule needs review.');
 const history=goal.goalDefinitionHistoryV1;if(history===undefined)return {ok:true,goal,recordedHistory:false};
 if(!Array.isArray(history)||history.length>1000)return fail('Goal rule history needs review.');
 const same=(a,b)=>JSON.stringify(goalRuleSnapshot(a))===JSON.stringify(goalRuleSnapshot(b));
 let previous=-Infinity;
 for(let i=0;i<history.length;i++){
  const event=history[i];if(!event||event.version!==1||!Number.isSafeInteger(event.at)||event.at<=previous||!validGoalRuleSnapshot(event.before)||!validGoalRuleSnapshot(event.after))return fail('Goal rule history needs review.');
  if(i>0&&!same(history[i-1].after,event.before))return fail('Goal rule history needs review.');previous=event.at;
 }
 if(history.length&&!same(history[history.length-1].after,current))return fail('Goal rule history does not match the current rule.');
 for(let i=history.length-1;i>=0;i--){const event=history[i];if(event.at>=to)current=event.before;else if(event.at>from)return fail('The goal rule changed during this period.');else break}
 const result={...goal};for(const key of goalRuleFields)delete result[key];Object.assign(result,current);
 return {ok:true,goal:result,recordedHistory:history.length>0};
}
// Manual milestone completion is explicit. Optional recorded thresholds keep
// their counting rule and never mutate activities or manual completion state.
// Snapshots let recovery distinguish an older copy from a divergent update.
function goalMilestoneState(goal){
 const fail=()=>({ok:false,reason:'Milestone history needs review.'});
 if(!goal||typeof goal!=='object'||Array.isArray(goal))return fail();
 const items=goal.goalMilestonesV1===undefined?[]:goal.goalMilestonesV1;
 const valid=rows=>{
  if(!Array.isArray(rows)||rows.length>100)return false;const ids=new Set();
  for(const row of rows){
   if(!row||typeof row!=='object'||Array.isArray(row)||typeof row.id!=='string'||!row.id.trim()||row.id.length>120||ids.has(row.id)||typeof row.title!=='string'||!row.title.trim()||row.title.length>120||typeof row.completed!=='boolean')return false;
   const threshold=row.thresholdV1;
   if(threshold!==undefined&&(!threshold||typeof threshold!=='object'||Array.isArray(threshold)||Object.keys(threshold).some(key=>!['value','rule'].includes(key))||!Number.isFinite(threshold.value)||threshold.value<=0||threshold.value>1000000||!validGoalRuleSnapshot(threshold.rule)||row.completed))return false;
   ids.add(row.id);
  }
  return true;
 };
 if(!valid(items))return fail();
 const history=goal.goalMilestoneHistoryV1;if(history===undefined)return {ok:true,items,recordedHistory:false};
 if(!Array.isArray(history)||history.length>1000)return fail();
 const normalize=value=>Array.isArray(value)?value.map(normalize):value&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().map(k=>[k,normalize(value[k])])):value;
 const same=(a,b)=>JSON.stringify(normalize(a))===JSON.stringify(normalize(b));let last=-Infinity;
 try{
  for(let i=0;i<history.length;i++){const event=history[i];if(!event||event.version!==1||!Number.isSafeInteger(event.at)||event.at<=last||!valid(event.before)||!valid(event.after)||i>0&&!same(history[i-1].after,event.before))return fail();last=event.at}
  if(history.length&&!same(history[history.length-1].after,items))return fail();
 }catch(_){return fail()}
 return {ok:true,items,recordedHistory:history.length>0};
}
// Count only currently completed manual milestones whose last explicit
// completion transition is dated within the local month. Older unversioned
// completion flags have unknown timing and must not be assigned a date.
function goalMilestoneMonth(goal,at=Date.now()){
 const state=goalMilestoneState(goal),range=localGoalPeriod('monthly',at),history=goal?.goalMilestoneHistoryV1||[];
 if(!state.ok||!range||history.some(event=>event.at>at))return {ok:false};
 let completedThisMonth=0,unknownDates=0;
 for(const item of state.items){
  if(item.thresholdV1!==undefined||!item.completed)continue;
  let markedAt=null;
  for(let i=history.length-1;i>=0;i--){
   const event=history[i],after=event.after.find(row=>row.id===item.id),before=event.before.find(row=>row.id===item.id);
   if(!after||after.thresholdV1!==undefined||!after.completed)break;
   if(!before||before.thresholdV1!==undefined)break;
   if(!before.completed){markedAt=event.at;break}
  }
  if(markedAt===null)unknownDates++;else if(markedAt>=range.start&&markedAt<range.end)completedThisMonth++;
 }
 return {ok:true,completedThisMonth,unknownDates};
}
// Priority and notes are descriptive metadata; edits must not alter the goal's
// counting rule or retroactively change recorded progress.
function goalMetadataState(goal){
 const fail=()=>({ok:false,reason:'Goal details need review.'});
 if(!goal||typeof goal!=='object'||Array.isArray(goal))return fail();
 const normalized=value=>{
  if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(key=>!['priority','notes'].includes(key)))return null;
  const priority=value.priority??null,notes=value.notes??'';
  if(priority!==null&&!['low','medium','high'].includes(priority)||typeof notes!=='string'||notes.length>300)return null;
  return {priority,notes};
 };
 const metadata=normalized(goal.goalMetadataV1===undefined?{}:goal.goalMetadataV1);if(!metadata)return fail();
 const history=goal.goalMetadataHistoryV1;if(history===undefined)return {ok:true,metadata,recordedHistory:false};
 if(!Array.isArray(history)||history.length>1000)return fail();
 const same=(a,b)=>JSON.stringify(normalized(a))===JSON.stringify(normalized(b));let last=-Infinity;
 for(let i=0;i<history.length;i++){const event=history[i];if(!event||event.version!==1||!Number.isSafeInteger(event.at)||event.at<=last||!normalized(event.before)||!normalized(event.after)||i>0&&!same(history[i-1].after,event.before))return fail();last=event.at}
 if(history.length&&!same(history[history.length-1].after,metadata))return fail();
 return {ok:true,metadata,recordedHistory:history.length>0};
}
// A local calendar week may contain 167 or 169 hours at a clock change.
function localGoalWeek(at){
 if(!Number.isFinite(at))return null;
 const start=new Date(at);if(!Number.isFinite(start.getTime()))return null;
 start.setHours(0,0,0,0);start.setDate(start.getDate()-(start.getDay()+6)%7);
 const end=new Date(start);end.setDate(end.getDate()+7);
 return {start:start.getTime(),end:end.getTime()};
}
// New period choices are explicitly versioned. Existing legacy period or
// recurrence fields remain separate and are never interpreted by this helper.
function goalPeriodState(goal){
 if(!goal||typeof goal!=='object'||Array.isArray(goal))return {ok:false};
 const period=goal.goalPeriodV1===undefined?'weekly':goal.goalPeriodV1;
 const days=goal.goalPeriodDaysV1,anchor=goal.goalPeriodAnchorV1;
 if(period==='custom'){
  if(!Number.isSafeInteger(days)||days<2||days>366||typeof anchor!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(anchor)||!goalDeadlineBoundary(anchor).ok)return {ok:false};
  return {ok:true,period,days,anchor};
 }
 return ['daily','weekly','monthly'].includes(period)&&days==null&&anchor==null?{ok:true,period}:{ok:false};
}
function localGoalPeriod(period,at,offset=0){
 if(!['daily','weekly','monthly'].includes(period)||!Number.isFinite(at)||!Number.isSafeInteger(offset))return null;
 const reference=new Date(at);if(!Number.isFinite(reference.getTime()))return null;
 const start=new Date(reference);start.setHours(0,0,0,0);
 if(period==='daily'){
  // Reject a civil date skipped entirely by a time-zone transition.
  const expected=new Date(0);expected.setUTCFullYear(reference.getFullYear(),reference.getMonth(),reference.getDate()+offset);expected.setUTCHours(0,0,0,0);
  start.setDate(start.getDate()+offset);
  if(start.getFullYear()!==expected.getUTCFullYear()||start.getMonth()!==expected.getUTCMonth()||start.getDate()!==expected.getUTCDate())return null;
 }else if(period==='weekly')start.setDate(start.getDate()-(start.getDay()+6)%7+7*offset);
 else {start.setDate(1);start.setMonth(start.getMonth()+offset)}
 const end=new Date(start);if(period==='daily')end.setDate(end.getDate()+1);else if(period==='weekly')end.setDate(end.getDate()+7);else end.setMonth(end.getMonth()+1);
 end.setHours(0,0,0,0);const a=start.getTime(),b=end.getTime();return Number.isFinite(a)&&Number.isFinite(b)&&b>a?{start:a,end:b}:null;
}
// Custom periods repeat over civil dates, not fixed 24-hour milliseconds.
// There is no invented period before the user's explicit start date.
function localGoalPeriodForGoal(goal,at,offset=0){
 const selected=goalPeriodState(goal);if(!selected.ok||!Number.isFinite(at)||!Number.isSafeInteger(offset))return null;
 if(selected.period!=='custom')return localGoalPeriod(selected.period,at,offset);
 const observed=new Date(at);if(!Number.isFinite(observed.getTime()))return null;
 const ordinal=(year,month,day)=>{const d=new Date(0);d.setUTCHours(0,0,0,0);d.setUTCFullYear(year,month,day);return Math.floor(d.getTime()/86400000)};
 const [year,month,day]=selected.anchor.split('-').map(Number),anchor=ordinal(year,month-1,day),today=ordinal(observed.getFullYear(),observed.getMonth(),observed.getDate());
 const index=Math.floor((today-anchor)/selected.days)+offset;if(!Number.isSafeInteger(index)||index<0)return null;
 const localStart=number=>{const civil=new Date(number*86400000);if(!Number.isFinite(civil.getTime()))return null;const y=civil.getUTCFullYear(),m=civil.getUTCMonth(),d=civil.getUTCDate(),local=new Date(0);local.setHours(0,0,0,0);local.setFullYear(y,m,d);local.setHours(0,0,0,0);return local.getFullYear()===y&&local.getMonth()===m&&local.getDate()===d?local.getTime():null};
 const start=localStart(anchor+index*selected.days),end=localStart(anchor+(index+1)*selected.days);
 for(let dayOffset=1;dayOffset<selected.days;dayOffset++)if(localStart(anchor+index*selected.days+dayOffset)===null)return null;
 return Number.isFinite(start)&&Number.isFinite(end)&&end>start?{start,end}:null;
}
// A missing earlier custom period is not a malformed record or a missed goal.
function goalPeriodBeforeStart(goal,at,offset=0){
 const selected=goalPeriodState(goal);if(!selected.ok||selected.period!=='custom'||!Number.isFinite(at)||!Number.isSafeInteger(offset))return false;
 const anchor=goalDeadlineBoundary(selected.anchor),date=new Date(at);if(!anchor.ok||!Number.isFinite(date.getTime())||!localGoalPeriodForGoal(goal,anchor.start))return false;
 const ordinal=(year,month,day)=>{const d=new Date(0);d.setUTCHours(0,0,0,0);d.setUTCFullYear(year,month,day);return Math.floor(d.getTime()/86400000)};
 const [year,month,day]=selected.anchor.split('-').map(Number),index=Math.floor((ordinal(date.getFullYear(),date.getMonth(),date.getDate())-ordinal(year,month-1,day))/selected.days)+offset;
 return Number.isSafeInteger(index)&&index<0;
}
// Infer an active goal period only from a consistent lifecycle chain. A
// transition inside the period cannot be treated as uninterrupted progress.
function goalLifecycleState(goal,observedAt){
 const fail=()=>({ok:false,reason:'Goal status history needs review.'});
 if(!goal||typeof goal!=='object'||Array.isArray(goal))return fail();
 const allowed=['active','paused','completed','archived'],status=goal.status==null||goal.status===''?'active':typeof goal.status==='string'?goal.status.trim().toLowerCase():'unknown',history=goal.goalLifecycleV1===undefined?[]:goal.goalLifecycleV1;
 if(!allowed.includes(status)||!Array.isArray(history)||history.length>1000)return fail();
 let previous=-Infinity,last=null;
 for(const event of history){
  if(!event||!Number.isSafeInteger(event.at)||event.at<previous||Number.isFinite(observedAt)&&event.at>observedAt||!allowed.includes(event.from)||!allowed.includes(event.to)||last&&last.to!==event.from)return fail();
  previous=event.at;last=event;
 }
 if(last&&last.to!==status)return fail();
 return {ok:true,status,history};
}
function goalLifecycleForRange(goal,from,to,observedAt){
 const fail=reason=>({ok:false,reason});
 if(!Number.isFinite(from)||!Number.isFinite(to)||to<=from)return fail('Goal status needs review.');
 const lifecycle=goalLifecycleState(goal,observedAt);if(!lifecycle.ok)return lifecycle;
 const {status,history}=lifecycle;
 if(!history.length)return status==='active'?{ok:true,state:'active'}:fail('Inactive goal history needs review.');
 let state=status;
 for(let i=history.length-1;i>=0;i--){const event=history[i];if(event.at>=to)state=event.from;else if(event.at>from)return fail('Goal status changed during this period.');else break}
 return state==='active'?{ok:true,state}:fail('Goal was inactive during this period.');
}
function goalDeadlineBoundary(value){
 if(value===undefined||value===null||value==='')return {ok:true,start:null,end:null};
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return {ok:false};
 const [year,month,day]=value.split('-').map(Number);if(year<1||month<1||month>12||day<1||day>31)return {ok:false};
 const start=new Date(0);start.setHours(0,0,0,0);start.setFullYear(year,month-1,day);start.setHours(0,0,0,0);
 if(!Number.isFinite(start.getTime())||start.getFullYear()!==year||start.getMonth()!==month-1||start.getDate()!==day)return {ok:false};
 const end=new Date(start);end.setDate(end.getDate()+1);end.setHours(0,0,0,0);
 return Number.isFinite(end.getTime())&&end>start?{ok:true,start:start.getTime(),end:end.getTime()}:{ok:false};
}
// A goal schedule is an explicit intended cadence, separate from its target
// period and from calendar commitments. Missing legacy cadence is not guessed.
function normalizedGoalSchedule(value){
 if(value===undefined||value===null)return {ok:true,value:null};
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(key=>!['mode','anchor','days'].includes(key)))return {ok:false};
 const mode=value.mode,anchor=value.anchor,valid=typeof anchor==='string'&&goalDeadlineBoundary(anchor);
 if(!['daily','weekly','custom'].includes(mode)||!valid?.ok||valid.start===null)return {ok:false};
 if(mode==='custom'){if(!Number.isSafeInteger(value.days)||value.days<2||value.days>366)return {ok:false};return {ok:true,value:{mode,anchor,days:value.days}}}
 if(Object.prototype.hasOwnProperty.call(value,'days'))return {ok:false};
 return {ok:true,value:{mode,anchor}};
}
function goalScheduleState(goal){
 const fail=()=>({ok:false,reason:'Goal schedule history needs review.'});
 if(!goal||typeof goal!=='object'||Array.isArray(goal))return fail();
 const selected=normalizedGoalSchedule(goal.goalScheduleV1);if(!selected.ok)return fail();
 const legacy=['recurrence','frequency'].some(key=>goal[key]!=null&&!(typeof goal[key]==='string'&&!goal[key].trim()));
 const history=goal.goalScheduleHistoryV1;if(history===undefined)return {ok:true,schedule:selected.value,legacy,recordedHistory:false};
 if(!Array.isArray(history)||history.length>1000)return fail();
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);let prior=-Infinity,after=null;
 for(let i=0;i<history.length;i++){
  const event=history[i],before=normalizedGoalSchedule(event?.before),next=normalizedGoalSchedule(event?.after);
  if(!event||typeof event!=='object'||Array.isArray(event)||Object.keys(event).some(key=>!['version','at','before','after'].includes(key))||!Object.prototype.hasOwnProperty.call(event,'before')||!Object.prototype.hasOwnProperty.call(event,'after')||event.version!==1||!Number.isSafeInteger(event.at)||event.at<=prior||!before.ok||!next.ok||i>0&&!same(after,before.value))return fail();
  prior=event.at;after=next.value;
 }
 if(history.length&&!same(after,selected.value))return fail();
 return {ok:true,schedule:selected.value,legacy,recordedHistory:true};
}
function goalScheduleNext(goal,at=Date.now()){
 const state=goalScheduleState(goal);if(!state.ok)return state;
 if(state.legacy)return {ok:false,reason:'Legacy recurrence needs review.'};
 if(!Number.isFinite(at)||!Number.isFinite(new Date(at).getTime()))return {ok:false,reason:'The current date needs review.'};
 const life=goalLifecycleState(goal,at),deadline=goalDeadlineBoundary(goal?.goalDeadlineV1);if(!life.ok||!deadline.ok)return {ok:false,reason:'Goal status or deadline needs review.'};
 if(Array.isArray(goal.goalScheduleHistoryV1)&&goal.goalScheduleHistoryV1.some(event=>event.at>at))return {ok:false,reason:'Goal schedule history needs review.'};
 if(life.status!=='active')return {ok:true,date:null,inactive:true};
 if(!state.schedule)return {ok:true,date:null};
 const ordinal=(year,month,day)=>{const d=new Date(0);d.setUTCHours(0,0,0,0);d.setUTCFullYear(year,month,day);return Math.floor(d.getTime()/86400000)};
 const [y,m,d]=state.schedule.anchor.split('-').map(Number),start=ordinal(y,m-1,d),current=new Date(at),today=ordinal(current.getFullYear(),current.getMonth(),current.getDate()),step=state.schedule.mode==='daily'?1:state.schedule.mode==='weekly'?7:state.schedule.days;
 const offset=Math.max(0,Math.ceil((today-start)/step)),candidate=new Date((start+offset*step)*86400000),year=candidate.getUTCFullYear();
 if(!Number.isFinite(candidate.getTime())||year<1||year>9999)return {ok:false,reason:'The next date needs review.'};
 const date=String(year).padStart(4,'0')+'-'+String(candidate.getUTCMonth()+1).padStart(2,'0')+'-'+String(candidate.getUTCDate()).padStart(2,'0'),boundary=goalDeadlineBoundary(date);
 if(!boundary.ok||boundary.start===null)return {ok:false,reason:'The next local date needs review.'};
 if(deadline.end!==null&&boundary.start>=deadline.end)return {ok:true,date:null,ended:true};
 return {ok:true,date};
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
 const allowed={fitness:['sessions','hours','minutes','days'],meals:['sessions','days'],personal:['sessions','quantity','minutes','days'],habit:['sessions','hours','quantity','minutes','days'],sessions:['sessions','hours','minutes','days']};
 const matching=category==='sessions'?norm(goal.match||goal.name):['personal','habit'].includes(category)?norm(goal.match):'ok';
 const hasBoundary=['deadline','dueDate','startDate','endDate','startAt','endAt'].some(key=>goal[key]!=null&&goal[key]!=='');
 if(!['week','weekly'].includes(period)||!['week','weekly'].includes(recurrence)||!['week','weekly'].includes(frequency)||hasBoundary||!allowed[category]?.includes(unit)||!matching||(unit==='quantity'&&!norm(goal.quantityUnit)))return result('rule_review','Counting rule needs review');
 const selected=goalPeriodState(goal);if(!selected.ok)return result('rule_review','Counting period needs review');
 const value=evidence?.value,records=evidence?.records,range=localGoalPeriodForGoal(goal,at),deadline=goalDeadlineBoundary(goal.goalDeadlineV1);
 if(!deadline.ok)return result('rule_review','Deadline needs review');
 if(selected.period==='custom'){
  const anchor=goalDeadlineBoundary(selected.anchor),first=anchor.ok&&localGoalPeriodForGoal(goal,anchor.start);
  if(!first)return result('rule_review','Counting period needs review');
  if(deadline.end!==null&&deadline.end<=first.start)return result('deadline_review','Deadline precedes the goal start');
  if(at<first.start){
   if(!goalLifecycleState(goal,at).ok)return result('status_review','Goal status needs review');
   if(goal.goalDefinitionHistoryV1!==undefined&&(!Array.isArray(goal.goalDefinitionHistoryV1)||goal.goalDefinitionHistoryV1.some(event=>!Number.isSafeInteger(event?.at)||event.at>at)||!goalRuleForRange(goal,at,at+1).ok))return result('rule_review','Counting rule needs review');
   return {code:'not_started',label:'Starts '+new Date(first.start).toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'}),startsAt:first.start};
  }
 }
 if(!range)return result('evidence_review','Recorded evidence needs review');
 if((selected.period!=='weekly'||evidence?.periodStart!==undefined||evidence?.periodEnd!==undefined)&&(evidence?.periodStart!==range.start||evidence?.periodEnd!==range.end))return result('evidence_review','Recorded evidence needs review');
 if(deadline.end!==null&&deadline.end<=range.start)return result('deadline_review','Deadline passed · review');
 const periodEnd=deadline.end===null?range.end:Math.min(range.end,deadline.end);
 if(!goalLifecycleForRange(goal,range.start,periodEnd,at).ok)return result('status_review','Goal status needs review');
 if(goal.goalDefinitionHistoryV1!==undefined&&!goalRuleForRange(goal,range.start,periodEnd).ok)return result('rule_review','Counting rule needs review');
 if(!Number.isFinite(value)||value<0||!Number.isSafeInteger(records)||records<0||(value>0&&records===0))return result('evidence_review','Recorded evidence needs review');
 if(value>=target)return result('reached','Target reached');
 if(deadline.end!==null&&at>=deadline.end)return result('deadline_review','Deadline passed · review');
 if(value===0||records===0)return result('no_evidence','No recorded progress');
 const elapsed=Math.max(0,Math.min(1,(at-range.start)/(periodEnd-range.start)));
 return value/target>=elapsed?result('on_pace','On recorded pace'):result('below_pace','Below recorded pace');
}
// Thresholds are read-only observations, distinct from manual completion.
// A changed counting rule, uncertain period or unavailable evidence is reviewable.
function goalMilestoneProgress(goal,item,evidence,at=Date.now()){
 const review={code:'review',label:'Milestone needs review'},state=goalMilestoneState(goal);
 if(!state.ok||!item||state.items.filter(row=>row.id===item.id).length!==1)return review;
 const saved=state.items.find(row=>row.id===item.id);
 if(saved.thresholdV1===undefined)return saved.completed?{code:'manual_complete',label:'Manually completed'}:{code:'manual_pending',label:'Not manually completed'};
 const status=goal?.status==null||goal.status===''?'active':typeof goal.status==='string'?goal.status.trim().toLowerCase():'unknown';
 if(status!=='active')return {code:'review',label:'Goal inactive · threshold unavailable'};
 if(JSON.stringify(goalRuleSnapshot(saved.thresholdV1.rule))!==JSON.stringify(goalRuleSnapshot(goal)))return review;
 const selected=goalPeriodState(goal),range=selected.ok?localGoalPeriodForGoal(goal,at):null;
 if(!range){const pace=goalPace(goal,evidence,at);return pace.code==='not_started'?{code:'not_started',label:'Goal has not started'}:review}
 const lifecycle=goalLifecycleForRange(goal,range.start,range.end,at);if(!lifecycle.ok)return {code:'review',label:lifecycle.reason};
 const assessment=goalPace({...goal,status:'active'},evidence,at),deadline=goalDeadlineBoundary(goal.goalDeadlineV1);
 const endedInsidePeriod=assessment.code==='deadline_review'&&range&&deadline.ok&&deadline.end!==null&&deadline.end>range.start&&deadline.end<=at;
 if(!endedInsidePeriod&&!['reached','on_pace','below_pace','no_evidence'].includes(assessment.code))return review;
 if(evidence.records===0||evidence.value===0)return {code:'no_evidence',label:'No recorded progress'};
 const percent=Math.min(100,evidence.value/saved.thresholdV1.value*100);
 return evidence.value>=saved.thresholdV1.value?{code:'recorded_reached',label:'Recorded threshold reached',percent}:{code:'recorded_progress',label:'Recorded progress',percent};
}
return{summarize,localGoalWeek,localGoalPeriod,localGoalPeriodForGoal,goalPeriodBeforeStart,goalPeriodState,goalLifecycleState,goalLifecycleForRange,goalPace,goalRuleSnapshot,goalRuleForRange,goalMilestoneState,goalMilestoneMonth,goalMilestoneProgress,goalDeadlineBoundary,goalMetadataState,goalScheduleState,goalScheduleNext};
});
