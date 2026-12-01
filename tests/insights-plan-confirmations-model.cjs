'use strict';
// Pure synthetic plan evidence; no hosted account or personal data is read.
const assert=require('node:assert/strict');
const insights=require('../personal_insights_overview_v257.js');
const overview=require('../personal_plan_overview_v1.js');
const analytics=require('../lifeos_unified_analytics.js');
const now=Date.parse('2026-11-26T16:00:00Z'),start=now-3600000,end=now-1800000;
const session=(id,extra={})=>({id,name:'Recorded activity',status:'finished',startAt:start,endAt:end,segments:[{start,end}],...extra});
const plan=(id,extra={})=>({id,name:'Planned activity',status:'started',startAt:start,endAt:end,...extra});
const check=(name,workspace,expected)=>{
 const before=JSON.stringify(workspace),report=insights.planSummary(workspace,7,now,analytics),planReport=overview.build(workspace,now,analytics);
 assert.equal(report.confirmed,expected,name+' Insights confirmation');assert.equal(planReport.confirmed,expected,name+' Plan confirmation');assert.equal(report.unverified,report.past-expected,name+' unverified remains unknown');assert.equal(report.confirmationUnavailable,false);assert.equal(JSON.stringify(workspace),before,name+' must be read-only');
};
check('unambiguous forward link',{sessions:[session('s')],schedule:[plan('p',{sessionId:'s'})]},1);
check('two plans sharing one session',{sessions:[session('s')],schedule:[plan('a',{sessionId:'s'}),plan('b',{sessionId:'s'})]},0);
check('one-sided activity link',{sessions:[session('s',{plannedId:'p'})],schedule:[plan('p')]},0);
check('conflicting directions',{sessions:[session('s',{plannedId:'other'})],schedule:[plan('p',{sessionId:'s'})]},0);
check('duplicate session identities',{sessions:[session('s'),session('s')],schedule:[plan('p',{sessionId:'s'})]},0);
check('marked example session',{sessions:[session('s',{isExample:true})],schedule:[plan('p',{sessionId:'s'})]},0);
for(const [name,marker] of [
 ['seed batch',{seedBatch:'preview'}],['assumed',{assumed:true}],['example',{isExample:true}],['development example',{developmentExample:true}],
 ['starter source',{source:'development-starter'}],['seed source',{source:'development-seed'}],['assumed source',{source:'assumed-demo'}],
 ['imported example source',{source:'imported-example'}],['Preview synthetic note',{notes:'Synthetic Preview test record'}]
]) check(name+' linked session',{sessions:[session('s',marker)],schedule:[plan('p',{sessionId:'s'})]},0);
check('explicit completed plan',{sessions:[],schedule:[plan('p',{status:'completed'})]},1);
check('untracked plan',{sessions:[],schedule:[plan('p',{status:'planned'})]},0);

const reviewed=plan('manual',{status:'planned',sessionId:null});
const manual={...reviewed,status:'completed',planOutcomeAuditV1:[{action:'commitment-confirm',previousStatus:'planned',at:now,reviewedFingerprint:analytics.commitmentReviewFingerprint(reviewed)}]};
check('valid manual confirmation',{sessions:[],schedule:[manual]},1);
check('stale manual confirmation',{sessions:[],schedule:[{...manual,name:'Changed after review'}]},0);
for(const [name,workspace] of [
 ['duplicate manually confirmed identity',{sessions:[],schedule:[manual,{...manual}]}],
 ['duplicate legacy completion identity',{sessions:[],schedule:[plan('shared',{status:'completed'}),plan('shared',{status:'completed'})]}],
 ['missing completed identity',{sessions:[],schedule:[plan(null,{status:'completed'})]}],
 ['identity duplicated outside the selected period',{sessions:[],schedule:[plan('p',{status:'completed'}),plan('p',{startAt:now-30*86400000,endAt:now-30*86400000+1800000})]}]
]){const before=JSON.stringify(workspace),insight=insights.planSummary(workspace,7,now,analytics),planResult=overview.build(workspace,now,analytics);assert.equal(insight.confirmationUnavailable,true,name);assert.equal(insight.confirmed,null,name);assert.equal(insight.unverified,null,name);assert.equal(planResult.linkValidationUnavailable,true,name);assert.equal(planResult.confirmed,0,name+' must not certify an unsafe plan');assert.equal(JSON.stringify(workspace),before)}
const routine=plan('routine',{status:'completed',idealProposalId:'routine-definition'});
routine.planOutcomeAuditV1=[{action:'routine-confirm',previousStatus:'planned',at:now,originalStartAt:start,originalEndAt:end,idealProposalId:'routine-definition'}];
check('valid routine confirmation',{sessions:[],schedule:[routine]},1);
check('stale routine confirmation',{sessions:[],schedule:[{...routine,endAt:end-60000}]},0);

