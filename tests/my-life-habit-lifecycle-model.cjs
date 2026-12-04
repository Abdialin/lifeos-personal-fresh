'use strict';
const assert=require('node:assert/strict'),api=require('../personal_habit_lifecycle_v1.js');
const day='2026-11-26',t=new Date('2026-11-26T12:00:00').getTime(),original={id:'h1',title:'Study',custom:{keep:true}};
assert.deepEqual(api.state(original,day),{ok:true,paused:false});
const pause=api.transition(original,'pause',t);assert(pause.ok);assert.deepEqual(original,{id:'h1',title:'Study',custom:{keep:true}});
assert.equal(api.state(pause.next,'2026-11-25').paused,false);assert.equal(api.state(pause.next,day).paused,true);
assert.equal(api.transition(pause.next,'pause',t+1).ok,false);
const resume=api.transition(pause.next,'resume',t+86400000);assert(resume.ok);
assert.equal(api.state(resume.next,day).paused,true);assert.equal(api.state(resume.next,api.dayKey(t+86400000)).paused,false);
assert.equal(api.transition(resume.next,'pause',t).ok,false,'A backwards clock cannot rewrite history');
const sameDay=api.transition(pause.next,'resume',t+1000);assert(sameDay.ok);assert.equal(api.state(sameDay.next,day).paused,false,'The last action on a day defines that day');
assert.equal(api.stateAt(sameDay.next,t-1).paused,false);assert.equal(api.stateAt(sameDay.next,t+1).paused,true);assert.equal(api.stateAt(sameDay.next,t+1001).paused,false);
for(const events of [null,{},[{action:'resume',day,at:t}],[{action:'pause',day,at:t},{action:'pause',day,at:t+1}],[{action:'pause',day:'2026-02-30',at:t}],[{action:'pause',day,at:'1'}]]){
 assert.equal(api.state({...original,habitPauseEventsV1:events},day).ok,false,'Invalid histories are not interpreted as active');
}
assert.equal(api.state(original,'2026-02-30').ok,false);
const spring=api.transition(original,'pause',new Date(2026,2,28,12).getTime());assert(spring.ok);
const springResume=api.transition(spring.next,'resume',new Date(2026,2,30,12).getTime());assert(springResume.ok);
assert.equal(api.state(springResume.next,'2026-03-29').paused,true,'The daylight-saving transition does not erase the paused local day');
assert.equal(api.state(springResume.next,'2026-03-30').paused,false);
console.log('PASS: local-day pause history, resumed days, same-day actions and invalid records');
