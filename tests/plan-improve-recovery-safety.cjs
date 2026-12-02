'use strict';
// Recovery must not overlook valid legacy numeric-string plan times or assume
// an unreadable plan is conflict-free. All fixtures are synthetic.
process.env.TZ='Europe/Stockholm';
const assert=require('node:assert/strict');
const analytics=require('../lifeos_unified_analytics.js');global.LifeOSUnifiedAnalytics=analytics;
const accountability=require('../personal_accountability_v74.js');global.LifeOSAccountabilityV74=accountability;
const recovery=require('../personal_debt_recovery_v75.js'),H=3600000,D=24*H,now=new Date('2026-11-26T16:00:00').getTime();
const skipped={id:'skipped',name:'Skipped commitment',status:'skipped',startAt:now-2*D,endAt:now-2*D+H,sessionId:null};
const slot=new Date(now);slot.setDate(slot.getDate()+1);slot.setHours(9,0,0,0);const start=slot.getTime(),end=start+H;
const legacy={id:'legacy',name:'Existing legacy plan',status:'planned',startAt:String(start),endAt:String(end)};
const w={sessions:[],schedule:[skipped,legacy]},before=JSON.stringify(w);
assert(recovery.conflicts(w,start,end),'A numeric-string plan must block an overlapping recovery slot');
const overlapping=recovery.review(w,{id:'skipped',action:'recover',startAt:start,endAt:end},now);assert(!overlapping.ok&&/overlap/i.test(overlapping.reason));
const item=recovery.outstanding(w,now).open.find(x=>x.id==='skipped'),suggestion=recovery.suggest(w,item,now);assert(suggestion&&suggestion.startAt>=end,'A suggested slot must avoid the legacy plan');assert.equal(JSON.stringify(w),before);
const invalid={...w,schedule:[skipped,{id:'unknown',name:'Unreadable plan',status:'planned',startAt:'unreadable',endAt:null}]};assert(recovery.conflicts(invalid,start,end),'An unplaceable active plan must not be assumed conflict-free');assert.equal(recovery.suggest(invalid,item,now),null);const refused=recovery.review(invalid,{id:'skipped',action:'recover',startAt:start,endAt:end},now);assert(!refused.ok&&/plan.*(review|unavailable)/i.test(refused.reason));assert(recovery.review(invalid,{id:'skipped',action:'forgive'},now).ok,'A non-scheduling decision remains available with explicit review');
const inactive={...w,schedule:[skipped,{...legacy,id:'cancelled',status:'cancelled',startAt:'unreadable',endAt:null},{...legacy,id:'deleted',status:'deleted',startAt:'unreadable',endAt:null}]};assert(!recovery.conflicts(inactive,start,end),'Inactive unplaceable plans do not create conflicts');assert(recovery.review(inactive,{id:'skipped',action:'recover',startAt:start,endAt:end},now).ok);
const initiallyClear={sessions:[],schedule:[{...skipped}]},approved=recovery.review(initiallyClear,{id:'skipped',action:'recover',startAt:start,endAt:end},now);assert(approved.ok);const changed={...initiallyClear,schedule:[...initiallyClear.schedule,legacy]},changedBefore=JSON.stringify(changed);assert.throws(()=>recovery.applyInMemory(changed,approved,{planId:'new-recovery'},now),/overlaps|review/i,'The save boundary rechecks current plans');assert.equal(JSON.stringify(changed),changedBefore,'A rejected stale decision changes no records');
const old={id:'past-string',name:'Past legacy plan',status:'planned',startAt:String(now-4*H),endAt:String(now-3*H)};const report=accountability.debtReport({sessions:[],schedule:[old]},now,28);assert(report.unverified.some(x=>x.id==='past-string'),'A valid legacy plan must remain reviewable as unverified');
const legacySkipped={...old,id:'legacy-skipped',status:'skipped'},legacyReport=recovery.outstanding({sessions:[],schedule:[legacySkipped]},now);assert(legacyReport.open.some(x=>x.id==='legacy-skipped'),'An explicitly skipped legacy plan remains reviewable');const reviewed=recovery.review({sessions:[],schedule:[legacySkipped]},{id:'legacy-skipped',action:'forgive'},now);assert(reviewed.ok);assert.equal(reviewed.originalStartAt,legacySkipped.startAt,'Review retains original timestamp precision and type');
global.LifeOSUnifiedAnalytics={...analytics,unplacedPlans:undefined};try{const unknown=recovery.review(w,{id:'skipped',action:'recover',startAt:start+2*H,endAt:end+2*H},now);assert(!unknown.ok&&/checks.*unavailable/i.test(unknown.reason),'Missing validation cannot authorize a slot');assert(recovery.review(w,{id:'skipped',action:'forgive'},now).ok)}finally{global.LifeOSUnifiedAnalytics=analytics}
console.log('PASS: recovery checks legacy and unplaceable plan times without changing records');
