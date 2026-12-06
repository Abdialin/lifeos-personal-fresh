'use strict';
// Pure synthetic records only: recovery must be additive, reviewed and bounded.
const assert=require('node:assert/strict');
const progress=require('../personal_exercise_progress_v100.js'),transfer=require('../personal_exercise_transfer_v105.js');
const workout={id:'w',date:'2026-11-25'},old={id:'old',workoutId:'w',exercise:'Original',date:'2026-11-25',sets:3,reps:5,load:20,unknown:{retain:true}},incoming={id:'new',workoutId:'w',exercise:'Squat',date:'2026-11-25',sets:3,reps:8,load:30};
const key=transfer.KEY,values=new Map([[key,JSON.stringify([old])]]),store={getItem:k=>values.has(k)?values.get(k):null,setItem:(k,v)=>values.set(k,String(v))};
const bundle=rows=>JSON.stringify({format:'lifeos-recovery-v1',localPreferencesRaw:{exerciseProgress:JSON.stringify(rows)}});
const review=transfer.inspect(bundle([incoming,{...incoming,id:'old'}, {...incoming,id:'missing',workoutId:'absent'}, {...incoming,id:'future',unknown:{retain:true}}, {...incoming,id:' '}, {...incoming,id:'numeric-string',sets:'3'}]),[workout],[old],progress);
assert.equal(review.ok,true);assert.equal(review.source,'recovery');assert.deepEqual(review.entries,[incoming]);assert.equal(review.duplicates.length,1);assert.equal(review.unmatched.length,1);assert.equal(review.invalid.length,3);
assert.equal(transfer.inspect(JSON.stringify({format:'lifeos-recovery-v1',localPreferencesRaw:{}}),[workout],[old],progress).ok,false,'Missing recovery data is rejected');
assert.equal(transfer.inspect(JSON.stringify({format:'lifeos-recovery-v1',localPreferencesRaw:{exerciseProgress:'{broken'}}),[workout],[old],progress).ok,false,'Unreadable recovery data is rejected');
assert.equal(transfer.inspect('x'.repeat(32*1024*1024+1),[workout],[old],progress).ok,false,'Oversized files are rejected');
review.existingRaw=values.get(key);global.lifeosRecoveryBlocked=true;assert.equal(transfer.applySelected(store,review,['new'],[workout],progress).ok,false,'Recovery-blocked workspace prevents import');delete global.lifeosRecoveryBlocked;
assert.equal(transfer.applySelected(store,review,['new'],[workout],progress).ok,true);assert.deepEqual(JSON.parse(values.get(key)),[old,incoming],'Only the explicitly selected new detail is appended');
assert.equal(transfer.applySelected(store,review,['new'],[workout],progress).ok,false,'Repeated review cannot duplicate an imported record');
console.log('PASS: exercise recovery rejects invalid, ambiguous and oversized inputs and appends only approved matching records');
