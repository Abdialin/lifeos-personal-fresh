/* User-defined life areas: append-only definitions and read-only activity evidence.
 * Areas never create, edit or delete activities, plans, goals or habit checks. */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.LifeOSLifeAreasV1=api})(typeof globalThis!=='undefined'?globalThis:this,function(root){
'use strict';
const fail=reason=>({ok:false,reason});
const object=value=>!!value&&typeof value==='object'&&!Array.isArray(value);
const keysAre=(value,keys)=>object(value)&&Object.keys(value).length===keys.length&&keys.every(key=>Object.prototype.hasOwnProperty.call(value,key));
const has=(value,key)=>Object.prototype.hasOwnProperty.call(value,key);
const keysAllowed=(value,required,optional)=>object(value)&&required.every(key=>has(value,key))&&Object.keys(value).every(key=>required.includes(key)||optional.includes(key));
const validLinks=value=>Array.isArray(value)&&value.length<=30&&value.every(id)&&new Set(value).size===value.length;
const id=value=>typeof value==='string'&&value.length>0&&value.length<=128&&value===value.trim();
const text=(value,max)=>typeof value==='string'&&value.length>0&&value.length<=max&&value===value.trim();
const icons=Object.freeze(['layers','book','briefcase','heart','users','spark']);
const colors=Object.freeze(['#65e8bb','#69b7fa','#a38af8','#f28ea4','#f3ab58','#f0d761']);
const valid=value=>keysAllowed(value,['name','description','icon','color','categories','weeklyTargetMinutes','archived'],['goalIds','habitIds','monthlyTargetMinutes','weeklyDaysTarget'])&&(!has(value,'monthlyTargetMinutes')||value.monthlyTargetMinutes===null||Number.isSafeInteger(value.monthlyTargetMinutes)&&value.monthlyTargetMinutes>0&&value.monthlyTargetMinutes<=46500)&&(!has(value,'weeklyDaysTarget')||value.weeklyDaysTarget===null||Number.isSafeInteger(value.weeklyDaysTarget)&&value.weeklyDaysTarget>0&&value.weeklyDaysTarget<=7)&&(!has(value,'goalIds')||validLinks(value.goalIds))&&(!has(value,'habitIds')||validLinks(value.habitIds))&&text(value.name,100)&&typeof value.description==='string'&&value.description.length<=240&&value.description===value.description.trim()&&icons.includes(value.icon)&&colors.includes(value.color)&&Array.isArray(value.categories)&&value.categories.length<=16&&value.categories.every(category=>text(category,80))&&new Set(value.categories).size===value.categories.length&&(value.weeklyTargetMinutes===null||Number.isSafeInteger(value.weeklyTargetMinutes)&&value.weeklyTargetMinutes>0&&value.weeklyTargetMinutes<=10500)&&typeof value.archived==='boolean';
const copy=value=>({name:value.name,description:value.description,icon:value.icon,color:value.color,categories:[...value.categories],weeklyTargetMinutes:value.weeklyTargetMinutes,archived:value.archived,...(has(value,'goalIds')?{goalIds:[...value.goalIds]}:{}),...(has(value,'habitIds')?{habitIds:[...value.habitIds]}:{}),...(has(value,'monthlyTargetMinutes')?{monthlyTargetMinutes:value.monthlyTargetMinutes}:{}),...(has(value,'weeklyDaysTarget')?{weeklyDaysTarget:value.weeklyDaysTarget}:{})});
const sameLinks=(a,b,key)=>has(a,key)===has(b,key)&&(!has(a,key)||a[key].length===b[key].length&&a[key].every((v,i)=>v===b[key][i]));
const sameOptional=(a,b,key)=>has(a,key)===has(b,key)&&(!has(a,key)||a[key]===b[key]);
const sameContent=(a,b)=>a.name===b.name&&a.description===b.description&&a.icon===b.icon&&a.color===b.color&&a.weeklyTargetMinutes===b.weeklyTargetMinutes&&a.categories.length===b.categories.length&&a.categories.every((v,i)=>v===b.categories[i])&&sameLinks(a,b,'goalIds')&&sameLinks(a,b,'habitIds')&&sameOptional(a,b,'monthlyTargetMinutes')&&sameOptional(a,b,'weeklyDaysTarget');
function inspect(events){
 if(!Array.isArray(events))return fail('Life Area history is unavailable or needs recovery review.');
 const ids=new Set(),groups=new Map();
 for(const event of events){
  if(!keysAre(event,['version','id','areaId','previousId','action','at','after'])||event.version!==1||!id(event.id)||!id(event.areaId)||!(event.previousId===null||id(event.previousId))||!['create','update','archive','restore'].includes(event.action)||!Number.isSafeInteger(event.at)||event.at<0||!valid(event.after)||ids.has(event.id))return fail('Life Area history is ambiguous or unsupported. Keep saved records for review.');
  ids.add(event.id);if(!groups.has(event.areaId))groups.set(event.areaId,[]);groups.get(event.areaId).push(event);
 }
 const areas=[];
 for(const [areaId,group] of groups){
  const roots=group.filter(event=>event.previousId===null),next=new Map();if(roots.length!==1)return fail('Life Area history has an ambiguous start. Keep both backups for review.');
  for(const event of group){if(event.previousId!==null){if(next.has(event.previousId))return fail('Life Area history has divergent revisions. Keep both backups for review.');next.set(event.previousId,event)}}
  let current=roots[0],visited=0,previous=null;
  while(current){
   if(++visited>group.length)return fail('Life Area history has a cycle.');
   if(previous===null){if(current.action!=='create'||current.after.archived)return fail('Life Area creation needs review.');}
   else{
    if(current.action==='create'||current.action==='update'&&(previous.after.archived||current.after.archived))return fail('Life Area editing needs review.');
    if(current.action==='archive'&&(previous.after.archived||!current.after.archived||!sameContent(previous.after,current.after)))return fail('Life Area archive needs review.');
    if(current.action==='restore'&&(!previous.after.archived||current.after.archived||!sameContent(previous.after,current.after)))return fail('Life Area restoration needs review.');
   }
   previous=current;current=next.get(current.id)||null;
  }
  if(visited!==group.length)return fail('Life Area history has a missing or disconnected revision. Keep both backups for review.');
  areas.push({id:areaId,revision:previous.id,...copy(previous.after)});
 }
 areas.sort((a,b)=>a.name.localeCompare(b.name)||a.id.localeCompare(b.id));return {ok:true,areas};
}
function propose(events,request){
 const state=inspect(events);if(!state.ok)return state;
 if(!object(request)||!id(request.areaId)||!id(request.eventId)||!Number.isSafeInteger(request.at)||request.at<0||!['create','update','archive','restore'].includes(request.action)||events.some(event=>event.id===request.eventId))return fail('Life Area action or identifier needs review. No records changed.');
 const existing=state.areas.find(area=>area.id===request.areaId),action=request.action;
 if(action==='create'?(!!existing||request.expected!==null):(!existing||existing.revision!==request.expected))return fail('This Life Area changed or its identifier is already in use. No records changed.');
 let after;
 if(action==='create'||action==='update'){
  if(action==='update'&&existing.archived)return fail('Restore this Life Area before editing it.');
  if(!keysAllowed(request.values,['name','description','icon','color','categories','weeklyTargetMinutes'],['goalIds','habitIds','monthlyTargetMinutes','weeklyDaysTarget']))return fail('Life Area details need review.');
  const v=request.values;after={name:typeof v.name==='string'?v.name.trim():v.name,description:typeof v.description==='string'?v.description.trim():v.description,icon:v.icon,color:v.color,categories:Array.isArray(v.categories)?v.categories.map(category=>typeof category==='string'?category.trim():category):v.categories,weeklyTargetMinutes:v.weeklyTargetMinutes,archived:false,...(has(v,'goalIds')?{goalIds:Array.isArray(v.goalIds)?[...v.goalIds]:v.goalIds}:{}),...(has(v,'habitIds')?{habitIds:Array.isArray(v.habitIds)?[...v.habitIds]:v.habitIds}:{}),...(has(v,'monthlyTargetMinutes')?{monthlyTargetMinutes:v.monthlyTargetMinutes}:{}),...(has(v,'weeklyDaysTarget')?{weeklyDaysTarget:v.weeklyDaysTarget}:{})};
  if(!valid(after))return fail('Enter a name, supported colour and icon, distinct categories and valid optional targets.');
 }else{
  if(action==='archive'&&existing.archived||action==='restore'&&!existing.archived)return fail('Life Area status changed. No records changed.');
  after={...copy(existing),archived:action==='archive'};
 }
 const event={version:1,id:request.eventId,areaId:request.areaId,previousId:existing?existing.revision:null,action,at:request.at,after};const checked=inspect([...events,event]);return checked.ok?{ok:true,event}:checked;
}
// Only explicitly associated categories contribute. Unique time is a union of
// their underlying intervals; overlaps are separately reported, never erased.
function evidence(area,workspace,{start,end,now=Date.now(),insights=root.LifeOSInsightsLiveV1,engine=root.LifeOSUnifiedAnalytics,classify=root.lifeosActivityClassification}={}){
 const unavailable={available:false,associated:false,uniqueMs:null,recordedMs:null,overlapMs:null,recordCount:null,targetMs:null,records:[]};
 if(!object(area)||!valid({name:area.name,description:area.description,icon:area.icon,color:area.color,categories:area.categories,weeklyTargetMinutes:area.weeklyTargetMinutes,archived:area.archived,...(has(area,'goalIds')?{goalIds:area.goalIds}:{}),...(has(area,'habitIds')?{habitIds:area.habitIds}:{}),...(has(area,'monthlyTargetMinutes')?{monthlyTargetMinutes:area.monthlyTargetMinutes}:{}),...(has(area,'weeklyDaysTarget')?{weeklyDaysTarget:area.weeklyDaysTarget}:{})})||typeof insights?.report!=='function'||typeof engine?.unionDuration!=='function'||typeof classify!=='function')return unavailable;
 const targetMs=area.weeklyTargetMinutes===null?null:area.weeklyTargetMinutes*60000;
 try{
  const report=insights.report(workspace,{start,end,now,engine,classify});if(!report?.available||!Array.isArray(report.records))return unavailable;
  if(!area.categories.length)return {available:true,associated:false,uniqueMs:null,recordedMs:null,overlapMs:null,recordCount:null,targetMs,records:[],excludedExamples:report.excludedExamples};
  const chosen=new Set(area.categories),records=report.records.filter(row=>chosen.has(row.category));let recordedMs=0;const intervals=[];
  for(const row of records){if(!Number.isFinite(row.recordedMs)||row.recordedMs<0||!Array.isArray(row.intervals))return unavailable;recordedMs+=row.recordedMs;for(const part of row.intervals){if(!Number.isFinite(part.start)||!Number.isFinite(part.end)||part.end<=part.start)return unavailable;intervals.push({start:part.start,end:part.end})}}
  const uniqueMs=engine.unionDuration(intervals);if(!Number.isFinite(uniqueMs)||uniqueMs<0||uniqueMs>recordedMs)return unavailable;
  return {available:true,associated:true,uniqueMs,recordedMs,overlapMs:recordedMs-uniqueMs,recordCount:records.length,targetMs,records,excludedExamples:report.excludedExamples};
 }catch(_){return unavailable}
}
// Seven actual local calendar days, never inferred behaviour or target history.
function history(area,workspace,{now=Date.now(),days=7,insights=root.LifeOSInsightsLiveV1,engine=root.LifeOSUnifiedAnalytics,classify=root.lifeosActivityClassification}={}){
 const unavailable={available:false,associated:false,days:[]};
 if(!Number.isFinite(now)||!Number.isInteger(days)||days<1||days>30||typeof insights?.localDay!=='function')return unavailable;
 try{
  const first=insights.localDay(now,1-days),today=insights.localDay(now),end=Math.max(now,today+1),result=evidence(area,workspace,{start:first,end,now,insights,engine,classify});
  if(!result.available)return unavailable;if(!result.associated)return {available:true,associated:false,days:[],excludedExamples:result.excludedExamples};
  const output=[];
  for(let i=0;i<days;i++){
   const start=insights.localDay(now,i+1-days),finish=insights.localDay(start,1),limit=Math.min(finish,now),intervals=[];let recordCount=0;
   for(const row of result.records){let found=false;for(const part of row.intervals){const a=Math.max(start,part.start),b=Math.min(limit,part.end);if(b>a){intervals.push({start:a,end:b});found=true}}if(found)recordCount++}
   const uniqueMs=recordCount?engine.unionDuration(intervals):null;if(uniqueMs!==null&&(!Number.isFinite(uniqueMs)||uniqueMs<0))return unavailable;
   output.push({start,end:finish,uniqueMs,recordCount});
  }
  return {available:true,associated:true,days:output,excludedExamples:result.excludedExamples};
 }catch(_){return unavailable}
}
return Object.freeze({icons,colors,inspect,propose,evidence,history});
});
