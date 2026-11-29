/* Batch F: deterministic, local-time ideal routines and review-only proposals. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;if(root)root.LifeOSIdealPlanning=api;})(typeof window!=='undefined'?window:null,function(){
'use strict';
const validClock=s=>typeof s==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(s);
function validateRoutine(r){if(!r||typeof r.id!=='string'||!r.id||typeof r.name!=='string'||!r.name.trim()||r.name.length>80||!Number.isInteger(r.dayOfWeek)||r.dayOfWeek<0||r.dayOfWeek>6||!validClock(r.start)||!Number.isInteger(r.durationMinutes)||r.durationMinutes<5||r.durationMinutes>1440)throw Error('Invalid ideal routine');return true;}
// A recurring wall time may be skipped or occur twice on a clock-change day.
// Planning an occurrence must not silently accept Date's chosen normalization
// or offset. Keep exact timestamps internally and ask for manual review.
function repeatedLocalTime(time){
 const date=new Date(time),offset=date.getTimezoneOffset(),parts=d=>[d.getFullYear(),d.getMonth(),d.getDate(),d.getHours(),d.getMinutes(),d.getSeconds(),d.getMilliseconds()].join(':');
 const wanted=parts(date),offsets=new Set();for(let hours=-48;hours<=48;hours++)offsets.add(new Date(time+hours*3600000).getTimezoneOffset());
 for(const otherOffset of offsets){if(otherOffset===offset)continue;const other=new Date(time+(otherOffset-offset)*60000);if(other.getTimezoneOffset()===otherOffset&&parts(other)===wanted)return true}return false;
}
function clockIssue(routine,occurrence){
 validateRoutine(routine);if(!Number.isSafeInteger(occurrence?.startAt)||!Number.isSafeInteger(occurrence?.endAt)||occurrence.endAt<=occurrence.startAt)return 'This routine occurrence has an invalid time.';
 const start=new Date(occurrence.startAt),[hour,minute]=routine.start.split(':').map(Number);
 if(start.getDay()!==routine.dayOfWeek||start.getHours()!==hour||start.getMinutes()!==minute)return 'The preferred start time does not exist on this clock-change day.';
 if(repeatedLocalTime(occurrence.startAt)||repeatedLocalTime(occurrence.endAt))return 'The start or finish occurs twice on this clock-change day.';
 return null;
}
// Inspect without repairing or discarding saved records. A duplicate identifier
// makes every matching definition ambiguous, including numeric/string pairs.
function reviewable(routines){
 if(routines===undefined)return {items:[],rejected:0};
 if(!Array.isArray(routines))return {items:[],rejected:1};
 const counts=new Map();for(const r of routines)if(r&&r.id!=null){const id=String(r.id);counts.set(id,(counts.get(id)||0)+1)}
 const items=[];let rejected=0;
 for(const r of routines){try{validateRoutine(r);if(!r.id.trim()||counts.get(r.id)!==1)throw Error('Ambiguous identifier');items.push(r)}catch(_){rejected++}}
 return {items,rejected};
}
function project(routines,start,end){if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start||end-start>32*86400000)throw Error('Invalid projection window');const out=[];for(const r of routines||[]){validateRoutine(r);const cursor=new Date(start);cursor.setHours(0,0,0,0);while(cursor.getTime()<end){if(cursor.getDay()===r.dayOfWeek){const [h,m]=r.start.split(':').map(Number),at=new Date(cursor);at.setHours(h,m,0,0);const t=at.getTime();if(t>=start&&t<end)out.push({id:r.id+'@'+t,routineId:r.id,name:r.name,startAt:t,endAt:t+r.durationMinutes*60000,source:'ideal',status:'suggested'});}cursor.setDate(cursor.getDate()+1);}}return out.sort((a,b)=>a.startAt-b.startAt);}
function review(ideal,schedule){const existing=(schedule||[]).filter(p=>p&&p.status!=='skipped'&&Number.isFinite(Number(p.startAt))&&Number.isFinite(Number(p.endAt)));return ideal.map(p=>({...p,requiresApproval:true,conflicts:existing.filter(e=>p.startAt<Number(e.endAt)&&Number(e.startAt)<p.endAt).map(e=>e.id)}));}
function approvedPlan(proposal,id,createdAt){if(!proposal||proposal.requiresApproval!==true||!Number.isFinite(proposal.startAt)||!Number.isFinite(proposal.endAt)||proposal.endAt<=proposal.startAt||typeof id!=='string'||!id)throw Error('Invalid approval');return {id,name:proposal.name,startAt:proposal.startAt,endAt:proposal.endAt,status:'planned',notes:'Approved ideal routine suggestion; no external calendar write',reminder:false,sessionId:null,createdAt,idealProposalId:proposal.id};}
return {validateRoutine,reviewable,project,review,approvedPlan,clockIssue};
});
