/* LifeOS Unified Analytics v0.2: pure, read-only interval calculations. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.LifeOSUnifiedAnalytics=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const ms=x=>typeof x==='number'&&Number.isFinite(x)?x:(typeof x==='string'&&x.trim()?(Number.isFinite(Number(x))?Number(x):Date.parse(x)):NaN);
const good=x=>Number.isFinite(x);
function visitIntervals(session,now,accept,index){
 if(!session||typeof session!=='object')return;
 const name=String(session.name||session.activity||session.label||'Activity'),id=session.id||null;
 if(Array.isArray(session.segments)){
  for(const segment of session.segments){
   if(!segment||typeof segment!=='object')continue;
   const a=ms(segment.start??segment.startAt),b=segment.end==null&&segment.endAt==null&&session.status==='running'?now:ms(segment.end??segment.endAt);
   if(good(a)&&good(b)&&b>a)accept(a,b,name,id,index);
  }
  return;
 }
 const a=ms(session.startAt??session.start??session.startedAt),b=session.status==='running'&&session.endAt==null&&session.end==null&&session.endedAt==null?now:ms(session.endAt??session.end??session.endedAt);
 if(good(a)&&good(b)&&b>a)accept(a,b,name,id,index);
}
function intervals(session,now){
 const result=[];visitIntervals(session,now,(start,end,name,id)=>result.push({start,end,name,id}));return result;
}
function planIntervals(p){
 if(!p||p.status==='skipped')return [];
 const a=ms(p.startAt??p.start),b=ms(p.endAt??p.end);
 return good(a)&&good(b)&&b>a?[{start:a,end:b,name:String(p.name||'Plan'),id:p.id||null}]:[];
}
// Active saved plans with unreadable times cannot be assigned to a day or
// period. Return original records for review without modifying timestamps.
function unplacedPlans(workspace){
 const raw=workspace?.schedule;if(raw!==undefined&&!Array.isArray(raw))throw new TypeError('Schedule is unavailable');
 const stamp=value=>{if(!(typeof value==='number'||typeof value==='string'&&value.trim()))return null;const n=Number(value);return Number.isFinite(n)&&Number.isFinite(new Date(n).getTime())?n:null};
 return (raw||[]).filter(plan=>{if(!plan||typeof plan!=='object'||Array.isArray(plan)||['cancelled','skipped','deleted'].includes(String(plan.status||'').trim().toLowerCase()))return false;const start=stamp(plan.startAt),end=stamp(plan.endAt);return start===null||end===null||end<=start});
}
function unplacedRoutinePlans(workspace){return unplacedPlans(workspace).filter(plan=>typeof plan.idealProposalId==='string'&&!!plan.idealProposalId.trim())}
function unionDuration(xs){
 const sorted=xs.filter(x=>good(x.start)&&good(x.end)&&x.end>x.start).slice().sort((a,b)=>a.start-b.start);
 let total=0,last=-Infinity;
 for(const x of sorted){if(x.end>last){total+=x.end-Math.max(x.start,last);last=x.end;}}
 return total;
}
function mergeIntervals(xs){
 const sorted=(xs||[]).filter(x=>good(x.start)&&good(x.end)&&x.end>x.start).slice().sort((a,b)=>a.start-b.start);
 const merged=[];
 for(const x of sorted){const last=merged[merged.length-1];if(last&&x.start<=last.end)last.end=Math.max(last.end,x.end);else merged.push({start:x.start,end:x.end});}
 return merged;
}
function intersectionDuration(left,right){
 const a=mergeIntervals(left),b=mergeIntervals(right);let i=0,j=0,total=0;
 while(i<a.length&&j<b.length){total+=Math.max(0,Math.min(a[i].end,b[j].end)-Math.max(a[i].start,b[j].start));if(a[i].end<=b[j].end)i++;else j++;}
 return total;
}
function summarize(workspace,{start,end,now=Date.now(),includeSourceIndex=false}={}){
 if(!good(start)||!good(end)||end<=start||!good(now))throw new RangeError('Invalid analytics time window');
 const clip=(x,limit=end)=>{const a=Math.max(x.start,start),b=Math.min(x.end,end,limit);return b>a?{...x,start:a,end:b}:null;};
 // The optional source index lets a read-only consumer associate an interval
 // with its actual input record, even when legacy identifiers are ambiguous.
 // This position is valid only for this call, is not an identifier and must
 // not be persisted. It is absent from the default public result.
 // Clip each interval as it is read instead of building arrays for the
 // entire history before discarding records outside the requested window.
 const recorded=[],sessions=Array.isArray(workspace?.sessions)?workspace.sessions:[];
 const accept=(a,b,name,id,index)=>{
  const clippedStart=Math.max(a,start),clippedEnd=Math.min(b,end,now);if(clippedEnd<=clippedStart)return;
  const part={start:clippedStart,end:clippedEnd,name,id};if(includeSourceIndex)part.sourceIndex=index;recorded.push(part);
 };
 for(let i=0;i<sessions.length;i++)visitIntervals(sessions[i],now,accept,i);
 const planned=[],schedule=Array.isArray(workspace?.schedule)?workspace.schedule:[];
 for(const plan of schedule)for(const part of planIntervals(plan)){const clipped=clip(part);if(clipped)planned.push(clipped)}
 const summedRecordedMs=recorded.reduce((n,x)=>n+x.end-x.start,0),uniqueRecordedMs=unionDuration(recorded);
 const summedPlannedMs=planned.reduce((n,x)=>n+x.end-x.start,0);
 return {start,end,now,recorded,planned,summedRecordedMs,uniqueRecordedMs,overlapRecordedMs:summedRecordedMs-uniqueRecordedMs,summedPlannedMs,uniquePlannedMs:unionDuration(planned),recordedDuringPlannedMs:intersectionDuration(recorded,planned),plannedOverlapMs:summedPlannedMs-unionDuration(planned)};
}
// A checklist confirmation applies only to the occurrence whose schedule was
// reviewed. A later edit must not silently confirm the changed occurrence.
function routineConfirmationState(plan,now=Date.now()){
 const audit=Array.isArray(plan?.planOutcomeAuditV1)?plan.planOutcomeAuditV1:[],last=audit.at(-1);
 if(last?.action!=='routine-confirm')return null;
 return plan.status==='completed'&&typeof plan.idealProposalId==='string'&&!!plan.idealProposalId.trim()&&last.previousStatus==='planned'&&good(last.at)&&good(now)&&last.at<=now&&last.originalStartAt===plan.startAt&&last.originalEndAt===plan.endAt&&last.idealProposalId===plan.idealProposalId?'confirmed':'stale';
}
// An explicit confirmation records an outcome, never tracked time. Bind it to
// the reviewed plan so a later edit cannot silently confirm a different plan.
function commitmentReviewFingerprint(plan){
 if(!plan||typeof plan!=='object'||Array.isArray(plan))return null;
 const sort=value=>Array.isArray(value)?value.map(sort):value&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().map(key=>[key,sort(value[key])])):value;
 try{const reviewed=Object.fromEntries(Object.entries(plan).filter(([key])=>!['status','updatedAt','planOutcomeAuditV1'].includes(key)));return JSON.stringify(sort(reviewed))}catch(_){return null}
}
function commitmentConfirmationState(plan,now=Date.now()){
 const audit=Array.isArray(plan?.planOutcomeAuditV1)?plan.planOutcomeAuditV1:[],last=audit.at(-1);
 // A partial outcome carries no quantity or recorded time. It applies only
 // to the same unlinked occurrence the user explicitly reviewed.
 if(last?.action==='commitment-partial'){
  const fingerprint=commitmentReviewFingerprint(plan),routineTag=plan.idealProposalId!=null&&(typeof plan.idealProposalId!=='string'||!!plan.idealProposalId.trim());
  return plan.status==='planned'&&plan.sessionId==null&&!routineTag&&typeof plan.id==='string'&&!!plan.id.trim()&&Number.isFinite(plan.startAt)&&Number.isFinite(plan.endAt)&&plan.endAt>plan.startAt&&Number.isFinite(last.at)&&Number.isFinite(now)&&last.at>=plan.endAt&&last.at<=now&&last.previousStatus==='planned'&&typeof last.reviewedFingerprint==='string'&&!!fingerprint&&last.reviewedFingerprint===fingerprint?'partial':'stale';
 }
 if(last?.action==='commitment-partial-reopen')return null;
 if(last?.action!=='commitment-confirm')return last?.action==='commitment-reopen'?(plan.status==='planned'?null:'stale'):audit.some(entry=>entry?.action==='commitment-confirm')?'stale':null;
 const fingerprint=commitmentReviewFingerprint(plan);
 const priorAllowed=last.previousStatus==='planned'||last.previousStatus==='completed'&&audit.at(-2)?.action==='commitment-confirm';
 const routineTag=plan.idealProposalId!=null&&(typeof plan.idealProposalId!=='string'||!!plan.idealProposalId.trim());
 return plan.status==='completed'&&plan.sessionId==null&&!routineTag&&typeof plan.id==='string'&&!!plan.id.trim()&&Number.isFinite(plan.startAt)&&Number.isFinite(plan.endAt)&&plan.endAt>plan.startAt&&Number.isFinite(last.at)&&Number.isFinite(now)&&last.at>=plan.endAt&&last.at<=now&&priorAllowed&&typeof last.reviewedFingerprint==='string'&&!!fingerprint&&last.reviewedFingerprint===fingerprint?'confirmed':'stale';
}
// Per-name averages use unrounded finished-session portions in the requested
// period. A session is counted once even when it spans days or has pauses.
// Ambiguous identifiers and malformed overlapping segments are not guessed.
function activityAverages(workspace,{start,end,now=Date.now()}={}){
 if(!good(start)||!good(end)||!good(now)||end<start)throw new RangeError('Invalid activity-average window');
 const sessions=Array.isArray(workspace?.sessions)?workspace.sessions:[],counts=new Map(),groups=new Map();
 for(const session of sessions){const id=session?.id;if(id!==null&&id!==undefined&&String(id).trim()){const key=String(id);counts.set(key,(counts.get(key)||0)+1)}}
 let excluded=0;
 for(const session of sessions){
  if(!session||session.status!=='finished')continue;
  const finished=ms(session.endAt??session.end??session.endedAt);
  if(!good(finished)||finished>now)continue;
  if(session.seedBatch||session.assumed||session.isExample||session.developmentExample||['assumed-demo','development-starter','development-seed','imported-example'].includes(session.source)||session.notes==='Synthetic Preview test record')continue;
  // Missing segments are supported legacy data. A present but invalid or
  // empty segment collection is different: falling back to start/end would
  // invent active time, potentially including a pause.
  const hasSegments=Object.prototype.hasOwnProperty.call(session,'segments');
  const invalidSegmentContainer=hasSegments&&(!Array.isArray(session.segments)||!session.segments.length);
  const raw=invalidSegmentContainer?[]:intervals(session,now).slice().sort((a,b)=>a.start-b.start);
  const touching=raw.some(x=>x.end>start&&x.start<end&&x.start<now);
  const malformedSegments=invalidSegmentContainer||(Array.isArray(session.segments)&&raw.length!==session.segments.length);
  if(!touching){
   // Unreadable parts may still belong to this period even if none of the
   // readable portions intersect it. Never infer their duration; disclose the
   // exclusion unless the saved session bounds rule out an intersection.
   const begun=ms(session.startAt??session.start??session.startedAt);
   if(malformedSegments&&end>start&&finished>start&&(!good(begun)||begun<Math.min(end,now)))excluded++;
   continue;
  }
  const id=session.id===null||session.id===undefined?'':String(session.id);
  if(!id.trim()||counts.get(id)!==1||malformedSegments||raw.some((x,i)=>x.end>finished||(i>0&&x.start<raw[i-1].end))){excluded++;continue}
  const value=raw.reduce((sum,x)=>sum+Math.max(0,Math.min(x.end,end,now)-Math.max(x.start,start)),0);
  if(!good(value)||value<=0){if(!good(value))excluded++;continue}
  const name=String(session.name??session.activity??session.label??'').trim()||'Unnamed activity';
  const group=groups.get(name)||{name,totalMs:0,sessions:0};
  group.totalMs+=value;group.sessions++;groups.set(name,group);
 }
 const activities=[...groups.values()].map(group=>({...group,averageMs:group.totalMs/group.sessions})).sort((a,b)=>b.totalMs-a.totalMs||a.name.localeCompare(b.name));
 return {activities,excluded};
}
// Resolve only explicit, unique plan/session references. A legacy activity-only
// reference is useful for inspection but does not establish the plan outcome.
// This index is read-only, local to the supplied snapshot and never persisted.
function planLinkIndex(workspace){
 const key=value=>typeof value==='string'&&value.trim()?value:typeof value==='number'&&Number.isFinite(value)&&value!==0?String(value):null;
 const present=value=>value!==null&&value!==undefined&&value!=='';
 const plans=Array.isArray(workspace?.schedule)?workspace.schedule:[],sessions=Array.isArray(workspace?.sessions)?workspace.sessions:[],planIds=new Map(),planLinksBySession=new Map(),sessionsById=new Map(),sessionsByPlan=new Map();
 for(const p of plans){const id=key(p?.id),session=key(p?.sessionId);if(id)planIds.set(id,(planIds.get(id)||0)+1);if(session)planLinksBySession.set(session,(planLinksBySession.get(session)||0)+1)}
 for(const s of sessions){const id=key(s?.id),plan=key(s?.plannedId);if(id){const rows=sessionsById.get(id)||[];rows.push(s);sessionsById.set(id,rows)}if(plan){const rows=sessionsByPlan.get(plan)||[];rows.push(s);sessionsByPlan.set(plan,rows)}}
 function inspect(plan){
  const id=key(plan?.id),forward=present(plan?.sessionId),linkedSessions=id?sessionsByPlan.get(id)||[]:[];
  if(!forward&&!linkedSessions.length)return {status:'none'};
  if(!id||planIds.get(id)!==1)return {status:'ambiguous'};
  let session,sessionId;
  if(forward){
   sessionId=key(plan.sessionId);if(!sessionId)return {status:'ambiguous'};
   const matches=sessionsById.get(sessionId)||[];if(matches.length!==1)return {status:'ambiguous'};
   session=matches[0];const plannedId=key(session.plannedId);
   if(present(session.plannedId)&&(!plannedId||plannedId!==id))return {status:'ambiguous'};
   if(planLinksBySession.get(sessionId)!==1||linkedSessions.length>1||linkedSessions.some(s=>s!==session))return {status:'ambiguous'};
   return {status:'linked',session};
  }
  if(linkedSessions.length!==1)return {status:'ambiguous'};
  session=linkedSessions[0];sessionId=key(session?.id);
  if(!sessionId||(sessionsById.get(sessionId)||[]).length!==1||(planLinksBySession.get(sessionId)||0)!==0)return {status:'ambiguous'};
  return {status:'activity-only',session};
 }
 return Object.freeze({inspect});
}
// Conservative read-only evidence for reviewing scheduling duration. Compare
// full active segments with the currently saved, uniquely linked plans. Those
// plans are not historical snapshots and may have been edited since the work.
function planDurationPatterns(workspace,{start,end,now=Date.now()}={}){
 if(!good(start)||!good(end)||!good(now)||end<start)throw new RangeError('Invalid plan-duration window');
 const sessions=Array.isArray(workspace?.sessions)?workspace.sessions:[],plans=Array.isArray(workspace?.schedule)?workspace.schedule:[],links=planLinkIndex(workspace),bySession=new Map(),groups=new Map();
 const key=value=>typeof value==='string'&&value.trim()?value:typeof value==='number'&&Number.isFinite(value)&&value!==0?String(value):null;
 const marked=value=>value&&(value.seedBatch||value.assumed||value.isExample||value.developmentExample||['assumed-demo','development-starter','development-seed','imported-example'].includes(value.source)||value.notes==='Synthetic Preview test record');
 const numeric=value=>(typeof value==='number'||typeof value==='string'&&!!value.trim())&&Number.isFinite(Number(value))?Number(value):NaN;
 for(const plan of plans){const id=key(plan?.sessionId);if(id){const rows=bySession.get(id)||[];rows.push(plan);bySession.set(id,rows)}}
 for(const session of sessions){
  if(!session||session.status!=='finished'||marked(session)||typeof session.id!=='string'||!session.id.trim()||typeof session.name!=='string'||!session.name.trim()||!Number.isFinite(session.startAt)||!Number.isFinite(session.endAt)||session.endAt<=session.startAt||session.endAt<=start||session.endAt>end||session.endAt>now)continue;
  const candidates=bySession.get(session.id)||[];if(candidates.length!==1)continue;const plan=candidates[0];
  if(marked(plan)||!['planned','started','completed','finished'].includes(plan.status))continue;
  let link;try{link=links.inspect(plan)}catch(_){continue}if(link?.status!=='linked'||link.session!==session)continue;
  const a=numeric(plan.startAt),b=numeric(plan.endAt),planned=b-a;if(!good(a)||!good(b)||!(planned>0)||!Number.isSafeInteger(planned))continue;
  if(!Array.isArray(session.segments)||!session.segments.length)continue;
  const parts=intervals(session,now).slice().sort((x,y)=>x.start-y.start);
  if(parts.length!==session.segments.length||parts[0].start!==session.startAt||parts.some((part,i)=>part.start<session.startAt||part.end>session.endAt||(i>0&&part.start<parts[i-1].end)))continue;
  const recorded=parts.reduce((sum,part)=>sum+part.end-part.start,0),finishedDay=new Date(session.endAt-1);
  if(!good(recorded)||!Number.isFinite(finishedDay.getTime()))continue;
  const group=groups.get(session.name)||{name:session.name,eligible:0,longer:0,longerDays:new Set()};group.eligible++;
  if(recorded-planned>=5*60000){group.longer++;group.longerDays.add([finishedDay.getFullYear(),finishedDay.getMonth(),finishedDay.getDate()].join('-'))}
  groups.set(session.name,group);
 }
 return [...groups.values()].filter(group=>group.eligible>=3&&group.longer>=3&&group.longerDays.size>=3&&group.longer*5>=group.eligible*3).map(group=>({name:group.name,eligible:group.eligible,longer:group.longer,days:group.longerDays.size})).sort((a,b)=>b.longer-a.longer||a.name.localeCompare(b.name));
}
function localDayBounds(year,month,day){return {start:new Date(year,month-1,day).getTime(),end:new Date(year,month-1,day+1).getTime()};}
function daily(workspace,{year,month,day,now=Date.now()}){return summarize(workspace,{...localDayBounds(year,month,day),now});}
return Object.freeze({summarize,daily,localDayBounds,unionDuration,intersectionDuration,sessionIntervals:intervals,activityAverages,planLinkIndex,planDurationPatterns,routineConfirmationState,commitmentReviewFingerprint,commitmentConfirmationState,unplacedRoutinePlans,unplacedPlans});
});
