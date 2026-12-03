/* LifeOS Insights Live: read-only, raw-millisecond evidence for local periods.
 * Uses the shared activity interval engine and classifier; never changes records. */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.LifeOSInsightsLiveV1=api;})(typeof globalThis!=='undefined'?globalThis:this,function(root){
'use strict';
const marked=s=>!!(s?.seedBatch||s?.assumed||s?.isExample||s?.developmentExample||['development-starter','development-seed','assumed-demo','imported-example'].includes(s?.source)||s?.notes==='Synthetic Preview test record');
const stamp=value=>typeof value==='number'&&Number.isFinite(value)?value:typeof value==='string'&&value.trim()?(Number.isFinite(Number(value))?Number(value):Date.parse(value)):NaN;
function localDay(value,offset=0){const d=new Date(value);if(!Number.isFinite(d.getTime())||!Number.isInteger(offset))throw new RangeError('Invalid local date');return new Date(d.getFullYear(),d.getMonth(),d.getDate()+offset).getTime()}
function weekStart(value){const d=new Date(localDay(value));return localDay(value,-((d.getDay()+6)%7))}
function sourceValid(session,now){
 if(!session||typeof session!=='object'||Array.isArray(session))return false;
 const parts=Array.isArray(session.segments)?session.segments:[{start:session.startAt??session.start??session.startedAt,end:session.endAt??session.end??session.endedAt}];
 if(session.segments!==undefined&&!Array.isArray(session.segments))return false;
 const ranges=[];
 for(const part of parts){if(!part||typeof part!=='object'||Array.isArray(part))return false;const start=stamp(part.start??part.startAt),rawEnd=part.end??part.endAt,end=rawEnd==null&&session.status==='running'?now:stamp(rawEnd);if(!Number.isFinite(start)||!Number.isFinite(end)||end<start)return false;if(end>start)ranges.push({start,end})}
 ranges.sort((a,b)=>a.start-b.start);return !ranges.some((range,index)=>index>0&&range.start<ranges[index-1].end);
}
function report(workspace,{start,end,now=Date.now(),engine=root.LifeOSUnifiedAnalytics,classify=root.lifeosActivityClassification}={}){
 const unavailable=reason=>({available:false,reason,recordedMs:null,uniqueMs:null,overlapMs:null,recordCount:null,categories:[],records:[]});
 if(!workspace||!Array.isArray(workspace.sessions)||!Number.isFinite(start)||!Number.isFinite(end)||end<=start||!Number.isFinite(now)||typeof engine?.summarize!=='function'||typeof engine?.unionDuration!=='function'||typeof classify!=='function')return unavailable('Activity evidence is unavailable.');
 const records=workspace.sessions.filter(s=>!marked(s)&&s?.status!=='discarded');if(records.some(s=>!sourceValid(s,now)))return unavailable('Some activity timing needs review.');
 const ids=new Map();for(const s of records){const id=s?.id;if(id!=null&&String(id).trim()){const k=String(id);ids.set(k,(ids.get(k)||0)+1)}}
 try{
  const summary=engine.summarize({sessions:records},{start,end,now,includeSourceIndex:true}),categories=new Map(),bySource=new Map();
  if(!Array.isArray(summary?.recorded)||![summary.summedRecordedMs,summary.uniqueRecordedMs,summary.overlapRecordedMs].every(v=>Number.isFinite(v)&&v>=0))return unavailable('Activity evidence needs review.');
  for(const part of summary.recorded){const i=part.sourceIndex,session=records[i];if(!Number.isSafeInteger(i)||!session||!Number.isFinite(part.start)||!Number.isFinite(part.end)||part.end<=part.start)return unavailable('Activity source needs review.');const classification=classify(session);if(!classification||typeof classification.group!=='string'||!classification.group.trim())return unavailable('Activity classification needs review.');const group=classification.group,entry=bySource.get(i)||{index:i,id:session.id??null,name:String(session.name||'Activity'),category:group,status:String(session.status||'finished'),recordedMs:0,intervals:[]};if(entry.category!==group)return unavailable('Activity classification needs review.');entry.recordedMs+=part.end-part.start;entry.intervals.push({start:part.start,end:part.end});bySource.set(i,entry);const category=categories.get(group)||{name:group,recordedMs:0,records:new Set(),intervals:[]};category.recordedMs+=part.end-part.start;category.records.add(i);category.intervals.push({start:part.start,end:part.end});categories.set(group,category)}
  const items=[...bySource.values()].map(entry=>({...entry,inspectable:(typeof entry.id==='string'?!!entry.id.trim():typeof entry.id==='number'&&Number.isFinite(entry.id)&&entry.id!==0)&&ids.get(String(entry.id))===1}));
  const groups=[...categories.values()].map(item=>({name:item.name,recordedMs:item.recordedMs,uniqueMs:engine.unionDuration(item.intervals),recordCount:item.records.size})).sort((a,b)=>b.recordedMs-a.recordedMs||a.name.localeCompare(b.name));
  return {available:true,start,end,now,recordedMs:summary.summedRecordedMs,uniqueMs:summary.uniqueRecordedMs,overlapMs:summary.overlapRecordedMs,recordCount:items.length,excludedExamples:workspace.sessions.filter(marked).length,categories:groups,records:items};
 }catch(_){return unavailable('Activity evidence needs review.')}
}
function live(workspace,{now=Date.now(),engine=root.LifeOSUnifiedAnalytics,classify=root.lifeosActivityClassification}={}){
 try{const today=localDay(now),start=weekStart(now),trailingStart=localDay(now,-6),end=Math.max(now,today+1),week=report(workspace,{start,end,now,engine,classify});if(!week.available)return {available:false,reason:week.reason};const days=[];for(let i=0;i<7;i++){const from=localDay(now,i-6),to=localDay(now,i-5),item=report(workspace,{start:from,end:to,now,engine,classify});if(!item.available)return {available:false,reason:item.reason};days.push({start:from,end:to,recordedMs:item.recordedMs,uniqueMs:item.uniqueMs,overlapMs:item.overlapMs,recordCount:item.recordCount})}return {available:true,week,days,trailingStart}}catch(_){return {available:false,reason:'Activity evidence needs review.'}}
}
return Object.freeze({localDay,weekStart,report,live});
});
