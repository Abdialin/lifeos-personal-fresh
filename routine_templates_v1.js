/* Routine templates: pure, append-only revision model. No storage or writes.
 * Planned occurrences and recorded activities remain separate records. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.LifeOSRoutineTemplatesV1=api})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const fail=reason=>({ok:false,reason});
const isObject=value=>!!value&&typeof value==='object'&&!Array.isArray(value);
const keysAre=(value,keys)=>isObject(value)&&Object.keys(value).length===keys.length&&keys.every(key=>Object.prototype.hasOwnProperty.call(value,key));
const id=value=>typeof value==='string'&&value.length>0&&value.length<=128&&value===value.trim();
const text=(value,max)=>typeof value==='string'&&value.length>0&&value.length<=max&&value===value.trim();
const values=value=>keysAre(value,['name','steps','archived'])&&text(value.name,100)&&Array.isArray(value.steps)&&value.steps.length<=20&&value.steps.every(step=>text(step,100))&&typeof value.archived==='boolean';
const sameContent=(a,b)=>a.name===b.name&&a.steps.length===b.steps.length&&a.steps.every((step,i)=>step===b.steps[i]);
const copy=value=>({name:value.name,steps:[...value.steps],archived:value.archived});
function inspect(events){
 if(!Array.isArray(events))return fail('Template history is unavailable or needs recovery review.');
 const ids=new Set(),groups=new Map();
 for(const event of events){
  if(!keysAre(event,['version','id','templateId','previousId','action','at','after'])||event.version!==1||!id(event.id)||!id(event.templateId)||!(event.previousId===null||id(event.previousId))||!['create','update','archive','restore'].includes(event.action)||!Number.isSafeInteger(event.at)||event.at<0||!values(event.after)||ids.has(event.id))return fail('Template history contains an unsupported or duplicate record. Keep both backups for review.');
  ids.add(event.id);if(!groups.has(event.templateId))groups.set(event.templateId,[]);groups.get(event.templateId).push(event);
 }
 const templates=[];
 for(const [templateId,group] of groups){
  const roots=group.filter(event=>event.previousId===null),next=new Map();
  if(roots.length!==1)return fail('Template history has an ambiguous starting revision. Keep both backups for review.');
  for(const event of group){if(event.previousId!==null){if(next.has(event.previousId))return fail('Template history has divergent revisions. Keep both backups for review.');next.set(event.previousId,event)}}
  let current=roots[0],visited=0,previous=null;
  while(current){
   if(++visited>group.length)return fail('Template history contains a cycle. Keep both backups for review.');
   if(previous===null){if(current.action!=='create'||current.after.archived)return fail('Template creation needs review.');}
   else {
    if(current.action==='update'&&(previous.after.archived||current.after.archived))return fail('An archived template cannot be edited.');
    if(current.action==='archive'&&(previous.after.archived||!current.after.archived||!sameContent(previous.after,current.after)))return fail('Template archive needs review.');
    if(current.action==='restore'&&(!previous.after.archived||current.after.archived||!sameContent(previous.after,current.after)))return fail('Template restore needs review.');
    if(current.action==='create')return fail('Template history has an unexpected creation.');
   }
   previous=current;current=next.get(current.id)||null;
  }
  if(visited!==group.length)return fail('Template history has a missing or disconnected revision. Keep both backups for review.');
  templates.push({id:templateId,revision:previous.id,...copy(previous.after)});
 }
 templates.sort((a,b)=>a.name.localeCompare(b.name)||a.id.localeCompare(b.id));
 return {ok:true,templates};
}
function propose(events,request){
 const state=inspect(events);if(!state.ok)return state;
 if(!isObject(request)||!id(request.templateId)||!id(request.eventId)||!Number.isSafeInteger(request.at)||request.at<0||!['create','update','archive','restore'].includes(request.action)||events.some(event=>event.id===request.eventId))return fail('Template action or identifier needs review. No records were changed.');
 const existing=state.templates.find(template=>template.id===request.templateId),action=request.action;
 if(action==='create'?(!!existing||request.expected!==null):(!existing||existing.revision!==request.expected))return fail('This template changed or its identifier is already in use. No records were changed.');
 let after;
 if(action==='create'||action==='update'){
  if(action==='update'&&existing.archived)return fail('Restore this template before editing it.');
  if(!keysAre(request.values,['name','steps']))return fail('Template details need review.');
  after={name:typeof request.values.name==='string'?request.values.name.trim():request.values.name,steps:Array.isArray(request.values.steps)?request.values.steps.map(step=>typeof step==='string'?step.trim():step):request.values.steps,archived:false};
  if(!values(after))return fail('Enter a name and up to 20 non-empty steps, each at most 100 characters.');
 }else{
  if(action==='archive'&&existing.archived||action==='restore'&&!existing.archived)return fail('Template status changed. No records were changed.');
  after={name:existing.name,steps:[...existing.steps],archived:action==='archive'};
 }
 const event={version:1,id:request.eventId,templateId:request.templateId,previousId:existing?existing.revision:null,action,at:request.at,after};
 const updated=inspect([...events,event]);if(!updated.ok)return updated;
 return {ok:true,event};
}
return Object.freeze({inspect,propose});
});
