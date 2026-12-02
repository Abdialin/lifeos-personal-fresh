/* Read-only daily comparisons based on the shared interval engine. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.LifeOSDailyReviewV1=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const finite=value=>typeof value==='number'&&Number.isFinite(value);
const example=s=>!!(s.seedBatch||s.assumed||s.isExample||s.developmentExample||['development-starter','development-seed','assumed-demo','imported-example'].includes(s.source)||s.notes==='Synthetic Preview test record');
const time=value=>typeof value==='number'?value:typeof value==='string'&&value.trim()?(Number.isFinite(Number(value))?Number(value):Date.parse(value)):NaN;
function compare(workspace,snapshot,{analytics,classify,now=Date.now()}={}){
 if(!analytics||typeof analytics.sessionIntervals!=='function'||typeof analytics.unionDuration!=='function'||typeof classify!=='function'||!finite(now))return {status:'unavailable',reason:'Comparison data is unavailable.'};
 const start=snapshot?.start,end=snapshot?.end,day=new Date(start),localStart=new Date(day.getFullYear(),day.getMonth(),day.getDate()).getTime(),localEnd=new Date(day.getFullYear(),day.getMonth(),day.getDate()+1).getTime();
 if(!finite(start)||!finite(end)||start!==localStart||end!==localEnd||end<=start||start>now)return {status:'unavailable',reason:'The selected local day cannot be verified.'};
 if(end>now)return {status:'partial',reason:'Compare this day after it has ended; a partial day is not compared with full days.'};
 if(!Array.isArray(workspace?.sessions)||!Array.isArray(snapshot?.categories)||!snapshot?.metrics)return {status:'unavailable',reason:'Recorded activity data is unavailable.'};
 const boundaries=Array.from({length:9},(_,i)=>new Date(day.getFullYear(),day.getMonth(),day.getDate()-7+i).getTime());
 const days=Array.from({length:8},(_,i)=>({start:boundaries[i],end:boundaries[i+1],intervals:[],groups:new Map(),blocked:false}));
 const counts=new Map();for(const s of workspace.sessions)if(s?.id!=null&&String(s.id).trim()){const id=String(s.id);counts.set(id,(counts.get(id)||0)+1)}
 for(const s of workspace.sessions){
  if(!s||typeof s!=='object')continue;
  let parts;try{parts=analytics.sessionIntervals(s,now).slice().sort((a,b)=>a.start-b.start)}catch(_){return {status:'unavailable',reason:'Some activity intervals could not be verified.'}}
  const rawStart=time(s.startAt??s.start??s.startedAt),rawEnd=time(s.endAt??s.end??s.endedAt),plausibleEnd=finite(rawEnd)?rawEnd:now;
  const possible=days.map(d=>parts.some(p=>p.start<d.end&&p.end>d.start)||(finite(rawStart)&&rawStart<d.end&&plausibleEnd>d.start));
  if(!parts.length&&!finite(rawStart)){days.forEach(d=>{d.blocked=true});continue}
  if(!possible.some(Boolean))continue;
  const malformed=Array.isArray(s.segments)&&parts.length!==s.segments.length||parts.some((p,i)=>!finite(p.start)||!finite(p.end)||p.end<=p.start||p.end>now||finite(rawStart)&&p.start<rawStart||i>0&&p.start<parts[i-1].end)||!parts.length||s.status==='finished'&&(!finite(rawEnd)||rawEnd>now||parts.some(p=>p.end>rawEnd))||s.status==='running'&&(s.endAt??s.end??s.endedAt)!=null;
  const id=s.id==null?'':String(s.id),ambiguous=!s.id||!id.trim()||counts.get(id)!==1;
  const invalidStatus=!['finished','running','paused'].includes(s.status),bad=malformed||ambiguous||invalidStatus||example(s);
  if(bad){days.forEach((d,i)=>{if(possible[i])d.blocked=true});continue}
  let group;try{group=classify(s)}catch(_){return {status:'unavailable',reason:'Activity categories could not be verified.'}}
  if(typeof group!=='string'||!group.trim())return {status:'unavailable',reason:'Activity categories could not be verified.'};
  for(const d of days)for(const p of parts){const a=Math.max(d.start,p.start),b=Math.min(d.end,p.end);if(b>a){d.intervals.push({start:a,end:b,id});d.groups.set(group,(d.groups.get(group)||0)+b-a)}}
 }
 const selected=days.at(-1),selectedTotal=selected.intervals.reduce((sum,x)=>sum+x.end-x.start,0),selectedUnique=analytics.unionDuration(selected.intervals);
 const supplied=new Map(snapshot.categories.map(x=>[x.name,x.durationMs]));
 const mismatch=selected.blocked||selectedTotal!==snapshot.metrics.total||selectedUnique!==snapshot.metrics.unique||selected.groups.size!==supplied.size||[...selected.groups].some(([name,value])=>supplied.get(name)!==value);
 if(mismatch)return {status:'unavailable',reason:'Some selected-day records are examples or need review; comparison is unavailable.'};
 const previous=days.slice(0,-1).filter(d=>!d.blocked&&d.intervals.length),excludedDays=days.slice(0,-1).filter(d=>d.blocked).length;
 if(!previous.length)return {status:'empty',days:0,excludedDays,reason:'No eligible recorded days in the previous seven days.'};
 const averageUnique=previous.reduce((sum,d)=>sum+analytics.unionDuration(d.intervals),0)/previous.length;
 const rows=[{name:'Unique tracked',currentMs:selectedUnique,averageMs:averageUnique}];
 for(const [name,currentMs] of [...selected.groups].sort((a,b)=>b[1]-a[1]).slice(0,5))rows.push({name,currentMs,averageMs:previous.reduce((sum,d)=>sum+(d.groups.get(name)||0),0)/previous.length});
 return {status:'ready',days:previous.length,excludedDays,hiddenCategories:Math.max(0,selected.groups.size-5),rows};
}
// A neutral prompt to inspect a material recorded-time difference, not a
// claim that more or less activity is good, bad, missed or fully captured.
function notableCategory(comparison){
 if(comparison?.status!=='ready'||!Number.isInteger(comparison.days)||comparison.days<3||comparison.days>7||!Array.isArray(comparison.rows))return null;
 const candidates=comparison.rows.slice(1).filter(row=>{
  if(typeof row?.name!=='string'||!row.name.trim()||/^(?:other(?:\s*\/\s*review)?|unclassified)$/i.test(row.name.trim())||!finite(row.currentMs)||row.currentMs<0||!finite(row.averageMs)||row.averageMs<=0)return false;
  const difference=Math.abs(row.currentMs-row.averageMs);
  return finite(difference)&&difference>=30*60000&&difference/row.averageMs>=0.25;
 }).sort((a,b)=>Math.abs(b.currentMs-b.averageMs)-Math.abs(a.currentMs-a.averageMs)||a.name.localeCompare(b.name));
 const row=candidates[0];if(!row)return null;
 return {name:row.name,currentMs:row.currentMs,averageMs:row.averageMs,days:comparison.days,excludedDays:Number.isInteger(comparison.excludedDays)&&comparison.excludedDays>0?comparison.excludedDays:0};
}
// Compare two complete local seven-day windows using only uniquely identified,
// finished recordings. A lower recorded count is not proof of missed exercise.
function fitnessPattern(workspace,{now=Date.now(),classify}={}){
 if(!Number.isSafeInteger(now)||typeof classify!=='function'||!Array.isArray(workspace?.sessions))return null;
 const day=new Date(now);if(!finite(day.getTime()))return null;
 const boundaries=Array.from({length:15},(_,i)=>new Date(day.getFullYear(),day.getMonth(),day.getDate()-14+i).getTime());
 if(boundaries.some((value,i)=>!finite(value)||(i>0&&value<=boundaries[i-1])))return null;
 const counts=new Map();for(const s of workspace.sessions){if(s?.id!=null&&String(s.id).trim()){const id=String(s.id);counts.set(id,(counts.get(id)||0)+1)}}
 const result={recentSessions:0,previousSessions:0,recentRecordedDays:new Set(),previousRecordedDays:new Set()};
 for(const s of workspace.sessions){
  if(!s||typeof s!=='object'||Array.isArray(s)||!['finished','running','paused'].includes(s.status))return null;
  if(s.status!=='finished')continue;
  // An undated finished session could belong to either window.
  if(!Number.isSafeInteger(s.endAt)||s.endAt>now)return null;
  if(s.endAt<=boundaries[0]||s.endAt>boundaries[14])continue;
  if(!Number.isSafeInteger(s.startAt)||s.startAt>=s.endAt||s.endAt>now||typeof s.id!=='string'||!s.id.trim()||counts.get(s.id)!==1||example(s)||!Array.isArray(s.segments)||!s.segments.length)return null;
  const segments=s.segments;
  if(segments[0]?.start!==s.startAt||segments.some((part,i)=>!part||!Number.isSafeInteger(part.start)||!Number.isSafeInteger(part.end)||part.end<part.start||part.start<s.startAt||part.end>s.endAt||(i>0&&part.start<segments[i-1].end))||!segments.some(part=>part.end>part.start))return null;
  let category;try{category=classify(s)}catch(_){return null}
  if(typeof category!=='string'||!category.trim())return null;
  const index=boundaries.findIndex((start,i)=>i<14&&start<s.endAt&&s.endAt<=boundaries[i+1]);
  if(index<0)return null;
  const recent=index>=7,days=recent?result.recentRecordedDays:result.previousRecordedDays;
  days.add(index);if(category==='Fitness')result[recent?'recentSessions':'previousSessions']++;
 }
 const previousDays=result.previousRecordedDays.size,recentDays=result.recentRecordedDays.size;
 if(previousDays<3||recentDays<3||result.previousSessions<3||result.previousSessions-result.recentSessions<2)return null;
 return {recentSessions:result.recentSessions,previousSessions:result.previousSessions,recentRecordedDays:recentDays,previousRecordedDays:previousDays};
}
// Review markers are append-only events, separate from activity recordings.
// A linked chain makes undo explicit and exposes divergent device histories
// without choosing a winner based on a clock or deleting either copy.
const invalidMarker=()=>({ok:false,reason:'Reviewed-day history needs recovery review. No records were changed.'});
function validReviewDate(value){
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
 const [year,month,day]=value.split('-').map(Number),x=new Date(Date.UTC(year,month-1,day));
 return year>=100&&x.getUTCFullYear()===year&&x.getUTCMonth()===month-1&&x.getUTCDate()===day;
}
function reviewMarkerGroups(records){
 if(!(records===undefined||Array.isArray(records)))return null;
 const ids=new Set(),groups=new Map();
 for(const row of records||[]){
  if(!row||typeof row!=='object'||Array.isArray(row)||typeof row.id!=='string'||!row.id.trim()||ids.has(row.id)||
    !validReviewDate(row.date)||!['review','reopen'].includes(row.action)||!Number.isSafeInteger(row.at)||row.at<0||
    !(row.previousId===null||typeof row.previousId==='string'&&!!row.previousId.trim()))return null;
  ids.add(row.id);if(!groups.has(row.date))groups.set(row.date,[]);groups.get(row.date).push(row);
 }
 return groups;
}
function reviewMarkerChain(day){
 if(!day.length)return {ok:true,reviewed:false,tip:null};
 const roots=[],children=new Map();
 for(const row of day){
  if(row.previousId===null)roots.push(row);
  else{if(children.has(row.previousId))return invalidMarker();children.set(row.previousId,row)}
 }
 if(roots.length!==1||roots[0].action!=='review')return invalidMarker();
 let current=roots[0],count=0;const visited=new Set();
 while(current){
  if(visited.has(current.id))return invalidMarker();visited.add(current.id);count++;
  const next=children.get(current.id);if(next&&next.action===current.action)return invalidMarker();
  if(!next)break;current=next;
 }
 if(count!==day.length)return invalidMarker();
 return {ok:true,reviewed:current.action==='review',tip:current.id};
}
function reviewMarkerState(records,date){
 if(!validReviewDate(date))return invalidMarker();
 const groups=reviewMarkerGroups(records);return groups?reviewMarkerChain(groups.get(date)||[]):invalidMarker();
}
function reviewMarkerHistoryValid(records){
 const groups=reviewMarkerGroups(records);return !!groups&&[...groups.values()].every(day=>reviewMarkerChain(day).ok);
}
return Object.freeze({compare,notableCategory,fitnessPattern,reviewMarkerState,reviewMarkerHistoryValid});
});
