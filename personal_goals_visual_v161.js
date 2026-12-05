/* LifeOS Goals V161: compact metrics and charts, read-only extension. */
(()=>{'use strict';
const E=id=>document.getElementById(id),H=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;','\'':'&#39;'}[c]));
const read=()=>{try{return window.lifeosReadOnlyWorkspace?.()||{}}catch(_){return {}}};
const sample=x=>!!(x?.assumed||x?.isExample||x?.developmentExample||x?.seedBatch||x?.notes==='Synthetic Preview test record'||['development-starter','development-seed','assumed-demo','imported-example'].includes(x?.source));
const monday=n=>{const d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()-(d.getDay()+6)%7+7*n);return d.getTime()};
const time=x=>{const n=Number(x?.endAt);if(Number.isFinite(n)&&n>0)return n;const d=x?.date||x?.completedAt;return typeof d==='string'?Date.parse(d.length===10?d+'T12:00:00':d):NaN};
const interval=(x,a,b)=>{const t=time(x);return Number.isFinite(t)&&t>=a&&t<b};
const dur=x=>(x?.segments||[]).reduce((sum,z)=>{const a=Number(z.start),b=Number(z.end);return sum+(Number.isFinite(a)&&Number.isFinite(b)&&b>a?(b-a)/60000:0)},0);
function finishedBy(s,at){
 if(s?.status!=='finished')return false;
 if(Number.isFinite(s.endAt))return s.endAt<=at;
 const segments=Array.isArray(s.segments)?s.segments:[];
 return segments.length>0&&segments.every(part=>Number.isFinite(part?.end)&&part.end<=at);
}
function completedIn(s,a,b){
 let t=Number.isFinite(s?.endAt)?s.endAt:NaN;
 if(!Number.isFinite(t)&&Array.isArray(s?.segments)&&s.segments.length&&s.segments.every(part=>Number.isFinite(part?.end)))t=s.segments.reduce((latest,part)=>Math.max(latest,part.end),-Infinity);
 if(!Number.isFinite(t))t=time(s);
 return Number.isFinite(t)&&t>=a&&t<b;
}
function sessionParts(s,a,b){
 const raw=Array.isArray(s?.segments)&&s.segments.length?s.segments:[{start:s?.startAt,end:s?.endAt}];
 const timestamp=value=>value==null||!['number','string'].includes(typeof value)||(typeof value==='string'&&!value.trim())?NaN:Number(value);
 return raw.flatMap(z=>{
  const x=timestamp(z?.start),y=z?.end==null?(s.status==='running'?Date.now():NaN):timestamp(z.end);
  if(!Number.isFinite(x)||!Number.isFinite(y)||y<=x||y<=a||x>=b)return [];
  return [[Math.max(a,x),Math.min(b,y)]];
 });
}
function activeMinutes(s,a,b){return sessionParts(s,a,b).reduce((n,[x,y])=>n+(y-x)/60000,0)}
// Goal duration is elapsed time: concurrent matching timer segments count once.
// Manual logs without an interval remain separate evidence; linked logs are
// deduplicated by the callers rather than assigned invented timestamps.
function uniqueSessionMinutes(sessions,a,b){
 const parts=sessions.flatMap(s=>sessionParts(s,a,b)).sort((x,y)=>x[0]-y[0]||x[1]-y[1]);
 let total=0,end=-Infinity;
 for(const [start,finish] of parts){total+=Math.max(0,finish-Math.max(start,end));end=Math.max(end,finish)}
 return total/60000;
}
function activeDays(s,a,b){
 const days=new Set();
 for(const [x,y] of sessionParts(s,a,b)){
  let p=x,limit=0;
  while(p<y&&limit++<3700){
   const d=new Date(p),day=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
   days.add(day);
   const next=new Date(d.getFullYear(),d.getMonth(),d.getDate()+1).getTime();
   p=Math.min(next,y);
  }
 }
 return days;
}
const within=(s,a,b)=>sessionParts(s,a,b).length>0;
const norm=x=>String(x||'').toLowerCase().trim(),unit=g=>g.unit==='quantity'?g.quantityUnit||'units':g.unit==='hours'?'hours':g.unit==='minutes'?'minutes':g.unit==='days'?'days':'sessions';
// A date-only log identifies a local calendar day, never an invented time.
function recordLocalDay(record){
 const stamp=Number(record?.endAt);if(Number.isFinite(stamp)&&stamp>0){const d=new Date(stamp);return Number.isFinite(d.getTime())?d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'):null}
 const raw=record?.date||record?.completedAt;if(typeof raw!=='string')return null;
 if(/^\d{4}-\d{2}-\d{2}$/.test(raw)){const [year,month,day]=raw.split('-').map(Number),d=new Date(year,month-1,day,12);return d.getFullYear()===year&&d.getMonth()===month-1&&d.getDate()===day?raw:null}
 const iso=/^(\d{4})-(\d{2})-(\d{2})T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})?$/.exec(raw);if(!iso)return null;
 const [year,month,day]=iso.slice(1).map(Number),probe=new Date(0);probe.setUTCFullYear(year,month-1,day);if(probe.getUTCFullYear()!==year||probe.getUTCMonth()!==month-1||probe.getUTCDate()!==day)return null;
 const parsed=Date.parse(raw);if(!Number.isFinite(parsed))return null;const d=new Date(parsed);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
}
const addSessionDays=(days,sessions,a,b)=>{for(const session of sessions)for(const day of activeDays(session,a,b))days.add(day)};
const hasLink=id=>id!==null&&id!==undefined&&id!=='';
const validLink=id=>typeof id==='string'?!!id.trim()&&id.trim()===id:typeof id==='number'&&Number.isFinite(id)&&id!==0;
function validLinkedTiming(session){if(!finishedBy(session,Date.now()))return false;const parts=Array.isArray(session?.segments)&&session.segments.length?session.segments:[{start:session?.startAt,end:session?.endAt}],stamp=x=>x==null||!['number','string'].includes(typeof x)||typeof x==='string'&&!x.trim()?NaN:Number(x);return parts.every(part=>Number.isFinite(stamp(part?.start))&&Number.isFinite(stamp(part?.end))&&stamp(part.end)>stamp(part.start))}
// Manual durations have no interval, so only explicit, valid minutes are added.
// Missing values remain unknown; contradictory or malformed values need review.
function explicitMinutes(record,fields=['minutes']){
 let found=null;
 for(const field of fields){const raw=record?.[field];if(raw==null||typeof raw==='string'&&!raw.trim())continue;
  if(!['number','string'].includes(typeof raw))return {ok:false};
  const value=Number(raw);if(!Number.isFinite(value)||value<0||found!==null&&found!==value)return {ok:false};found=value;
 }
 return {ok:true,value:found};
}
// Only an explicit, valid amount in the selected unit is quantity evidence.
// Other units describe different measurements; an amount without a unit is unknown.
function quantityCouldMatter(record,targetUnit){
 if(sample(record))return false;
 const wanted=typeof targetUnit==='string'?norm(targetUnit):'',itemUnit=typeof record?.unit==='string'?norm(record.unit):'',raw=record?.quantity;
 const hasAmount=raw!=null&&!(typeof raw==='string'&&!raw.trim());
 return itemUnit===wanted&&!!wanted||!itemUnit&&hasAmount;
}
function quantityPlacementNeedsReview(record,targetUnit,matches,from,to){
 if(!quantityCouldMatter(record,targetUnit))return false;
 const categoryKnown=typeof record?.category==='string'&&!!record.category.trim(),day=recordLocalDay(record);
 return categoryKnown?matches(record)&&!day:!day||interval(record,from,to);
}
function quantityEvidence(records,targetUnit){
 const wanted=typeof targetUnit==='string'?norm(targetUnit):'',present=x=>x!=null&&!(typeof x==='string'&&!x.trim());
 if(!wanted)return {ok:false,reason:'Quantity unit needs review.'};
 for(const record of records){
  if(sample(record))continue;
  const itemUnit=typeof record?.unit==='string'?norm(record.unit):'',raw=record?.quantity;
  if(!itemUnit&&present(raw))return {ok:false,reason:'A quantity has no unit; review the saved log.'};
  if(itemUnit===wanted&&(!present(raw)||!['number','string'].includes(typeof raw)||!Number.isFinite(Number(raw))||Number(raw)<0))return {ok:false,reason:'A matching quantity needs review.'};
 }
 const all=records.filter(record=>typeof record?.unit==='string'&&norm(record.unit)===wanted),good=all.filter(record=>!sample(record));
 return {ok:true,all,good,value:good.reduce((sum,record)=>sum+Number(record.quantity),0)};
}
function goalPeriodRule(g,a,b){
 if(g?.goalDefinitionHistoryV1===undefined)return {ok:true,goal:g};
 try{return window.LifeOSPersonalProgress?.goalRuleForRange?.(g,a,b)||{ok:false,reason:'Goal rule history is unavailable.'}}catch(_){return {ok:false,reason:'Goal rule history needs review.'}}
}
// Describe the same records selected by the calculation without changing them.
function goalEvidenceEntry(record,kind,identities,from,to,goal){
 const names={activity:'Recorded activity',routine:'Personal log',workout:'Workout',meal:'Meal',record:'Saved record'};
 const name=kind==='activity'?record?.name:kind==='routine'?record?.category:kind==='workout'?(record?.type||record?.name):kind==='meal'?record?.name:null;
 const title=typeof name==='string'&&name.trim()?name.trim():names[kind];
 let point=null,day=null;
 if(kind==='activity'){
  const parts=sessionParts(record,from,to),fallback=parts.length?parts:sessionParts(record,-Infinity,Infinity);
  if(fallback.length){point=fallback[0][0];const d=new Date(point);if(Number.isFinite(d.getTime()))day=d.toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'})}
 }else{const key=recordLocalDay(record);if(key){const [year,month,date]=key.split('-').map(Number);day=new Date(year,month-1,date,12).toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'})}}
 const amount=goal.unit==='quantity'&&kind==='routine'&&Number.isFinite(Number(record?.quantity))?String(Number(record.quantity))+' '+String(record.unit):null;
 const id=kind==='activity'&&validLink(record?.id)?String(record.id):null;
 const unique=id!==null&&identities.get(id)===1;
 return {kind,title,day,amount,id:unique&&Number.isFinite(point)?id:null,point:unique&&Number.isFinite(point)?point:null};
}
function goalEvidenceEntries(records,w,from,to,goal){
 const sources=new Map(),identities=new Map();
 for(const [kind,key] of [['activity','sessions'],['routine','personalLogs'],['workout','workouts'],['meal','meals']])for(const record of Array.isArray(w[key])?w[key]:[]){
  sources.set(record,sources.has(record)?'record':kind);
  if(kind==='activity'&&validLink(record?.id)){const id=String(record.id);identities.set(id,(identities.get(id)||0)+1)}
 }
 return records.map(record=>goalEvidenceEntry(record,sources.get(record)||'record',identities,from,to,goal));
}
function measure(g,w,a,b,options){const periodRule=goalPeriodRule(g,a,b),unavailable=(reason,extra={})=>({value:NaN,records:0,minutes:0,rawMinutes:0,excluded:0,src:reason,unavailable:true,...extra});if(!periodRule.ok)return unavailable(periodRule.reason);g=periodRule.goal;if(g?.goalLifecycleV1!==undefined||g?.status!=null&&g.status!==''){let lifecycle;try{lifecycle=window.LifeOSPersonalProgress?.goalLifecycleForRange?.(g,a,b,Date.now())}catch(_){}if(!lifecycle?.ok)return unavailable(lifecycle?.reason||'Goal status needs review.')}let deadlineEnd=null;if(g.goalDeadlineV1!==undefined&&g.goalDeadlineV1!==null&&g.goalDeadlineV1!==''){let boundary;try{boundary=window.LifeOSPersonalProgress?.goalDeadlineBoundary?.(g.goalDeadlineV1)}catch(_){}if(!boundary?.ok)return unavailable('Deadline needs review.');if(boundary.end<=a)return unavailable('Outside goal deadline.',{outsideDeadline:true});deadlineEnd=boundary.end;b=Math.min(b,boundary.end)}let all=[],good=[],minutes=0,rawMinutes=0,unknownDuration=0,value=0,src='finished timers';const cat=norm(g.category),now=Date.now(),finishAt=g.unit==='sessions'&&deadlineEnd!==null?Math.min(now,deadlineEnd):now,today=new Date(now),endOfToday=new Date(today.getFullYear(),today.getMonth(),today.getDate()+1).getTime();b=Math.min(b,endOfToday);
if(cat==='fitness'){
 src='workout records + qualifying finished timers';
 const sessions=(w.sessions||[]).filter(x=>finishedBy(x,finishAt)&&(g.unit==='sessions'?completedIn(x,a,b):within(x,a,b)));
 if(g.unit==='days'&&(w.workouts||[]).some(x=>{if(sample(x))return false;if(hasLink(x?.sessionId)){if(!validLink(x.sessionId))return true;const matches=(w.sessions||[]).filter(s=>s?.id!=null&&String(s.id)===String(x.sessionId));return matches.length!==1||!validLinkedTiming(matches[0])}return !recordLocalDay(x)}))return unavailable('Workout date or link needs review.');
 // Use the same activity classification as My Life so Gym/Training in different
 // languages contributes to Goals exactly once (linked workout IDs are deduplicated below).
 const isWorkoutSession=x=>{
  if(typeof window.lifeosActivityClassification==='function')return window.lifeosActivityClassification(x).group==='Fitness';
  const classify=window.LifeOSMyLifeV190?.kindOf;
  if(typeof classify==='function'&&classify(x.name)==='fitness')return true;
  return /\b(gym|workout|fitness|strength|weightlifting|exercise|running|run|boxing|cardio|cycling|swimming|pilates|yoga|training|walking|walk|jogging|träning|träna|promenad|löpning|styrketräning|boxning)\b/i.test(String(x.name||''));
 };
 if(g.unit==='days'&&(w.sessions||[]).some(x=>x?.status==='finished'&&!sample(x)&&isWorkoutSession(x)&&!validLinkedTiming(x)))return unavailable('Fitness timer needs review.');
 const linked=new Map(sessions.map(x=>[String(x.id),x]));
 // A linked workout identifies the whole timer, including segments before midnight.
 const workouts=(w.workouts||[]).filter(x=>x.sessionId&&linked.has(String(x.sessionId))||interval(x,a,b));
 const countedIds=new Set();
 all=workouts.slice();
 good=workouts.filter(x=>!sample(x)&&(!x.sessionId||linked.has(String(x.sessionId)))&&!sample(linked.get(String(x.sessionId)))).filter((x,i,list)=>!x.sessionId||list.findIndex(y=>String(y.sessionId)===String(x.sessionId))===i);
 for(const x of good)if(x.sessionId)countedIds.add(String(x.sessionId));
 const matchedSessions=[],unknownManual=new Set(),manualDays=new Set();let manualMinutes=0;
 for(const x of good){const session=x.sessionId?linked.get(String(x.sessionId)):null;if(session){matchedSessions.push(session);continue}
  if(g.unit==='days')manualDays.add(recordLocalDay(x));
  if(g.unit==='minutes'){const parsed=explicitMinutes(x,['durationMinutes','minutes']);if(!parsed.ok)return unavailable('Workout duration needs review.');if(parsed.value===null){unknownManual.add(x);unknownDuration++}else manualMinutes+=parsed.value}
  else manualMinutes+=Math.max(0,Number(x.durationMinutes)||Number(x.minutes)||0);
 }
 for(const x of sessions.filter(x=>isWorkoutSession(x)&&!countedIds.has(String(x.id)))){
  all.push(x);
  if(sample(x))continue;
  good.push(x);countedIds.add(String(x.id));matchedSessions.push(x);
 }
 if(g.unit==='minutes')good=good.filter(x=>!unknownManual.has(x));
 minutes=uniqueSessionMinutes(matchedSessions,a,b)+manualMinutes;
 rawMinutes=matchedSessions.reduce((sum,x)=>sum+activeMinutes(x,a,b),0)+manualMinutes;
 if(g.unit==='days')addSessionDays(manualDays,matchedSessions,a,b);
 value=g.unit==='hours'?minutes/60:g.unit==='minutes'?minutes:g.unit==='days'?manualDays.size:good.length;
}
else if(cat==='meals'){src='meal records';const records=w.meals||[];if(g.unit==='days'&&records.some(x=>!sample(x)&&!recordLocalDay(x)))return unavailable('Meal date needs review.');all=records.filter(x=>interval(x,a,b));good=all.filter(x=>!sample(x));value=g.unit==='days'?new Set(good.map(recordLocalDay)).size:good.length}
else if(cat==='personal'){src='personal logs';const logs=w.personalLogs||[],matches=x=>norm(x?.category)===norm(g.match);if(g.unit==='quantity'&&logs.some(x=>quantityPlacementNeedsReview(x,g.quantityUnit,matches,a,b)))return unavailable('Personal quantity date or category needs review.');if(g.unit==='days'&&logs.some(x=>!sample(x)&&(typeof x?.category!=='string'||!x.category.trim()||matches(x)&&!recordLocalDay(x))))return unavailable('Personal log date or category needs review.');const records=logs.filter(matches);all=records.filter(x=>interval(x,a,b));good=all.filter(x=>!sample(x));
 if(g.unit==='quantity'){
  const quantities=quantityEvidence(all,g.quantityUnit);if(!quantities.ok)return unavailable(quantities.reason);
  all=quantities.all;good=quantities.good;value=quantities.value;
 }else if(g.unit==='minutes'){const known=[];for(const x of good){const parsed=explicitMinutes(x);if(!parsed.ok)return unavailable('Personal log duration needs review.');if(parsed.value!==null){known.push(x);minutes+=parsed.value}else unknownDuration++}good=known;rawMinutes=minutes;value=minutes}
 else value=g.unit==='days'?new Set(good.map(recordLocalDay)).size:good.length;
}
else if(cat==='habit'){
 src='finished timers + explicit personal logs';
 const keyword=norm(g.match||'');
 const matchesTimer=x=>{const name=norm(x?.name);return keyword&&name.includes(keyword)&&!(keyword==='reading'&&/quran|qur’an|qur'an|koran/.test(name))};
 if(g.unit==='days'&&(w.sessions||[]).some(x=>x?.status==='finished'&&!sample(x)&&matchesTimer(x)&&!validLinkedTiming(x)))return unavailable('Habit timer needs review.');
 const timers=(w.sessions||[]).filter(x=>finishedBy(x,finishAt)&&(g.unit==='sessions'?completedIn(x,a,b):within(x,a,b))&&matchesTimer(x));
 const allLogs=w.personalLogs||[],matches=x=>keyword&&norm(x?.category).includes(keyword);
 if(g.unit==='quantity'&&allLogs.some(x=>quantityPlacementNeedsReview(x,g.quantityUnit,matches,a,b)))return unavailable('Habit quantity date or category needs review.');
 if(g.unit==='days'&&allLogs.some(x=>!sample(x)&&(typeof x?.category!=='string'||!x.category.trim()||matches(x)&&!recordLocalDay(x))))return unavailable('Personal log date or category needs review.');
 const relevantLogs=allLogs.filter(matches);
 const logs=relevantLogs.filter(x=>interval(x,a,b));
 const validTimers=timers.filter(x=>!sample(x)),validLogs=logs.filter(x=>!sample(x));
 const timerIds=new Set(validTimers.map(x=>String(x.id)));
 if(g.unit==='days'&&validLogs.some(x=>hasLink(x.sessionId)&&(!validLink(x.sessionId)||validTimers.filter(s=>s.id!=null&&String(s.id)===String(x.sessionId)).length!==1)))return unavailable('Linked activity needs review.');
 const uniqueLogs=validLogs.filter(x=>!x.sessionId||!timerIds.has(String(x.sessionId)));
 all=[...timers,...logs];
 if(g.unit==='quantity'){
  const quantities=quantityEvidence(logs,g.quantityUnit);if(!quantities.ok)return unavailable(quantities.reason);
  all=quantities.all;good=quantities.good;value=quantities.value;
 }else if(g.unit==='hours'||g.unit==='minutes'){
  good=[...validTimers,...uniqueLogs.filter(x=>Number(x.minutes)>0)];
  let manualMinutes=0;
  for(const x of uniqueLogs){if(g.unit==='minutes'){const parsed=explicitMinutes(x);if(!parsed.ok)return unavailable('Personal log duration needs review.');if(parsed.value===null)unknownDuration++;else manualMinutes+=parsed.value}else manualMinutes+=Math.max(0,Number(x.minutes)||0)}
  minutes=uniqueSessionMinutes(validTimers,a,b)+manualMinutes;
  rawMinutes=validTimers.reduce((n,x)=>n+activeMinutes(x,a,b),0)+manualMinutes;
  value=g.unit==='hours'?minutes/60:minutes;
 }else if(g.unit==='days'){
  good=[...validTimers,...uniqueLogs];const days=new Set(uniqueLogs.map(recordLocalDay));addSessionDays(days,validTimers,a,b);value=days.size;
 }else{
  good=[...validTimers,...uniqueLogs];value=(g.unit==='sessions'?validTimers.length:validTimers.reduce((n,x)=>n+activeDays(x,a,b).size,0))+uniqueLogs.length;
 }
}
else {const matches=x=>norm(g.match||g.name).length>0&&norm(x?.name).includes(norm(g.match||g.name));if(g.unit==='days'&&(w.sessions||[]).some(x=>x?.status==='finished'&&!sample(x)&&matches(x)&&!validLinkedTiming(x)))return unavailable('Activity timer needs review.');all=(w.sessions||[]).filter(x=>finishedBy(x,finishAt)&&(g.unit==='sessions'?completedIn(x,a,b):within(x,a,b))&&matches(x));good=all.filter(x=>!sample(x));minutes=uniqueSessionMinutes(good,a,b);rawMinutes=good.reduce((n,x)=>n+activeMinutes(x,a,b),0);value=g.unit==='hours'?minutes/60:g.unit==='minutes'?minutes:g.unit==='sessions'?good.length:g.unit==='days'?(()=>{const days=new Set();addSessionDays(days,good,a,b);return days.size})():good.reduce((v,x)=>v+activeDays(x,a,b).size,0)}
return {value,records:good.length,minutes,rawMinutes,unknownDuration,excluded:cat==='habit'?all.filter(sample).length:Math.max(0,all.length-good.length-unknownDuration),src,...(options?.includeEntries?{entries:goalEvidenceEntries(good.slice(0,Number.isSafeInteger(options.limit)&&options.limit>0?options.limit:good.length),w,a,b,g)}:{})}};
const weekday=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
const dayBreakdown=(g,w,from)=>weekday.map((day,i)=>{const a=new Date(from);a.setDate(a.getDate()+i);const b=new Date(a);b.setDate(b.getDate()+1);let beforeStart=false;try{beforeStart=window.LifeOSPersonalProgress?.goalPeriodBeforeStart?.(g,a.getTime(),0)===true}catch(_){}return {day,date:a.toLocaleDateString(undefined,{month:'short',day:'numeric'}),...(beforeStart?{value:0,records:0,beforeStart:true}:measure(g,w,a.getTime(),b.getTime()))}});
const dayStrip=(r,w)=>{
 const pace=paceFor(r);if(pace.code==='not_started')return '<div class="gv169-nologs"><strong>'+H(pace.label)+'</strong><span>No progress is counted before the start.</span></div>';
 const days=dayBreakdown(r.g,w,monday(0));
 if(r.cur.outsideDeadline)return '<div class="gv169-nologs"><strong>Deadline passed · review</strong><span>This goal period is outside the saved deadline.</span></div>';
 if(r.cur.unavailable||days.some(d=>d.unavailable&&!d.outsideDeadline))return '<div class="gv169-nologs"><strong>Daily progress needs review</strong><span>The counting rule or its history could not be verified. Saved records are unchanged.</span></div>';
 if(!days.some(d=>d.records>0))return '<div class="gv169-nologs"><strong>No qualifying activity recorded this week</strong><span>No chart yet. Missing logs do not mean a missed goal.</span></div>';
 const max=Math.max(1,...days.filter(x=>Number.isFinite(x.value)).map(x=>x.value),periodKind(r.g)==='weekly'?r.t/7:0),filled=days.filter(x=>x.records>0).length;
 return '<div class="gv167-days gv168-days"><div class="gv167-dayshead"><b>Daily activity'+(periodKind(r.g)!=='weekly'?' · calendar week':'')+'</b><small>'+filled+'/7 days with qualifying logs</small></div><div class="gv167-weekstrip">'+days.map(x=>{const title=x.day+' '+x.date+': '+(x.beforeStart?'Before goal start':x.outsideDeadline?'Outside goal deadline':Number(x.value.toFixed(1))+' '+unit(r.g)),height=x.outsideDeadline?3:Math.round(Math.max(3,x.value/max*100));return '<div class="gv167-day gv168-day" title="'+H(title)+'"><span>'+x.day+'</span><i style="height:'+height+'%;opacity:'+(x.records?1:.25)+'"></i><strong>'+(x.records?fmt(x.value):'—')+'</strong></div>'}).join('')+'</div><small class="gv167-note">An empty day means no qualifying saved record, not that the activity was missed.'+(periodKind(r.g)!=='weekly'?' These bars show the calendar week; the target is per '+H(periodWord(r.g))+'.':'')+'</small></div>';
};
const fmt=n=>typeof n==='number'&&Number.isFinite(n)?n.toLocaleString(undefined,{maximumFractionDigits:1}):'—';
const tone=g=>({fitness:'gym',personal:'personal',meals:'nutrition'})[norm(g.category)]||'study';
// Icons are decorative: explicit goal types win, and only exact, unambiguous
// aliases from the existing activity catalog suggest a more specific symbol.
const goalIconKind=g=>{
 const type=norm(g?.category),explicit={fitness:'gym',personal:'personal',meals:'nutrition'}[type];if(explicit)return explicit;
 if(!['sessions','habit'].includes(type)||typeof g.match!=='string')return 'generic';
 try{const api=window.LifeOSActivityIntelligenceV251;if(typeof api?.normalize!=='function'||!Array.isArray(api.catalog))return 'generic';const value=api.normalize(g.match);if(!value)return 'generic';const matches=api.catalog.filter(item=>Array.isArray(item.aliases)&&item.aliases.some(alias=>api.normalize(alias)===value));if(matches.length!==1)return 'generic';return {fitness:'gym',study:'study',sleep:'sleep',work:'work',quran:'personal',reading:'personal',nutrition:'nutrition'}[matches[0].id]||'generic'}catch(_){return 'generic'}
};
const goalIcon=g=>{
 const paths={gym:'<path d="M4 9v6M7 7v10M17 7v10M20 9v6M7 12h10"/>',personal:'<path d="M3 5.5c3-1.5 6-1 9 1v13c-3-2-6-2.5-9-1zM21 5.5c-3-1.5-6-1-9 1v13c3-2 6-2.5 9-1z"/>',nutrition:'<path d="M5 3v7a3 3 0 0 0 6 0V3M8 3v18M17 3c-2 2-2 6-2 9h4V3zM19 12v9"/>',study:'<path d="M2 9l10-5 10 5-10 5zM6 11v5c4 3 8 3 12 0v-5M22 9v6"/>',sleep:'<path d="M20 15.5A8 8 0 0 1 8.5 4 8.5 8.5 0 1 0 20 15.5z"/>',work:'<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18"/>',generic:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="1"/>'};
 const kind=goalIconKind(g);return '<span class="gv161-goal-icon" data-gv-icon="'+kind+'" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+paths[kind]+'</svg></span>';
};
// A missing, nonpositive or malformed target cannot produce a completion percentage.
const targetValue=value=>{if(!['number','string'].includes(typeof value)||(typeof value==='string'&&!value.trim()))return 0;const n=Number(value);return Number.isFinite(n)&&n>0?n:0};
// Older goals have no lifecycle field and remain active. Never guess an
// unsupported saved status; exclude it from the aggregate until reviewed.
const goalState=g=>{const value=g?.status;if(value==null||value==='')return 'active';if(typeof value!=='string')return 'unknown';const status=value.trim().toLowerCase();return ['active','paused','completed','archived'].includes(status)?status:'unknown'};
// Pace is a read-only comparison with the elapsed local week. If the shared
// model is unavailable, withhold the conclusion rather than guessing.
const paceFor=r=>{if(r?.identityIssue)return {code:'identity_review',label:'Goal identity needs review'};try{return window.LifeOSPersonalProgress?.goalPace?.(r.g,r.cur,Date.now())||{code:'unavailable',label:'Pace unavailable'}}catch(_){return {code:'unavailable',label:'Pace unavailable'}}};
const targetText=t=>t>0?fmt(t):'—';
const percent=(v,t)=>{const n=t>0&&Number.isFinite(v)&&v>=0?v/t*100:NaN;return Number.isFinite(n)?n:null};
const progress=(v,t)=>Math.min(100,percent(v,t)??0);
const bar=(v,t)=>percent(v,t)!==null?'<div class="gv161-bar"><i style="width:'+progress(v,t)+'%"></i></div>':'<small class="gv161-target-unset">'+(t>0?'Progress unavailable':'Target not set')+'</small>';
const measurePeriod=(g,w,a,b)=>{const rule=goalPeriodRule(g,a,b),definition=rule.ok?rule.goal:null;return {...measure(g,w,a,b),periodStart:a,periodEnd:b,target:definition?targetValue(definition.target):0,unit:definition?unit(definition):unit(g),ruleKey:definition?JSON.stringify([definition.name,definition.category,definition.match,definition.unit,definition.target,definition.quantityUnit,definition.goalDeadlineV1,definition.goalPeriodV1,definition.goalPeriodDaysV1,definition.goalPeriodAnchorV1]):null}};
function periodKind(g){try{return window.LifeOSPersonalProgress?.goalPeriodState?.(g)?.period||null}catch(_){return null}}
const periodWord=g=>periodKind(g)==='custom'?String(g.goalPeriodDaysV1)+' days':({daily:'day',weekly:'week',monthly:'month'})[periodKind(g)]||'period';
const periodPlural=g=>periodKind(g)==='custom'?'periods':periodWord(g)+'s';
const pastLabel=(g,offset)=>periodKind(g)==='custom'?(offset===-1?'Last period':'Two periods ago'):(offset===-1?'Last '+periodWord(g):'Two '+periodWord(g)+'s ago');
function periodRange(g,offset=0){
 const model=window.LifeOSPersonalProgress;let selected;try{selected=model?.goalPeriodState?.(g)}catch(_){}
 if(!selected?.ok){if(!model&&g?.goalPeriodV1===undefined)return {start:monday(offset),end:monday(offset+1)};return null}
 try{return model.localGoalPeriodForGoal(g,Date.now(),offset)}catch(_){return null}
}
function periodEvidence(g,w,offset){const range=periodRange(g,offset),unavailable=()=>({value:NaN,records:0,minutes:0,rawMinutes:0,excluded:0,src:'Goal period needs review.',unavailable:true,target:0,unit:unit(g),ruleKey:null,...(range?{periodStart:range.start,periodEnd:range.end}:{})});if(!range){let noPeriod=false;try{const model=window.LifeOSPersonalProgress,at=Date.now(),history=g.goalDefinitionHistoryV1;noPeriod=model?.goalPeriodBeforeStart?.(g,at,offset)===true&&model.goalLifecycleState?.(g,at)?.ok===true&&model.goalRuleForRange?.(g,at,at+1)?.ok===true&&(history===undefined||Array.isArray(history)&&history.every(event=>Number.isSafeInteger(event?.at)&&event.at<=at))}catch(_){}return {...unavailable(),noPeriod,src:noPeriod?'Before goal start.':'Goal period needs review.'}}const historic=goalPeriodRule(g,range.start,range.end);if(!historic.ok||JSON.stringify(window.LifeOSPersonalProgress?.goalPeriodState?.(historic.goal))!==JSON.stringify(window.LifeOSPersonalProgress?.goalPeriodState?.(g)))return unavailable();return measurePeriod(g,w,range.start,range.end)}
// An explicit identifier or a unique legacy name must address exactly one goal.
// A collision with an example also blocks a real goal's aggregate; nothing is deleted.
const goalIdentityState=w=>{
 const goals=Array.isArray(w?.goals)?w.goals:[],key=g=>{if(!g||typeof g!=='object'||Array.isArray(g))return null;const raw=g.id;if(raw==null)return typeof g.name==='string'&&g.name.trim()?g.name:null;if(typeof raw==='string')return raw.trim()?raw:null;return typeof raw==='number'&&Number.isFinite(raw)&&raw!==0?String(raw):null},counts=new Map();
 for(const goal of goals){const id=key(goal);if(id!==null)counts.set(id,(counts.get(id)||0)+1)}
 return goals.some(goal=>!sample(goal)&&(key(goal)===null||counts.get(key(goal))!==1))?{ok:false}:{ok:true};
};
const rows=w=>{const identityIssue=!goalIdentityState(w).ok;return (w.goals||[]).map(g=>({g,t:targetValue(g.target),cur:periodEvidence(g,w,0),prev:periodEvidence(g,w,-1),old:periodEvidence(g,w,-2),identityIssue}))};
window.LifeOSGoalEvidenceV175=Object.freeze({measure,measurePeriod,periodRange,rows,sample,unit,periodWord,monday,sessionParts,activeMinutes,activeDays,goalState,goalIdentityState,assessGoal:paceFor});
// Earlier read-only reports may have rendered before this deferred calculator.
// Refresh them when it becomes available without inventing provisional totals.
if(typeof window.dispatchEvent==='function'&&typeof window.Event==='function')window.dispatchEvent(new window.Event('lifeos-goal-evidence-ready'));
let root,legacy,tab='overview',expanded='',selected='',weeks=4,goalViewEpoch=0,themeParent=null,themeNext=null,goalDetailId='',goalDetailTab='progress',showImprovePeriods=false,historyFilter='all',improveDailyGoal='',historyChartMode='recorded',historyChartDetails=false,historyDailyOpen=false;
const openGoalEvidence=new Set(),goalEvidenceLimits=new Map(),openHistoryMonths=new Set();
const currentGoalStatus=()=>E(root?.classList.contains('gv-detail-open')?'gv-detail-status':'gv-lifecycle-status');
// Keep the one existing theme control beside the Goals actions. Leaving the
// section restores that same element and its listeners to the global header.
function placeThemeControl(active){
 const button=document.querySelector('.lifeos-theme-toggle');if(!button||!root)return;
 if(active){const actions=root.querySelector('.gv-reference-actions');if(!actions)return;if(!root.contains(button)){themeParent=button.parentNode;themeNext=button.nextSibling;actions.prepend(button)}}
 else if(root.contains(button)&&themeParent?.isConnected){themeParent.insertBefore(button,themeNext?.parentNode===themeParent?themeNext:null)}
}
function dailyReading(r,w){
 if(paceFor(r).code==='not_started')return '';
 const name=norm(r.g.name||''),match=norm(r.g.match||'');
 if(!(name.includes('quran')&&name.includes('read'))&&!(match.includes('quran')&&match.includes('read')))return '';
 if(!['hours','minutes'].includes(r.g.unit)||!['habit','sessions'].includes(norm(r.g.category)))return '';
 const start=new Date(monday(0)),now=Date.now();
 // Use the same goal-evidence rules as the weekly total.
 const days=weekday.map((day,i)=>{
  const from=new Date(start);from.setDate(from.getDate()+i);
  const end=new Date(from);end.setDate(end.getDate()+1);
  const boundary=window.LifeOSPersonalProgress?.goalDeadlineBoundary?.(r.g.goalDeadlineV1),outside=boundary?.ok&&boundary.end!==null&&from.getTime()>=boundary.end;
  const evidence=from.getTime()<=now?measure(r.g,w,from.getTime(),end.getTime()):{minutes:0,outsideDeadline:outside};
  return {day,minutes:evidence.minutes,unavailable:!!evidence.unavailable,outsideDeadline:!!evidence.outsideDeadline};
 });
 if(r.cur.outsideDeadline)return '<div class="gv169-nologs"><strong>Deadline passed · review</strong><span>This goal period is outside the saved deadline.</span></div>';
 if(r.cur.unavailable||days.some(day=>day.unavailable&&!day.outsideDeadline))return '<div class="gv169-nologs"><strong>Daily progress needs review</strong><span>The counting rule or its history could not be verified.</span></div>';
 const highest=Math.max(0,...days.map(day=>day.minutes)),recorded=days.filter(day=>day.minutes>0).length;
 const cells=days.map(({day,minutes,outsideDeadline})=>'<div class="gv164-day" title="'+H(day+' · '+(outsideDeadline?'Outside goal deadline':minutes?fmt(minutes)+' recorded minutes':'No recorded time'))+'"><small>'+day+'</small><i style="--fill:'+(highest?minutes/highest*100:0)+'%"></i><b>'+(minutes?fmt(minutes):'—')+'</b></div>').join('');
 return '<div class="gv164-reading"><strong>Recorded minutes by day</strong><div class="gv164-weekdays">'+cells+'</div><small>'+recorded+(recorded===1?' day':' days')+' with records · Bars compare recorded time. Empty days are unlogged.</small></div>';
}
// Controls address exactly one saved goal and send its displayed revision to
// the canonical save path. Unknown status or duplicate IDs remain reviewable.
function lifecycleControls(r,w){
 const g=r.g,raw=g?.id,id=raw==null?'':String(raw),usable=typeof raw==='string'?!!raw.trim():typeof raw==='number'&&Number.isFinite(raw)&&raw!==0;
 const unique=usable&&(w.goals||[]).filter(item=>item&&item.id!=null&&String(item.id)===id).length===1,state=goalState(g);
 if(!unique||state==='unknown')return '<p class="gv-lifecycle-review">Goal status or identity needs review; the saved record is unchanged.</p>';
 const options=state==='active'?[['paused','Pause goal'],['completed','Mark complete'],['archived','Archive goal']]:state==='paused'?[['active','Resume goal'],['completed','Mark complete'],['archived','Archive goal']]:[['active','Reactivate goal']];
 return '<div class="gv-lifecycle-actions" aria-label="Goal status actions">'+options.map(([next,label])=>'<button type="button" data-gv-lifecycle="'+H(next)+'" data-gv-goal-id="'+H(id)+'" data-gv-goal-revision="'+H(JSON.stringify(g))+'" aria-label="'+H(label+' for '+(g.name||'goal'))+'">'+label+'</button>').join('')+'</div>';
}
function deadlineLabel(g){if(g?.goalDeadlineV1==null||g.goalDeadlineV1==='')return '';let boundary;try{boundary=window.LifeOSPersonalProgress?.goalDeadlineBoundary?.(g.goalDeadlineV1)}catch(_){}return boundary?.ok?'Due '+new Date(boundary.start).toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'}):'Deadline needs review'}
function metadataLabel(g){let state;try{state=window.LifeOSPersonalProgress?.goalMetadataState?.(g)}catch(_){}return !state?.ok?'Goal details need review':state.metadata.priority?state.metadata.priority[0].toUpperCase()+state.metadata.priority.slice(1)+' priority':''}
function metadataNote(g){let state;try{state=window.LifeOSPersonalProgress?.goalMetadataState?.(g)}catch(_){}return state?.ok&&state.metadata.notes?'<p class="gv-goal-notes"><strong>Notes</strong><span>'+H(state.metadata.notes)+'</span></p>':''}
function goalEvidenceDisclosure(r,w,id){
 const pace=paceFor(r),valid=['reached','on_pace','below_pace','no_evidence'].includes(pace.code),from=r.cur?.periodStart,to=r.cur?.periodEnd;
 if(pace.code==='not_started')return '<p class="gv-evidence-note">No progress is counted before this goal starts.</p>';
 if(goalState(r.g)==='paused')return '<p class="gv-evidence-note">Goal paused. Review earlier records in History.</p>';
 if(pace.code==='target_unset')return '<p class="gv-evidence-note">Set a valid target to review counted evidence.</p>';
 if(!valid||!Number.isFinite(from)||!Number.isFinite(to))return '<p class="gv-evidence-note">Recorded evidence needs review before individual entries can be shown.</p>';
 let result;try{result=measure(r.g,w,from,to,{includeEntries:true,limit:goalEvidenceLimits.get(id)||10})}catch(_){}
 if(!result||!Array.isArray(result.entries)||result.records!==r.cur.records||result.value!==r.cur.value)return '<p class="gv-evidence-note">Recorded evidence changed or is unavailable. No records were changed.</p>';
 const entries=result.entries.map(entry=>{
  const source={routine:'Personal log',workout:'Workout record',meal:'Meal record',record:'Saved record'}[entry.kind],meta=[entry.day,entry.amount,source].filter(Boolean).join(' · '),label=H(entry.title),info=H(meta||'Saved record');
  if(entry.kind==='activity'&&entry.id!==null)return '<li><button type="button" data-gv-evidence-session="'+H(entry.id)+'" data-gv-evidence-goal="'+H(id)+'" data-gv-evidence-title="'+H(entry.title)+'" data-gv-evidence-point="'+H(entry.point)+'" aria-label="'+H('Open '+entry.title+' in activity details')+'"><strong>'+label+'</strong><small>'+info+' · Activity details ›</small></button></li>';
  return '<li><div><strong>'+label+'</strong><small>'+info+(entry.kind==='activity'?' · Identifier needs review':'')+'</small></div></li>';
 }).join('');
 const remaining=result.records-result.entries.length;
 const more=remaining>0?'<button type="button" class="gv-evidence-more" data-gv-evidence-more="'+H(id)+'">Show '+Math.min(10,remaining)+' more</button>':'';
 return '<details class="gv-evidence-list" data-gv-goal-evidence="'+H(id)+'" '+(openGoalEvidence.has(id)?'open':'')+'><summary>Evidence · '+result.records+' '+(result.records===1?'entry':'entries')+'</summary>'+(entries?'<ul>'+entries+'</ul>':'<p>No qualifying records in this period. Unlogged activity is unknown.</p>')+more+'<p class="gv-evidence-status" role="status"></p></details>';
}
function card(r,w){const id=String(r.g.id??r.g.name),status=goalState(r.g),pace=paceFor(r),unavailable=['rule_review','deadline_review','evidence_review','status_review','identity_review','unavailable','not_started'].includes(pace.code),actual=unavailable?null:percent(r.cur.value,r.t),p=actual===null?0:progress(r.cur.value,r.t);return '<article class="gv161-card gv161-'+tone(r.g)+(r.cur.unknownDuration?' gv-has-unknown-duration':'')+'" data-gv-card-pace="'+H(pace.code)+'"><div class="gv161-top">'+goalIcon(r.g)+'<div class="gv161-goal-title"><small>'+H((sample(r.g)?'Example · ':'')+(r.g.category||'Goal'))+'</small><h3>'+H(r.g.name)+'</h3>'+(deadlineLabel(r.g)?'<small class="gv-goal-deadline">'+H(deadlineLabel(r.g))+'</small>':'')+(metadataLabel(r.g)?'<small class="gv-goal-priority">'+H(metadataLabel(r.g))+'</small>':'')+(pace.code==='target_unset'?'':'<small class="gv-pace-status" data-gv-pace="'+H(pace.code)+'">'+H(pace.label)+'</small>')+'</div><div class="gv161-ring" '+(actual!==null?'role="progressbar" aria-label="'+H((r.g.name||'Goal')+' progress')+'" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+Math.round(p)+'" aria-valuetext="'+Math.round(actual)+'% of target recorded"':'role="img" aria-label="'+(r.t>0?'Progress unavailable':'Target not set')+'"')+' style="--progress:'+p+'"><b>'+(actual!==null?Math.round(actual)+'%':'—')+'</b></div></div><div class="gv161-metrics"><div><b>'+(unavailable?'—':fmt(r.cur.value))+' / '+targetText(r.t)+'</b><small>'+H(unit(r.g))+' / '+H(periodWord(r.g))+'</small></div><div><b>'+(unavailable?'—':r.cur.records)+'</b><small>saved '+(!unavailable&&r.cur.records===1?'entry':'entries')+'</small></div><div><b>'+(r.cur.minutes?Math.round(r.cur.minutes)+' min':'—')+'</b><small>recorded time</small></div></div>'+(unavailable?'<small class="gv161-target-unset">'+H(pace.code==='not_started'?'Progress starts on the selected date':'Progress needs review')+'</small>':bar(r.cur.value,r.t))+(r.cur.unknownDuration?'<small class="gv-unknown-duration">Duration missing for '+r.cur.unknownDuration+' saved '+(r.cur.unknownDuration===1?'entry':'entries')+'; not counted.</small>':'')+dailyReading(r,w)+'<div class="gv161-foot"><span>'+(status==='paused'?'Paused':status==='unknown'?'Status needs review':pace.code==='not_started'?'Not started':unavailable?'Needs review':r.cur.records?'Recorded progress':'Awaiting evidence')+'</span><button data-v161-detail="'+H(id)+'" aria-label="'+H((expanded===id?'Hide details for ':'Show details for ')+(r.g.name||'goal'))+'">'+(expanded===id?'Less −':'Details ›')+'</button></div>'+(expanded===id?'<div class="gv161-expand"><button type="button" class="gv-open-full-details" data-gv-open-detail="'+H(id)+'" data-gv-goal-revision="'+H(JSON.stringify(r.g))+'">Open full details →</button>'+dayStrip(r,w)+'<div><span>Previous '+H(periodWord(r.g))+'<b>'+fmt(r.prev.value)+(Number.isFinite(r.prev.value)?' '+H(r.prev.unit):'')+'</b></span><span>Average duration<b>'+(r.cur.records&&r.cur.rawMinutes?Math.round(r.cur.rawMinutes/r.cur.records)+' min':'Unavailable')+'</b></span><span>Counted from<b>'+H(r.cur.src)+'</b></span><span>Excluded examples<b>'+(unavailable?'—':r.cur.excluded)+'</b></span></div><p>Only qualifying records count. Overlapping timers count once toward duration; untimed manual entries are added separately, with overlap unknown. Examples and plans are not verified completions.</p>'+goalEvidenceDisclosure(r,w,id)+metadataNote(r.g)+lifecycleControls(r,w)+'<button type="button" data-ms-open="'+H(id)+'" data-gv-goal-revision="'+H(JSON.stringify(r.g))+'">Manage milestones →</button><button type="button" data-v161-edit="'+H(id)+'" data-gv-goal-revision="'+H(JSON.stringify(r.g))+'">Edit goal and counting rule →</button></div>':'')+'</article>'}
function plot(r,w){
 if(!r)return '<p>Create a goal to inspect trends.</p>';
 const pace=paceFor(r);if(pace.code==='not_started')return '<div class="gv168-emptystate" role="status"><strong>'+H(pace.label)+'</strong><p>No completed periods yet.</p></div>';
 const kind=periodKind(r.g),word=periodWord(r.g),plural=periodPlural(r.g),points=Array.from({length:weeks},(_,i)=>periodEvidence(r.g,w,i-weeks));
 const eligible=points.filter(p=>!p.noPeriod),known=eligible.filter(p=>Number.isFinite(p.value)),rules=new Set(known.map(p=>p.ruleKey));if(!eligible.length)return '<div class="gv168-emptystate" role="status"><strong>No completed periods yet</strong><p>Periods before the goal start are not counted.</p></div>';
 if(rules.size>1)return '<div class="gv168-emptystate" role="status"><strong>Goal rules changed</strong><p>Compare saved periods individually; their targets or counting rules differ.</p></div>';
 if(!known.some(p=>p.value>0))return '<div class="gv168-emptystate" role="status"><span class="gv168-emptyicon" aria-hidden="true">▥</span><strong>'+(known.length===eligible.length?'No qualifying records in these '+plural:'Some goal periods need review')+'</strong><p>'+(known.length===eligible.length?'The selected goal has no matching completed entries in this period. This does not mean no activity took place.':'A rule changed during a period or its history could not be verified. Saved records are unchanged.')+'</p><small>Check the activity name, counting rule, or tracking history.</small></div>';
 const max=Math.max(1,...known.map(p=>p.value),...known.map(p=>p.target));
 return '<div class="gv161-plot" role="img" aria-label="'+H(({daily:'Daily',weekly:'Weekly',monthly:'Monthly'})[kind]||'Goal')+' recorded history">'+points.map((p,i)=>'<div class="gv161-col"><b>'+fmt(p.value)+'</b><span>'+(Number.isFinite(p.value)?'<i style="height:'+(p.value/max*100)+'%"></i>':'')+'</span><small>'+({daily:'D',weekly:'W',monthly:'M'}[kind]||'P')+(i-weeks)+'</small></div>').join('')+'</div><p class="gv161-muted">Completed '+H(plural)+' only · '+(known[0].target>0?'target '+targetText(known[0].target)+' '+H(known[0].unit)+'/'+H(word):'no target set')+'. — means the rule needs review. Example data excluded. Matching earlier records may predate the goal, and earlier rules may be unknown.</p>';
}
// The detail screen reuses the overview calculation and guarded edit paths.
// A missing or ambiguous goal never exposes data or writes to another record.
function goalScheduleDetails(goal){
 let state,next;try{state=window.LifeOSPersonalProgress?.goalScheduleState?.(goal);next=window.LifeOSPersonalProgress?.goalScheduleNext?.(goal,Date.now())}catch(_){}
 if(!state?.ok||state.legacy||!next?.ok)return '<div class="gv-detail-schedule"><strong>Schedule needs review</strong><p>Existing recurrence was preserved. No calendar events or reminders are created.</p></div>';
 if(!state.schedule)return '<div class="gv-detail-schedule"><strong>No schedule set</strong><p>Schedule preferences do not create calendar events or reminders.</p></div>';
 const selected=state.schedule,label=selected.mode==='custom'?'Every '+selected.days+' days':selected.mode[0].toUpperCase()+selected.mode.slice(1);
 let day='';if(next.date){const [year,month,date]=next.date.split('-').map(Number),local=new Date(0);local.setFullYear(year,month-1,date);local.setHours(12,0,0,0);day='<p data-goal-next-date="'+H(next.date)+'">Next intended day · '+H(local.toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'}))+'</p>'}else day='<p>'+(next.inactive?'Goal is inactive.':next.ended?'No intended day before the deadline.':'No upcoming day.')+'</p>';
 return '<div class="gv-detail-schedule"><strong>'+H(label)+'</strong>'+day+'<p>Schedule preference only; no calendar events or reminders are created.</p></div>';
}
function goalDetailScreen(r,w){
 const back='<header class="gv-detail-heading"><button type="button" data-gv-detail-back aria-label="Back to goals">←</button><h2>Goal Details</h2></header><p id="gv-detail-status" role="status" hidden></p>';
 if(!r)return back+'<section class="gv-detail-card" role="status"><h3>Goal unavailable</h3><p>This goal changed or its identity needs review. No records were changed.</p></section>';
 const g=r.g,id=String(g.id??g.name),pace=paceFor(r),valid=['reached','on_pace','below_pace','no_evidence'].includes(pace.code),pct=valid?percent(r.cur.value,r.t):null,ring=valid?progress(r.cur.value,r.t):0;
 const priorUnit=r.prev.value===1?({hours:'hour',minutes:'minute',days:'day',sessions:'session'}[r.prev.unit]||r.prev.unit):r.prev.unit;
 const revision=H(JSON.stringify(g)),buttons=[['progress','Progress'],['activity','Activity'],['settings','Settings']].map(([key,label])=>'<button type="button" role="tab" id="gv-goal-tab-'+key+'" aria-controls="gv-goal-detail-panel" tabindex="'+(goalDetailTab===key?'0':'-1')+'" data-gv-detail-tab="'+key+'" aria-selected="'+(goalDetailTab===key)+'">'+label+'</button>').join('');
 const goalHeader='<div class="gv-detail-goal gv161-'+tone(g)+'">'+goalIcon(g)+'<div><h3>'+H(g.name||'Goal')+'</h3><p>'+targetText(r.t)+' '+H(unit(g))+' per '+H(periodWord(g))+'</p></div><span>'+H(pace.label)+'</span></div>';
 let content='';
 if(goalDetailTab==='progress'){
  let milestones;try{milestones=window.LifeOSPersonalProgress?.goalMilestoneState?.(g)}catch(_){}
  let list='<p>No milestones yet.</p>';
  if(!milestones?.ok||!Array.isArray(milestones.items))list='<p>Milestones need review. Saved records are unchanged.</p>';
  else if(milestones.items.length){list='<ul>'+milestones.items.slice(0,4).map(item=>{let state;try{state=window.LifeOSPersonalProgress?.goalMilestoneProgress?.(g,item,r.cur,Date.now())}catch(_){}const label=state?.label||'Milestone needs review',done=['manual_complete','recorded_reached'].includes(state?.code);return '<li><span class="gv-detail-milestone-icon" aria-hidden="true">'+(done?'✓':'○')+'</span><strong>'+H(item.title)+'</strong><small>'+H(label)+'</small></li>'}).join('')+'</ul>'+(milestones.items.length>4?'<p>'+H(milestones.items.length-4)+' more in Manage milestones.</p>':'')}
  content='<section class="gv-detail-card gv-detail-summary"><div class="gv-detail-ring" role="img" aria-label="'+(pct===null?'Progress unavailable':Math.round(pct)+'% of target recorded')+'" style="--progress:'+ring+'"><div><strong>'+(pct===null?'—':Math.round(pct)+'%')+'</strong><small>Progress</small></div></div><div class="gv-detail-metrics"><div><strong>'+(valid?fmt(r.cur.value):'—')+' / '+targetText(r.t)+'</strong><small>'+H(unit(g))+' this '+H(periodWord(g))+'</small></div><div><strong>'+(valid?r.cur.records:'—')+'</strong><small>Qualifying '+(valid&&r.cur.records===1?'entry':'entries')+'</small></div><div><strong>'+(Number.isFinite(r.prev.value)?fmt(r.prev.value)+' '+H(priorUnit):'—')+'</strong><small>Previous '+H(periodWord(g))+' recorded</small></div></div></section><section class="gv-detail-card"><h3>Recorded progress</h3><div class="gv161-chart">'+plot(r,w)+'</div></section><section class="gv-detail-card gv-detail-milestones"><div class="gv-detail-section-title"><h3>Milestones</h3><button type="button" data-ms-open="'+H(id)+'" data-gv-goal-revision="'+revision+'">Manage</button></div>'+list+'</section>';
 }else if(goalDetailTab==='activity'){
  content='<section class="gv-detail-card"><h3>Qualifying activity</h3><p>Only saved evidence for this goal and period is shown. Missing records are unknown.</p>'+goalEvidenceDisclosure(r,w,id)+'</section>';
 }else{
  content='<section class="gv-detail-card gv-detail-settings"><h3>Goal settings</h3><p>Review the saved target, counting rule and goal status.</p>'+goalScheduleDetails(g)+metadataNote(g)+lifecycleControls(r,w)+'<button type="button" data-v161-edit="'+H(id)+'" data-gv-goal-revision="'+revision+'">Edit goal and counting rule</button><button type="button" data-ms-open="'+H(id)+'" data-gv-goal-revision="'+revision+'">Manage milestones</button><button type="button" data-gv-detail-history>View goal history</button></section>';
 }
 return back+goalHeader+'<nav class="gv-detail-tabs" role="tablist" aria-label="Goal details sections">'+buttons+'</nav><div id="gv-goal-detail-panel" role="tabpanel" aria-labelledby="gv-goal-tab-'+goalDetailTab+'">'+content+'</div>';
}
function milestonesOverview(rs,w){
 const model=window.LifeOSPersonalProgress,at=Date.now();let manual=0,manualDone=0,recorded=0,recordedDone=0,upcoming=0,monthDone=0,unknownDates=0,valid=typeof model?.goalMilestoneState==='function'&&typeof model?.goalMilestoneProgress==='function',monthValid=typeof model?.goalMilestoneMonth==='function',review=false;
 if(valid)for(const r of rs.filter(row=>!sample(row.g))){
  let state;try{state=model.goalMilestoneState(r.g)}catch(_){}const id=r.g?.id,usable=typeof id==='string'&&id.trim()||typeof id==='number'&&Number.isFinite(id)&&id!==0;
  if(!state?.ok||!Array.isArray(state.items)||state.items.length&&(!usable||(w.goals||[]).filter(g=>g&&String(g.id)===String(id)).length!==1)){valid=false;break}
  if(monthValid){let month;try{month=model.goalMilestoneMonth(r.g,at)}catch(_){}if(!month?.ok||!Number.isSafeInteger(month.completedThisMonth)||month.completedThisMonth<0||!Number.isSafeInteger(month.unknownDates)||month.unknownDates<0||month.completedThisMonth+month.unknownDates>state.items.length)monthValid=false;else{monthDone+=month.completedThisMonth;unknownDates+=month.unknownDates}}
  for(const item of state.items){if(item.thresholdV1===undefined){manual++;if(item.completed)manualDone++}else{recorded++;let result;try{result=model.goalMilestoneProgress(r.g,item,r.cur,at)}catch(_){}if(!result||!['recorded_reached','recorded_progress','no_evidence','not_started'].includes(result.code))review=true;else if(result.code==='recorded_reached')recordedDone++;else if(result.code==='not_started')upcoming++}}
 }
 const details=[];if(manual)details.push(manualDone+' / '+manual+' manually completed');if(recorded)details.push(review?'Recorded thresholds need review':recordedDone+' / '+recorded+' recorded thresholds reached'+(upcoming?' · '+upcoming+' not started':''));
 const monthly=valid&&manual?(monthValid?monthDone+' current completion'+(monthDone===1?'':'s')+' dated this month'+(unknownDates?' · '+unknownDates+' completion date'+(unknownDates===1?'':'s')+' unknown':''):'Completion dates need review'):'';
 return '<section class="gv-milestone-summary" aria-label="Milestones"><div><h3>Milestones</h3><small>'+(valid?(details.length?H(details.join(' · ')):'No milestones yet'):'Milestones need review')+'</small>'+(monthly?'<small class="gv-milestone-month">'+H(monthly)+'</small>':'')+'</div><button type="button" data-ms-view>Choose goal →</button></section>';
}
let milestoneDialog=null,milestoneState=null,milestoneReturnFocus=null,inlineMilestoneState=null,inlineMilestoneLimit=3;
// A milestone draft is separate from the surrounding goal draft and never saved implicitly.
function inlineMainSignature(form){return JSON.stringify([...form.querySelectorAll('input,select,textarea')].filter(field=>!field.closest('#goalExistingMilestones')).map(field=>[field.id,field.value,field.checked]));}
window.lifeosEditorMilestoneDraft=function(){
 const state=inlineMilestoneState,panel=E('goalExistingMilestoneList')?.querySelector('[data-gv-inline-milestone]');
 if(!state||!panel||state.form.lifeosGoalEdit!==state.edit)return null;
 const name=panel.querySelector('[data-gv-inline-name]'),threshold=panel.querySelector('[data-gv-inline-threshold]');
 return {id:state.id,title:name?.value||'',threshold:threshold?.value||'',badThreshold:!!threshold?.validity.badInput};
};
window.lifeosResetInlineMilestoneDraft=function(){inlineMilestoneState=null;inlineMilestoneLimit=3};
window.lifeosRenderEditorMilestones=function(){
 const form=E('goalForm'),list=E('goalExistingMilestoneList');if(!form?.lifeosGoalEdit||!list)return;
 if(inlineMilestoneState?.form===form&&inlineMilestoneState.edit===form.lifeosGoalEdit&&list.querySelector('[data-gv-inline-milestone]'))return;
 let state;try{state=window.LifeOSPersonalProgress?.goalMilestoneState?.(JSON.parse(form.lifeosGoalEdit.expected))}catch(_){}
 list.replaceChildren();if(!state?.ok||!Array.isArray(state.items)){const item=document.createElement('li');item.textContent='Milestones need review.';list.append(item);return}
 if(!state.items.length){const item=document.createElement('li');item.textContent='No saved milestones yet.';list.append(item);return}
 for(const row of state.items.slice(0,inlineMilestoneLimit)){
  const item=document.createElement('li'),label=document.createElement('span'),button=document.createElement('button');item.className='gv-inline-ms-row';
  label.textContent=row.title+' · '+(row.thresholdV1?'Recorded threshold '+row.thresholdV1.value:row.completed?'Manually completed':'Not manually completed');
  button.type='button';button.dataset.gvInlineEdit=row.id;button.setAttribute('aria-label','Edit milestone '+row.title);button.textContent='Edit';item.append(label,button);list.append(item);
 }
 if(state.items.length>inlineMilestoneLimit){const item=document.createElement('li'),button=document.createElement('button');button.type='button';button.dataset.gvInlineMore='1';button.textContent='Show '+Math.min(10,state.items.length-inlineMilestoneLimit)+' more';item.append(button);list.append(item)}
};
function finishInlineMilestone(state){
 const form=state.form;if(form.lifeosGoalEdit===state.edit)form.lifeosGoalDraftDirty=state.wasDirty||inlineMainSignature(form)!==state.mainAtOpen;
 inlineMilestoneState=null;window.lifeosRenderEditorMilestones?.();
}
function beginInlineMilestone(button){
 const form=E('goalForm'),edit=form?.lifeosGoalEdit,status=E('goalFormStatus');if(inlineMilestoneState){if(status)status.textContent='Save or cancel the milestone edit first.';return}
 if(!edit||form.lifeosGoalSaving||!root.classList.contains('gv163-editing')||root.classList.contains('gv169-reviewing')){if(status)status.textContent='Goal editor needs review. No records were changed.';return}
 let goal,state;try{const matches=(read().goals||[]).filter(g=>g&&g.id!=null&&String(g.id)===edit.id);goal=matches[0];state=window.LifeOSPersonalProgress?.goalMilestoneState?.(goal);if(matches.length!==1||JSON.stringify(goal)!==edit.expected||!state?.ok||!Array.isArray(state.items))throw Error()}catch(_){if(status)status.textContent='Goal or milestone changed. No records were changed.';return}
 const found=state.items.filter(item=>item.id===button.dataset.gvInlineEdit);if(found.length!==1){if(status)status.textContent='Milestone identity needs review. No records were changed.';return}
 const item=found[0],panel=document.createElement('div');panel.dataset.gvInlineMilestone=item.id;panel.className='gv-inline-ms-editor';panel.innerHTML='<label>Milestone name<input class="field" data-gv-inline-name maxlength="120"></label><label>Recorded threshold (optional)<input class="field" data-gv-inline-threshold type="number" min="0.01" max="1000000" step="any" inputmode="decimal" placeholder="Manual if empty"></label><div><button type="button" data-gv-inline-save>Save milestone</button><button type="button" data-gv-inline-cancel>Cancel</button></div><p role="status"></p>';
 panel.querySelector('[data-gv-inline-name]').value=item.title;panel.querySelector('[data-gv-inline-threshold]').value=item.thresholdV1?.value??'';
 inlineMilestoneState={form,edit,id:item.id,expected:edit.expected,wasDirty:!!form.lifeosGoalDraftDirty,mainAtOpen:inlineMainSignature(form),pending:false};button.closest('li').append(panel);if(status)status.textContent='';panel.querySelector('[data-gv-inline-name]').focus();
}
async function saveInlineMilestone(){
 const state=inlineMilestoneState,draft=window.lifeosEditorMilestoneDraft(),panel=E('goalExistingMilestoneList')?.querySelector('[data-gv-inline-milestone]'),notice=panel?.querySelector('[role="status"]');if(!state||!draft||!notice||state.pending)return;
 const raw=draft.threshold.trim(),number=raw?Number(raw):null;if(!draft.title.trim()||draft.title.trim().length>120){notice.textContent='Enter a milestone name of up to 120 characters.';return}if(draft.badThreshold||number!==null&&(!Number.isFinite(number)||number<=0||number>1000000)){notice.textContent='Enter a valid positive threshold or leave it empty.';return}
 const original=JSON.stringify(draft),main=inlineMainSignature(state.form),epoch=goalViewEpoch,controls=[...panel.querySelectorAll('[data-gv-inline-save],[data-gv-inline-cancel]')];state.pending=true;controls.forEach(button=>button.disabled=true);let result;
 try{result=typeof window.lifeosChangeGoalMilestone==='function'?await window.lifeosChangeGoalMilestone(state.edit.id,state.expected,'rename',{id:state.id,title:draft.title,threshold:draft.threshold},()=>inlineMilestoneState===state&&state.form.isConnected&&state.form.lifeosGoalEdit===state.edit&&state.edit.expected===state.expected&&!state.form.lifeosGoalSaving&&document.body.dataset.lifeosView==='goals'&&root.classList.contains('gv163-editing')&&!root.classList.contains('gv169-reviewing')&&goalViewEpoch===epoch&&JSON.stringify(window.lifeosEditorMilestoneDraft())===original&&inlineMainSignature(state.form)===main):{ok:false,message:'Milestone editing is unavailable. No records were changed.'}}catch(_){result={ok:false,message:'The milestone change could not be verified. Review your records.'}}state.pending=false;controls.forEach(button=>{if(button.isConnected)button.disabled=false});
 if(inlineMilestoneState!==state)return;if(!result.ok){notice.textContent=result.message||'No milestone was changed.';return}
 if(result.goal&&state.form.lifeosGoalEdit===state.edit&&state.edit.expected===state.expected&&sameGoalExceptMilestones(JSON.parse(state.expected),result.goal))state.edit.expected=JSON.stringify(result.goal);
 finishInlineMilestone(state);const status=E('goalFormStatus');if(status)status.textContent=result.message||'No milestone changes to save.';
}
function sameGoalExceptMilestones(a,b){try{const clean=value=>{const copy={...value};delete copy.goalMilestonesV1;delete copy.goalMilestoneHistoryV1;return JSON.stringify(copy)};return clean(a)===clean(b)}catch(_){return false}}

function closeMilestones(){if(!milestoneDialog)return;milestoneDialog.hidden=true;if(milestoneReturnFocus?.isConnected)milestoneReturnFocus.focus()}
function drawMilestoneDialog(goal){
 const model=window.LifeOSPersonalProgress;let state;try{state=model?.goalMilestoneState?.(goal)}catch(_){}if(!state?.ok||!Array.isArray(state.items))return;
 const editing=state.items.find(item=>item.id===milestoneState.editing),evidence=periodEvidence(goal,read(),0),progressFor=item=>{try{return model.goalMilestoneProgress?.(goal,item,evidence,Date.now())||{code:'review',label:'Milestone needs review'}}catch(_){return {code:'review',label:'Milestone needs review'}}};
 const controls=item=>{if(item.thresholdV1===undefined)return '<button type="button" class="gv-ms-toggle" data-ms-action="toggle" data-ms-id="'+H(item.id)+'" data-ms-next="'+(!item.completed)+'" aria-label="'+H((item.completed?'Mark incomplete: ':'Mark complete: ')+item.title)+'" aria-pressed="'+item.completed+'">'+(item.completed?'✓':'○')+'</button>';const result=progressFor(item);return '<span class="gv-ms-automatic" role="img" aria-label="'+H(result.label)+'">'+(result.code==='recorded_reached'?'✓':'—')+'</span>'};
 const status=item=>{if(item.thresholdV1===undefined)return '';const result=progressFor(item);let changed=false,ruleReady=false;try{if(typeof model.goalRuleSnapshot==='function'){changed=JSON.stringify(model.goalRuleSnapshot(item.thresholdV1.rule))!==JSON.stringify(model.goalRuleSnapshot(goal));ruleReady=true}}catch(_){}return '<small class="gv-ms-evidence">'+H(item.thresholdV1.value)+' '+H(unit(item.thresholdV1.rule))+' / '+H(periodWord(item.thresholdV1.rule))+' · '+H(ruleReady?result.label:'Counting rule needs review')+(ruleReady&&Number.isFinite(result.percent)?' · '+Math.round(result.percent)+'%':'')+'</small>'+(changed?'<button type="button" data-ms-action="rebind" data-ms-id="'+H(item.id)+'" aria-label="'+H('Use current rule for '+item.title)+'">Use current rule</button>':'')};
 milestoneDialog.innerHTML='<div class="gv-ms-sheet" role="dialog" aria-modal="true" aria-labelledby="gv-ms-heading"><header><div><h2 id="gv-ms-heading">Milestones</h2><p>'+H(goal.name||'Goal')+'</p></div><button type="button" data-ms-close aria-label="Close milestones">×</button></header><p class="gv-ms-note">Mark milestones yourself or set a threshold from recorded evidence. Missing logs remain unknown.'+(milestoneState.editorBinding?' Milestone changes save separately and use the saved goal rule, not unsaved form changes.':'')+'</p><ul class="gv-ms-list">'+(state.items.length?state.items.map(item=>'<li>'+controls(item)+'<span>'+H(item.title)+status(item)+'</span><button type="button" data-ms-action="edit" data-ms-id="'+H(item.id)+'" aria-label="'+H('Edit '+item.title)+'">Edit</button><button type="button" data-ms-action="remove" data-ms-id="'+H(item.id)+'" aria-label="'+H('Delete '+item.title)+'">×</button></li>').join(''):'<li class="gv-ms-empty">No milestones yet.</li>')+'</ul><form id="gv-ms-form"><label for="gv-ms-title">'+(editing?'Edit milestone':'New milestone')+'</label><input id="gv-ms-title" maxlength="120" required value="'+H(editing?.title||'')+'" placeholder="e.g. Complete four sessions"><label for="gv-ms-threshold">Recorded threshold (optional · '+H(unit(editing?.thresholdV1?.rule||goal))+' / '+H(periodWord(editing?.thresholdV1?.rule||goal))+')</label><input id="gv-ms-threshold" type="number" min="0.01" max="1000000" step="any" inputmode="decimal" value="'+H(editing?.thresholdV1?.value??'')+'" placeholder="Leave empty for manual completion"><div><button type="submit">'+(editing?'Save milestone':'Add milestone')+'</button>'+(editing?'<button type="button" data-ms-discard>Discard draft</button>':'')+'</div></form><p id="gv-ms-status" role="status"></p></div>';
 return true;
}
function openMilestones(id,expected,editorBinding=null){
 const goals=read().goals||[],matches=goals.filter(g=>g&&g.id!=null&&String(g.id)===id),goal=matches[0],status=editorBinding?E('goalFormStatus'):currentGoalStatus();
 let state;try{state=window.LifeOSPersonalProgress?.goalMilestoneState?.(goal)}catch(_){}if(matches.length!==1||JSON.stringify(goal)!==expected||!state?.ok||!Array.isArray(state.items)){if(status){status.hidden=false;status.textContent='Goal or milestone history needs review. No records were changed.'}return}
 const draft=(E('gv-ms-title')?.value||'')+(E('gv-ms-threshold')?.value||'');
 if(milestoneState&&draft){if(editorBinding&&milestoneState.id===id&&milestoneState.expected===expected)milestoneState.editorBinding=editorBinding;milestoneDialog.hidden=false;E('gv-ms-status').textContent=milestoneState.id===id?'Your milestone draft is still available.':'Your draft was kept. Save or discard it before choosing another goal.';E('gv-ms-title').focus();return}
 milestoneReturnFocus=document.activeElement;milestoneState={id,expected,editing:null,pending:false,editorBinding};if(!drawMilestoneDialog(goal)){if(status){status.hidden=false;status.textContent='Goal or milestone history needs review. No records were changed.'}return}milestoneDialog.hidden=false;E('gv-ms-title').focus();
}
async function saveMilestone(operation,input){
 const state=milestoneState,field=E('gv-ms-title'),draft=field?.value||'',thresholdDraft=E('gv-ms-threshold')?.value||'',notice=E('gv-ms-status');if(!state||state.pending)return;
 if(operation!=='add'&&operation!=='rename'&&(draft||thresholdDraft)){notice.textContent='Save or clear the milestone draft first.';field.focus();return}
 const previousExpected=state.expected;state.pending=true;let result;try{result=typeof window.lifeosChangeGoalMilestone==='function'?await window.lifeosChangeGoalMilestone(state.id,state.expected,operation,input,()=>milestoneState===state&&!milestoneDialog.hidden&&document.body.dataset.lifeosView==='goals'&&(E('gv-ms-title')?.value||'')===draft&&(E('gv-ms-threshold')?.value||'')===thresholdDraft):{ok:false,message:'Milestone editing is unavailable. No records were changed.'}}catch(_){result={ok:false,message:'The milestone change could not be verified. Review your records.'}}state.pending=false;
 if(milestoneState!==state)return;if(!result.ok){notice.textContent=result.message||'No milestone was changed.';return}state.expected=JSON.stringify(result.goal||JSON.parse(state.expected));const binding=state.editorBinding;if(binding&&result.goal&&document.body.dataset.lifeosView==='goals'&&root.classList.contains('gv163-editing')&&binding.form.lifeosGoalEdit===binding.edit&&binding.edit.expected===previousExpected&&sameGoalExceptMilestones(JSON.parse(previousExpected),result.goal)){binding.edit.expected=state.expected;window.lifeosRenderEditorMilestones?.()}state.editing=null;drawMilestoneDialog(result.goal||JSON.parse(state.expected));E('gv-ms-status').textContent=result.message||'No changes to save.';render();E('gv-ms-title').focus();
}
function initMilestones(){
 milestoneDialog=document.createElement('div');milestoneDialog.className='gv-ms-overlay';milestoneDialog.hidden=true;document.body.appendChild(milestoneDialog);
 milestoneDialog.addEventListener('click',e=>{if(e.target.closest('[data-ms-close]')){closeMilestones();return}if(e.target.closest('[data-ms-discard]')){milestoneState.editing=null;drawMilestoneDialog(JSON.parse(milestoneState.expected));E('gv-ms-title').focus();return}const action=e.target.closest('[data-ms-action]');if(!action)return;const id=action.dataset.msId;if(action.dataset.msAction==='edit'){const field=E('gv-ms-title');if(field?.value||E('gv-ms-threshold')?.value){E('gv-ms-status').textContent='Save or clear the milestone draft first.';field.focus();return}milestoneState.editing=id;drawMilestoneDialog(JSON.parse(milestoneState.expected));E('gv-ms-title').focus();return}saveMilestone(action.dataset.msAction,{id,completed:action.dataset.msNext==='true'})});
 milestoneDialog.addEventListener('submit',e=>{if(e.target.id!=='gv-ms-form')return;e.preventDefault();const title=E('gv-ms-title').value,threshold=E('gv-ms-threshold').value;saveMilestone(milestoneState.editing?'rename':'add',{id:milestoneState.editing,title,threshold})});
 milestoneDialog.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();closeMilestones();return}if(e.key==='Tab'){const controls=[...milestoneDialog.querySelectorAll('button,input')].filter(n=>!n.disabled&&n.getClientRects().length),first=controls[0],last=controls[controls.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus()}}});
}
function render(){if(!root||document.body.dataset.lifeosView!=='goals')return;
 const focusedElement=document.activeElement,focusedMarkup=root.contains(focusedElement)&&focusedElement.matches?.('button,input,select,textarea,summary,a[href]')?focusedElement.outerHTML:null;
 const disclosure=E('gv-improve-two-periods'),chartDetails=E('gv-history-achievement-details'),dailyDetails=E('gv-history-daily');if(disclosure)showImprovePeriods=disclosure.open;if(chartDetails)historyChartDetails=chartDetails.open;if(dailyDetails)historyDailyOpen=dailyDetails.open;for(const month of root.querySelectorAll('#gv-history-periods details[data-gv-month-key]')){if(month.open)openHistoryMonths.add(month.dataset.gvMonthKey);else openHistoryMonths.delete(month.dataset.gvMonthKey)}const w=read(),rs=rows(w),put=(k,s)=>E('gv161-'+k).innerHTML=s;

root.querySelector('nav').innerHTML=[['overview','Overview'],['improve','Improve'],['history','History']].map(([name,label])=>'<button type="button" role="tab" data-v161-tab="'+name+'" aria-selected="'+(tab===name)+'">'+label+'</button>').join('');
// A weekly summary counts only real goals with valid saved targets. It
// describes recorded evidence; missing activity is never treated as failure.
const real=rs.filter(r=>!sample(r.g)),unknownStatus=real.some(r=>goalState(r.g)==='unknown'),activeGoals=real.filter(r=>goalState(r.g)==='active'),valid=activeGoals.filter(r=>r.t>0&&paceFor(r).code!=='not_started'),assessments=valid.map(paceFor),modelUnavailable=assessments.some(x=>x.code==='unavailable'),invalidRule=assessments.some(x=>x.code==='rule_review'),deadlineReview=assessments.some(x=>x.code==='deadline_review'),invalidEvidence=assessments.some(x=>x.code==='evidence_review'),statusReview=assessments.some(x=>x.code==='status_review'),identityReview=!goalIdentityState(w).ok,summaryUnavailable=unknownStatus||identityReview||statusReview||modelUnavailable||invalidRule||deadlineReview||invalidEvidence,qualified=activeGoals.filter(r=>r.cur.records>0).length,met=assessments.filter(x=>x.code==='reached').length,completion=!summaryUnavailable&&valid.length?Math.round(met/valid.length*100):null,visible=rs.filter(r=>!['completed','archived'].includes(goalState(r.g))),onPace=assessments.filter(x=>['on_pace','reached'].includes(x.code)).length,belowPace=assessments.filter(x=>x.code==='below_pace').length,paused=real.filter(r=>goalState(r.g)==='paused').length;
put('overview','<section class="gv-week-summary"><div class="gv-summary-ring" role="img" aria-label="'+(unknownStatus||statusReview?'Goal status needs review':identityReview?'Goal identities need review':modelUnavailable?'Goal checks unavailable':invalidRule?'Goal counting rule needs review':deadlineReview?'Goal deadline needs review':invalidEvidence?'Recorded goal evidence needs review':completion===null?'No valid targets available':met+' of '+valid.length+' valid targets reached from recorded evidence')+'" style="--gv-summary-progress:'+(completion??0)+'"><b>'+(completion===null?'—':completion+'%')+'</b><small>Targets<br>reached</small></div><div class="gv-summary-content"><h2>'+H(activeGoals.some(r=>periodKind(r.g)!=='weekly')?'Current periods':'This week')+'</h2><p>'+(unknownStatus?'Some goal statuses need review':statusReview?'Goal status needs review':identityReview?'Goal identities need review':modelUnavailable?'Goal checks unavailable':invalidRule?'Goal counting rule needs review':deadlineReview?'Goal deadline needs review':invalidEvidence?'Recorded goal evidence needs review':completion===null?'No valid targets set':met+' / '+valid.length+' valid targets reached')+'</p><div class="gv161-kpis gv165-kpis"><div data-goal-kpi="on-pace"><b>'+(summaryUnavailable||!valid.length?'—':onPace)+'</b><span>On pace</span></div><div data-goal-kpi="below-pace"><b>'+(summaryUnavailable||!valid.length?'—':belowPace)+'</b><span>Below pace</span></div><div data-goal-kpi="paused"><b>'+(unknownStatus||identityReview?'—':paused)+'</b><span>Paused</span></div></div><small>'+(summaryUnavailable?'Recorded evidence needs review':'Recorded evidence: '+qualified+' goal'+(qualified===1?'':'s'))+'; unlogged progress is unknown.</small>'+(identityReview?'<button type="button" class="gv-identity-recovery" data-gv-app-settings>Open settings &amp; data →</button>':'')+'</div></section><div class="gv161-heading gv165-heading"><h3>Your goals <small>('+real.length+' saved)</small></h3><button data-v161-add="1">Edit / Add →</button></div><div class="gv161-grid gv165-grid">'+(visible.length?visible.map(r=>card(r,w)).join(''):'<div class="gv165-empty">'+(rs.length?'No active goals. Review saved goals or add a goal.':'No goals yet. Add your first goal to begin.')+'</div>')+'</div>'+milestonesOverview(rs,w)+'<div class="gv165-next"><b>Next step</b><span>'+(activeGoals.find(r=>r.t>r.cur.value)?'Review '+H(activeGoals.find(r=>r.t>r.cur.value).g.name)+' or add a completed activity.':'Review your results and choose a new priority.')+'</span><button data-v161-tab="improve">Improve →</button></div>');
// Improve uses the same measured targets as Overview. Unlogged progress remains unknown.
// A period without qualifying records is unknown, not a measured zero.
function pastRecordedPart(row,key,offset,withTarget){const p=row[key],label=H(pastLabel(row.g,offset));let content;if(p.noPeriod)content='<strong>Before goal start</strong>';else if(p.unavailable||!Number.isFinite(p.value))content='<strong>Needs review</strong>';else if(!p.records)content='<strong>No qualifying records</strong>';else content='<strong>'+fmt(p.value)+(withTarget?' <em>/ '+targetText(p.target)+' '+H(p.unit)+'</em>':' <em>'+H(p.unit)+'</em>')+'</strong>'+bar(p.value,p.target);return '<div><small>'+label+'</small>'+content+'</div>'}
const previousGoalReviews=identityReview?'<p class="gv-improve-empty">Goal identities need review before previous periods can be attributed.</p>':rs.map(r=>{const delta=r.prev.value-r.old.value,hasBoth=r.prev.records>0&&r.old.records>0,comparable=Number.isFinite(delta)&&r.prev.ruleKey===r.old.ruleKey,noted=r.old.noPeriod&&r.prev.noPeriod?'No completed periods yet':r.old.noPeriod||r.prev.noPeriod?'Not enough completed periods':!comparable?'Goal rules differ or need review':!hasBoth?'Not enough recorded evidence':delta>0?'Recorded progress increased':delta<0?'Recorded progress decreased':'Progress steady';return '<article class="gv162-reviewcard gv161-'+tone(r.g)+'"><div class="gv162-reviewhead"><b>'+H((sample(r.g)?'Example · ':'')+r.g.name)+'</b><span>Recorded totals</span></div><div class="gv162-compare">'+pastRecordedPart(r,'old',-2,false)+pastRecordedPart(r,'prev',-1,false)+'</div><div class="gv162-reviewbottom"><span>'+noted+'</span><button data-v161-goal="'+H(String(r.g.id??r.g.name))+'">Explore ↗</button></div></article>'}).join('');
const observedGoals=summaryUnavailable?[]:valid.filter(r=>r.cur.records>0&&['reached','on_pace','below_pace'].includes(paceFor(r).code)),insightGoals=observedGoals.slice(0,3),improvePeriod=activeGoals.some(r=>periodKind(r.g)!=='weekly')?'Current periods':'This week',summaryText=summaryUnavailable?'Goal evidence needs review':completion===null?'No valid active targets':met+' / '+valid.length+' targets reached from recorded evidence';
// Daily values belong to one selected goal; different units are never combined.
const dailyGoal=activeGoals.find(r=>String(r.g.id??r.g.name)===improveDailyGoal)||activeGoals[0];
const planRecovery=(()=>{try{return window.LifeOSPlanConcept?.recoveryOverview?.(w,Date.now())||null}catch(_){return null}})(),proposal=planRecovery?.recoveryAvailable?planRecovery.proposal:null,recoveryMessage=!planRecovery?.recoveryAvailable?'Commitment review is unavailable; saved records are unchanged.':planRecovery.open.length+' confirmed '+(planRecovery.open.length===1?'shortfall':'shortfalls')+' · '+planRecovery.unknown.length+' unverified '+(planRecovery.unknown.length===1?'commitment':'commitments')+'. Unverified does not mean missed.';
const suggestionHtml=proposal?(()=>{const minutes=Math.round(proposal.durationMs/60000),duration=minutes>=60?Math.floor(minutes/60)+'h'+(minutes%60?' '+minutes%60+'m':''):minutes+'m',when=new Date(proposal.startAt).toLocaleString(undefined,{weekday:'short',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}),reason=proposal.reason==='explicitly-skipped'?'marked skipped':'recorded time below plan';return '<article class="gv-improve-suggestion"><div><strong>'+H(proposal.name)+'</strong><span>Possible '+H(duration)+' · '+H(when)+' · '+H(reason)+'</span></div><button type="button" data-gv-recovery-suggestion="'+H(proposal.id)+'" data-gv-recovery-revision="'+H(JSON.stringify(proposal))+'" aria-label="'+H('Review recovery suggestion for '+proposal.name)+'">Review ›</button></article>'})():'<p class="gv-improve-empty">'+(!planRecovery?.recoveryAvailable?'Scheduling evidence needs review.':planRecovery.open.length?'No suitable recovery time is suggested yet.':'No evidence-backed schedule changes yet.')+'</p>';
const goalInsight=r=>{const pace=paceFor(r),label=pace.code==='reached'?'Target reached':pace.code==='below_pace'?'Below recorded pace':'On recorded pace',detail=fmt(r.cur.value)+' / '+targetText(r.t)+' '+unit(r.g)+' recorded per '+periodWord(r.g);return '<article class="gv-improve-insight">'+goalIcon(r.g)+'<div><strong>'+H(r.g.name)+'</strong><span>'+H(label)+' · '+H(detail)+'</span></div><button type="button" data-v161-goal="'+H(String(r.g.id??r.g.name))+'" aria-label="'+H('Review '+r.g.name)+'">Review ›</button></article>'};
const progressGoal=r=>{const pace=paceFor(r),available=['reached','on_pace','below_pace','no_evidence'].includes(pace.code),value=available?fmt(r.cur.value)+' / '+targetText(r.t)+' '+unit(r.g):pace.label;return '<button type="button" class="gv-improve-progress-row" data-v161-goal="'+H(String(r.g.id??r.g.name))+'" aria-label="'+H('Review goal '+r.g.name)+'">'+goalIcon(r.g)+'<span><strong>'+H(r.g.name)+'</strong><small>'+H(value)+'</small>'+(available?bar(r.cur.value,r.t):'')+'</span><b>›</b></button>'};
put('improve','<section class="gv-improve-summary"><div class="gv-summary-ring" role="img" aria-label="'+H(summaryText)+'" style="--gv-summary-progress:'+(completion??0)+'"><b>'+(completion===null?'—':completion+'%')+'</b><small>Targets<br>reached</small></div><div class="gv-summary-content"><h2>Recorded goal targets · '+H(improvePeriod)+'</h2><p>'+H(summaryText)+'</p><div class="gv161-kpis gv165-kpis"><div><b>'+(summaryUnavailable||!valid.length?'—':onPace)+'</b><span>On pace</span></div><div><b>'+(summaryUnavailable||!valid.length?'—':belowPace)+'</b><span>Below pace</span></div><div><b>'+(unknownStatus||identityReview?'—':paused)+'</b><span>Paused</span></div></div><small>Unlogged progress is unknown.</small></div></section>'+
 '<section class="gv-improve-panel gv-improve-daily" id="gv-improve-daily"><header><h3>Daily progress</h3>'+(identityReview||!dailyGoal?'':'<label><span class="gv-sr-only">Goal for daily progress</span><select id="gv-improve-daily-goal" aria-label="Goal for daily progress">'+activeGoals.map(r=>'<option value="'+H(String(r.g.id??r.g.name))+'" '+(r===dailyGoal?'selected':'')+'>'+H(r.g.name)+'</option>').join('')+'</select></label>')+'</header>'+(identityReview?'<p class="gv-improve-empty">Goal identities need review before daily progress is shown.</p>':dailyGoal?dayStrip(dailyGoal,w):'<p class="gv-improve-empty">No active goals to review.</p>')+'</section>'+
 '<section class="gv-improve-panel gv-improve-insights"><header><h3>Recorded insights</h3><span>'+insightGoals.length+' shown</span></header>'+(insightGoals.length?insightGoals.map(goalInsight).join(''):'<p class="gv-improve-empty">'+(summaryUnavailable?'Goal evidence needs review before insights are shown.':'No recorded insights yet. Missing logs do not mean a missed goal.')+'</p>')+'</section>'+
 '<section class="gv-improve-panel gv-improve-suggestions"><header><h3>Suggested schedule changes</h3></header>'+suggestionHtml+'<p data-gv-recovery-status role="status" hidden></p></section>'+
 '<section class="gv-improve-panel gv-improve-planning"><header><h3>Recovery &amp; commitments</h3></header><p>'+H(recoveryMessage)+' Nothing changes without approval.</p><button type="button" data-gv-review-plans>Review plans</button></section>'+
 '<section class="gv-improve-panel gv-improve-progress" id="gv-improve-progress"><header><h3>Goal progress</h3><span>'+H(improvePeriod)+'</span></header>'+(identityReview?'<p class="gv-improve-empty">Goal identities need review before individual actions are shown.</p>':activeGoals.length?activeGoals.map(progressGoal).join(''):'<p class="gv-improve-empty">No active goals to review.</p>')+'</section>'+
 '<details class="gv-improve-previous" id="gv-improve-two-periods" '+(showImprovePeriods?'open':'')+'><summary>Compare previous periods</summary><p>Only recorded evidence is compared; changed rules need review.</p><div class="gv162-reviewgrid gv165-reviewgrid">'+previousGoalReviews+'</div><div class="gv165-advice"><b>Review before adjusting</b><p>Check incomplete tracking, recovery and available time before changing targets. An unlogged goal is not necessarily a missed goal.</p><button type="button" data-gv162-review="1">Two-week review &amp; recovery →</button></div></details>');
// Status counts describe the saved current state, not inferred achievement.
function completionStamp(row){try{const state=window.LifeOSPersonalProgress?.goalLifecycleState?.(row.g,Date.now()),last=state?.history?.at(-1);if(!state?.ok||state.status!=='completed')return {valid:false,at:null};if(last?.to==='completed'&&Number.isFinite(new Date(last.at).getTime()))return {valid:true,at:last.at};return {valid:true,at:null}}catch(_){return {valid:false,at:null}}}
function completionLabel(row){const saved=completionStamp(row);if(!saved.valid)return 'Status needs review';if(saved.at===null)return 'Manually marked · date not recorded';const date=new Date(saved.at);return 'Manually marked · <time datetime="'+H(date.toISOString())+'">'+H(date.toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'}))+'</time>'}
const statusReady=!identityReview&&!unknownStatus&&real.every(r=>{try{return window.LifeOSPersonalProgress?.goalLifecycleState?.(r.g,Date.now())?.ok===true}catch(_){return false}}),historyCounts=Object.fromEntries(['completed','archived','active','paused'].map(state=>[state,real.filter(r=>goalState(r.g)===state).length])),historyRows=historyFilter==='all'?rs:rs.filter(r=>!sample(r.g)&&goalState(r.g)===historyFilter);if(historyFilter==='completed')historyRows.sort((a,b)=>(completionStamp(b).at??-Infinity)-(completionStamp(a).at??-Infinity));const active=historyRows.find(r=>String(r.g.id??r.g.name)===selected)||historyRows[0];
function achievementPlot(row){
 if(!row)return '<div class="gv-history-achievement"><p class="gv-history-note">No goal selected.</p></div>';if(sample(row.g))return '<div class="gv-history-achievement"><p class="gv-history-note">Example goals are excluded from recorded target progress.</p></div>';
 const kind=periodKind(row.g),prefix=({daily:'D',weekly:'W',monthly:'M'})[kind]||'P',points=Array.from({length:weeks},(_,i)=>{const p=periodEvidence(row.g,w,i-weeks),raw=p.records>0&&p.target>0&&Number.isFinite(p.value)?p.value/p.target*100:NaN,ratio=Number.isFinite(raw)&&raw>=0?raw:null,range=Number.isFinite(p.periodStart)&&Number.isFinite(p.periodEnd)?new Date(p.periodStart).toLocaleDateString(undefined,{day:'numeric',month:'short'})+' – '+new Date(p.periodEnd-1).toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'}):prefix+(i-weeks),detail=p.noPeriod?'Before goal start':p.unavailable||!(p.target>0)?'Needs review':p.records===0?'No qualifying records':ratio===null?'Needs review':fmt(ratio)+'% · '+fmt(p.value)+' / '+targetText(p.target)+' '+p.unit;return {p,ratio,range,detail,label:prefix+(i-weeks)}}),known=points.filter(p=>p.ratio!==null),rawMax=known.length?Math.max(100,...known.map(p=>p.ratio)):100,max=Math.ceil(rawMax/50)*50,scale=Number.isFinite(max)?max:rawMax;
 const bars=points.map(p=>'<div class="gv-achievement-point" data-gv-achievement-point data-gv-ratio="'+(p.ratio===null?'':H(p.ratio))+'" title="'+H(p.range+' · '+p.detail)+'"><span>'+(p.ratio===null?'':('<i style="height:'+H(p.ratio/scale*100)+'%"></i>'))+'</span><small>'+H(p.label)+'</small></div>').join('');
 return '<div class="gv-history-achievement"><p class="gv-history-note">Recorded target progress for '+H(row.g.name)+' · scale 0–<b data-gv-achievement-max="'+H(scale)+'">'+H(fmt(scale))+'%</b></p><div class="gv-achievement-plot" role="img" aria-label="Recorded target progress by completed goal period">'+bars+'</div><details id="gv-history-achievement-details" '+(historyChartDetails?'open':'')+'><summary>Show period values</summary><ul>'+points.map(p=>'<li><span>'+H(p.range)+'</span><strong>'+H(p.detail)+'</strong></li>').join('')+'</ul></details><p class="gv-history-note">No qualifying records means unknown, not a missed goal. Percentages match records to available saved rules; earlier rules and the goal’s start may be unknown.</p></div>';
}
function historyPeriods(row){
 if(!row)return '<p class="gv-history-note">No goal selected.</p>';if(identityReview)return '<p class="gv-history-note">Goal identities need review before periods can be attributed.</p>';const groups=new Map();let unavailable=0,beforeStart=0;
 for(let i=1;i<=weeks;i++){const evidence=periodEvidence(row.g,w,-i),a=evidence.periodStart,b=evidence.periodEnd;if(!Number.isFinite(a)||!Number.isFinite(b)||b<=a){if(evidence.noPeriod)beforeStart++;else unavailable++;continue}const date=new Date(a),key=String(date.getFullYear()).padStart(4,'0')+'-'+String(date.getMonth()+1).padStart(2,'0'),label=date.toLocaleDateString(undefined,{month:'long',year:'numeric'}),last=new Date(b-1),range=date.toLocaleDateString(undefined,{day:'numeric',month:'short'})+' – '+last.toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'}),value=evidence.unavailable?'Needs review':evidence.records>0&&Number.isFinite(evidence.value)?fmt(evidence.value)+' / '+targetText(evidence.target)+' '+evidence.unit:'No qualifying records';if(!groups.has(key))groups.set(key,{label,items:[]});groups.get(key).items.push({a,range,value})}
 const id=String(row.g.id??row.g.name??''),html=[...groups].map(([key,group])=>{const openKey=id+'|'+key;return '<details class="gv-history-month" data-gv-month-key="'+H(openKey)+'" '+(openHistoryMonths.has(openKey)?'open':'')+'><summary>'+H(group.label)+' <small>'+group.items.length+' period'+(group.items.length===1?'':'s')+'</small></summary>'+group.items.map(item=>'<div class="gv-history-period" data-gv-period-start="'+H(item.a)+'"><span>'+H(item.range)+'</span><strong>'+H(item.value)+'</strong></div>').join('')+'</details>'}).join('');
 return (html||'<p class="gv-history-note">No completed periods to show.</p>')+(beforeStart?'<p class="gv-history-note">Periods before the goal start are not shown.</p>':'')+(unavailable?'<p class="gv-history-note">Some period boundaries need review.</p>':'')+'<p class="gv-history-note">Periods are grouped by their local start month. No qualifying records does not mean the activity was missed; earlier matches may predate the goal, and earlier rules may be unknown.</p>';
}
const historyCards=identityReview?'':historyRows.map(r=>'<article class="gv162-reviewcard gv161-'+tone(r.g)+'"><div class="gv162-reviewhead"><b>'+H((sample(r.g)?'Example · ':'')+r.g.name)+'</b><span>'+(goalState(r.g)==='completed'?completionLabel(r):'Recorded totals')+'</span></div><div class="gv162-compare">'+pastRecordedPart(r,'old',-2,true)+pastRecordedPart(r,'prev',-1,true)+'</div><div class="gv162-reviewbottom"><span>'+(paceFor(r).code==='not_started'?'Not started':r.old.noPeriod&&r.prev.noPeriod?'No completed periods yet':r.old.unavailable&&!r.old.noPeriod||r.prev.unavailable&&!r.prev.noPeriod?'Goal rule needs review':r.old.records+r.prev.records?'Saved activity':'No qualifying logs')+'</span>'+(identityReview?'<span>Goal identity needs review</span>':['archived','completed'].includes(goalState(r.g))?lifecycleControls(r,w)+'<button type="button" data-ms-open="'+H(String(r.g.id??''))+'" data-gv-goal-revision="'+H(JSON.stringify(r.g))+'" aria-label="'+H('Manage milestones for '+(r.g.name||'goal'))+'">Milestones →</button><button type="button" data-v161-edit="'+H(String(r.g.id??''))+'" data-gv-goal-revision="'+H(JSON.stringify(r.g))+'" aria-label="'+H('Edit '+goalState(r.g)+' goal '+(r.g.name||'goal'))+'">Edit goal →</button>':'<button data-v161-goal="'+H(String(r.g.id??r.g.name))+'">Details ↗</button>')+'</div></article>').join('');
put('history','<section class="gv-history-summary"><h2>Goal History</h2><p class="gv-history-summary-caption">Current saved goal status</p>'+(statusReady?'':'<p>Goal status or identity needs review.</p>')+'<div>'+['completed','archived','active','paused'].map(state=>'<div data-gv-history-count="'+state+'"><b>'+(statusReady?historyCounts[state]:'—')+'</b><span>'+state[0].toUpperCase()+state.slice(1)+'</span></div>').join('')+'</div><p data-gv-history-limits>Historical success and weeks with goals are unavailable; earlier goal start dates are not consistently recorded.</p></section>'+
 '<div class="gv-history-filters" role="group" aria-label="Goal history status">'+[['all','All'],['completed','Completed'],['archived','Archived']].map(([key,label])=>'<button type="button" data-gv-history-filter="'+key+'" aria-pressed="'+(historyFilter===key)+'">'+label+'</button>').join('')+'</div>'+
 '<div class="gv161-controls gv165-controls"><label>Goal<select id="gv161-select">'+(historyRows.length?historyRows.map(r=>'<option value="'+H(String(r.g.id??r.g.name))+'" '+(active===r?'selected':'')+'>'+H((sample(r.g)?'Example · ':'')+r.g.name)+'</option>').join(''):'<option value="">No goals for this filter</option>')+'</select></label><label>Period<select id="gv161-weeks"><option value="4" '+(weeks===4?'selected':'')+'>4 '+H(active?periodPlural(active.g):'periods')+'</option><option value="8" '+(weeks===8?'selected':'')+'>8 '+H(active?periodPlural(active.g):'periods')+'</option><option value="13" '+(weeks===13?'selected':'')+'>13 '+H(active?periodPlural(active.g):'periods')+'</option></select></label></div><div class="gv-history-trend-head"><h3>Achievement trend</h3><div role="group" aria-label="Goal history trend">'+[['recorded','Recorded totals'],['target','Target progress']].map(([key,label])=>'<button type="button" data-gv-history-chart="'+key+'" aria-pressed="'+(historyChartMode===key)+'">'+label+'</button>').join('')+'</div></div><div class="gv161-chart gv165-chart">'+(identityReview?'<p class="gv-history-note">Goal identities need review before a trend is shown.</p>':active?(historyChartMode==='target'?achievementPlot(active):plot(active,w)):'<p class="gv-history-note">No goals in this filter.</p>')+'</div>'+(!identityReview&&active?'<details class="gv167-historydetail" id="gv-history-daily" '+(historyDailyOpen?'open':'')+'><summary>Daily recorded progress</summary>'+dayStrip(active,w)+'</details>':'')+'<div class="gv165-historyheader"><b>'+(historyFilter==='completed'?'Recently completed':'Past two periods')+'</b><span>Recorded totals</span></div><div class="gv162-reviewgrid gv165-reviewgrid">'+(historyCards||'<p class="gv-history-note">'+(identityReview?'Goal identities need review before individual history is shown.':'No goals in this filter.')+'</p>')+'</div><section class="gv-history-periods" id="gv-history-periods"><h3>Past periods</h3>'+historyPeriods(active)+'</section><p class="gv162-disclaimer">Missing entries mean unknown, not zero effort. Development examples are labeled and excluded from status counts.</p>');
const showingDetail=!!goalDetailId&&!root.classList.contains('gv163-editing'),matches=rs.filter(r=>String(r.g.id??r.g.name)===goalDetailId);
 root.classList.toggle('gv-detail-open',showingDetail);document.body.classList.toggle('gv-goal-detail-open',showingDetail);put('detail',showingDetail?goalDetailScreen(goalIdentityState(w).ok&&matches.length===1?matches[0]:null,w):'');E('gv161-detail').hidden=!showingDetail;
 root.querySelectorAll('[data-gv161-panel]').forEach(n=>n.hidden=showingDetail||n.dataset.gv161Panel!==tab);if(legacy)legacy.hidden=!root.classList.contains('gv163-editing');
 // Restore only an unchanged, uniquely identifiable control removed by this
 // redraw. Never move focus away from a dialog or a newly selected control.
 if(focusedMarkup&&!focusedElement.isConnected&&(document.activeElement===document.body||document.activeElement===document.documentElement)){const matches=[...root.querySelectorAll('button,input,select,textarea,summary,a[href]')].filter(node=>node.outerHTML===focusedMarkup&&!node.disabled&&node.getClientRects().length&&(typeof node.checkVisibility!=='function'||node.checkVisibility({checkVisibilityCSS:true,contentVisibilityAuto:true})));if(matches.length===1)matches[0].focus({preventScroll:true})}
}
function consistentReview(){
 const host=E('gv174-consistent-review');if(!host)return;try{window.lifeosRefreshGoalReview?.()}catch(_){}const w=read(),api=window.LifeOSGoalEvidenceV175;
 if(!api||typeof api.goalIdentityState!=='function'||!api.goalIdentityState(w).ok){host.innerHTML='<p class="gv174-explainer">Goal identities or evidence need review before previous periods can be attributed.</p>';return}
 const r=rows(w).filter(x=>!sample(x.g));
 const period=(row,offset,key)=>{const p=row[key],label=H(pastLabel(row.g,offset)),valid=Number.isFinite(p.value)&&p.target>0;if(p.noPeriod)return '<div><span>'+label+'</span><b>Before goal start</b></div>';if(!valid)return '<div><span>'+label+'</span><b>Goal rule or evidence needs review</b></div>';if(!p.records)return '<div><span>'+label+'</span><b>No qualifying records</b></div>';return '<div><span>'+label+'</span><b>'+fmt(p.value)+' / '+targetText(p.target)+' '+H(p.unit)+'</b></div>'+bar(p.value,p.target)};
 host.innerHTML='<h3>Completed periods · recorded evidence</h3><p class="gv174-explainer">Matching records use available saved rules. Earlier goal starts or rules may be unknown; example goals are excluded.</p>'+(r.length?r.map(x=>'<article class="gv174-row"><strong>'+H(x.g.name)+'</strong>'+period(x,-2,'old')+period(x,-1,'prev')+'<small>'+(Number.isFinite(x.prev.value)?'Source: '+H(x.prev.src):'Evidence needs review')+'</small></article>').join(''):'<p class="gv174-explainer">No real goals to review.</p>')+'<p class="gv174-explainer">Missing records are unknown, not missed activity. Goals are never changed automatically.</p>';
}
function setGoalTools(open){root.classList.toggle('gv169-tools',open);const button=E('gv-goal-tools-toggle');if(button){button.setAttribute('aria-expanded',String(open));button.textContent=open?'Hide goal tools':'More goal tools'}}
function init(){if(E('gv161-app')||!E('goalForm')||!E('todayOverview'))return;legacy=E('goalForm').closest('section.panel');root=document.createElement('section');root.id='gv161-app';root.className='gv161-app';root.dataset.view='goals';root.hidden=true;root.innerHTML='<header class="gv-reference-header"><div class="gv-reference-title"><span>LifeOS Personal</span><h2>Goals</h2></div><div class="gv-reference-actions"><button type="button" data-v161-add="1" aria-label="Add goal">＋ Goal</button><details class="gv-reference-menu"><summary aria-label="Goals settings and tools">⋮</summary><div><button type="button" data-gv-app-settings>App settings</button><button type="button" data-gv-refresh>Refresh</button><a href="/logout">Log out</a></div></details></div><p>Set targets, build habits and make real progress.</p></header><nav class="gv161-tabs" role="tablist" aria-label="Goals sections"></nav><p id="gv-lifecycle-status" role="status" hidden></p>'+['overview','improve','history'].map(x=>'<section id="gv161-'+x+'" data-gv161-panel="'+x+'"></section>').join('')+'<section id="gv161-detail" hidden></section><div id="gv161-legacy"><div class="gv172-toolbar"><button type="button" class="gv163-close" data-gv163-close="1">← Goals</button><span>Create goal</span><div class="gv172-switch"><button type="button" data-gv172-mode="edit" aria-label="Return to goal editor">Targets</button><button type="button" data-gv172-mode="review" aria-label="Two-week review">Review</button></div></div><div id="gv174-consistent-review"></div><section id="gv174-review-actions"><h3>Optional target adjustments</h3><p>Review the evidence and confirm any change.</p></section></div>';E('todayOverview').before(root);if(legacy){const form=E('goalForm');if(form?.parentElement===legacy){legacy.prepend(form);const tools=document.createElement('button');tools.type='button';tools.id='gv-goal-tools-toggle';tools.setAttribute('data-gv-goal-tools','');tools.setAttribute('aria-expanded','false');tools.textContent='More goal tools';form.after(tools)}E('gv161-legacy').appendChild(legacy);legacy.dataset.lifeosArea='goals';legacy.hidden=true;const reviewHost=E('gv174-review-actions');for(const node of [legacy.querySelector('label[for=weeklyCapacity]'),E('weeklyCapacity'),legacy.querySelector('label[for=reviewRecovery]'),E('reviewRecovery'),E('goalReview')])if(node)reviewHost.appendChild(node)}
initMilestones();
root.addEventListener('click',event=>{if(event.target.closest('[data-gv-goal-tools]'))setGoalTools(!root.classList.contains('gv169-tools'))});
root.addEventListener('click',event=>{if(!event.target.closest('[data-gv-review-plans]'))return;document.querySelector('#lifeosNavigation [data-view="schedule"]')?.click();document.querySelector('#v136Workspace .v136-nav [data-v136-tab="improve"]')?.click()});
let recoveryHandoff=0;
root.addEventListener('click',event=>{
 const button=event.target.closest('[data-gv-recovery-suggestion]');if(!button)return;
 let latest;try{latest=window.LifeOSPlanConcept?.recoveryOverview?.(read(),Date.now())?.proposal}catch(_){}
 if(!latest||JSON.stringify(latest)!==button.dataset.gvRecoveryRevision){render();const status=root.querySelector('[data-gv-recovery-status]');if(status){status.hidden=false;status.textContent='The suggestion changed. Review the current evidence before continuing.'}return}
 const id=latest.id,revision=button.dataset.gvRecoveryRevision,nav=document.querySelector('#lifeosNavigation [data-view="schedule"]'),tab=document.querySelector('#v136Workspace .v136-nav [data-v136-tab="improve"]');
 if(!nav||!tab){const status=root.querySelector('[data-gv-recovery-status]');if(status){status.hidden=false;status.textContent='Plan review is unavailable. No records were changed.'}return}
 const handoff=++recoveryHandoff;nav.click();tab.click();let attempts=0;
 const showStatus=message=>{const host=E('paImprove');if(host){let status=host.querySelector('[data-gv-handoff-status]');if(!status){status=document.createElement('p');status.setAttribute('role','status');status.dataset.gvHandoffStatus='';host.prepend(status)}status.textContent=message}};
 const clearStatus=()=>E('paImprove')?.querySelector('[data-gv-handoff-status]')?.remove();
 const openWhenReady=()=>{
  if(handoff!==recoveryHandoff)return;if(document.body.dataset.lifeosView!=='schedule'){clearStatus();return}
  const host=E('paImprove'),screen=host?.closest('[data-v136-screen]');if(!host||screen?.hidden){clearStatus();return}
  let current;try{current=window.LifeOSPlanConcept?.recoveryOverview?.(read(),Date.now())?.proposal}catch(_){}
  if(JSON.stringify(current)!==revision){showStatus('The suggestion changed. Review the current Plan recommendations.');return}
  const sheet=E('v140Dialog');if(sheet&&!sheet.hidden){clearStatus();return}
  if([...document.querySelectorAll('[role="dialog"][aria-modal="true"]')].some(node=>node!==sheet&&!node.hidden&&node.getClientRects().length)){clearStatus();return}
  const picker=E('lo75-item'),action=[...host.querySelectorAll('[data-pa-recovery-suggestion]')].find(node=>node.dataset.v136Recovery===id);
  if(action&&sheet&&picker&&[...picker.options].some(option=>option.value===String(id))){host.querySelector('[data-gv-handoff-status]')?.remove();action.click();return}
  if(attempts++<70){showStatus('Opening Plan review…');setTimeout(openWhenReady,100);return}
  showStatus('Plan review is still loading. Select Review in Plan or try again. No records were changed.');
 };
 requestAnimationFrame(openWhenReady);
});
root.addEventListener('click',event=>{const filter=event.target.closest('[data-gv-history-filter]');if(!filter)return;historyFilter=filter.dataset.gvHistoryFilter;render();root.querySelector('[data-gv-history-filter="'+historyFilter+'"]')?.focus({preventScroll:true})});
root.addEventListener('click',event=>{const mode=event.target.closest('[data-gv-history-chart]');if(!mode)return;historyChartMode=mode.dataset.gvHistoryChart;render();root.querySelector('[data-gv-history-chart="'+historyChartMode+'"]')?.focus({preventScroll:true})});
root.addEventListener('click',event=>{
 const edit=event.target.closest('[data-gv-inline-edit]');if(edit){beginInlineMilestone(edit);return}
 if(event.target.closest('[data-gv-inline-save]')){void saveInlineMilestone();return}
 if(event.target.closest('[data-gv-inline-cancel]')){const state=inlineMilestoneState;if(state&&!state.pending){finishInlineMilestone(state);E('goalFormStatus').textContent='Milestone edit cancelled. Saved records were not changed.'}return}
 if(event.target.closest('[data-gv-inline-more]')){if(inlineMilestoneState){E('goalFormStatus').textContent='Save or cancel the milestone edit first.';return}inlineMilestoneLimit+=10;window.lifeosRenderEditorMilestones?.()}
});
root.addEventListener('keydown',event=>{if(event.key==='Enter'&&event.target.matches('[data-gv-inline-name],[data-gv-inline-threshold]')){event.preventDefault();void saveInlineMilestone()}});
// The tab list supports the standard arrow, Home and End keys as well as touch.
root.addEventListener('keydown',event=>{const current=event.target.closest('[data-gv-detail-tab]');if(!current||!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;const buttons=[...root.querySelectorAll('#gv161-detail [data-gv-detail-tab]')],index=buttons.indexOf(current);if(index<0)return;const target=event.key==='Home'?0:event.key==='End'?buttons.length-1:(index+(event.key==='ArrowRight'?1:-1)+buttons.length)%buttons.length;event.preventDefault();buttons[target].click()});
// Keep the disclosure open across background evidence refreshes.
root.addEventListener('toggle',event=>{const detail=event.target;if(detail?.id==='gv-improve-two-periods'&&detail.isConnected){showImprovePeriods=detail.open;return}if(!detail?.matches?.('details[data-gv-goal-evidence]'))return;const id=detail.dataset.gvGoalEvidence;if(detail.open)openGoalEvidence.add(id);else openGoalEvidence.delete(id)},true);
root.addEventListener('click',event=>{
 const more=event.target.closest('[data-gv-evidence-more]');if(more){const id=more.dataset.gvEvidenceMore;goalEvidenceLimits.set(id,(goalEvidenceLimits.get(id)||10)+10);openGoalEvidence.add(id);render();const detail=[...root.querySelectorAll('[data-gv-goal-evidence]')].find(item=>item.dataset.gvGoalEvidence===id&&item.getClientRects().length);(detail?.querySelector('[data-gv-evidence-more]')||detail?.querySelector('summary'))?.focus();return}
 const button=event.target.closest('[data-gv-evidence-session]');if(!button)return;
 const status=button.closest('.gv-evidence-list')?.querySelector('.gv-evidence-status'),fail=()=>{if(status)status.textContent='This record changed or cannot be verified. No records were changed.'};
 try{
  const w=read();if(!goalIdentityState(w).ok)return fail();const candidates=rows(w).filter(row=>String(row.g.id??row.g.name)===button.dataset.gvEvidenceGoal);
  if(candidates.length!==1)return fail();const row=candidates[0],pace=paceFor(row);
  if(!['reached','on_pace','below_pace','no_evidence'].includes(pace.code)||!Number.isFinite(row.cur?.periodStart)||!Number.isFinite(row.cur?.periodEnd))return fail();
  const result=measure(row.g,w,row.cur.periodStart,row.cur.periodEnd,{includeEntries:true,limit:goalEvidenceLimits.get(button.dataset.gvEvidenceGoal)||10}),entries=result?.entries?.filter(entry=>entry.kind==='activity'&&entry.id===button.dataset.gvEvidenceSession)||[];
  if(entries.length!==1||entries[0].title!==button.dataset.gvEvidenceTitle||entries[0].point!==Number(button.dataset.gvEvidencePoint))return fail();
  if(typeof window.lifeosTodayAPlusSnapshot!=='function'||typeof window.lifeosTrackOpenTodayItem!=='function')return fail();
  const snapshot=window.lifeosTodayAPlusSnapshot(Date.now(),entries[0].point),matches=(snapshot?.recorded||[]).filter(item=>String(item.id)===entries[0].id);
  const item=matches.find(item=>item.a===entries[0].point)||matches[0];if(!item||!Number.isFinite(item.a)||window.lifeosTrackOpenTodayItem('record',entries[0].id,item.a)!==true)return fail();
  if(status)status.textContent='';
 }catch(_){fail()}
});
root.addEventListener('click',async e=>{const deleteButton=e.target.closest('[data-gv-editor-delete]');if(deleteButton){if(deleteButton.disabled)return;const epoch=goalViewEpoch;deleteButton.disabled=true;let result;try{result=typeof window.lifeosDeleteGoalFromEditor==='function'?await window.lifeosDeleteGoalFromEditor(()=>document.body.dataset.lifeosView==='goals'&&goalViewEpoch===epoch):{ok:false,message:'Goal deletion is unavailable. No records were changed.'};if(result?.message&&E('goalFormStatus'))E('goalFormStatus').textContent=result.message}catch(_){if(E('goalFormStatus'))E('goalFormStatus').textContent='Goal deletion could not be verified. Review the goal before trying again.'}finally{if(!result?.uncertain)deleteButton.disabled=false}return}const full=e.target.closest('[data-gv-open-detail]');if(full){goalViewEpoch++;const w=read(),matches=rows(w).filter(row=>String(row.g.id??row.g.name)===full.dataset.gvOpenDetail);if(!goalIdentityState(w).ok||matches.length!==1||JSON.stringify(matches[0].g)!==full.dataset.gvGoalRevision){const status=E('gv-lifecycle-status');if(status){status.hidden=false;status.textContent='Goal changed or its identity needs review. No records were changed.'}return}const status=E('gv-lifecycle-status');if(status){status.hidden=true;status.textContent=''}goalDetailId=full.dataset.gvOpenDetail;goalDetailTab='progress';render();root.scrollIntoView({block:'start',behavior:'instant'});root.querySelector('[data-gv-detail-back]')?.focus({preventScroll:true});return}
 const back=e.target.closest('[data-gv-detail-back]');if(back){goalViewEpoch++;const previous=goalDetailId;goalDetailId='';render();[...root.querySelectorAll('[data-gv-open-detail]')].find(button=>button.dataset.gvOpenDetail===previous)?.focus();return}
 const detailTab=e.target.closest('[data-gv-detail-tab]');if(detailTab){goalViewEpoch++;goalDetailTab=detailTab.dataset.gvDetailTab;if(goalDetailTab==='activity')openGoalEvidence.add(goalDetailId);render();root.querySelector('[data-gv-detail-tab="'+goalDetailTab+'"]')?.focus({preventScroll:true});return}
 if(e.target.closest('[data-gv-detail-history]')){goalViewEpoch++;selected=goalDetailId;historyFilter='all';goalDetailId='';tab='history';render();root.scrollIntoView({block:'start'});return}
 if(e.target.closest('#goalManageSavedMilestones')){const form=E('goalForm'),edit=form?.lifeosGoalEdit;if(E('goalExistingMilestoneList')?.querySelector('[data-gv-inline-milestone]')){if(E('goalFormStatus'))E('goalFormStatus').textContent='Save or cancel the milestone edit first.';return}if(!edit||form.lifeosGoalSaving){if(E('goalFormStatus'))E('goalFormStatus').textContent='Goal editor needs review. No records were changed.';return}openMilestones(edit.id,edit.expected,{form,edit});return}const milestone=e.target.closest('[data-ms-open]');if(milestone){openMilestones(milestone.dataset.msOpen,milestone.dataset.gvGoalRevision);return}if(e.target.closest('[data-ms-view]')){clearTimeout(pendingRefresh);render();const heading=root.querySelector('.gv161-heading h3');if(heading){heading.tabIndex=-1;heading.scrollIntoView({block:'start'});heading.focus({preventScroll:true})}return}const action=e.target.closest('[data-gv-lifecycle]');if(action){const epoch=goalViewEpoch,reviewTab=tab;action.disabled=true;let result;try{result=typeof window.lifeosSetGoalLifecycle==='function'?await window.lifeosSetGoalLifecycle(action.dataset.gvGoalId,action.dataset.gvGoalRevision,action.dataset.gvLifecycle,()=>document.body.dataset.lifeosView==='goals'&&tab===reviewTab&&goalViewEpoch===epoch):{ok:false,message:'Goal changes are unavailable. No records were changed.'}}catch(_){result={ok:false,message:'The goal change could not be verified. Review your records.'}}render();const status=currentGoalStatus();if(status){status.hidden=false;status.textContent=result.message||'No goal was changed.'}return}if(e.target.closest('[data-v161-tab],[data-v161-detail],[data-v161-choose],[data-v161-goal],[data-v161-add],[data-v161-edit],[data-gv162-review],[data-gv162-quran],[data-gv172-mode],[data-gv163-close]'))goalViewEpoch++;if(e.target.closest('[data-gv-app-settings]')){root.querySelector('.gv-reference-menu').open=false;(E('lo14SettingsButton')||document.querySelector('.lifeos-settings-action'))?.click();return}if(e.target.closest('[data-gv-refresh]')){root.querySelector('.gv-reference-menu').open=false;E('lifeosManualRefreshV273')?.click();render();return}const t=e.target.closest('[data-v161-tab]');if(t){tab=t.dataset.v161Tab;root.classList.remove('gv163-editing','gv169-reviewing');render();root.scrollIntoView({block:'start'});return}const d=e.target.closest('[data-v161-detail]');if(d){expanded=expanded===d.dataset.v161Detail?'':d.dataset.v161Detail;render();return}const c=e.target.closest('[data-v161-choose]');if(c){selected=c.dataset.v161Choose;render();return}const g=e.target.closest('[data-v161-goal]');if(g){expanded=g.dataset.v161Goal;tab='overview';render();root.scrollIntoView({block:'start'});return}const editor=e.target.closest('[data-v161-add],[data-v161-edit]');if(editor){const epoch=goalViewEpoch,mode=editor.hasAttribute('data-v161-edit')?'edit':'add';let result;try{result=typeof window.lifeosPrepareGoalForm==='function'?await window.lifeosPrepareGoalForm(mode,editor.dataset.v161Edit,editor.dataset.gvGoalRevision,()=>document.body.dataset.lifeosView==='goals'&&goalViewEpoch===epoch):{ok:false,message:'Goal editor is unavailable. No records were changed.'}}catch(_){result={ok:false,message:'Goal editor is unavailable. No records were changed.'}}if(!result.ok){const status=currentGoalStatus();if(status){status.hidden=false;status.textContent=result.message||'No goal was changed.'}return}goalDetailId='';tab='overview';root.querySelector('.gv172-toolbar>span').textContent=mode==='edit'?'Edit goal':'Create goal';root.classList.add('gv163-editing');root.classList.toggle('gv-editing-record',mode==='edit');root.classList.remove('gv169-reviewing');setGoalTools(false);render();consistentReview();const host=E('gv161-legacy');if(host)host.scrollTop=0;}});
root.addEventListener('click',e=>{if(e.target.closest('[data-gv162-review]')){tab='improve';root.querySelector('.gv172-toolbar>span').textContent='Two-week review';root.classList.add('gv163-editing','gv169-reviewing');render();const host=E('gv161-legacy');if(host)host.scrollTop=0;}if(e.target.closest('[data-gv162-quran]')){tab='overview';root.classList.add('gv163-editing');render();const fields=[['goalName','Quran reading · 90 minutes daily'],['goalCategory','sessions'],['goalMatch','Quran reading'],['goalTarget','10.5'],['goalUnit','hours']];fields.forEach(([id,value])=>{const n=E(id);if(n){n.value=value;n.dispatchEvent(new Event('change',{bubbles:true}));}});const f=E('goalForm');if(f){f.hidden=false;f.scrollIntoView({block:'center',behavior:'smooth'});}E('goalName')?.focus();}});
root.addEventListener('click',e=>{const mode=e.target.closest('[data-gv172-mode]');if(!mode)return;root.classList.toggle('gv169-reviewing',mode.dataset.gv172Mode==='review');root.querySelector('.gv172-toolbar>span').textContent=mode.dataset.gv172Mode==='review'?'Two-week review':E('goalForm')?.lifeosGoalEdit?'Edit goal':'Create goal';consistentReview();const legacyHost=E('gv161-legacy');if(legacyHost)legacyHost.scrollTop=0;});
root.addEventListener('click',e=>{if(e.target.closest('[data-gv163-close]')){root.classList.remove('gv163-editing','gv169-reviewing');setGoalTools(false);render();root.scrollIntoView({block:'start'})}});
root.addEventListener('change',e=>{if(e.target.id==='gv161-select')selected=e.target.value;if(e.target.id==='gv161-weeks')weeks=Number(e.target.value)||4;const daily=e.target.id==='gv-improve-daily-goal';if(daily)improveDailyGoal=e.target.value;render();if(daily)E('gv-improve-daily-goal')?.focus({preventScroll:true})});
const refresh=()=>{const active=document.body.dataset.lifeosView==='goals';placeThemeControl(active);root.hidden=!active;if(!active){document.body.classList.remove('gv-goal-detail-open');if(milestoneDialog)milestoneDialog.hidden=true;return;}if(E('g160-app'))E('g160-app').hidden=true;if(E('loGoalsVisual'))E('loGoalsVisual').hidden=true;render();consistentReview()};
E('lifeosNavigation')?.addEventListener('click',()=>{goalViewEpoch++;setTimeout(refresh,35)});new MutationObserver(()=>placeThemeControl(document.body.dataset.lifeosView==='goals')).observe(document.body,{attributes:true,attributeFilter:['data-lifeos-view']});window.addEventListener('focus',refresh);document.addEventListener('submit',e=>{if(e.target.id==='goalForm')setTimeout(refresh,140)});document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
 // Recalculate from the canonical workspace when a timer or a linked record changes,
 // without creating additional workout, meal, or goal records.
 let pendingRefresh=0;
 const onEvidenceChange=()=>{if(document.body.dataset.lifeosView!=='goals')return;clearTimeout(pendingRefresh);pendingRefresh=setTimeout(refresh,120)};
 ['lifeos-v77-tracking-changed','lifeos-v74-records-changed','lifeos-v76-activation-changed','lifeos-goal-changed'].forEach(name=>window.addEventListener(name,onEvidenceChange));
 refresh();}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
