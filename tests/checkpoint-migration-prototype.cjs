'use strict';
// A synthetic fake storage backend only. This is not a cross-tab safety claim.
const assert=require('node:assert/strict'),migration=require('../scripts/prototypes/checkpoint_migration_v1'),codec=require('../scripts/prototypes/large_checkpoint_codec_v1'),pako=require('pako');
require('../personal_recovery_compact_v19.js');const compact=global.LifeOSCompactRecovery;
class Store{constructor(entries){this.values=new Map(Object.entries(entries));this.writes=0;this.fail=''}getItem(k){return this.values.has(k)?this.values.get(k):null}setItem(k,v){this.writes++;if(this.fail==='before')throw Error('synthetic quota');this.values.set(k,v);if(this.fail==='after')throw Error('synthetic interruption')}}
const key='checkpoint',workspace={version:1,sessions:[{id:'sample',name:'Synthetic',segments:[{start:1,end:2}]}],events:[{id:'event'}],schedule:[]},journal=[{id:'pending',createdAt:2,snapshot:workspace}],meta={revision:3,dirty:true};
const originalRecord={format:1,workspace,journal,meta,committedAt:4},raw=JSON.stringify(originalRecord),legacy='retained independent mirror';
const newStore=()=>new Store({[key]:raw,legacy});
function review(storage,current={workspace,journal,meta}){return migration.prepare({storage,key,current,compact,codec,compression:pako})}
function apply(storage,plan,extra={}){return migration.apply({storage,key,plan,backupVerified:true,approved:true,blocked:()=>false,compact,codec,compression:pako,...extra})}
const s=newStore(),plan=review(s);assert.equal(s.writes,0,'Review performs no writes');assert.equal(s.getItem(key),raw);assert.equal(s.getItem('legacy'),legacy);
assert.equal(apply(s,plan,{backupVerified:false}).ok,false);assert.equal(apply(s,plan,{approved:false}).ok,false);assert.equal(apply(s,plan,{blocked:()=>true}).ok,false);assert.equal(s.writes,0,'No backup, approval or safe sync state means no write');
assert.throws(()=>review(s,{workspace:{...workspace,events:[]},journal,meta}),'Unsaved records cannot be hidden by migration');
assert.throws(()=>review(s,{workspace,journal:[],meta}),'Pending snapshots cannot be discarded');
assert.throws(()=>review(s,{workspace,journal,meta:{revision:2,dirty:true}}),'Sync metadata must match');
const stale=newStore(),stalePlan=review(stale);stale.values.set(key,'newer synthetic copy');assert.equal(apply(stale,stalePlan).reason,'checkpoint changed');assert.equal(stale.getItem(key),'newer synthetic copy');
const quota=newStore(),quotaPlan=review(quota);quota.fail='before';assert.deepEqual(apply(quota,quotaPlan),{ok:false,reason:'write failed'});assert.equal(quota.getItem(key),raw);assert.equal(quota.getItem('legacy'),legacy);
const interrupted=newStore(),interruptedPlan=review(interrupted);interrupted.fail='after';assert.equal(apply(interrupted,interruptedPlan).uncertain,true);assert.equal(interrupted.getItem(key),interruptedPlan.candidate);assert.equal(interrupted.getItem('legacy'),legacy);
assert.equal(apply(s,plan).ok,true);assert.equal(s.getItem('legacy'),legacy);assert.deepEqual(codec.unpack(JSON.parse(s.getItem(key)),pako),originalRecord);assert.equal(s.writes,1,'One reviewed checkpoint replacement, no mirror deletion');
console.log('PASS: synthetic single-tab backup/approval gates, stale review, quota failure, uncertain write, journal and mirror preservation');