const statuses={sessions:[],schedule:[plan('kept'),plan('cancelled',{status:'cancelled'}),plan('skipped',{status:'skipped'}),plan('deleted',{status:'deleted'})]};
assert.equal(insights.planSummary(statuses,7,now,analytics).past,1,'Cancelled, skipped and deleted plans are excluded');
assert.equal(overview.build(statuses,now,analytics).weekPlans.length,1,'Plan Overview excludes the same removed plans');
const examples={sessions:[],schedule:[plan('assumed',{status:'completed',assumed:true}),plan('example',{status:'completed',isExample:true}),plan('development',{status:'completed',developmentExample:true}),plan('seed',{status:'completed',source:'development-seed'}),plan('preview',{status:'completed',notes:'Synthetic Preview test record'})]};
const excluded=insights.planSummary(examples,7,now,analytics);assert.equal(excluded.past,0);assert.equal(excluded.confirmed,0);assert.equal(excluded.unverified,0,'Marked examples do not become real outcomes or reminders');
const linked={sessions:[session('s')],schedule:[plan('p',{sessionId:'s'})]};
for(const engine of [{},{planLinkIndex(){throw Error('unavailable')}},{planLinkIndex(){return {inspect(){return {status:'invalid'}}}}}]){
 const report=insights.planSummary(linked,7,now,engine);assert.equal(report.confirmationUnavailable,true);assert.equal(report.confirmed,null);assert.equal(report.unverified,null);
 assert(insights.recommendation({all:[]},{rows:[]},report).some(x=>x.title==='Plan confirmations unavailable'),'Unavailable evidence is explained, not reported as zero');
}
const withoutOutcomeChecks=insights.planSummary({sessions:[],schedule:[manual]},7,now,{planLinkIndex:analytics.planLinkIndex});
assert.equal(withoutOutcomeChecks.confirmationUnavailable,true);assert.equal(withoutOutcomeChecks.confirmed,null);
const ordinary=insights.planSummary({sessions:[],schedule:[plan('p',{status:'planned'})]},7,now,analytics);
assert(insights.recommendation({all:[]},{rows:[]},ordinary).some(x=>x.body.includes('not assumed missed')),'Missing evidence is not called a missed plan');
const legacy=plan('legacy',{status:'planned',sessionId:null,idealProposalId:'approved-legacy',startAt:String(start),endAt:String(end)}),damaged=plan('damaged',{status:'planned',sessionId:null,idealProposalId:'approved-damaged',startAt:'not-a-time',endAt:null}),cancelled={...damaged,id:'cancelled-damaged',status:'cancelled'};
const readableWorkspace={sessions:[],schedule:[legacy]},readableBefore=JSON.stringify(readableWorkspace),readableInsights=insights.planSummary(readableWorkspace,7,now,analytics),readablePlan=overview.build(readableWorkspace,now,analytics);
assert.equal(readableInsights.past,1,'Readable legacy timestamps remain present in Insights');assert.equal(readableInsights.unverified,1);assert.equal(readablePlan.todayPlans.length,1);assert.equal(readablePlan.planTimesUnavailable,false);assert.equal(JSON.stringify(readableWorkspace),readableBefore);
for(const broken of [damaged,{...damaged,startAt:8.64e15+1,endAt:8.64e15+2},{...damaged,startAt:'',endAt:String(end)}]){
 const workspace={sessions:[],schedule:[legacy,broken,cancelled]},before=JSON.stringify(workspace),report=insights.planSummary(workspace,7,now,analytics),planResult=overview.build(workspace,now,analytics);
 assert.equal(report.planTimesUnavailable,true,'Unreadable routine time needs review');assert.equal(report.confirmationUnavailable,true);assert.equal(report.confirmed,null);assert.equal(report.unverified,null);assert.equal(report.past,null);assert.equal(report.upcoming,null);assert.equal(report.conflicts,null);
 assert.equal(planResult.planTimesUnavailable,true);assert.equal(planResult.linkValidationUnavailable,true);assert.equal(JSON.stringify(workspace),before,'Unplaceable times stay untouched');
}
const removed=insights.planSummary({sessions:[],schedule:[cancelled]},7,now,analytics);assert.equal(removed.planTimesUnavailable,false,'Cancelled damaged routines do not make current totals unavailable');
// Missing or throwing detection cannot certify routine totals; ordinary records
// still work if there is no routine candidate to inspect.
for (const missing of [undefined, () => { throw Error('unavailable'); }, () => null]) {
 const engine={...analytics,unplacedRoutinePlans:missing};
 const routineWorkspace={sessions:[],schedule:[legacy]},before=JSON.stringify(routineWorkspace);
 assert.equal(insights.planSummary(routineWorkspace,7,now,engine).confirmationUnavailable,true);
 assert.equal(overview.build(routineWorkspace,now,engine).planTimesUnavailable,true);
 assert.equal(JSON.stringify(routineWorkspace),before);
}
const noDetector={...analytics,unplacedRoutinePlans:undefined};
assert.equal(insights.planSummary({sessions:[],schedule:[plan('normal',{status:'planned'})]},7,now,noDetector).confirmationUnavailable,false);
assert.equal(overview.build({sessions:[],schedule:[]},now,noDetector).planTimesUnavailable,false);
assert.throws(()=>analytics.unplacedRoutinePlans({schedule:{}}),/Schedule is unavailable/);
const distinct=analytics.unplacedRoutinePlans({schedule:[legacy,damaged,cancelled]});
assert.deepEqual(distinct,[damaged]);assert.equal(distinct[0],damaged,'Review retains the original record');
const damagedOrdinary=plan('ordinary-damaged',{status:'planned',startAt:'not-a-time',endAt:null});
for(const broken of [damagedOrdinary,{...damagedOrdinary,startAt:'',endAt:String(end)},{...damagedOrdinary,startAt:end,endAt:start},{...damagedOrdinary,startAt:8.64e15+1,endAt:8.64e15+2}]){
 const workspace={sessions:[],schedule:[plan('valid'),broken,{...broken,id:'cancelled',status:'cancelled'}]},before=JSON.stringify(workspace);
 const found=analytics.unplacedPlans(workspace),report=insights.planSummary(workspace,7,now,analytics),planResult=overview.build(workspace,now,analytics);
 assert.deepEqual(found,[broken]);assert.equal(found[0],broken,'Unplaced-plan inspection retains the original record');
 assert.equal(report.planTimesUnavailable,true);assert.equal(report.confirmed,null);assert.equal(report.upcoming,null);assert.equal(report.conflicts,null);
 assert.equal(planResult.planTimesUnavailable,true);assert.equal(planResult.planTimeNoun,'plan');assert.equal(JSON.stringify(workspace),before);
 for(const missing of [undefined,()=>{throw Error('unavailable')},()=>null,()=>[],()=>[null]]){
  const engine={...analytics,unplacedPlans:missing};
  assert.equal(insights.planSummary(workspace,7,now,engine).planTimesUnavailable,true);
  assert.equal(overview.build(workspace,now,engine).planTimesUnavailable,true);
 }
}
assert.deepEqual(analytics.unplacedPlans({schedule:[{...damagedOrdinary,status:'skipped'},{...damagedOrdinary,status:'deleted'},cancelled,legacy]}),[],'Removed and readable plans do not withhold totals');
assert.throws(()=>analytics.unplacedPlans({schedule:{}}),/Schedule is unavailable/);
const mixedUnplaced={sessions:[],schedule:[damaged,damagedOrdinary,legacy,cancelled]},mixedBefore=JSON.stringify(mixedUnplaced);
assert.deepEqual(analytics.unplacedPlans(mixedUnplaced),[damaged,damagedOrdinary]);assert.deepEqual(analytics.unplacedRoutinePlans(mixedUnplaced),[damaged]);
assert.equal(overview.build(mixedUnplaced,now,analytics).planTimeNoun,'plan');assert.equal(insights.planSummary(mixedUnplaced,7,now,analytics).confirmationUnavailable,true);assert.equal(JSON.stringify(mixedUnplaced),mixedBefore);
const olderEngine={...analytics,unplacedPlans:undefined};
assert.equal(insights.planSummary(readableWorkspace,7,now,olderEngine).planTimesUnavailable,false,'A readable routine remains usable with the local fallback');
assert.equal(overview.build(readableWorkspace,now,olderEngine).planTimesUnavailable,false);
assert.equal(insights.planSummary({sessions:[],schedule:[plan('valid')]},7,now,olderEngine).planTimesUnavailable,false,'A readable ordinary plan remains usable with the local fallback');
const future=plan('future',{status:'planned',startAt:String(now+3600000),endAt:String(now+5400000)});
const collision=plan('collision',{status:'planned',startAt:String(now+4200000),endAt:String(now+6000000)});
const futureReport=insights.planSummary({sessions:[],schedule:[future,collision]},7,now,analytics);
assert.equal(futureReport.upcoming,2);assert.equal(futureReport.conflicts,2,'Numeric-string comparisons use numeric, not lexicographic, time');
console.log('PASS: Insights and Plan use consistent, read-only plan confirmation evidence');
