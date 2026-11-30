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
return Object.freeze({compare});
});
