'use strict';
const assert=require('node:assert/strict');
const {reviewMarkerState,reviewMarkerHistoryValid}=require('../lifeos_daily_review_v1.js');
const date='2026-11-26', other='2026-11-25';
const row=(id,day,action,previousId,at=1)=>({id,date:day,action,previousId,at});
const first=row('first',date,'review',null),undo=row('undo',date,'reopen','first',2),again=row('again',date,'review','undo',3),previous=row('previous',other,'review',null);
assert.deepEqual(reviewMarkerState(undefined,date),{ok:true,reviewed:false,tip:null});
assert.deepEqual(reviewMarkerState([],date),{ok:true,reviewed:false,tip:null});
assert.deepEqual(reviewMarkerState([first],date),{ok:true,reviewed:true,tip:'first'});
assert.deepEqual(reviewMarkerState([undo,previous,first],date),{ok:true,reviewed:false,tip:'undo'});
assert.deepEqual(reviewMarkerState([again,first,undo],date),{ok:true,reviewed:true,tip:'again'});
assert.equal(reviewMarkerHistoryValid([again,previous,first,undo]),true);
assert.equal(reviewMarkerHistoryValid([first,row('other-root',date,'review',null)]),false,'Recovery review must detect a divergent day');
for(const records of [
 [first,{...first}], [first,row('fork',date,'reopen','first',3),undo],
 [first,row('extra-root',date,'review',null)], [first,row('wrong-action',date,'review','first')],
 [row('orphan',date,'review','missing')], [first,row('cross-day',other,'review','first')],
 [first,row('bad-date','2026-02-30','review',null)], [first,{...previous,at:NaN}],
 [first,{...previous,id:''}], [first,{...previous,previousId:''}], [first,null]
]){
 const selected=records.some(x=>x?.id==='cross-day')?other:date;
 assert.equal(reviewMarkerState(records,selected).ok,false,'Invalid or divergent review history must remain unresolved');
}
for(const invalid of ['',null,'2026-02-30','2026-2-01','0000-01-01'])assert.equal(reviewMarkerState([],invalid).ok,false);
assert.equal(reviewMarkerState({saved:'malformed'},date).ok,false);
assert.deepEqual([first,undo,again].map(x=>x.action),['review','reopen','review'],'Inspection is read-only');
console.log('PASS: reversible reviewed-day chains, dates, divergent branches and malformed histories');

const conflicts=require('../personal_conflict_plan_v212.js'),parity=require('../personal_cloud_parity_v210.js');
require('../personal_pending_queue_recovery_v244.js');
const workspace={version:1,nutritionSettings:{}};for(const key of conflicts.GROUPS)if(key!=='dailyReviewEventsV1')workspace[key]=[];
const legacy=structuredClone(workspace),empty={...structuredClone(workspace),dailyReviewEventsV1:[]},reviewed={...structuredClone(workspace),dailyReviewEventsV1:[first]};
assert.equal(conflicts.inspect(legacy,empty,1,1).summary.same,true,'An absent optional marker collection is equivalent to an empty one');
assert.equal(conflicts.inspect(reviewed,empty,1,1).summary.localOnly,1,'Review events appear as distinct records in conflict review');
assert.equal(parity.compare(legacy,empty).same,true,'Legacy workspaces retain cloud parity');
assert.equal(parity.compare(reviewed,empty).same,false,'Review events must not be hidden by parity checks');
const inspect=globalThis.LifeOSPendingQueueRecoveryV244.inspect;
assert.equal(inspect({local:legacy,remote:empty,queue:[],meta:{revision:1},remoteRevision:1}).fastForwardSafe,true);
assert.equal(inspect({local:reviewed,remote:empty,queue:[],meta:{revision:1},remoteRevision:1}).fastForwardSafe,false,'A pending local marker cannot be silently dropped');
console.log('PASS: old-workspace compatibility, marker parity and guarded synchronization');
