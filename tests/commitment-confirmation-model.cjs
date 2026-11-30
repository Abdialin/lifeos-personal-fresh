'use strict';
const assert=require('node:assert/strict'),analytics=require('../lifeos_unified_analytics.js');
const start=Date.parse('2026-11-26T10:00:00Z'),end=start+3600000,at=end+60000;
const planned={id:'plan-1',name:'Synthetic meeting',startAt:start,endAt:end,status:'planned',sessionId:null,notes:'Original notes',category:'Work',reminder:false};
const fingerprint=analytics.commitmentReviewFingerprint(planned);
const confirmed={...planned,status:'completed',updatedAt:at,planOutcomeAuditV1:[{action:'commitment-confirm',at,previousStatus:'planned',reviewedFingerprint:fingerprint}]};
assert.equal(analytics.commitmentConfirmationState(confirmed,at),'confirmed');
for(const patch of [{name:'Changed'},{startAt:start+1},{endAt:end+1},{category:'Study'},{notes:'Edited'},{reminder:true},{sessionId:'timer'},{status:'planned'}]){
 assert.equal(analytics.commitmentConfirmationState({...confirmed,...patch},at),'stale','Changed evidence must not retain a confirmation: '+JSON.stringify(patch));
}
assert.equal(analytics.commitmentConfirmationState(confirmed,at-1),'stale','A future audit entry is not evidence');
assert.equal(analytics.commitmentConfirmationState({...confirmed,status:'planned',planOutcomeAuditV1:[...confirmed.planOutcomeAuditV1,{action:'commitment-reopen',at:at+1}]},at+1),null,'A later explicit undo removes the current confirmation');
assert.equal(analytics.commitmentConfirmationState({...confirmed,planOutcomeAuditV1:[...confirmed.planOutcomeAuditV1,{action:'commitment-reopen',at:at+1}]},at+1),'stale','An outcome inconsistent with its undo cannot count as confirmed');
assert.equal(analytics.commitmentConfirmationState({...confirmed,planOutcomeAuditV1:[...confirmed.planOutcomeAuditV1,{action:'unknown-change',at:at+1}]},at+1),'stale','An unknown later outcome cannot silently retain a confirmation');
assert.equal(analytics.commitmentConfirmationState({...confirmed,planOutcomeAuditV1:[{...confirmed.planOutcomeAuditV1[0],previousStatus:'completed'}]},at),'stale','A reconfirmation requires an earlier reviewed confirmation');
const malformedRoutine={...planned,idealProposalId:42},malformedConfirmed={...malformedRoutine,status:'completed',planOutcomeAuditV1:[{action:'commitment-confirm',at,previousStatus:'planned',reviewedFingerprint:analytics.commitmentReviewFingerprint(malformedRoutine)}]};assert.equal(analytics.commitmentConfirmationState(malformedConfirmed,at),'stale','An unsupported routine marker cannot be treated as an ordinary commitment');
assert.equal(analytics.commitmentConfirmationState(planned,at),null);
assert.equal(analytics.commitmentReviewFingerprint(null),null);
assert.equal(analytics.commitmentReviewFingerprint({...planned,status:'completed',updatedAt:at,planOutcomeAuditV1:[]}),fingerprint,'Outcome metadata is excluded from the reviewed plan fingerprint');
assert.equal(analytics.commitmentReviewFingerprint({...planned,category:{second:2,first:1}}),analytics.commitmentReviewFingerprint({...planned,category:{first:1,second:2}}),'Object-key ordering does not change the reviewed evidence');
const {build}=require('../personal_plan_overview_v1.js'),{debtReport}=require('../personal_accountability_v74.js'),workspace={sessions:[],schedule:[confirmed],todos:[]};
assert.equal(build(workspace,at,analytics).confirmed,1);assert(debtReport(workspace,at,7).manualConfirmed.some(p=>p.id==='plan-1'));assert(!debtReport(workspace,at,7).unverified.some(p=>p.id==='plan-1'));
const edited={...confirmed,name:'Edited appointment'},staleWorkspace={...workspace,schedule:[edited]};assert.equal(build(staleWorkspace,at,analytics).confirmed,0);assert(debtReport(staleWorkspace,at,7).unverified.some(p=>p.id==='plan-1'));
const duplicated={...workspace,schedule:[confirmed,{...planned,name:'Duplicate identifier'}]};assert.equal(build(duplicated,at,analytics).confirmed,0,'An ambiguous plan identifier cannot certify either occurrence');assert(debtReport(duplicated,at,7).error);
const withoutValidator={...analytics};delete withoutValidator.commitmentConfirmationState;assert.equal(build(workspace,at,withoutValidator).confirmed,0,'A missing validator cannot certify an unknown manual outcome');
console.log('PASS: explicit commitment confirmation remains bound to its reviewed plan and can become stale');
