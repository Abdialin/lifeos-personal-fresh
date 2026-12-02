'use strict';
// A partial manual outcome is explicit but never creates or implies tracked time.
const assert=require('node:assert/strict');
const analytics=require('../lifeos_unified_analytics.js');global.LifeOSUnifiedAnalytics=analytics;
const accountability=require('../personal_accountability_v74.js');
const end=Date.parse('2026-11-25T19:00:00Z'),at=Date.parse('2026-11-26T16:00:00Z');
const original={id:'partial-plan',name:'Synthetic commitment',status:'planned',startAt:end-3600000,endAt:end,sessionId:null};
const entry={action:'commitment-partial',at,previousStatus:'planned',reviewedFingerprint:analytics.commitmentReviewFingerprint(original)};
const partial={...original,planOutcomeAuditV1:[entry]};
assert.equal(analytics.commitmentConfirmationState(partial,at),'partial');
const report=accountability.debtReport({sessions:[],schedule:[partial]},at);assert.equal(report.confirmed.length,0);assert.equal(report.manualConfirmed.length,0);assert.equal(report.unverified.length,1);assert.equal(report.unverified[0].reason,'partially-complete');
assert.equal(analytics.commitmentConfirmationState({...partial,name:'Changed activity'},at),'stale','Changing reviewed details invalidates the outcome');
assert.equal(analytics.commitmentConfirmationState({...partial,sessionId:'linked'},at),'stale','Linking a timer invalidates manual-only evidence');
assert.equal(analytics.commitmentConfirmationState({...partial,status:'completed'},at),'stale','Partial confirmation is not full completion');
assert.equal(analytics.commitmentConfirmationState({...partial,planOutcomeAuditV1:[{...entry,at:at+1}]},at),'stale');
assert.equal(analytics.commitmentConfirmationState({...partial,idealProposalId:'routine'},at),'stale');
const reopened={...partial,planOutcomeAuditV1:[entry,{action:'commitment-partial-reopen',at,previousStatus:'planned'}]};assert.equal(analytics.commitmentConfirmationState(reopened,at),null);assert.equal(analytics.commitmentConfirmationState({...reopened,status:'started',sessionId:'live-session'},at),null,'An undone manual partial outcome does not conflict with subsequent tracking');
assert.equal(accountability.debtReport({sessions:[],schedule:[reopened]},at).unverified[0].reason,'completion-unverified');
console.log('PASS: partial commitment outcome remains distinct from completed, recorded and unknown amounts');
