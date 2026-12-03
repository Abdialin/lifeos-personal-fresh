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
 const today=live.localDay(now),last=live.localDay(now,1);let start,displayEnd=today,end=Math.max(now,today+1),unit,futureEnd=false;
 if(mode==='weekly'){start=live.localDay(live.weekStart(now),-42);unit='week'}
 else if(mode==='monthly'){start=monthStart(now,-5);unit='month'}
 else if(mode==='custom'){
  const a=parseDay(from),b=parseDay(to);if(a===null||b===null||b<a)return unavailable('Choose a valid start and end date.');
  if(a>today)return unavailable('Choose a start date on or before today.');
  start=a;futureEnd=b>today;displayEnd=Math.min(b,today);end=Math.max(start+1,Math.min(live.localDay(displayEnd,1),now));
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
  return {available:true,mode,unit,start,end,displayEnd,futureEnd,recordedMs:base.recordedMs,uniqueMs:base.uniqueMs,overlapMs:base.overlapMs,recordedDays:daily.length,recordedWeeks:recordedWeeks.size,averageWeekMs:recordedWeeks.size?base.recordedMs/recordedWeeks.size:null,highestDay:highest,days:daily,periods,chart};
 }catch(_){return unavailable('History evidence needs review.')}
}
function mount({content,read,announce,icon,duration,exit,live=root.LifeOSInsightsLiveV1,engine=root.LifeOSUnifiedAnalytics,classify=root.lifeosActivityClassification}){
 const doc=root.document,H=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 let mode='weekly',screen='history',opened='',selected='',limit=8,recordLimit=10,from=dayKey(live.localDay(Date.now(),-29)),to=dayKey(Date.now());
 const snapshot=()=>build(read(),{now:Date.now(),mode,from,to,live,engine:root.LifeOSUnifiedAnalytics||engine,classify:root.lifeosActivityClassification||classify});
 const metric=(kind,value,label)=>{const shapes={days:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/>',peak:'<path d="M4 20v-6h3v6M10 20V9h3v11M16 20V4h3v16"/>',average:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 2"/>',recorded:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 2"/>',unique:'<path d="m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5"/>',overlap:'<path d="M10 14 8 16a4 4 0 0 1-6-6l4-4a4 4 0 0 1 6 0M14 10l2-2a4 4 0 0 1 6 6l-4 4a4 4 0 0 1-6 0M8 16l8-8"/>'};return '<div><span class="ih-metric-value"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+shapes[kind]+'</svg><strong>'+H(value)+'</strong></span><span>'+H(label)+'</span></div>'};
 const dateLabel=value=>new Date(value).toLocaleDateString(undefined,{weekday:'short',day:'numeric',month:'short',year:'numeric'});
 const periodLabel=(value,unit)=>unit==='week'?(()=>{const x=isoWeek(value);return 'Week '+x.week+' · '+x.year})():new Date(value).toLocaleDateString(undefined,{month:'long',year:'numeric'});
 const chartLabel=(value,unit)=>unit==='week'?'W'+isoWeek(value).week:new Date(value).toLocaleDateString(undefined,{month:'short'});
 const heading=()=>content.querySelector('.ih-title');
 const focusHeading=()=>{const target=heading();if(target){target.tabIndex=-1;target.focus({preventScroll:true})}};
 const scrollTop=()=>root.scrollTo?.({top:0,behavior:'instant'});
 const tabs=()=>'<div class="ih-switch" role="group" aria-label="History period">'+[['weekly','Weekly'],['monthly','Monthly'],['custom','Custom']].map(([key,label])=>'<button type="button" data-ih-mode="'+key+'" aria-pressed="'+(mode===key)+'">'+label+'</button>').join('')+'</div>';
 const dateFields=()=>mode==='custom'?'<div class="ih-custom"><label>From<input type="date" data-ih-from value="'+H(from)+'"></label><label>To<input type="date" data-ih-to value="'+H(to)+'"></label><button type="button" data-ih-apply>Show range</button></div>':'';
 function chart(data){
  if(!data.chart.some(item=>item.recordedMs!==null))return '<section class="ih-card ih-chart"><h3>Recorded time per '+H(data.unit)+'</h3><p role="img" aria-label="No qualifying records in this range">No qualifying records in this range. Unlogged time remains unknown.</p></section>';
  const width=560,height=150,left=46,right=14,top=12,bottom=27,items=data.chart,max=Math.max(1,...items.map(item=>item.recordedMs||0)),plot=height-top-bottom,step=items.length>1?(width-left-right)/(items.length-1):0,x=i=>items.length===1?(width+left-right)/2:left+i*step,y=value=>top+plot-(value/max*plot);
  const grid=[0,.5,1].map(fraction=>'<line x1="'+left+'" x2="'+(width-right)+'" y1="'+y(max*fraction)+'" y2="'+y(max*fraction)+'"/><text x="'+(left-6)+'" y="'+(y(max*fraction)+4)+'" text-anchor="end">'+H(fraction?duration(max*fraction):'0m')+'</text>').join('');
  const segments=items.slice(1).map((item,i)=>item.recordedMs!==null&&items[i].recordedMs!==null?'<line class="ih-plot-line" x1="'+x(i)+'" y1="'+y(items[i].recordedMs)+'" x2="'+x(i+1)+'" y2="'+y(item.recordedMs)+'"/>':'').join('');
  const points=items.map((item,i)=>(item.recordedMs===null?'<text class="ih-unknown" x="'+x(i)+'" y="'+(top+plot/2)+'" text-anchor="middle">—</text>':'<circle cx="'+x(i)+'" cy="'+y(item.recordedMs)+'" r="5"/>')+'<text x="'+x(i)+'" y="'+(height-5)+'" text-anchor="middle">'+H(chartLabel(item.start,data.unit))+'</text>').join('');
  const spoken=items.map(item=>periodLabel(item.start,data.unit)+': '+(item.recordedMs===null?'no qualifying records':duration(item.recordedMs)+' recorded')).join('; ');
  return '<section class="ih-card ih-chart"><h3>Recorded time per '+H(data.unit)+'</h3><svg viewBox="0 0 '+width+' '+height+'" role="img" aria-label="'+H(spoken||'No qualifying records')+'"><g class="ih-grid">'+grid+'</g><g class="ih-plot">'+segments+points+'</g></svg><p>Showing the latest '+items.length+' '+H(data.unit)+(items.length===1?'':'s')+' in this range. Unlogged time is unknown.</p></section>';
 }
 function periods(data){
  const title=data.unit==='week'?'Weeks with records':'Months with records';if(!data.periods.length)return '<section class="ih-list"><h3>'+title+'</h3><p class="ih-empty">No qualifying activity records in this range.</p></section>';
  const rows=data.periods.slice(0,limit).map(item=>{const key=String(item.start),expanded=opened===key,days=expanded?'<div class="ih-days">'+item.days.map(day=>'<button type="button" data-ih-day="'+H(day.key)+'"><span>'+H(dateLabel(day.start))+'</span><strong>'+H(duration(day.recordedMs))+'</strong><span aria-hidden="true">›</span></button>').join('')+'</div>':'';return '<section class="ih-period"><button type="button" data-ih-period="'+key+'" aria-expanded="'+expanded+'"><strong>'+H(periodLabel(item.start,data.unit))+'</strong><span>'+H(duration(item.recordedMs))+' · '+item.days.length+' '+(item.days.length===1?'day':'days')+' recorded</span><b aria-hidden="true">'+(expanded?'⌃':'›')+'</b></button>'+days+'</section>'}).join('');
  return '<section class="ih-list"><h3>'+title+'</h3>'+rows+(data.periods.length>limit?'<button type="button" class="ih-more" data-ih-more>Show more periods ('+(data.periods.length-limit)+' remaining)</button>':'')+'</section>';
 }
 function historyPage(data){
  const highest=data.highestDay?duration(data.highestDay.recordedMs):'—',average=data.averageWeekMs===null?'—':duration(data.averageWeekMs);
  content.innerHTML='<div class="ih-heading ih-day-heading"><button type="button" data-ih-exit aria-label="Back to Insights Live">‹</button><div><h2 class="ih-title">History</h2><p>Your recorded activity over time.</p></div></div>'+tabs()+dateFields()+(!data.available?'<section class="ih-card ih-empty" role="status">'+H(data.reason)+'</section>':'<div class="ih-summary">'+metric('days',data.recordedDays,'Days recorded')+metric('peak',highest,'Highest recorded day')+metric('average',average,'Avg / recorded week')+'</div><p class="ih-note">'+(data.recordedWeeks?'Recorded time ÷ '+data.recordedWeeks+' '+(data.recordedWeeks===1?'week':'weeks')+' with records.':'No recorded weeks in this range.')+(data.recordedWeeks?' Partial weeks are included.':'')+' Unlogged time is unknown.'+(data.futureEnd?' Future dates are excluded.':'')+'</p>'+chart(data)+periods(data));
 }
 function dayPage(data){
  const value=parseDay(selected);if(!data.available||value===null){screen='history';historyPage(data);return}
  const day=data.days.find(item=>item.key===selected),previous=live.localDay(value,-1),next=live.localDay(value,1),canPrevious=previous>=live.localDay(data.start),canNext=next<=data.displayEnd&&next<=live.localDay(Date.now());
  const records=day?day.records.slice(0,recordLimit).map(record=>'<div class="ih-activity"><span class="ih-activity-icon">'+icon(record.category)+'</span><span><strong>'+H(record.name)+'</strong><small>'+H(record.category)+'</small></span><b>'+H(duration(record.recordedMs))+'</b>'+(record.inspectable?'<button type="button" data-ih-record="'+H(record.id)+'" data-ih-at="'+record.at+'" data-ih-name="'+H(record.name)+'" data-ih-category="'+H(record.category)+'" data-ih-status="'+H(record.status)+'" aria-label="Inspect '+H(record.name)+'">›</button>':'<small>Identity needs review</small>')+'</div>').join(''):'<p class="ih-empty">No qualifying records for this day. Unlogged time remains unknown.</p>';
  content.innerHTML='<div class="ih-heading ih-day-heading"><button type="button" data-ih-back aria-label="Back to History">‹</button><h2 class="ih-title">Day details</h2></div><div class="ih-date-nav"><button type="button" data-ih-shift="-1" aria-label="Previous day" '+(canPrevious?'':'disabled')+'>‹</button><strong>'+H(dateLabel(value))+'</strong><button type="button" data-ih-shift="1" aria-label="Next day" '+(canNext?'':'disabled')+'>›</button></div><div class="ih-summary">'+metric('recorded',day?duration(day.recordedMs):'—','Recorded')+metric('unique',day?duration(day.uniqueMs):'—','Unique time')+metric('overlap',day?duration(day.overlapMs):'—','Overlap')+'</div><section class="ih-list"><h3>Activities'+(day?' ('+day.records.length+')':'')+'</h3><div class="ih-activities" tabindex="-1">'+records+'</div>'+(day&&day.records.length>recordLimit?'<button type="button" class="ih-more" data-ih-more-records>Show more activities ('+(day.records.length-recordLimit)+' remaining)</button>':'')+'</section>';
 }
 function render(){
  const active=doc.activeElement,attr=content.contains(active)?[...active.attributes].find(item=>item.name.startsWith('data-ih-')):null,data=snapshot();
  content.closest('#ilv1-app')?.classList.toggle('ih-day-view',screen==='day');
  if(screen==='day')dayPage(data);else historyPage(data);
  if(attr&&!active.isConnected){const node=[...content.querySelectorAll('['+attr.name+']')].find(item=>item.getAttribute(attr.name)===attr.value);node?.focus({preventScroll:true})}
 }
 content.addEventListener('input',event=>{if(event.target.matches('[data-ih-from]'))from=event.target.value;if(event.target.matches('[data-ih-to]'))to=event.target.value});
 content.addEventListener('click',event=>{const button=event.target.closest('button');if(!button||!content.contains(button))return;
  if(button.hasAttribute('data-ih-exit')){announce('');exit?.();return}
  if(button.dataset.ihMode){mode=button.dataset.ihMode;screen='history';opened='';limit=8;announce('');render();return}
  if(button.hasAttribute('data-ih-apply')){screen='history';opened='';limit=8;announce('');render();return}
  if(button.dataset.ihPeriod){opened=opened===button.dataset.ihPeriod?'':button.dataset.ihPeriod;render();return}
  if(button.hasAttribute('data-ih-more')){limit+=8;render();(content.querySelector('[data-ih-more]')||heading())?.focus({preventScroll:true});return}
  if(button.dataset.ihDay){selected=button.dataset.ihDay;recordLimit=10;screen='day';announce('');render();scrollTop();focusHeading();return}
  if(button.hasAttribute('data-ih-more-records')){recordLimit+=10;render();(content.querySelector('[data-ih-more-records]')||content.querySelector('.ih-activities'))?.focus({preventScroll:true});return}
  if(button.hasAttribute('data-ih-back')){screen='history';announce('');render();scrollTop();focusHeading();return}
  if(button.dataset.ihShift){const current=parseDay(selected),data=snapshot(),shift=Number(button.dataset.ihShift),next=current===null?null:live.localDay(current,shift);if(data.available&&next!==null&&next>=live.localDay(data.start)&&next<=data.displayEnd&&next<=live.localDay(Date.now())){selected=dayKey(next);recordLimit=10;announce('');render();focusHeading()}return}
  if(button.dataset.ihRecord){const data=snapshot(),day=data.available?data.days.find(item=>item.key===selected):null,matches=day?day.records.filter(item=>String(item.id)===button.dataset.ihRecord&&item.inspectable&&item.at===Number(button.dataset.ihAt)&&item.name===button.dataset.ihName&&item.category===button.dataset.ihCategory&&item.status===button.dataset.ihStatus):[];if(matches.length!==1||!root.lifeosTrackOpenTodayItem?.('record',button.dataset.ihRecord,matches[0].at))announce('This activity changed or its details are unavailable.');return}
 });
 return Object.freeze({render,reset(){screen='history';opened='';limit=8;recordLimit=10}});
}

return Object.freeze({dayKey,parseDay,monthStart,isoWeek,build,mount});
});
