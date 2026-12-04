/* Manual routine steps are immutable review events. They do not change plans,
 * automatically confirm routines, create activities or record time. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.LifeOSRoutineChecklistsV1=api})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const fail=reason=>({ok:false,reason});
const obj=value=>!!value&&typeof value==='object'&&!Array.isArray(value);
const keys=(value,expected)=>obj(value)&&Object.keys(value).length===expected.length&&expected.every(key=>Object.prototype.hasOwnProperty.call(value,key));
const id=value=>typeof value==='string'&&value.length>0&&value.length<=128&&value===value.trim();
const text=(value,max)=>typeof value==='string'&&value.trim().length>0&&value.length<=max;
const snapshotPlan=plan=>obj(plan)&&id(plan.id)&&text(plan.name,200)&&Number.isSafeInteger(plan.startAt)&&Number.isSafeInteger(plan.endAt)&&plan.endAt>plan.startAt&&text(plan.idealProposalId,256)?{id:plan.id,name:plan.name,startAt:plan.startAt,endAt:plan.endAt,idealProposalId:plan.idealProposalId}:null;
const templateSnapshot=template=>obj(template)&&id(template.id)&&id(template.revision)&&text(template.name,100)&&template.archived===false&&Array.isArray(template.steps)&&template.steps.length>0&&template.steps.length<=20&&template.steps.every(step=>text(step,100))?{id:template.id,revision:template.revision,name:template.name,steps:[...template.steps]}:null;
const validPlan=value=>keys(value,['id','name','startAt','endAt','idealProposalId'])&&!!snapshotPlan(value);
const validTemplate=value=>keys(value,['id','revision','name','steps'])&&!!templateSnapshot({...value,archived:false});
const validAttachment=value=>keys(value,['plan','template'])&&validPlan(value.plan)&&validTemplate(value.template);
const canonical=value=>Array.isArray(value)?value.map(canonical):obj(value)?Object.fromEntries(Object.keys(value).sort().map(key=>[key,canonical(value[key])])):value;
const same=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
const matchesPlan=(attachment,plan)=>validAttachment(attachment)&&!!snapshotPlan(plan)&&same(attachment.plan,snapshotPlan(plan));
function inspect(events){
 if(!Array.isArray(events))return fail('Routine checklist history is unavailable or needs recovery review.');
 const ids=new Set(),groups=new Map();
 for(const event of events){
  if(!keys(event,['version','id','planId','previousId','action','at','attachment','step'])||event.version!==1||!id(event.id)||!id(event.planId)||!(event.previousId===null||id(event.previousId))||!['attach','replace','check','uncheck','add','rename','remove'].includes(event.action)||!Number.isSafeInteger(event.at)||event.at<0||ids.has(event.id))return fail('Routine checklist history contains an unsupported or duplicate record. Keep both backups for review.');
  if(['attach','replace'].includes(event.action)?!validAttachment(event.attachment)||event.attachment.plan.id!==event.planId||event.step!==null:event.action==='add'?event.attachment!==null||!text(event.step,100)||event.step!==event.step.trim():event.action==='rename'?event.attachment!==null||!keys(event.step,['index','name'])||!Number.isInteger(event.step.index)||event.step.index<0||!text(event.step.name,100)||event.step.name!==event.step.name.trim():event.attachment!==null||!Number.isInteger(event.step)||event.step<0)return fail('Routine checklist history has an invalid change. Keep both backups for review.');
  ids.add(event.id);if(!groups.has(event.planId))groups.set(event.planId,[]);groups.get(event.planId).push(event);
 }
 const items=[];
 for(const [planId,group] of groups){
  const roots=group.filter(event=>event.previousId===null),next=new Map();if(roots.length!==1)return fail('Routine checklist history has an ambiguous starting revision.');
  for(const event of group)if(event.previousId!==null){if(next.has(event.previousId))return fail('Routine checklist history has divergent revisions. Keep both backups for review.');next.set(event.previousId,event)}
  let current=roots[0],previous=null,visited=0,attachment=null,steps=[],checked=[];
  while(current){
   if(++visited>group.length)return fail('Routine checklist history contains a cycle.');
   if(!previous&&current.action!=='attach'||previous&&current.action==='attach')return fail('Routine checklist attachment needs review.');
   if(current.action==='attach'||current.action==='replace'){attachment=JSON.parse(JSON.stringify(current.attachment));steps=[...attachment.template.steps];checked=steps.map(()=>false)}
   else if(current.action==='add'){if(!attachment||steps.length>=20)return fail('Routine checklist step history needs review.');steps.push(current.step);checked.push(false)}
   else if(current.action==='rename'){if(!attachment||current.step.index>=steps.length||steps[current.step.index]===current.step.name)return fail('Routine checklist step history needs review.');steps[current.step.index]=current.step.name}
   else if(current.action==='remove'){if(!attachment||current.step>=steps.length)return fail('Routine checklist step history needs review.');steps.splice(current.step,1);checked.splice(current.step,1)}
   else{if(!attachment||current.step>=checked.length||current.at<attachment.plan.startAt||checked[current.step]===(current.action==='check'))return fail('Routine checklist step history needs review.');checked[current.step]=current.action==='check'}
   previous=current;current=next.get(current.id)||null;
  }
  if(visited!==group.length)return fail('Routine checklist history has a missing or disconnected revision.');
  items.push({planId,revision:previous.id,attachment,steps,checked});
 }
 items.sort((a,b)=>a.planId.localeCompare(b.planId));return {ok:true,items};
}
function propose(events,request){
 const state=inspect(events);if(!state.ok)return state;
 const plan=snapshotPlan(request?.plan),action=request?.action;
 if(!plan||!['planned','started','completed','finished'].includes(request?.plan?.status)||!id(request?.eventId)||!Number.isSafeInteger(request?.at)||request.at<0||!['attach','replace','check','uncheck','add','rename','remove'].includes(action)||events.some(event=>event.id===request.eventId))return fail('The routine, checklist action or identifier needs review. No records were changed.');
 const item=state.items.find(row=>row.planId===plan.id);
 if(action==='attach'?(!!item||request.expected!==null):(!item||item.revision!==request.expected))return fail('This checklist changed. Review it again; no records were changed.');
 let attachment=null,step=null;
 if(action==='attach'||action==='replace'){
  const template=templateSnapshot(request.template);if(!template)return fail('Choose a current template with at least one step.');attachment={plan,template};
 }else{
  if(!matchesPlan(item.attachment,plan))return fail('This routine changed. Review its checklist before recording a step.');
  if(action==='add'){step=typeof request.step==='string'?request.step.trim():null;if(!text(step,100)||item.steps.length>=20)return fail('Enter a step of up to 100 characters; a checklist can contain at most 20 steps.')}
  else if(action==='rename'){const index=request.step?.index,name=typeof request.step?.name==='string'?request.step.name.trim():null;if(!keys(request.step,['index','name'])||!Number.isInteger(index)||index<0||index>=item.steps.length||!text(name,100)||item.steps[index]===name)return fail('The step name is invalid or unchanged. No records were changed.');step={index,name}}
  else if(action==='remove'){step=request.step;if(!Number.isInteger(step)||step<0||step>=item.steps.length)return fail('This step changed. No records were changed.')}
  else{step=request.step;if(!Number.isInteger(step)||step<0||step>=item.checked.length||request.at<plan.startAt||item.checked[step]===(action==='check'))return fail('This step changed or is not ready to confirm. No records were changed.')}
 }
 const event={version:1,id:request.eventId,planId:plan.id,previousId:item?item.revision:null,action,at:request.at,attachment,step},result=inspect([...events,event]);return result.ok?{ok:true,event}:result;
}
return Object.freeze({inspect,propose,snapshotPlan,matchesPlan});
});
