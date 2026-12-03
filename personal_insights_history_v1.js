/* Read-only Insights History: local-day raw interval accounting. */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.LifeOSInsightsHistoryV1=api;})(typeof globalThis!=='undefined'?globalThis:this,function(root){
'use strict';
function dayKey(value){const d=new Date(value);return [String(d.getFullYear()).padStart(4,'0'),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
function parseDay(value){const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value||''));if(!m)return null;const y=+m[1],month=+m[2]-1,day=+m[3],d=new Date(0);d.setFullYear(y,month,day);d.setHours(0,0,0,0);return d.getFullYear()===y&&d.getMonth()===month&&d.getDate()===day?d.getTime():null}
function monthStart(value,offset=0){const d=new Date(value),result=new Date(0);result.setFullYear(d.getFullYear(),d.getMonth()+offset,1);result.setHours(0,0,0,0);return result.getTime()}
function isoWeek(value){const local=new Date(value),d=new Date(Date.UTC(local.getFullYear(),local.getMonth(),local.getDate())),day=d.getUTCDay()||7;d.setUTCDate(d.getUTCDate()+4-day);const year=d.getUTCFullYear(),first=new Date(Date.UTC(year,0,1)),week=Math.ceil((((d-first)/86400000)+1)/7);return {year,week}}
function build(workspace,{now=Date.now(),mode='weekly',from='',to='',live=root.LifeOSInsightsLiveV1,engine=root.LifeOSUnifiedAnalytics,classify=root.lifeosActivityClassification}={}){
 const unavailable=reason=>({available:false,reason,days:[],periods:[],chart:[]});
 if(!Number.isFinite(now)||!live?.localDay||!live?.weekStart||!live?.report||typeof engine?.unionDuration!=='function')return unavailable('History evidence is unavailable.');
 const today=live.localDay(now),last=live.localDay(now,1);let start,displayEnd=today,end=Math.max(now,today+1),unit;
 if(mode==='weekly'){start=live.localDay(live.weekStart(now),-42);unit='week'}
 else if(mode==='monthly'){start=monthStart(now,-5);unit='month'}
 else if(mode==='custom'){
  const a=parseDay(from),b=parseDay(to);if(a===null||b===null||b<a)return unavailable('Choose a valid start and end date.');
  if(a>today)return unavailable('Choose a start date on or before today.');
  start=a;displayEnd=Math.min(b,today);end=Math.max(start+1,Math.min(live.localDay(displayEnd,1),now));
  const calendarDays=(Date.UTC(new Date(displayEnd).getFullYear(),new Date(displayEnd).getMonth(),new Date(displayEnd).getDate())-Date.UTC(new Date(start).getFullYear(),new Date(start).getMonth(),new Date(start).getDate()))/86400000+1;unit=calendarDays>62?'month':'week';
 }else return unavailable('Choose a history period.');
 if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start||end>last)return unavailable('History dates need review.');
 const base=live.report(workspace,{start,end,now,engine,classify});if(!base.available)return unavailable(base.reason||'Activity evidence needs review.');
 try{
  const days=new Map();
  for(const record of base.records)for(const interval of record.intervals){let cursor=interval.start,steps=0;while(cursor<interval.end){if(steps++>3700)throw Error('Activity range needs review');const day=live.localDay(cursor),next=live.localDay(cursor,1),finish=Math.min(interval.end,next);if(!Number.isFinite(finish)||finish<=cursor)throw Error('Local day needs review');const item=days.get(day)||{start:day,intervals:[],records:new Map()},part={start:cursor,end:finish},saved=item.records.get(record.index)||{index:record.index,id:record.id,name:record.name,category:record.category,status:record.status,inspectable:record.inspectable,recordedMs:0,at:cursor};saved.recordedMs+=finish-cursor;saved.at=Math.min(saved.at,cursor);item.records.set(record.index,saved);item.intervals.push(part);days.set(day,item);cursor=finish}}
  const daily=[...days.values()].map(item=>{const recordedMs=item.intervals.reduce((sum,x)=>sum+x.end-x.start,0),uniqueMs=engine.unionDuration(item.intervals);return {start:item.start,key:dayKey(item.start),recordedMs,uniqueMs,overlapMs:recordedMs-uniqueMs,records:[...item.records.values()].sort((a,b)=>a.at-b.at||a.name.localeCompare(b.name))}}).sort((a,b)=>b.start-a.start);
  const buckets=new Map(),recordedWeeks=new Set();for(const day of daily){const week=live.weekStart(day.start);recordedWeeks.add(week);const key=unit==='week'?week:monthStart(day.start),bucket=buckets.get(key)||{start:key,recordedMs:0,uniqueMs:0,days:[]};bucket.recordedMs+=day.recordedMs;bucket.uniqueMs+=day.uniqueMs;bucket.days.push(day);buckets.set(key,bucket)}
  const chart=[];for(let i=0;i<(unit==='week'?7:6);i++){const key=unit==='week'?live.localDay(live.weekStart(displayEnd),-7*i):monthStart(displayEnd,-i),next=unit==='week'?live.localDay(key,7):monthStart(key,1);if(next<=start)break;const bucket=buckets.get(key);chart.unshift({start:key,recordedMs:bucket?.recordedMs??null,days:bucket?.days.length||0})}
  const periods=[...buckets.values()].sort((a,b)=>b.start-a.start).map(item=>({...item,overlapMs:item.recordedMs-item.uniqueMs,days:item.days.sort((a,b)=>b.start-a.start)})),highest=daily.reduce((best,day)=>!best||day.recordedMs>best.recordedMs?day:best,null);
  return {available:true,mode,unit,start,end,displayEnd,recordedMs:base.recordedMs,uniqueMs:base.uniqueMs,overlapMs:base.overlapMs,recordedDays:daily.length,recordedWeeks:recordedWeeks.size,averageWeekMs:recordedWeeks.size?base.recordedMs/recordedWeeks.size:null,highestDay:highest,days:daily,periods,chart};
 }catch(_){return unavailable('History evidence needs review.')}
}
return Object.freeze({dayKey,parseDay,monthStart,isoWeek,build});
});
