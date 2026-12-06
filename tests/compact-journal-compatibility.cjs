'use strict';
// Regression corpus for the existing format-2 checkpoint. Synthetic JSON only.
const assert=require('node:assert/strict'),crypto=require('node:crypto');require('../personal_recovery_compact_v19.js');const codec=globalThis.LifeOSCompactRecovery;
let state=0x5eed1234;function random(n){state^=state<<13;state^=state>>>17;state^=state<<5;return (state>>>0)%n}const copy=x=>JSON.parse(JSON.stringify(x));
function value(depth){const leaf=[null,false,true,0,-1,1.25,9007199254740000,'','Synthetic å/日','line\nquote"',[]];if(depth<=0||random(4)===0)return copy(leaf[random(leaf.length)]);if(random(2)===0)return Array.from({length:random(5)},()=>value(depth-1));const out={};for(let i=0,n=random(5);i<n;i++)out['field_'+random(12)]=value(depth-1);return out}
const digest=crypto.createHash('sha256');
for(let i=0;i<1000;i++){
 const original={version:1,sessions:Array.from({length:random(8)},(_,j)=>({id:'s'+j,name:'Synthetic '+j,segments:[{start:j*1000,end:j*1000+random(1000)}],details:value(3)})),events:Array.from({length:random(5)},()=>value(2)),unknownFutureField:value(3)};
 const older=copy(original),middle=copy(original),latest=copy(original);middle.sessions.push({id:'middle-'+i,details:value(2)});middle.unknownFutureField=value(2);latest.sessions=copy(middle.sessions);if(latest.sessions.length&&random(2))latest.sessions.splice(random(latest.sessions.length),1);latest.events.push(value(3));latest.unknownFutureField=value(3);
 const journal=[{id:'one-'+i,createdAt:1000+i,snapshot:older},{id:'two-'+i,createdAt:2000+i,snapshot:middle}],meta={revision:i%3===0?null:i,dirty:i%2===0},before=JSON.stringify({latest,journal,meta}),encoded=codec.pack(latest,journal,meta),decoded=codec.unpack(encoded);
 assert.deepEqual(decoded.workspace,latest);assert.deepEqual(decoded.journal,journal);assert.deepEqual(decoded.meta,meta);assert.equal(JSON.stringify({latest,journal,meta}),before,'Packing and unpacking never mutate synthetic source records');digest.update(JSON.stringify(encoded.journalCompact));digest.update('\n');
}
const result=digest.digest('hex');assert.equal(result,'9d98c10322b8a52d481b9ffc5fbd5ca2b8a9790b2e00e2c916573c68c365b538','Format-2 deltas must match the shipped codec for this deterministic corpus');
const beforeSpecial=JSON.parse('{"version":1,"sessions":[],"events":[],"extra":{"__proto__":{"a":1},"constructor":"kept"}}'),afterSpecial=JSON.parse('{"version":1,"sessions":[],"events":[],"extra":{"__proto__":{"a":2},"constructor":"kept"}}'),specialCopy=JSON.stringify({beforeSpecial,afterSpecial});
assert.throws(()=>codec.pack(afterSpecial,[{id:'special',createdAt:1,snapshot:beforeSpecial}],{revision:null,dirty:true}),/Lossless verification failed/,'Unsupported unusual keys fail closed');assert.equal(JSON.stringify({beforeSpecial,afterSpecial}),specialCopy,'A rejected checkpoint must not mutate either copy');
for(const bad of [undefined,Infinity]){const before={version:1,sessions:[],events:[],extra:bad},after={version:1,sessions:[],events:[],extra:'x'};assert.throws(()=>codec.pack(after,[{id:'invalid',createdAt:1,snapshot:before}],{revision:null,dirty:true}),'Non-JSON data cannot be silently normalized');assert.equal(before.extra,bad)}
console.log('PASS: 1,000 synthetic compact-journal round trips preserve records, unknown fields and source data');
