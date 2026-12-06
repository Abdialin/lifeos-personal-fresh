'use strict';
// Proof of concept only: all data is synthetic and the app never loads format 3.
const assert=require('node:assert/strict'),path=require('node:path'),{chromium}=require('playwright');
const codec=require('../scripts/prototypes/large_checkpoint_codec_v1.js'),pako=require('pako');
function fixture(){const start=Date.parse('2021-11-27T00:00:00Z'),hour=3600000,days=1825,categories=['Sleep','University','Work','Prayer','Fitness','Nutrition'],sessions=[],events=[];
 for(let i=0;i<days*8;i++){const a=start+i*3*hour,b=a+(i%17===0?4:1)*hour,category=categories[i%categories.length],id='long-s'+i;sessions.push({id,name:'Synthetic '+category,status:'finished',createdAt:a,startAt:a,endAt:b,segments:[{start:a,end:b}],precision:'measured',activityDetailsV252:{category}});events.push({id:id+'-start',sessionId:id,type:'START',time:a},{id:id+'-finish',sessionId:id,type:'FINISH',time:b})}
 const schedule=Array.from({length:days*2},(_,i)=>{const a=start+i*12*hour;return {id:'long-p'+i,name:'Synthetic commitment',status:'planned',startAt:a,endAt:a+hour}});
 const meals=Array.from({length:days*2},(_,i)=>({id:'long-m'+i,name:'Synthetic meal',createdAt:start+i*12*hour,date:new Date(start+i*12*hour).toISOString().slice(0,10)}));
 const workouts=Array.from({length:Math.floor(days/3)},(_,i)=>({id:'long-w'+i,name:'Synthetic workout',date:new Date(start+i*3*24*hour).toISOString().slice(0,10),minutes:45}));
 const habitChecks=Array.from({length:days},(_,i)=>({id:'long-h'+i,habitId:'long-habit',date:new Date(start+i*24*hour).toISOString().slice(0,10),done:i%3!==0}));
 return {version:1,sessions,events,schedule,meals,workouts,habitChecks,goals:[],todos:[],habitDefinitions:[{id:'long-habit',name:'Synthetic habit'}]}
}
(async()=>{
 const workspace=fixture();workspace.sessions[0].name='Synthetic النوم 🏋️ \\ud800';workspace.extra={nested:{review:'preserved'},unknown:['a','b']};
 const checkpoint={format:2,workspace,journalCompact:[],meta:{revision:null,dirty:true},committedAt:1,unknownField:{preserve:true}},expected=JSON.stringify(checkpoint);
 assert(Buffer.byteLength(expected)>7000000,'Fixture represents the known localStorage failure');
 const packed=codec.pack(checkpoint,pako);assert.equal(JSON.stringify(codec.unpack(packed,pako)),expected,'Full checkpoint must round-trip losslessly');
 assert(JSON.stringify(packed).length<5000000,'Compressed test checkpoint must fit a standard Chromium localStorage quota');
 assert.throws(()=>codec.unpack({...packed,uncompressedBytes:packed.uncompressedBytes+1},pako),'Length mismatch must fail');
 assert.throws(()=>codec.unpack({...packed,uncompressedBytes:codec.MAX_UNCOMPRESSED+1},pako),'Declared oversize must fail early');
 assert.throws(()=>codec.unpack({...packed,payload:packed.payload.slice(0,-8)},pako),'Truncation must fail');
 const at=Math.floor(packed.payload.length/2),c=packed.payload[at],bad=packed.payload.slice(0,at)+(c==='A'?'B':'A')+packed.payload.slice(at+1);
 assert.throws(()=>codec.unpack({...packed,payload:bad},pako),'Corrupted compressed bytes must fail');
 assert.throws(()=>codec.unpack({...packed,payload:'!!!!'},pako),'Malformed base64 must fail');
 assert.throws(()=>codec.unpack({...packed,format:4},pako),'Unknown versions must fail');
 const browser=await chromium.launch({headless:true}),context=await browser.newContext(),page=await context.newPage();
 try{
  await context.route('https://synthetic.invalid/**',r=>r.fulfill({status:200,contentType:'text/html',body:'<!doctype html><title>Synthetic prototype</title>'}));
  await page.goto('https://synthetic.invalid/');
  const pakoPath=path.join(path.dirname(require.resolve('pako')),'dist','pako.min.js');
  const modulePath=path.resolve('scripts/prototypes/large_checkpoint_codec_v1.js');
  await page.addScriptTag({path:pakoPath});await page.addScriptTag({path:modulePath});
  const result=await page.evaluate(record=>{const before=performance.now(),encoded=window.LifeOSLargeCheckpointPrototype.pack(record,window.pako),elapsed=performance.now()-before;localStorage.setItem('synthetic-checkpoint-prototype',JSON.stringify(encoded));return {chars:JSON.stringify(encoded).length,packMs:Math.round(elapsed)}},checkpoint);
  await page.reload();await page.addScriptTag({path:pakoPath});await page.addScriptTag({path:modulePath});
  const actual=await page.evaluate(()=>{const before=performance.now(),encoded=JSON.parse(localStorage.getItem('synthetic-checkpoint-prototype')),record=window.LifeOSLargeCheckpointPrototype.unpack(encoded,window.pako);return {json:JSON.stringify(record),unpackMs:Math.round(performance.now()-before)}});
  assert.equal(actual.json,expected,'Browser reload must recover the entire synthetic checkpoint');
  console.log('PASS: prototype only; synthetic bytes='+Buffer.byteLength(expected)+' compressed characters='+result.chars+' browser pack ms='+result.packMs+' unpack ms='+actual.unpackMs);
 }finally{await context.close();await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
