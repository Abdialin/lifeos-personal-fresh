/* Read-only Insights Review evidence. Source records and schedules are never changed. */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.LifeOSInsightsReviewV1=api;})(typeof globalThis!=='undefined'?globalThis:this,function(root){
'use strict';
function build(workspace,{now=Date.now(),live=root.LifeOSInsightsLiveV1,engine=root.LifeOSUnifiedAnalytics,classify=root.lifeosActivityClassification,digest=root.LifeOSInsightsDigestV184}={}){
 const unavailable=reason=>({available:false,reason,distractions:[],patterns:null,predictions:null});
 if(!Number.isFinite(now)||!live?.localDay||!live?.report||!live?.live)return unavailable('Review evidence is unavailable.');
 try{
  const today=live.localDay(now),start=live.localDay(now,-6),end=Math.max(now,today+1),period=live.report(workspace,{start,end,now,engine,classify}),recent=live.live(workspace,{now,engine,classify});
  if(!period?.available||!recent?.available||!Array.isArray(recent.days))return unavailable(period?.reason||recent?.reason||'Activity evidence needs review.');
  const days=recent.days.filter(day=>day.recordCount>0).length,distractions=period.records.filter(record=>record.category==='Distraction').sort((a,b)=>(b.intervals[0]?.start||0)-(a.intervals[0]?.start||0));
  let patterns=null,predictions=null;
  if(typeof digest?.getRecommendations==='function'){
   const result=digest.getRecommendations(workspace,now);
   if(result&&['Limited','Moderate','High'].includes(result.confidence)&&Number.isInteger(result.sampleDays)&&result.sampleDays>=0&&result.sampleDays<=7&&Number.isInteger(result.previousDays)&&result.previousDays>=0&&result.previousDays<=7&&Array.isArray(result.evidence)){
    const valid=result.evidence.every(item=>item&&['baseline','trend','overlap','gap'].includes(item.kind)&&typeof item.title==='string'&&typeof item.detail==='string'&&typeof item.basis==='string'&&typeof item.suggestion==='string');
    if(valid)patterns={confidence:result.confidence,sampleDays:result.sampleDays,previousDays:result.previousDays,evidence:result.evidence.slice(0,3)};
   }
  }
  if(typeof digest?.getPersonalized==='function'){
   const result=digest.getPersonalized(workspace,now);
   if(result&&Array.isArray(result.suggestions)&&Array.isArray(result.predictions)){
    const valid=result.suggestions.every(item=>item&&typeof item.title==='string'&&typeof item.detail==='string'&&typeof item.why==='string'&&typeof item.action==='string');
    if(valid)predictions={suggestions:result.suggestions.slice(0,2),predictionCount:result.predictions.length};
   }
  }
  return {available:true,start,end,recordedMs:period.recordedMs,uniqueMs:period.uniqueMs,overlapMs:period.overlapMs,recordCount:period.recordCount,excludedExamples:period.excludedExamples,daysWithRecords:days,distractions,patterns,predictions};
 }catch(_){return unavailable('Review evidence needs review. Saved records are unchanged.')}
}
return Object.freeze({build});
});
