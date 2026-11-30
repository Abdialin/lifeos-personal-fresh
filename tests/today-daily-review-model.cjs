'use strict';
process.env.TZ='Europe/Stockholm';
const assert=require('node:assert/strict'),analytics=require('../lifeos_unified_analytics.js'),review=require('../lifeos_daily_review_v1.js');
const t=x=>new Date(x).getTime(),now=t('2026-11-28T12:00:00+01:00'),category=s=>s.category||'Other / review';
const session=(id,group,start,end,extra={})=>({id,name:id,category:group,status:'finished',startAt:t(start),endAt:t(end),segments:[{start:t(start),end:t(end)}],...extra});
const snapshot=(workspace,start,end,at=now)=>{
 const result=analytics.summarize(workspace,{start,end,now:at}),groups=new Map();
 for(const s of workspace.sessions)for(const p of analytics.sessionIntervals(s,at)){const ms=Math.max(0,Math.min(p.end,end,at)-Math.max(p.start,start));if(ms)groups.set(category(s),(groups.get(category(s))||0)+ms)}
 return {start,end,metrics:{total:result.summedRecordedMs,unique:result.uniqueRecordedMs},categories:[...groups].map(([name,durationMs])=>({name,durationMs}))};
};
const options={analytics,classify:category,now},start=t('2026-11-27T00:00:00+01:00'),end=t('2026-11-28T00:00:00+01:00');
const workspace={sessions:[
 session('p1-sleep','Sleep','2026-11-25T00:00:00+01:00','2026-11-25T06:00:00+01:00'),
 session('p1-study','Study','2026-11-25T08:00:00+01:00','2026-11-25T09:00:00+01:00'),
 session('p2-sleep','Sleep','2026-11-26T00:00:00+01:00','2026-11-26T05:00:00+01:00'),
 session('p2-study','Study','2026-11-26T08:00:00+01:00','2026-11-26T10:00:00+01:00'),
 session('sleep','Sleep','2026-11-27T00:00:00+01:00','2026-11-27T06:00:00+01:00'),
 session('study','Study','2026-11-27T09:00:00+01:00','2026-11-27T11:00:00+01:00'),
 session('work','Work & business','2026-11-27T10:00:00+01:00','2026-11-27T11:00:00+01:00')
]};
const before=JSON.stringify(workspace),selected=snapshot(workspace,start,end),result=review.compare(workspace,selected,options);assert.equal(result.status,'ready');assert.equal(result.days,2,'Only days with actual recorded intervals enter the baseline');assert.equal(result.excludedDays,0);
const byName=Object.fromEntries(result.rows.map(row=>[row.name,row]));assert.equal(byName['Unique tracked'].currentMs,8*3600000);assert.equal(byName['Unique tracked'].averageMs,7*3600000);assert.equal(byName.Sleep.currentMs,6*3600000);assert.equal(byName.Sleep.averageMs,5.5*3600000);assert.equal(byName.Study.averageMs,1.5*3600000);assert.equal(byName['Work & business'].averageMs,0,'A zero recorded category is not presented as a missed activity');assert.equal(JSON.stringify(workspace),before,'Comparison is read-only');
assert.equal(review.compare(workspace,snapshot(workspace,end,t('2026-11-29T00:00:00+01:00')),options).status,'partial','An unfinished day is not compared against full days');
assert.equal(review.compare({sessions:[]},{start,end,metrics:{total:0,unique:0},categories:[]},options).status,'empty');
const selectedExample={sessions:[...workspace.sessions,session('example','Sleep','2026-11-27T12:00:00+01:00','2026-11-27T13:00:00+01:00',{notes:'Synthetic Preview test record'})]};assert.equal(review.compare(selectedExample,snapshot(selectedExample,start,end),options).status,'unavailable','Examples are not silently mixed into a personal comparison');
const oldExample={sessions:[...workspace.sessions,session('old-example','Sleep','2026-11-25T12:00:00+01:00','2026-11-25T13:00:00+01:00',{isExample:true})]};const filtered=review.compare(oldExample,snapshot(oldExample,start,end),options);assert.equal(filtered.status,'ready');assert.equal(filtered.days,1);assert.equal(filtered.excludedDays,1);assert.equal(filtered.rows[0].averageMs,7*3600000);
const duplicate={sessions:[...workspace.sessions,{...workspace.sessions.at(-1),name:'Different activity'}]};assert.equal(review.compare(duplicate,snapshot(duplicate,start,end),options).status,'unavailable','Ambiguous identifiers cannot certify a comparison');
const malformed={sessions:[...workspace.sessions,session('broken','Study','2026-11-27T13:00:00+01:00','2026-11-27T14:00:00+01:00',{segments:[{start:t('2026-11-27T13:00:00+01:00'),end:null}]})]};assert.equal(review.compare(malformed,snapshot(malformed,start,end),options).status,'unavailable','Malformed segments are not silently counted or discarded');
const badSnapshot={...selected,metrics:{...selected.metrics,unique:selected.metrics.unique-1}};assert.equal(review.compare(workspace,badSnapshot,options).status,'unavailable','A cross-section total mismatch is never presented as a valid comparison');
assert.equal(review.compare(workspace,selected,{...options,classify:()=>{throw Error('unavailable')}}).status,'unavailable','Classification failures are not guessed');
const manyCategories={sessions:[workspace.sessions[0],...Array.from({length:7},(_,i)=>session('category-'+i,'Category '+i,'2026-11-27T12:00:00+01:00','2026-11-27T13:00:00+01:00'))]};
const manyResult=review.compare(manyCategories,snapshot(manyCategories,start,end),options);assert.equal(manyResult.status,'ready');assert.equal(manyResult.rows.length,6);assert.equal(manyResult.hiddenCategories,2,'Hidden category counts remain explicit without changing aggregates');assert.equal(manyResult.rows[0].currentMs,3600000,'Overlapping categories contribute only once to unique time');
const paused= session('paused','Study','2026-11-27T08:00:00+01:00','2026-11-27T09:00:00+01:00',{segments:[{start:t('2026-11-27T08:00:00+01:00'),end:t('2026-11-27T08:30:00+01:00')},{start:t('2026-11-27T08:45:00+01:00'),end:t('2026-11-27T09:00:00+01:00')}]});
const overnight={sessions:[session('prior','Work','2026-11-26T20:00:00+01:00','2026-11-26T21:00:00+01:00'),session('overnight','Sleep','2026-11-26T23:30:00+01:00','2026-11-27T00:30:00+01:00'),paused,session('concurrent','Work','2026-11-27T08:15:00+01:00','2026-11-27T08:25:00+01:00')]};
const overnightResult=review.compare(overnight,snapshot(overnight,start,end),options);assert.equal(overnightResult.status,'ready');assert.equal(overnightResult.days,1);assert.equal(overnightResult.rows[0].currentMs,75*60000,'A pause is excluded and overlapping activity is unique once');assert.equal(overnightResult.rows[0].averageMs,90*60000,'The prior day receives only its overnight portion');assert.equal(overnightResult.rows.find(x=>x.name==='Study').currentMs,45*60000);assert.equal(overnightResult.rows.find(x=>x.name==='Sleep').currentMs,30*60000);
for(const [date,next,seconds] of [['2026-03-29T00:00:00+01:00','2026-03-30T00:00:00+02:00',23*3600],['2026-10-25T00:00:00+02:00','2026-10-26T00:00:00+01:00',25*3600]]){
 const a=t(date),b=t(next),other=new Date(a);other.setDate(other.getDate()-1);const priorStart=other.getTime(),priorEnd=a,clock=b+3600000,rows={sessions:[{id:'prior',name:'Prior',category:'Sleep',status:'finished',startAt:priorStart,endAt:priorEnd,segments:[{start:priorStart,end:priorEnd}]},{id:'day',name:'Day',category:'Sleep',status:'finished',startAt:a,endAt:b,segments:[{start:a,end:b}]}]},value=review.compare(rows,snapshot(rows,a,b,clock),{...options,now:clock});assert.equal(value.status,'ready');assert.equal(value.rows[0].currentMs,seconds*1000,'Calendar-day durations use real elapsed time');
}
const threeDays={sessions:[...workspace.sessions,session('p0-sleep','Sleep','2026-11-24T00:00:00+01:00','2026-11-24T05:00:00+01:00'),session('p0-study','Study','2026-11-24T08:00:00+01:00','2026-11-24T09:00:00+01:00')]};
const threeResult=review.compare(threeDays,snapshot(threeDays,start,end),options),highlight=review.notableCategory(threeResult);
assert.equal(threeResult.days,3);assert.equal(highlight?.name,'Study');assert.equal(highlight.currentMs,2*3600000);assert.equal(highlight.averageMs,80*60000);assert.equal(highlight.days,3);assert.equal(highlight.excludedDays,0);
assert.equal(review.notableCategory(result),null,'Two recorded days are not enough for a contextual highlight');
assert.equal(review.notableCategory({status:'partial',days:7,rows:threeResult.rows}),null,'A partial selected day is never compared to completed days');
const candidate=(name,currentMs,averageMs)=>({status:'ready',days:3,excludedDays:0,rows:[{name:'Unique tracked',currentMs,averageMs},{name,currentMs,averageMs}]});
assert.equal(review.notableCategory(candidate('Other / review',2*3600000,3600000)),null,'Ambiguous activity is not turned into a recommendation');
assert.equal(review.notableCategory(candidate('Study',89*60000,60*60000)),null,'A difference below 30 minutes is not highlighted');
assert.equal(review.notableCategory(candidate('Sleep',4.5*3600000,4*3600000)),null,'A difference below 25 percent is not highlighted');
assert.equal(review.notableCategory(candidate('Sleep',150*60000,120*60000))?.name,'Sleep','An exact 30-minute and 25-percent difference is reviewable');
assert.equal(review.notableCategory(candidate('Study',3600000,0)),null,'An absent baseline is not treated as zero activity');
assert.equal(review.notableCategory(candidate('Study',Infinity,3600000)),null,'Unsafe values are excluded');
const withExcluded={sessions:[...threeDays.sessions,session('sample','Study','2026-11-23T08:00:00+01:00','2026-11-23T09:00:00+01:00',{isExample:true})]},excluded=review.notableCategory(review.compare(withExcluded,snapshot(withExcluded,start,end),options));assert.equal(excluded?.days,3);assert.equal(excluded?.excludedDays,1,'Excluded evidence remains explicit');
assert.equal(JSON.stringify(workspace),before,'Choosing a highlight is read-only');
console.log('PASS: daily Review comparison uses recorded days, raw intervals, safe classifications and local calendar boundaries');
