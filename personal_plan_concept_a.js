/* Plan Concept A+: presentation over the existing workspace and action bridges. */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.LifeOSPlanConcept=api;})(typeof globalThis!=='undefined'?globalThis:this,function(root){
'use strict';
const $=id=>root.document?.getElementById(id);
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const key=x=>{const d=new Date(x);return String(d.getFullYear()).padStart(4,'0')+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())};
const day=x=>{const d=new Date(typeof x==='string'?x+'T12:00:00':x);d.setHours(0,0,0,0);return d.getTime()};
const shift=(x,n)=>{const d=new Date(day(x));d.setDate(d.getDate()+n);return d.getTime()};
const week=x=>{const d=new Date(day(x));d.setDate(d.getDate()-(d.getDay()+6)%7);return d.getTime()};
const numeric=x=>x!==null&&x!==undefined&&String(x).trim()!==''&&Number.isFinite(+x);
const planStamp=x=>(typeof x==='number'||typeof x==='string'&&!!x.trim())&&Number.isFinite(+x)&&Number.isFinite(new Date(+x).getTime());
const valid=x=>x&&planStamp(x.startAt)&&planStamp(x.endAt)&&+x.endAt>+x.startAt;
const planOk=p=>valid(p)&&!['cancelled','skipped','deleted'].includes(String(p.status||'').trim().toLowerCase());
const sample=s=>!!(s?.assumed||s?.isExample||s?.developmentExample||s?.seedBatch||['development-starter','assumed-demo','imported-example'].includes(s?.source));
// The original task model treated an absent done field as open; explicit
// non-Boolean values require review instead of being coerced to completion.
const knownTaskState=t=>t&&(!Object.prototype.hasOwnProperty.call(t,'done')||typeof t.done==='boolean');
const taskIdentityIssue=id=>{try{if(typeof root.lifeosTaskIdentityIssue!=='function')return 'Task checks are unavailable.';const result=root.lifeosTaskIdentityIssue(id);return typeof result==='string'?result:'Task checks are unavailable.'}catch(_){return 'Task checks are unavailable.'}};
const taskStatusIssue=t=>!knownTaskState(t)?'Task completion status needs review.':taskIdentityIssue(t.id);
const sessionOk=s=>s&&s.status!=='discarded'&&!sample(s);
const overlap=(a,b,c,d)=>a<d&&c<b;
const clock=t=>{const d=new Date(t);return pad(d.getHours())+':'+pad(d.getMinutes())};
const date=t=>new Date(t).toLocaleDateString(undefined,{day:'numeric',month:'short'});
const hrs=ms=>(Math.round(Math.max(0,ms)/360000)/10).toLocaleString(undefined,{maximumFractionDigits:1})+'h';
const dur=ms=>{const m=Math.round(Math.max(0,ms)/60000);return m>=60?Math.floor(m/60)+'h'+(m%60?' '+m%60+'m':''):m+'m'};
const read=()=>{try{return root.lifeosReadOnlyWorkspace?.()||{}}catch{return {}}};
const idealPlanning=root.LifeOSIdealPlanning||(typeof module==='object'&&module.exports?require('./ideal_planning.js'):null);
const analytics=()=>root.LifeOSUnifiedAnalytics;
const sum=(workspace,a,b,now)=>analytics().summarize(workspace,{start:a,end:b,now});
// A saved plan with an unreadable time could belong to any displayed period.
// Preserve known blocks but do not present their partial sums as complete.
function planTimeStatus(workspace){
 let local=[];
 try{
  if(workspace?.schedule!==undefined&&!Array.isArray(workspace.schedule))throw Error('Schedule unavailable');
  const active=(workspace?.schedule||[]).filter(p=>p&&typeof p==='object'&&!Array.isArray(p)&&!['cancelled','skipped','deleted'].includes(String(p.status||'').trim().toLowerCase()));
  local=active.filter(p=>!valid(p));
  const inspect=analytics()?.unplacedPlans;if(typeof inspect!=='function')return {unavailable:true,unplaced:local.length>0};
  const shared=inspect(workspace);if(!Array.isArray(shared))return {unavailable:true,unplaced:local.length>0};
  const unplaced=local.length>0||shared.length>0;return {unavailable:unplaced,unplaced};
 }catch(_){return {unavailable:true,unplaced:local.length>0}}
}
const fmtWeek=t=>{const d=new Date(t),u=new Date(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate()));u.setUTCDate(u.getUTCDate()+4-(u.getUTCDay()||7));return Math.ceil((((u-new Date(Date.UTC(u.getUTCFullYear(),0,1)))/86400000)+1)/7)};
const labelPeriod=(a,b)=>date(a)+' – '+new Date(b-1).toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'});
// Find the other occurrence of a local time on a repeated-clock day. Offset
// changes need not be a whole hour (for example, Australia/Lord_Howe).
function calendarOffsets(start){const end=shift(start,1),offsets=new Set();for(let t=start;t<end;t+=3600000)offsets.add(new Date(t).getTimezoneOffset());offsets.add(new Date(end-1).getTimezoneOffset());return [...offsets]}
function calendarTwin(start,time,offsets){
 const end=shift(start,1),current=new Date(time).getTimezoneOffset();
 for(const offset of offsets){const other=time+(offset-current)*60000;if(offset!==current&&other>=start&&other<end&&new Date(other).getTimezoneOffset()===offset)return other}
 return null;
}
function calendarTicks(start){
 const end=shift(start,1),offsets=calendarOffsets(start),times=new Set();
 for(let t=start;t<end;t+=3600000){times.add(t);const twin=calendarTwin(start,t,offsets);if(twin!==null)times.add(twin)}
 return [...times].sort((a,b)=>a-b).map(time=>{const twin=calendarTwin(start,time,offsets);return {time,label:clock(time)+(twin===null?'':time<twin?'a':'b')}});
}
function calendarAxis(start){
 const length=shift(start,1)-start;
 return calendarTicks(start).map(t=>'<span style="top:'+((t.time-start)/length*100)+'%">'+esc(t.label)+'</span>').join('')+'<span style="top:100%">24:00</span>';
}
function calendarClock(time,start){
 if(time===shift(start,1))return '24:00';
 if(shift(start,1)-start===86400000)return clock(time);
 const twin=calendarTwin(start,time,calendarOffsets(start));
 return clock(time)+(twin===null?'':time<twin?'a':'b');
}
function taskDate(t){const value=String(t?.due||'').slice(0,10);if(!/^\d{4}-\d{2}-\d{2}$/.test(value)||key(new Date(value+'T12:00:00'))!==value)return 'No date';return new Date(value+'T12:00:00').toLocaleDateString(undefined,{weekday:'short',day:'numeric',month:'short'})}
function category(item){
 let name='Other / review';try{name=root.lifeosActivityClassification?.(item)?.group||name}catch{}
 return {name,css:/sleep/i.test(name)?'sleep':/university|study|learn/i.test(name)?'study':/work|business/i.test(name)?'work':/fitness|exercise/i.test(name)?'fitness':/prayer|spiritual/i.test(name)?'prayer':/nutrition|eat/i.test(name)?'nutrition':'other'};
}
function normalized(workspace){return {sessions:(workspace.sessions||[]).filter(sessionOk),schedule:(workspace.schedule||[]).filter(p=>planOk(p)&&!sample(p))}}
function rowsForDay(workspace,start,end,now){
 const rows=[];for(const p of workspace.schedule||[])if(planOk(p)&&overlap(+p.startAt,+p.endAt,start,end))rows.push({kind:'plan',source:p,start:Math.max(start,+p.startAt),end:Math.min(end,+p.endAt)});
 for(const s of (workspace.sessions||[]).filter(s=>s&&s.status!=='discarded'))for(const segment of analytics().sessionIntervals(s,now))if(overlap(segment.start,segment.end,start,end))rows.push({kind:'record',source:s,start:Math.max(start,segment.start),end:Math.min(end,segment.end)});
 return rows.sort((a,b)=>a.start-b.start||a.end-b.end);
}
function lanes(rows){
 // Assign lanes per connected overlap cluster, without changing interval geometry.
 let cluster=[],limit=-Infinity;const out=[];
 function flush(){if(!cluster.length)return;const ends=[];for(const r of cluster){let lane=ends.findIndex(e=>e<=r.start);if(lane<0)lane=ends.length;ends[lane]=r.end;r.lane=lane}const count=ends.length;cluster.forEach(r=>{r.lanes=count;out.push(r)});cluster=[]}
 for(const row of rows.map(x=>({...x}))){if(cluster.length&&row.start>=limit)flush();cluster.push(row);limit=Math.max(cluster.length===1?-Infinity:limit,row.end)}flush();return out;
}
function taskGroups(todos,now){
 const today=key(now),groups={review:[],overdue:[],today:[],upcoming:[],anytime:[],completed:[]};
 for(const t of todos||[]){if(!t||typeof t!=='object')continue;const due=String(t.due||'').slice(0,10),validDate=/^\d{4}-\d{2}-\d{2}$/.test(due)&&key(new Date(due+'T12:00:00'))===due;
  if(!knownTaskState(t)){groups.review.push(t);continue}if(t.done===true){groups.completed.push(t);if(validDate&&due===today)groups.today.push(t);continue}if(!validDate){groups.anytime.push(t);continue}
  const deadline=t.dueTime&&/^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,3})?)?$/.test(t.dueTime)?new Date(due+'T'+t.dueTime).getTime():null;
  if(due<today||(due===today&&deadline!==null&&deadline<now))groups.overdue.push(t);else if(due===today)groups.today.push(t);else groups.upcoming.push(t);
 }
 for(const k of Object.keys(groups))groups[k].sort((a,b)=>String(a.due||'9999').localeCompare(String(b.due||'9999'))||String(a.dueTime||a.startTime||'99:99').localeCompare(String(b.dueTime||b.startTime||'99:99'))||String(a.name).localeCompare(String(b.name)));
 return groups;
}
function series(request,existing,now){
 const {name,frequency,until,seriesId}=request||{},start=Number(request?.startAt),end=Number(request?.endAt);
 if(!String(name||'').trim()||String(name).trim().length>80||!['daily','weekly','monthly'].includes(frequency)||!seriesId||!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<=now||end<=start)throw Error('Enter a name and a future start and finish.');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(String(until||''))||key(new Date(until+'T12:00:00'))!==until||until<key(start))throw Error('Choose an end date on or after the first activity.');
 if((existing||[]).some(p=>p.seriesId===seriesId))throw Error('This series has already been saved.');
 const first=new Date(start),last=new Date(end),dayOffset=Math.round((Date.UTC(last.getFullYear(),last.getMonth(),last.getDate())-Date.UTC(first.getFullYear(),first.getMonth(),first.getDate()))/86400000),rows=[];
 if(dayOffset>7)throw Error('A repeated activity cannot span more than seven days.');
 const cutoff=shift(until,1),limit=shift(start,731);if(cutoff>limit)throw Error('Choose an end date within two years.');
 for(let i=0;i<731;i++){
  let d;if(frequency==='monthly'){d=new Date(first.getFullYear(),first.getMonth()+i,1);if(d.getTime()>=cutoff)break;if(new Date(d.getFullYear(),d.getMonth()+1,0).getDate()<first.getDate())continue;d.setDate(first.getDate())}
  else {d=new Date(first.getFullYear(),first.getMonth(),first.getDate()+i*(frequency==='weekly'?7:1));if(d.getTime()>=cutoff)break}
  d.setHours(first.getHours(),first.getMinutes(),first.getSeconds(),first.getMilliseconds());
  if(d.getHours()!==first.getHours()||d.getMinutes()!==first.getMinutes())throw Error('A repeated time does not exist during a clock change. Choose another time.');
  const finish=new Date(d.getFullYear(),d.getMonth(),d.getDate()+dayOffset,last.getHours(),last.getMinutes(),last.getSeconds(),last.getMilliseconds());
  if(finish.getHours()!==last.getHours()||finish.getMinutes()!==last.getMinutes()||finish<=d)throw Error('A repeated finish time is invalid during a clock change.');
  const startDay=day(+d),finishDay=day(+finish);
  if(calendarTwin(startDay,+d,calendarOffsets(startDay))!==null||calendarTwin(finishDay,+finish,calendarOffsets(finishDay))!==null)throw Error('A repeated time is ambiguous during a clock change. Choose a different time.');
  const a=+d,b=+finish,id=seriesId+'-'+key(a);if((existing||[]).some(p=>String(p.id)===id))throw Error('This occurrence identifier already exists.');
  if((existing||[]).some(p=>planOk(p)&&overlap(a,b,+p.startAt,+p.endAt))||rows.some(p=>overlap(a,b,p.startAt,p.endAt)))throw Error('A repeated activity overlaps another plan. Review the calendar before saving.');
  rows.push({id,seriesId,seriesFrequency:frequency,name:String(name).trim(),startAt:a,endAt:b,status:'planned',sessionId:null,reminder:!!request.reminder,notes:String(request.notes||'').slice(0,1000),createdAt:now});
  if(rows.length>366)throw Error('A series can contain at most 366 activities.');
 }
 if(!rows.length)throw Error('No activities fall within this period.');return rows;
}
// Only stable, user-reviewed occurrence fields belong in the preview fingerprint.
function seriesSignature(rows){return JSON.stringify(rows.map(r=>({id:r.id,name:r.name,startAt:r.startAt,endAt:r.endAt,reminder:r.reminder,notes:r.notes,seriesFrequency:r.seriesFrequency})))}
function ideal(workspace,from,to,issues=[]){
 const rows=[],routines=Array.isArray(workspace?.idealRoutines)?workspace.idealRoutines:[];for(let t=day(from);t<to;t=shift(t,1))for(const r of routines){
  if(!r||typeof r!=='object'||sample(r)||+r.dayOfWeek!==new Date(t).getDay())continue;const m=/^([01]\d|2[0-3]):([0-5]\d)$/.exec(String(r.start||''));const minutes=+r.durationMinutes;if(!m||!Number.isFinite(minutes)||minutes<=0||minutes>1440)continue;
  const d=new Date(t);d.setHours(+m[1],+m[2],0,0);const a=+d,b=a+minutes*60000;if(!overlap(a,b,from,to))continue;
  const candidate={name:r.name||'Ideal activity',startAt:a,endAt:b};let issue;
  try{issue=typeof idealPlanning?.clockIssue==='function'?idealPlanning.clockIssue(r,candidate):'Routine clock-change review is unavailable.'}catch(_){issue='Routine preference needs review.'}
  if(issue){issues.push({id:r.id,issue});continue}rows.push(candidate);
 }return rows;
}
function forecasts(workspace,from,to,now){
 const engine=root.LifeOSPersonalPlanner;if(!engine?.historicalSuggestions)return {available:false,rows:[],reason:'Prediction engine unavailable'};
 const evidenceAt=Math.min(from,now),sessions=(workspace.sessions||[]).filter(sessionOk).filter(s=>s.status==='finished'&&Number.isFinite(+s.endAt)&&+s.endAt<=evidenceAt);const schedule=(workspace.schedule||[]).filter(p=>planOk(p)&&!sample(p));let rows=[],enough=false;
 try{for(let a=from;a<to;){const b=Math.min(shift(a,7),to);const result=engine.historicalSuggestions({sessions,schedule,from:a,to:b,evidenceAt,minimumDays:14,lookbackDays:28});enough=enough||result.confidence==='reviewable';rows.push(...result.suggestions);a=b}}
 catch{return {available:false,rows:[],reason:'Prediction unavailable'}}
 return {available:enough&&rows.length>0,rows,reason:enough?'No recurring patterns with sufficient evidence':'Insufficient history'};
}
function compareModel(workspace,from,days,now){
 const reviewed=idealPlanning?.reviewable?idealPlanning.reviewable(workspace?.idealRoutines):{items:[],rejected:1};
 const planStatus=planTimeStatus(workspace),safeWorkspace=workspace.schedule===undefined||Array.isArray(workspace.schedule)?workspace:{...workspace,schedule:[]};
 const end=shift(from,days),ws=normalized(safeWorkspace),forecast=forecasts(safeWorkspace,from,end,now),clockIssues=[],idealRows=ideal({...workspace,idealRoutines:reviewed.items},from,end,clockIssues),idealUnavailable=reviewed.rejected>0||clockIssues.length>0,series=[];
 for(let a=from;a<end;a=shift(a,1)){const b=Math.min(shift(a,1),end),actual=a<now?sum(ws,a,b,now).uniqueRecordedMs:null,planned=planStatus.unavailable?null:sum(ws,a,b,now).uniquePlannedMs;
  const union=rows=>analytics().unionDuration(rows.map(x=>({start:Math.max(a,+x.startAt),end:Math.min(b,+x.endAt)})).filter(x=>x.end>x.start));
  const predictedRows=forecast.rows.filter(x=>overlap(+x.startAt,+x.endAt,a,b));
  series.push({start:a,end:b,reality:actual,planned,predicted:forecast.available&&predictedRows.length?union(predictedRows):null,ideal:idealUnavailable?null:idealRows.length?union(idealRows):null});
 }
 const total=type=>series.some(d=>d[type]!==null)?series.reduce((n,d)=>n+(d[type]||0),0):null;
 const predictionIncomplete=forecast.available&&series.some(d=>d.predicted===null);
 const clockValidationUnavailable=clockIssues.some(x=>x.issue==='Routine clock-change review is unavailable.'||x.issue==='Routine preference needs review.');
 const idealIssue=reviewed.rejected?'Routine preferences need recovery review. Saved records are unchanged and ideal comparisons are unavailable.':clockValidationUnavailable?'Routine time validation is unavailable. Ideal comparisons are unavailable for this period.':clockIssues.length?'A routine start or finish needs clock-change review. Ideal comparisons are unavailable for this period.':'';
 const idealReason=reviewed.rejected?'Preferences need recovery review':clockValidationUnavailable?'Routine time validation unavailable':clockIssues.length?'Routine time needs review':'';
 return {from,end,series,forecast,predictionIncomplete,idealRows,idealUnavailable,idealIssue,idealReason,planTimeUnavailable:planStatus.unavailable,planTimeUnplaced:planStatus.unplaced,totals:{reality:total('reality'),planned:total('planned'),predicted:predictionIncomplete?null:total('predicted'),ideal:total('ideal')}};
}
function chartScale(series){
 const hours=Math.max(1,...series.flatMap(d=>['reality','planned','predicted','ideal'].map(k=>(d[k]||0)/3600000))),raw=hours/4,power=10**Math.floor(Math.log10(raw)),step=[1,2,2.5,5,10].find(n=>n*power>=raw)*power;
 return {maxMs:step*4*3600000,ticks:[4,3,2,1,0].map(n=>Number((step*n).toPrecision(8)))};
}
/* Compare active durations only with earlier finished sessions of the same
 * explicitly named activity. The latest 20 eligible sessions in the previous
 * 60 days bound both the evidence window and the cost for large histories. */
function durationFlags(workspace,now){
 const records=(Array.isArray(workspace?.sessions)?workspace.sessions:[]).filter(s=>s&&s.id&&s.status==='finished'&&!sample(s)),counts=new Map();
 for(const s of records)counts.set(String(s.id),(counts.get(String(s.id))||0)+1);
 const groups=new Map(),rows=[];
 for(const s of records){
  const start=Number(s.startAt),end=Number(s.endAt),name=String(s.name||'').trim().replace(/\s+/g,' ').toLocaleLowerCase();
  if(counts.get(String(s.id))!==1||!name||s.startAt==null||s.endAt==null||!Number.isFinite(start)||!Number.isFinite(end)||end<=start||end>now)continue;
  const intervals=analytics().sessionIntervals(s,now).slice().sort((a,b)=>a.start-b.start);
  if(!intervals.length||(Array.isArray(s.segments)&&intervals.length!==s.segments.length)||intervals.some((x,i)=>x.start<start||x.end>end||(i>0&&x.start<intervals[i-1].end)))continue;
  const ms=intervals.reduce((sum,x)=>sum+x.end-x.start,0);if(ms<=0)continue;
  const row={session:s,start,end,ms};rows.push(row);if(!groups.has(name))groups.set(name,[]);groups.get(name).push(row);
 }
 for(const group of groups.values())group.sort((a,b)=>a.end-b.end);
 const found=[],recentBoundary=new Date(now);recentBoundary.setDate(recentBoundary.getDate()-14);
 for(const row of rows){
  if(row.end<=recentBoundary.getTime())continue;
  const name=String(row.session.name).trim().replace(/\s+/g,' ').toLocaleLowerCase(),group=groups.get(name);let lo=0,hi=group.length;
  while(lo<hi){const mid=(lo+hi)>>1;if(group[mid].end<=row.start)lo=mid+1;else hi=mid}
  const boundary=new Date(row.start);boundary.setDate(boundary.getDate()-60);
  const prior=group.slice(Math.max(0,lo-20),lo).filter(x=>x.end>=boundary.getTime()).map(x=>x.ms).sort((a,b)=>a-b);
  const median=prior.length<3?null:prior.length%2?prior[(prior.length-1)/2]:(prior[prior.length/2-1]+prior[prior.length/2])/2;
  const unusual=median!==null&&Math.abs(row.ms-median)>=15*60000&&(row.ms<=median/2||row.ms>=median*2);
  if(unusual||row.ms>24*3600000)found.push({session:row.session,durationMs:row.ms,medianMs:unusual?median:null,baselineCount:unusual?prior.length:0,kind:unusual?'relative':'long'});
 }
 return found.sort((a,b)=>Number(b.session.endAt)-Number(a.session.endAt));
}
function durationFlagDetail(flag){const show=ms=>ms>0&&ms<60000?'<1m':dur(ms);return flag.kind==='relative'?show(flag.durationMs)+' recorded · median '+show(flag.medianMs)+' across '+flag.baselineCount+' earlier sessions':show(flag.durationMs)+' recorded · over 24h';}
let host,state={anchor:key(Date.now()),range:'week',compareDays:7,compareAnchor:week(Date.now()),taskAnchor:week(Date.now()),taskFeedback:''};
function title(text,meta=''){return '<div class="pa-heading"><h3>'+text+'</h3>'+meta+'</div>'}
function card(content,extra=''){return '<section class="pa-card '+extra+'">'+content+'</section>'}
function empty(s){return '<p class="pa-empty">'+s+'</p>'}
function activeTab(){return host?.querySelector('.v136-screen:not([hidden])')?.dataset.v136Screen}
function jumpToCurrentTime(){
 const target=$('paCalendar'),timeline=target?.querySelector('.pa-grid-scroll'),column=target?.querySelector('.pa-day-col[data-pa-day="'+key(Date.now())+'"]'),marker=column?.querySelector('.pa-now');
 if(!timeline||!column||!marker)return;
 const axis=timeline.querySelector('.pa-axis'),view=timeline.getBoundingClientRect(),col=column.getBoundingClientRect();
 timeline.scrollLeft+=col.left-view.left-(axis?.getBoundingClientRect().width||0);
 const nav=root.document.getElementById('lifeosNavigation')?.getBoundingClientRect(),header=target.querySelector('.pa-grid-head-wrap'),bottom=Math.min(root.innerHeight,nav?.top??root.innerHeight),headerOffset=header?(parseFloat(root.getComputedStyle(header).top)||0)+header.getBoundingClientRect().height:0,desired=Math.max(90,headerOffset+12,bottom*.48);
 root.scrollBy({top:marker.getBoundingClientRect().top-desired,behavior:'instant'});
 target.querySelector('.pa-day-head.is-today')?.focus({preventScroll:true});
}
function calendar(){
 const target=$('paCalendar');if(!target)return;const w=read(),now=Date.now(),range=state.range,anchor=day(state.anchor);let from=range==='week'?week(anchor):range==='month'?new Date(new Date(anchor).getFullYear(),new Date(anchor).getMonth(),1).getTime():anchor;
 const end=range==='month'?new Date(new Date(from).getFullYear(),new Date(from).getMonth()+1,1).getTime():shift(from,range==='week'?7:range==='three'?3:1);
 const ws=normalized(w),metrics=sum(ws,from,end,now),timeStatus=planTimeStatus(w),period=range==='month'?new Date(from).toLocaleDateString(undefined,{month:'long',year:'numeric'}):range==='week'?'Week '+fmtWeek(from)+' · '+labelPeriod(from,end):range==='three'?labelPeriod(from,end):new Date(from).toLocaleDateString(undefined,{weekday:'long',day:'numeric',month:'short',year:'numeric'});
 const segments='<div class="pa-segments" role="group" aria-label="Calendar view">'+[['day','Day'],['three','3-day'],['week','Week'],['month','Month']].map(([v,l])=>'<button type="button" data-pa-range="'+v+'" aria-pressed="'+(range===v)+'">'+l+'</button>').join('')+'</div>';
 const controls='<div class="pa-period"><button type="button" data-pa-cal-move="-1" aria-label="Previous period">‹</button><strong>'+esc(period)+'</strong><button type="button" data-pa-cal-move="1" aria-label="Next period">›</button><button type="button" data-pa-today>Today</button></div>';
 const plans=ws.schedule.filter(p=>overlap(+p.startAt,+p.endAt,from,end)),conflicts=[];for(let i=0;i<plans.length;i++)for(let j=i+1;j<plans.length;j++)if(overlap(+plans[i].startAt,+plans[i].endAt,+plans[j].startAt,+plans[j].endAt))conflicts.push([plans[i],plans[j]]);
 const metricsHtml='<div class="pa-kpis"><div><b>'+(timeStatus.unavailable?'—':hrs(metrics.uniquePlannedMs))+'</b><small>Planned</small></div><div><b>'+hrs(metrics.uniqueRecordedMs)+'</b><small>Recorded</small></div><div><b>'+(timeStatus.unavailable?'—':plans.length)+'</b><small>Commitments</small></div><div><b>'+(timeStatus.unavailable?'—':conflicts.length)+'</b><small>Conflicts</small></div></div>';
 const timeWarning=timeStatus.unavailable?'<div class="pa-time-warning" role="status"><span>'+(timeStatus.unplaced?'Some saved plan times need review.':'Plan time checks are unavailable.')+' Planned totals and conflicts are unavailable; known entries remain visible.</span>'+(timeStatus.unplaced?'<button type="button" data-pa-review-plan-times>Review in Agenda</button>':'')+'</div>':'';
 let content='';
 if(range==='month'){
  const offset=(new Date(from).getDay()+6)%7,cells=[];for(let i=0;i<offset;i++)cells.push('<span class="pa-month-blank"></span>');
  for(let t=from;t<end;t=shift(t,1)){const rows=rowsForDay(w,t,shift(t,1),now);cells.push('<button type="button" data-pa-date="'+key(t)+'" class="pa-month-day'+(key(t)===key(now)?' is-today':'')+'"><b>'+new Date(t).getDate()+'</b><small>'+rows.length+' '+(rows.length===1?'item':'items')+'</small></button>')}
  content='<div class="pa-month-head">'+['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(x=>'<span>'+x+'</span>').join('')+'</div><div class="pa-month">'+cells.join('')+'</div>';
 }else{
  const days=[];for(let t=from;t<end;t=shift(t,1))days.push(t);
  const headings=days.map(t=>'<div class="pa-head-cell"><button class="pa-day-head'+(key(t)===key(now)?' is-today':'')+'" type="button" data-pa-date="'+key(t)+'"><span>'+new Date(t).toLocaleDateString(undefined,{weekday:'short'})+'</span><b>'+new Date(t).getDate()+'</b></button></div>').join('');
  const axisDay=days.find(t=>shift(t,1)-t===86400000)??days[0],axisLength=shift(axisDay,1)-axisDay;
  const columns=days.map(t=>{const next=shift(t,1),length=next-t,ownAxis=length!==axisLength,events=lanes(rowsForDay(w,t,next,now));const blocks=events.map(r=>{const c=category(r.source),top=(r.start-t)/length*100,height=(r.end-r.start)/length*100,left=r.lane/r.lanes*100,width=100/r.lanes;return '<button type="button" class="pa-block pa-cat-'+c.css+' pa-kind-'+r.kind+'" style="top:'+top+'%;height:'+height+'%;left:'+left+'%;width:'+width+'%" data-v137-activity="'+r.kind+'" data-v137-id="'+esc(r.source.id)+'" aria-label="'+esc((r.source.name||'Activity')+' · '+(sample(r.source)?'example · ':'')+(r.kind==='plan'?'planned':'recorded')+' · '+calendarClock(r.start,t)+' to '+calendarClock(r.end,t))+'"><strong>'+esc(r.source.name||'Activity')+'</strong><small>'+(sample(r.source)?'Example · ':'')+calendarClock(r.start,t)+'–'+calendarClock(r.end,t)+'</small></button>'}).join('');return '<div class="pa-day-col'+(ownAxis?' pa-clock-change':'')+'" data-pa-day="'+key(t)+'"><div class="pa-day-body" style="--pa-hours:'+(length/3600000)+'">'+(ownAxis?'<div class="pa-day-axis" aria-hidden="true">'+calendarAxis(t)+'</div>':'')+'<div class="pa-day-events">'+blocks+(now>=t&&now<next?'<i class="pa-now" style="top:'+((now-t)/length*100)+'%"></i>':'')+'</div></div></div>'}).join('');
  const hasClockChange=days.some(t=>shift(t,1)-t!==86400000),axis=calendarAxis(axisDay),gridStyle='--pa-days:'+days.length+';--pa-day-min:'+(range==='week'&&!hasClockChange?44:88)+'px';
  content=(days.length>3?'<p class="pa-calendar-hint">Swipe for more days if needed</p>':'')+(hasClockChange?'<p class="pa-calendar-hint">Clock change: the affected day has its own time scale when needed. Repeated hours are marked a and b. Open an item for details.</p>':'')+'<div class="pa-grid-head-wrap"><div class="pa-grid-head-scroll" role="region" aria-label="Calendar day headings; scroll horizontally for more days" tabindex="0"><div class="pa-grid" style="'+gridStyle+'"><div class="pa-axis"><div class="pa-axis-label">Time</div></div>'+headings+'</div></div></div><div class="pa-grid-scroll" role="region" aria-label="Calendar timeline; scroll horizontally for more days" tabindex="0"><div class="pa-grid" style="'+gridStyle+'"><div class="pa-axis"><section>'+axis+'</section></div>'+columns+'</div></div><div class="pa-legend"><span><i class="pa-dot study"></i>Study</span><span><i class="pa-dot work"></i>Work</span><span><i class="pa-dot fitness"></i>Fitness</span><span><i class="pa-dot other"></i>Other</span><span>Outline: recorded</span></div>';
  const list=days.flatMap(t=>rowsForDay(w,t,shift(t,1),now).map(r=>({...r,day:t})));content+='<details class="pa-list"><summary>All timeline items ('+list.length+')</summary>'+(list.length?list.map(r=>'<button type="button" data-v137-activity="'+r.kind+'" data-v137-id="'+esc(r.source.id)+'"><span><strong>'+esc(r.source.name||'Activity')+'</strong><small>'+date(r.day)+' · '+calendarClock(r.start,r.day)+'–'+calendarClock(r.end,r.day)+' · '+(sample(r.source)?'Example · ':'')+(r.kind==='plan'?'Planned':'Recorded')+'</small></span><b>›</b></button>').join(''):empty('No activities in this period.'))+'</details>';
 }
 target.innerHTML=segments+controls+metricsHtml+timeWarning+card(content,'pa-calendar-card')+card(title('This period','<button type="button" data-v136-tab="improve">Review ›</button>')+'<p class="pa-sub">'+(timeStatus.unavailable?'Planned time unavailable':hrs(metrics.uniquePlannedMs)+' planned')+' · '+hrs(metrics.uniqueRecordedMs)+' recorded'+(!timeStatus.unavailable&&conflicts.length?' · '+conflicts.length+' conflict'+(conflicts.length===1?'':'s'):'')+'</p>','pa-period-summary');
 const headings=target.querySelector('.pa-grid-head-scroll'),timeline=target.querySelector('.pa-grid-scroll');
 if(headings&&timeline){const sync=(a,b)=>{if(Math.abs(a.scrollLeft-b.scrollLeft)>.5)b.scrollLeft=a.scrollLeft};headings.addEventListener('scroll',()=>sync(headings,timeline),{passive:true});timeline.addEventListener('scroll',()=>sync(timeline,headings),{passive:true})}
}
// Navigate to an explicitly selected local day without changing saved plans.
function selectDate(value){
 if(typeof value!=='number'||!Number.isFinite(value))return false;
 const selected=new Date(value),year=selected.getFullYear();
 if(!Number.isFinite(selected.getTime())||year<1||year>9999)return false;
 state.anchor=key(value);state.range='day';calendar();return true;
}
function taskEditor(id,options){
 const hasId=id!==undefined&&id!==null;if(hasId&&taskIdentityIssue(id))return false;
 const original=hasId?(read().todos||[]).find(t=>t&&t.id!=null&&String(t.id)===String(id)):null;if(hasId&&!original)return false;
 $('paTaskSheet')?.remove();const previousFocus=root.document.activeElement,dirty=new Set(),expected=original?JSON.stringify(original):null;
 const requested=options?.dueAt,selected=typeof requested==='number'&&Number.isFinite(requested)?new Date(requested):null,year=selected?.getFullYear(),prefill=!hasId&&selected&&Number.isFinite(selected.getTime())&&year>=1&&year<=9999?key(requested):null;
 const type=original?.timingType||(original?.startTime?'window':original?.dueTime?'deadline':original?.due||prefill?'day':'anytime');
 const priority=original?.priority||'normal';
 const statusReview=original&&!knownTaskState(original)?'<div class="pa-task-state-review"><strong>Task completion status needs review</strong><p>The saved value is not recognized. Choose an outcome only if you know it; the original value is retained for recovery.</p><div><button type="button" data-task-status="open">Mark open</button><button type="button" data-task-status="completed">Mark completed</button></div><p data-task-status-message role="status" aria-live="polite"></p></div>':'';
 const repeatUntil=typeof original?.taskSeriesUntil==='string'?new Date(original.taskSeriesUntil+'T12:00:00'):null;
 const repeatKnown=['daily','weekly','monthly'].includes(original?.taskSeriesFrequency)&&repeatUntil&&Number.isFinite(+repeatUntil)&&key(repeatUntil)===original.taskSeriesUntil;
 const repeatInfo=original?.taskSeriesId?'<p class="pa-task-repeat-info">'+(repeatKnown?'Originally repeated '+esc(original.taskSeriesFrequency)+' through '+esc(repeatUntil.toLocaleDateString(undefined,{dateStyle:'medium'}))+'.':'Repeat details need review.')+' Changes here affect only this occurrence.</p>':'';
 const repeatControls=original?repeatInfo:'<label>Repeat<select name="repeatFrequency"><option value="none">None</option><option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option></select></label><div class="pa-task-repeat-extra" data-task-repeat-extra hidden><label>Repeat through<input type="date" name="repeatUntil"></label><p data-task-repeat-guidance>Creates separate tasks through this date.</p><button type="button" data-task-series-preview>Preview task dates</button><details data-task-series-dates hidden><summary>Review task dates</summary><ol></ol></details></div>';
 const shade=root.document.createElement('div');shade.id='paTaskSheet';shade.className='pa-task-shade';
 shade.innerHTML='<section class="pa-task-sheet" role="dialog" aria-modal="true" aria-labelledby="paTaskSheetTitle"><header><div><small>PLAN · TASKS</small><h2 id="paTaskSheetTitle" tabindex="-1">'+(original?'Edit task':'Create task')+'</h2></div><button type="button" class="pa-sheet-close" data-task-close aria-label="Close task editor">×</button></header>'+statusReview+'<form id="paTaskSheetForm" novalidate><label>Task name<input name="name" maxlength="120" placeholder="e.g. Review lecture notes" required></label><div class="pa-sheet-pair"><label>Timing<select name="timingType"><option value="anytime">Anytime</option><option value="day">On a date</option><option value="deadline">Deadline</option><option value="window">Scheduled time</option></select></label><label>Priority<select name="priority"><option value="low">Low</option><option value="normal">Medium</option><option value="high">High</option></select></label></div><label data-task-date>Date<input type="date" name="due"></label><label data-task-deadline>Deadline time<input type="time" step="0.001" name="dueTime"></label><div class="pa-sheet-pair" data-task-window><label>Start time<input type="time" step="0.001" name="startTime"></label><label>Finish time<input type="time" step="0.001" name="endTime"></label></div><div class="pa-sheet-pair"><label><span>Life area <small>optional</small></span><input name="category" maxlength="40" placeholder="e.g. Study"></label><label><span>Estimate <small>minutes · optional</small></span><input name="estimatedMinutes" type="number" min="1" max="1440" step="1" placeholder="—"></label></div><label><span>Notes <small>optional</small></span><textarea name="notes" maxlength="1000" rows="2" placeholder="Add a note"></textarea></label>'+repeatControls+'<label class="pa-sheet-check"><input name="reminder" type="checkbox"> Remind me</label><small class="pa-task-reminder-hint" data-task-reminder-hint>Choose a deadline or scheduled time for reminders.</small><p class="pa-sheet-status" role="status" aria-live="polite"></p><div class="pa-sheet-actions"><button class="pa-sheet-save" type="submit">'+(original?'Save changes':'Create task')+'</button>'+(original?'<button class="pa-sheet-delete" type="button" data-task-delete>Delete task</button>':'')+'</div></form></section>';
 root.document.body.append(shade);root.document.body.classList.add('pa-task-sheet-open');const form=shade.querySelector('form'),fields=form.elements,status=shade.querySelector('.pa-sheet-status');
 fields.name.value=original?.name||'';fields.timingType.value=['anytime','day','deadline','window'].includes(type)?type:'anytime';
 if(!['low','normal','high'].includes(priority)){const option=root.document.createElement('option');option.value=priority;option.textContent=priority+' (saved)';fields.priority.append(option)}fields.priority.value=priority;
 for(const k of ['due','dueTime','startTime','endTime','category','notes'])fields[k].value=original?.[k]??'';
 if(prefill)fields.due.value=prefill;
 fields.reminder.checked=original?original.reminder!==false:true;
 if(Number.isInteger(original?.estimatedMinutes)&&original.estimatedMinutes>=1&&original.estimatedMinutes<=1440)fields.estimatedMinutes.value=original.estimatedMinutes;
 const visibility=()=>{const t=fields.timingType.value,timed=t==='deadline'||t==='window';shade.querySelector('[data-task-date]').hidden=t==='anytime';shade.querySelector('[data-task-deadline]').hidden=t!=='deadline';shade.querySelector('[data-task-window]').hidden=t!=='window';fields.reminder.disabled=!timed;shade.querySelector('[data-task-reminder-hint]').hidden=timed};visibility();
 const close=()=>{shade.remove();root.document.body.classList.remove('pa-task-sheet-open');if(previousFocus?.isConnected)previousFocus.focus({preventScroll:true})};
 shade.querySelector('[data-task-close]').onclick=close;shade.addEventListener('click',e=>{if(e.target===shade)close()});
 shade.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();close();return}if(e.key!=='Tab')return;const nodes=[...shade.querySelectorAll('button,input,select,textarea')].filter(x=>!x.disabled&&x.getClientRects().length);if(!nodes.length)return;const first=nodes[0],last=nodes[nodes.length-1],active=root.document.activeElement;if(!nodes.includes(active)){e.preventDefault();(e.shiftKey?last:first).focus()}else if(e.shiftKey&&active===first){e.preventDefault();last.focus()}else if(!e.shiftKey&&active===last){e.preventDefault();first.focus()}});
 let proposedTaskSeries=null,seriesBusy=false;
 const repeatExtra=shade.querySelector('[data-task-repeat-extra]'),repeatPreview=shade.querySelector('[data-task-series-dates]'),previewButton=shade.querySelector('[data-task-series-preview]'),submitButton=form.querySelector('[type=submit]');
 const invalidateTaskSeries=()=>{proposedTaskSeries=null;if(repeatPreview)repeatPreview.hidden=true};
 const updateRepeat=()=>{if(!repeatExtra)return;const repeating=fields.repeatFrequency.value!=='none';repeatExtra.hidden=!repeating;repeatExtra.querySelector('[data-task-repeat-guidance]').textContent=fields.repeatFrequency.value==='monthly'?'Creates separate tasks through this date. Months without the selected day are skipped.':'Creates separate tasks through this date.';submitButton.textContent=repeating?'Create repeated tasks':'Create task'};
 const mark=e=>{if(e.target.name)dirty.add(e.target.name);if(e.target.name==='timingType')visibility();invalidateTaskSeries();updateRepeat()};form.addEventListener('input',mark);form.addEventListener('change',mark);updateRepeat();
 const finish=result=>{status.textContent=result?.message||'Task was not saved.';if(result?.ok){const notice=$('paTaskNotice');if(notice)notice.textContent=result.message;close()}else if(result?.committed){form.querySelectorAll('button,input,select,textarea').forEach(x=>x.disabled=true)}};
 const statusButtons=[...shade.querySelectorAll('[data-task-status]')];
 for(const button of statusButtons)button.onclick=async()=>{
  const message=shade.querySelector('[data-task-status-message]');
  if(dirty.size){message.textContent='Save or discard the other edits before reviewing completion.';return}
  if(typeof root.lifeosResolveTaskCompletion!=='function'){message.textContent='Task status review is unavailable. No changes were saved.';return}
  statusButtons.forEach(item=>item.disabled=true);let result;
  try{result=await root.lifeosResolveTaskCompletion(id,expected,button.dataset.taskStatus==='completed',()=>shade.isConnected&&dirty.size===0)}catch(_){try{result=root.lifeosTaskStatusNeedsReview?.()}catch(_){}result=result||{ok:false,committed:true,message:'The task save could not be verified. Preserve a recovery backup before retrying.'}}
  if(!shade.isConnected)return;
  if(result?.ok){const notice=$('paTaskNotice');if(notice)notice.textContent=result.message;close();return}
  message.textContent=result?.message||'Task status could not be saved. No changes were confirmed.';
  if(result?.committed){
   form.querySelectorAll('button,input,select,textarea').forEach(item=>item.disabled=true);
   const recovery=root.document.createElement('button');recovery.type='button';recovery.textContent='Export recovery bundle';recovery.className='pa-task-state-recovery';
   recovery.onclick=async()=>{recovery.disabled=true;try{message.textContent=typeof root.lifeosRequestRecoveryExport==='function'?await root.lifeosRequestRecoveryExport():'Recovery export is unavailable. Keep the existing app data.'}catch(_){message.textContent='Recovery export could not be confirmed. Keep the existing app data.'}finally{if(recovery.isConnected)recovery.disabled=false}};
   message.after(recovery);return;
  }
  statusButtons.forEach(item=>item.disabled=false);
 };
 const taskPatch=()=>{const patch={},isNew=!original;
  for(const k of ['name','priority','category','notes'])if(isNew||dirty.has(k))patch[k]=fields[k].value.trim()||(k==='category'?null:'');
  if(isNew||dirty.has('reminder'))patch.reminder=isNew&&fields.reminder.disabled?false:fields.reminder.checked;
  if(dirty.has('estimatedMinutes'))patch.estimatedMinutes=fields.estimatedMinutes.value===''?null:Number(fields.estimatedMinutes.value);
  if(isNew||['timingType','due','dueTime','startTime','endTime'].some(k=>dirty.has(k))){const t=fields.timingType.value;patch.timingType=t;patch.due=t==='anytime'?null:fields.due.value||null;patch.dueTime=t==='deadline'?fields.dueTime.value||null:null;patch.startTime=t==='window'?fields.startTime.value||null:null;patch.endTime=t==='window'?fields.endTime.value||null:null}
  return patch;
 };
 const taskSeriesDraft=()=>({patch:taskPatch(),frequency:fields.repeatFrequency.value,until:fields.repeatUntil.value});
 if(previewButton)previewButton.onclick=()=>{
  if(seriesBusy)return;const request=taskSeriesDraft();let result;try{result=root.lifeosPlanTaskSeriesPreview?.(request)}catch(_){}
  if(!result?.ok||!Array.isArray(result.dates)||result.dates.length<1||result.dates.length>366||!result.dates.every(date=>typeof date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(date))||typeof result.signature!=='string'){invalidateTaskSeries();status.textContent=result?.message||'Repeated task preview is unavailable. No tasks changed.';return}
  const list=repeatPreview.querySelector('ol');list.replaceChildren();for(const date of result.dates){const li=root.document.createElement('li');li.textContent=new Date(date+'T12:00:00').toLocaleDateString(undefined,{weekday:'short',day:'numeric',month:'short',year:'numeric'});list.append(li)}
  repeatPreview.querySelector('summary').textContent='Review '+result.dates.length+' task date'+(result.dates.length===1?'':'s');repeatPreview.hidden=false;repeatPreview.open=result.dates.length<=6;proposedTaskSeries={draft:JSON.stringify(request),signature:result.signature};status.textContent='Review the dates before creating these tasks.';
 };
 form.addEventListener('submit',async e=>{e.preventDefault();if(seriesBusy)return;const patch=taskPatch();
  if(!original&&fields.repeatFrequency.value!=='none'){
   const request=taskSeriesDraft(),reviewed=proposedTaskSeries;
   if(!reviewed||JSON.stringify(request)!==reviewed.draft||typeof root.lifeosPlanTaskCreateSeries!=='function'){invalidateTaskSeries();status.textContent='Preview the task dates before creating them.';return}
   const isCurrent=()=>shade.isConnected&&proposedTaskSeries===reviewed&&JSON.stringify(taskSeriesDraft())===reviewed.draft;
   seriesBusy=true;submitButton.disabled=true;previewButton.disabled=true;status.textContent='Review the confirmation before saving.';let result;
   try{result=await root.lifeosPlanTaskCreateSeries({...request,signature:reviewed.signature},isCurrent)}catch(_){try{result=root.lifeosTaskStatusNeedsReview?.()}catch(_){}result=result||{ok:false,committed:true,message:'The task save could not be verified. Preserve a recovery backup before retrying.'}}
   seriesBusy=false;if(!shade.isConnected)return;
   if(result?.ok){finish(result);return}status.textContent=result?.message||'Repeated tasks were not saved.';
   if(result?.committed){form.querySelectorAll('button,input,select,textarea').forEach(item=>item.disabled=true);const recovery=root.document.createElement('button');recovery.type='button';recovery.className='pa-task-state-recovery';recovery.textContent='Export recovery bundle';recovery.onclick=async()=>{recovery.disabled=true;try{status.textContent=typeof root.lifeosRequestRecoveryExport==='function'?await root.lifeosRequestRecoveryExport():'Recovery export is unavailable. Keep the existing app data.'}catch(_){status.textContent='Recovery export could not be confirmed. Keep the existing app data.'}finally{if(recovery.isConnected)recovery.disabled=false}};status.after(recovery);return}
   if(!result?.cancelled)invalidateTaskSeries();submitButton.disabled=false;previewButton.disabled=false;return;
  }
  finish(root.lifeosPlanTaskSave?.({id,expected,patch})||{message:'Task editor is unavailable. Try again.'});
 });
 // The reminder is intentionally disabled for untimed tasks; only a locked editor must keep Delete disabled.
 const remove=shade.querySelector('[data-task-delete]');if(remove)remove.onclick=async()=>{remove.disabled=true;try{finish(await root.lifeosPlanTaskDelete(id,expected))}finally{if(remove.isConnected&&!fields.name.disabled)remove.disabled=false}};
 shade.querySelector('#paTaskSheetTitle').focus({preventScroll:true});return true;
}
function taskGroupIcon(id){
 const shape=id==='overdue'||id==='review'?'<path d="M12 3 2.8 20h18.4L12 3Z"/><path d="M12 9v4.5M12 17h.01"/>':id==='completed'?'<circle cx="12" cy="12" r="9"/><path d="m8 12 2.7 2.7L16 9.4"/>':id==='anytime'?'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>':'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/>';
 return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+shape+'</svg>';
}
function tasks(){
 const target=$('paTasks');if(!target)return;const w=read(),now=Date.now(),groups=taskGroups(w.todos||[],now),start=state.taskAnchor,end=shift(start,7),inWeek=(w.todos||[]).filter(t=>{const d=String(t.due||'').slice(0,10),completed=t.completedAt?+t.completedAt:null;return !sample(t)&&((d>=key(start)&&d<key(end))||(completed!==null&&completed>=start&&completed<end))}),done=inWeek.filter(t=>t.done===true).length,taskIssue=inWeek.map(taskStatusIssue).find(Boolean),pct=!taskIssue&&inWeek.length?Math.round(done/inWeek.length*100):null;
 const progress=card('<div class="pa-task-progress"><div class="pa-ring" style="--pa-pct:'+(pct||0)+'"><span>'+(pct===null?'—':pct+'%')+'</span></div><div><strong>'+(taskIssue?'Needs review':pct===null?'No tasks':done+' of '+inWeek.length+' done')+'</strong><small aria-label="Current status of tasks due or completed in the selected week" title="Current status of tasks due or completed in the selected week">Current status</small></div><div class="pa-week-control"><button type="button" data-pa-task-move="-1" aria-label="Previous week">‹</button><span>Week '+fmtWeek(start)+'<small>'+labelPeriod(start,end)+'</small></span><button type="button" data-pa-task-move="1" aria-label="Next week">›</button></div></div>');
 const openStates=new Map([...target.querySelectorAll('[data-pa-task-group]')].map(x=>[x.dataset.paTaskGroup,x.open]));
 const specs=[['review','Needs review'],['overdue','Overdue'],['today','Today'],['upcoming','Upcoming'],['anytime','Anytime'],['completed','Completed']];
 const actualToday=groups.today.filter(t=>!sample(t)),todayIssue=actualToday.map(taskStatusIssue).find(Boolean)||groups.review.some(t=>!sample(t)&&String(t.due||'').slice(0,10)===key(now)),todayDone=actualToday.filter(t=>t.done===true).length;
 const todayProgress=todayIssue?'Needs review':actualToday.length?todayDone+' of '+actualToday.length+' done · '+Math.round(todayDone/actualToday.length*100)+'%':'';
 const priorityLabel=value=>value==='low'?'Low':value==='normal'?'Medium':value==='high'?'High':value;
 const sections=specs.map(([id,name])=>{
  const rows=groups[id];if(['anytime','review'].includes(id)&&!rows.length)return '';
  // Completed-today tasks remain in the completed count but have one set of
  // controls, in Today. Explain that location rather than duplicating them.
  const visible=id==='completed'?rows.filter(t=>String(t.due||'').slice(0,10)!==key(now)):rows,shownToday=rows.length-visible.length;
  const body=visible.length?visible.map(t=>{
   const identity=taskIdentityIssue(t.id),issue=taskStatusIssue(t),disabled=issue?'disabled title="'+esc(issue)+'" ':'',editDisabled=identity?'disabled title="'+esc(identity)+'" ':'',completed=t.done===true,priority=t.priority||'normal';
   return '<div class="pa-task-row"><label><input type="checkbox" data-pa-task-toggle="'+esc(t.id)+'" data-pa-task-revision="'+esc(JSON.stringify(t))+'" '+(completed?'checked ':'')+disabled+'aria-label="'+(issue?'Review task: ':completed?'Mark open: ':'Complete: ')+esc(t.name)+'"></label><button type="button" class="pa-task-main'+(completed?' is-done':'')+'" data-pa-task-edit="'+esc(t.id)+'" '+editDisabled+'><strong>'+esc(t.name||'Task')+'</strong><small>'+(sample(t)?'Example · ':'')+esc(taskDate(t))+(t.dueTime?' · '+esc(t.dueTime):t.startTime?' · '+esc(t.startTime)+(t.endTime?'–'+esc(t.endTime):''):'')+(Number.isInteger(t.estimatedMinutes)&&t.estimatedMinutes>0?' · '+t.estimatedMinutes+' min':'')+' · <em class="pa-priority '+esc(priority)+'">'+esc(priorityLabel(priority))+'</em>'+(issue?' · Needs review':'')+'</small></button><button type="button" class="pa-chevron" data-pa-task-edit="'+esc(t.id)+'" '+editDisabled+'aria-label="Edit '+esc(t.name)+'">›</button></div>';
  }).join(''):shownToday?'':empty('No '+name.toLowerCase()+' tasks.');
  const location=shownToday?'<p class="pa-completed-location">'+shownToday+' completed '+(shownToday===1?'task is':'tasks are')+' shown in Today.</p>':'';
  const summary=id==='today'&&(todayProgress||rows.some(sample))?'<span class="pa-group-progress">'+esc(todayProgress)+(rows.some(sample)?(todayProgress?' · ':'')+'Examples excluded':'')+'</span>':'';
  return '<details class="pa-task-group pa-'+id+'" data-pa-task-group="'+id+'" '+((openStates.has(id)?openStates.get(id):id!=='completed')?'open':'')+'><summary><span class="pa-group-icon">'+taskGroupIcon(id)+'</span><strong>'+name+' ('+rows.length+')</strong>'+summary+'<b>⌄</b></summary>'+body+location+'</details>';
 }).join('');
 const identityNotice=(w.todos||[]).map(taskStatusIssue).find(Boolean);
 target.innerHTML='<div class="pa-section-heading"><div><h3>Tasks</h3><p>Manage, prioritise and complete your to-dos.</p></div></div>'+progress+'<p class="pa-task-feedback" role="status">'+esc(state.taskFeedback||identityNotice||'')+'</p>'+sections;
}
function compare(){
 const target=$('paCompare');if(!target)return;const at=Date.now(),workspace=read(),m=compareModel(workspace,state.compareAnchor,state.compareDays,at),colors={reality:'Reality',planned:'Planned',predicted:'Predicted',ideal:'Ideal'},scale=chartScale(m.series),max=scale.maxMs;
 const bars=m.series.map(d=>'<div class="pa-chart-day"><div class="pa-bar-group">'+Object.keys(colors).map(k=>'<i class="pa-'+k+'" style="height:'+((d[k]||0)/max*100)+'%" title="'+colors[k]+': '+(d[k]===null?'unavailable':hrs(d[k]))+'"></i>').join('')+'</div><small>'+new Date(d.start).toLocaleDateString(undefined,{weekday:state.compareDays===7?'short':'narrow',day:'numeric'})+'</small></div>').join('');
 const legend='<div class="pa-chart-legend">'+Object.keys(colors).map(k=>'<span><i class="pa-'+k+'"></i>'+colors[k]+'</span>').join('')+'</div>';
 const values='<details class="pa-data"><summary>Daily values</summary><div class="pa-data-scroll"><table><thead><tr><th>Day</th>'+Object.values(colors).map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+m.series.map(d=>'<tr><th>'+esc(date(d.start))+'</th>'+Object.keys(colors).map(k=>'<td>'+(d[k]===null?'—':hrs(d[k]))+'</td>').join('')+'</tr>').join('')+'</tbody></table></div></details>';
 const totals=Object.keys(colors).map(k=>{const days=m.series.filter(d=>d[k]!==null).length,average=days&&m.totals[k]!==null?'<span class="pa-average">'+hrs(m.totals[k]/days)+' / '+(k==='reality'?'elapsed day':'day')+'</span>':'';return '<div class="pa-total pa-border-'+k+'"><small>'+colors[k]+'</small><strong>'+(m.totals[k]===null?'—':hrs(m.totals[k]))+'</strong>'+average+'<span>'+(k==='predicted'&&!m.forecast.available?esc(m.forecast.reason):k==='predicted'&&m.predictionIncomplete?'Some days need evidence':k==='ideal'&&m.totals[k]===null?(m.idealUnavailable?esc(m.idealReason):'No ideal routines'):k==='reality'?'Unique tracked time':k==='planned'?(m.planTimeUnavailable?(m.planTimeUnplaced?'Plan times need review':'Plan checks unavailable'):'Saved commitments'):k==='ideal'?'Current ideal routines':'Evidence-based pattern')+'</span></div>'}).join('');
 const completed=m.end<=at,ratios=Object.fromEntries(['reality','planned','predicted'].map(k=>[k,completed&&m.totals.ideal>0&&m.totals[k]!==null?Math.round(m.totals[k]/m.totals.ideal*100):null])),ratio=ratios.reality;
 const axis='<div class="pa-chart-axis">'+scale.ticks.map(n=>'<span>'+esc(n.toLocaleString(undefined,{maximumFractionDigits:2}))+'h</span>').join('')+'</div>';
 const planWarning=m.planTimeUnavailable?'<div class="pa-time-warning" role="status"><span>'+(m.planTimeUnplaced?'Some saved plan times need review.':'Plan time checks are unavailable.')+' Planned values are unavailable.</span>'+(m.planTimeUnplaced?'<button type="button" data-pa-review-plan-times>Review in Agenda</button>':'')+'</div>':'';
 const hasPlot=m.series.some(d=>Object.keys(colors).some(k=>typeof d[k]==='number'&&d[k]>0)),plot=hasPlot?'<div class="pa-chart-frame" aria-hidden="true">'+axis+'<div class="pa-chart-scroll"><div class="pa-chart" style="--pa-chart-days:'+m.series.length+'">'+bars+'</div></div></div>'+legend:'<p class="pa-empty pa-chart-empty">No comparable time is available to plot for this period.</p>';
 const comparison=card(title('Schedule comparison','<span class="pa-muted">daily hours</span>')+(m.idealUnavailable?'<p class="pa-footnote" role="status">'+esc(m.idealIssue)+'</p>':'')+planWarning+plot+'<div class="pa-totals">'+totals+'</div>'+(m.totals.reality>0&&m.series.some(d=>d.start<=at&&at<d.end)?'<p class="pa-footnote">Recorded daily average includes today so far.</p>':'')+values);
 const data=normalized({...workspace,schedule:Array.isArray(workspace.schedule)?workspace.schedule:[]}),start=m.from,end=m.end,items=new Map();
 const add=(item,type,a,b)=>{const amount=Math.max(0,Math.min(b,end,type==='reality'?Date.now():end)-Math.max(a,start));if(!amount)return;const c=category(item),row=items.get(c.name)||{reality:0,planned:0,ideal:0};row[type]+=amount;items.set(c.name,row)};
 for(const s of data.sessions)for(const x of analytics().sessionIntervals(s,Date.now()))add(s,'reality',x.start,x.end);
 if(!m.planTimeUnavailable)for(const p of data.schedule)add(p,'planned',+p.startAt,+p.endAt);if(!m.idealUnavailable)for(const r of m.idealRows)add(r,'ideal',+r.startAt,+r.endAt);
 const top=[...items].sort((a,b)=>Object.values(b[1]).reduce((x,y)=>x+y,0)-Object.values(a[1]).reduce((x,y)=>x+y,0)).slice(0,5),big=Math.max(1,...top.flatMap(x=>Object.values(x[1])));
 const cats=top.map(([name,v])=>'<div class="pa-category"><span>'+esc(name)+'</span><div class="pa-category-bars">'+['reality','planned','ideal'].map(k=>'<i><b class="pa-'+k+'" style="width:'+(v[k]/big*100)+'%"></b></i>').join('')+'</div><strong>'+(m.totals.reality===null?'—':hrs(v.reality))+' / '+(m.totals.planned===null?'—':hrs(v.planned))+' / '+(m.totals.ideal===null?'—':hrs(v.ideal))+'</strong></div>').join('');
 const categoryCard=card(title('By category','<span class="pa-muted">R / P / I</span>')+(cats?cats+'<p class="pa-footnote">Summed durations can include overlaps.</p>':empty('No activity in this period.')));
 const ratioRows=Object.keys(ratios).map(k=>'<div><span><i class="pa-'+k+'"></i>'+colors[k]+' vs ideal</span><strong>'+(ratios[k]===null?'—':ratios[k].toLocaleString()+'%')+'</strong></div>').join('');
 const overall=card(title('Overall progress')+'<div class="pa-ring pa-big-ring" style="--pa-pct:'+Math.min(100,ratio||0)+'"><span>'+(ratio===null?'—':ratio.toLocaleString()+'%')+'</span></div><div class="pa-ratio-list">'+ratioRows+'</div><p class="pa-sub">'+(ratio===null?'Available after the selected period ends and ideal routines exist.':'Unique time divided by current ideal time; not a completion rate.')+'</p>');
 const prior=completed?sum(data,shift(m.from,-state.compareDays),m.from,at).uniqueRecordedMs:null,change=prior>=60000?Math.round((m.totals.reality-prior)/prior*100):null;
 const idealDiff=completed&&m.totals.ideal>0&&m.totals.reality!==null?m.totals.reality-m.totals.ideal:null;
 const peak=m.series.filter(d=>d.reality>0).sort((a,b)=>b.reality-a.reality)[0];
 const insightDuration=ms=>ms>0&&ms<60000?'<1m':ms<3600000?dur(ms):hrs(ms);
 const insightRows=[{value:change===null?'—':(change>0?'+':'')+change.toLocaleString()+'%',label:'Recorded vs prior period',detail:change===null?(completed?'At least 1m of prior recorded time needed':'Available after this period ends'):'Unique recorded time'},
  {value:idealDiff===null?'—':(idealDiff>0?'+':idealDiff<0?'−':'')+insightDuration(Math.abs(idealDiff)),label:'Recorded vs ideal',detail:idealDiff===null?'Past periods with an ideal schedule':'Difference in unique time'},
  {value:peak?new Date(peak.start).toLocaleDateString(undefined,{weekday:'short',day:'numeric',month:'short'}):'—',label:'Highest recorded day',detail:peak?insightDuration(peak.reality)+' recorded':'No recorded time in this period'}];
 const insights='<div class="pa-insight-grid">'+insightRows.map(x=>'<div><strong>'+esc(x.value)+'</strong><span>'+esc(x.label)+'</span><small>'+esc(x.detail)+'</small></div>').join('')+'</div>';
 target.innerHTML='<div class="pa-section-heading"><div><h3>Compare</h3><p>Reality, planned, predicted and ideal schedules.</p></div></div>'+card('<div class="pa-period"><button type="button" data-pa-compare-move="-1" aria-label="Previous period">‹</button><strong>'+labelPeriod(m.from,m.end)+'</strong><button type="button" data-pa-compare-move="1" aria-label="Next period">›</button></div><div class="pa-segments">'+[7,14,30].map(n=>'<button type="button" data-pa-days="'+n+'" aria-pressed="'+(state.compareDays===n)+'">'+n+' days</button>').join('')+'</div>')+comparison+'<div class="pa-pair pa-compare-pair">'+categoryCard+overall+'</div>'+(m.totals.ideal!==null?'<p class="pa-footnote">Ideal values use your current routines; historical target changes are not available.</p>':'')+card(title('Key insights')+insights+'<p class="pa-footnote">'+(m.forecast.available?(m.predictionIncomplete?'Some days lack a supported pattern, so the period prediction is unavailable. ':'')+'Predictions are observed patterns, not bookings or proof of future activity.':esc(m.forecast.reason)+'. Predictions need at least 14 tracked days and three matching weekday observations.')+'</p><button class="pa-link" type="button" data-v136-tab="improve">Review opportunities ›</button>');
}
function improveIcon(kind){
 const shapes={target:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><path d="m12 12 7-7m-3 0h3v3"/>',pulse:'<path d="M3 12h4l2.4-6 4.2 12 2.4-6H21"/>',conflict:'<rect x="3" y="4" width="12" height="12" rx="2"/><rect x="9" y="8" width="12" height="12" rx="2"/>',spark:'<path d="m12 2 1.8 5.8L20 10l-6.2 2.2L12 18l-1.8-5.8L4 10l6.2-2.2L12 2ZM19 16v5m-2.5-2.5h5"/>',warning:'<path d="M12 3 2.8 20h18.4L12 3Z"/><path d="M12 9v4.5M12 17h.01"/>',clock:'<circle cx="12" cy="12" r="8"/><path d="M12 7v5l3 2"/>',recovery:'<path d="M20 7v5h-5M4 17v-5h5"/><path d="M5.4 9a7.5 7.5 0 0 1 12.5-2L20 12M4 12l2.1 5a7.5 7.5 0 0 0 12.5-2"/>',bars:'<path d="M5 20v-7m7 7V7m7 13V3"/>',check:'<circle cx="12" cy="12" r="8"/><path d="m8 12 2.7 2.7L16 9.4"/>',square:'<rect x="5" y="5" width="14" height="14" rx="3"/>'};
 return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(shapes[kind]||shapes.spark)+'</svg>';
}
function improveTitle(label,kind){return '<div class="pa-heading"><span class="pa-improve-heading-icon">'+improveIcon(kind)+'</span><h3>'+esc(label)+'</h3></div>'}
function improveKpi(value,label,windowLabel,kind){return '<div aria-label="'+esc((value==='—'?'Unavailable':value)+' '+label+' · '+windowLabel)+'"><span class="pa-improve-kpi-icon">'+improveIcon(kind)+'</span><span class="pa-improve-kpi-copy"><b>'+esc(value)+'</b><small>'+esc(label)+'</small></span></div>'}
// A recommendation is read-only. Reuse the recovery engine's current conflict
// checks and the same minimum and minute precision as the review form.
function recoverySuggestion(workspace,items,at=Date.now()){
 const engine=root.LifeOSDebtRecoveryV75;if(!Array.isArray(items)||!Number.isFinite(at)||typeof engine?.suggest!=='function'||typeof engine?.review!=='function')return null;
 try{for(const item of items.slice(0,8)){
  if(!item||typeof item.id!=='string'||!item.id.trim()||item.reviewWarning||!['explicitly-skipped','tracked-shortfall'].includes(item.reason)||!Number.isFinite(item.outstandingMs)||item.outstandingMs<15*60000)continue;
  const slot=engine.suggest(workspace,item,at,'recover');if(!slot||!Number.isSafeInteger(slot.startAt)||!Number.isSafeInteger(slot.endAt))continue;
  const durationMs=Math.floor((slot.endAt-slot.startAt)/60000)*60000,endAt=slot.startAt+durationMs;if(durationMs<15*60000)continue;
  const checked=engine.review(workspace,{id:item.id,action:'recover',startAt:slot.startAt,endAt},at);if(!checked?.ok||checked.id!==item.id||checked.recoveredPortionMs!==durationMs)continue;
  return {id:checked.id,name:checked.name,reason:item.reason,startAt:slot.startAt,endAt,durationMs};
 }}catch(_){return null}return null;
}
// Share the same read-only evidence used by Plan Improve with other views.
// Unplaced plans or unavailable validators withhold a definite suggestion.
function recoveryOverview(workspace,at=Date.now()){
 const timeStatus=planTimeStatus(workspace);let ws={sessions:[],schedule:[]},report=null;
 try{ws=normalized({...workspace,schedule:Array.isArray(workspace?.schedule)?workspace.schedule:[]});report=root.LifeOSDebtRecoveryV75?.outstanding?.({...workspace,sessions:ws.sessions,schedule:workspace?.schedule||[]},at)||null}catch(_){}
 const recoveryAvailable=!!report&&!report.error&&!timeStatus.unavailable&&Array.isArray(report.open)&&Array.isArray(report.unverified),unknown=recoveryAvailable?report.unverified:[],open=recoveryAvailable?report.open:[],proposal=recoveryAvailable?recoverySuggestion(workspace,open,at):null;
 return {timeStatus,ws,report,recoveryAvailable,unknown,open,proposal};
}
function improve(){
 const target=$('paImprove');if(!target)return;const w=read(),now=Date.now(),{timeStatus,ws,report,recoveryAvailable,unknown,open,proposal}=recoveryOverview(w,now),hasDurations=typeof analytics()?.sessionIntervals==='function',flag=hasDurations?durationFlags(w,now):[];
 const future=ws.schedule.filter(p=>+p.endAt>now).sort((a,b)=>+a.startAt-+b.startAt),conflicts=[];for(let i=0;i<future.length;i++)for(let j=i+1;j<future.length;j++)if(overlap(+future[i].startAt,+future[i].endAt,+future[j].startAt,+future[j].endAt))conflicts.push([future[i],future[j]]);
 const ideas=[];if(!timeStatus.unavailable&&conflicts.length)ideas.push({icon:'conflict',title:'Review schedule conflicts',detail:conflicts.length+' overlapping plan '+(conflicts.length===1?'pair':'pairs'),action:'calendar'});if(flag.length)ideas.push({icon:'pulse',title:'Check unusual durations',detail:flag.length+' recorded '+(flag.length===1?'activity':'activities')+' may need review',review:'durations'});if(open.length){const when=proposal?new Date(proposal.startAt).toLocaleString(undefined,{weekday:'short',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}):'',name=proposal?Array.from(proposal.name):[],shortName=name.length>38?name.slice(0,37).join('')+'…':name.join('');ideas.push(proposal?{icon:'recovery',title:'Review recovery options',detail:'Possible '+dur(proposal.durationMs)+' for '+shortName+' · '+when+' · '+(proposal.reason==='explicitly-skipped'?'marked skipped':'recorded time below plan'),recovery:proposal.id,name:proposal.name}:{icon:'recovery',title:'Review recovery options',detail:open.length+' confirmed '+(open.length===1?'shortfall':'shortfalls')+' to consider',review:'shortfalls'})};
 const recommendations=ideas.length?ideas.map(x=>'<div class="pa-recommendation"><span class="pa-recommend-icon">'+improveIcon(x.icon)+'</span><div><strong>'+esc(x.title)+'</strong><small>'+esc(x.detail)+'</small></div><button type="button" '+(x.recovery?'data-v136-recovery="'+esc(x.recovery)+'" data-pa-recovery-suggestion aria-label="Review recovery suggestion for '+esc(x.name)+'"':x.review?'data-pa-review="'+x.review+'"':'data-v136-tab="'+x.action+'"')+'>Review</button></div>').join(''):empty('No evidence-backed recommendations yet.');
 const unverified=unknown.slice(0,4).map(x=>'<button class="pa-compact-row" type="button" data-v137-activity="plan" data-v137-id="'+esc(x.id)+'"><div class="pa-improve-row-icon">'+improveIcon('square')+'</div><span><strong>'+esc(x.name||x.planName||'Unverified plan')+'</strong><small>'+esc(x.reason==='partially-complete'?'Partially complete · amount unknown':x.reason==='link-needs-review'?'Plan / activity link needs review':x.reason==='duration-needs-review'?'Recorded duration needs review':'Attendance not confirmed')+'</small></span><b>›</b></button>').join('');
 const unusual=flag.slice(0,4).map(x=>'<button class="pa-compact-row" type="button" data-v137-activity="record" data-v137-id="'+esc(x.session.id)+'"><div class="pa-improve-row-icon">'+improveIcon('clock')+'</div><span><strong>'+esc(x.session.name||'Activity')+'</strong><small>'+esc(durationFlagDetail(x))+'</small></span><b>›</b></button>').join('');
 const recovery=!recoveryAvailable?'<p class="pa-sub">Recovery review is unavailable. '+esc(report?.error||(timeStatus.unavailable?'Plan times need review.':'Your records have not changed.'))+'</p>':open.length?'<label class="pa-recovery-select">Choose a commitment<select data-pa-recovery-select><option value="">Select…</option>'+open.map(x=>'<option value="'+esc(x.id)+'">'+esc(x.name||'Commitment')+' · '+esc(dur(x.outstandingMs))+'</option>').join('')+'</select></label><div class="pa-recovery-actions">'+[['recover','Schedule recovery'],['carry','Carry forward'],['adjust','Adjust'],['forgive','Forgive']].map(([mode,label])=>'<button type="button" data-v136-recovery="" data-pa-recovery-mode="'+mode+'" disabled>'+label+'</button>').join('')+'</div><p class="pa-footnote">Preview and approval are required.</p>':'<p class="pa-sub">No confirmed shortfalls. Unverified plans remain unknown.</p>';
 const planWarning=timeStatus.unavailable?'<div class="pa-time-warning" role="status"><span>'+(timeStatus.unplaced?'Some saved plan times need review.':'Plan time checks are unavailable.')+' Conflict and commitment totals are unavailable.</span>'+(timeStatus.unplaced?'<button type="button" data-pa-review-plan-times>Review in Agenda</button>':'')+'</div>':'';
 target.innerHTML=planWarning+'<div class="pa-kpis pa-three">'+improveKpi(recoveryAvailable?unknown.length:'—','Unverified commitments','last 28 days','target')+improveKpi(hasDurations?flag.length:'—','Duration checks','last 14 days','pulse')+improveKpi(timeStatus.unavailable?'—':conflicts.length,'Plan conflicts','current and future plans','conflict')+'</div><p class="pa-improve-period">28-day plans · 14-day durations · Current/future conflicts</p>'+
 card(improveTitle('Scheduling recommendations','spark')+recommendations,'pa-improve-lead')+'<div class="pa-pair">'+card(improveTitle('Unverified ('+(recoveryAvailable?unknown.length:'—')+')','warning')+(unverified||empty(recoveryAvailable?'No unverified commitments.':'Commitment review is unavailable.'))+(unknown.length>4?'<button class="pa-link" type="button" data-pa-review="unknown">Review all ›</button>':''))+' '+card(improveTitle('Duration checks ('+(hasDurations?flag.length:'—')+')','pulse')+(unusual||empty(hasDurations?'No duration checks identified. Repeated activities need at least three earlier sessions.':'Duration review is unavailable.'))+(flag.length>4?'<button class="pa-link" type="button" data-pa-review="durations">Review all ›</button>':''))+'</div>'+
 '<div class="pa-pair">'+card(improveTitle('Recovery options','recovery')+recovery+'<button class="pa-link" type="button" data-pa-review="shortfalls">Review commitments ›</button>')+card(improveTitle('Proposed improvements','bars')+(ideas.length?'<p class="pa-sub">Review the evidence before choosing a change.</p>':empty('No proposed changes.'))+'<button class="pa-outline" type="button" data-v136-tab="more">Planning tools ›</button>')+'</div>'+
 card('<div class="pa-approval"><span class="pa-improve-heading-icon">'+improveIcon('check')+'</span><div><strong>Changes need your approval</strong><small>Nothing is added or changed automatically.</small></div></div>','pa-improve-lead');
}
function render(tab){if(!host)init();if(!host)return;if(tab==='calendar')calendar();if(tab==='tasks')tasks();if(tab==='compare')compare();if(tab==='improve')improve()}
function init(){
 if(host)return true;host=$('v136Workspace');if(!host)return false;
 for(const [screen,id,oldSelector] of [['calendar','paCalendar','.v136-calendar'],['tasks','paTasks',null],['compare','paCompare','.v136-card'],['improve','paImprove','.v136-card']]){const section=host.querySelector('[data-v136-screen="'+screen+'"]');const node=root.document.createElement('div');node.id=id;node.className='pa-view';section.prepend(node);if(oldSelector){const old=section.querySelector(oldSelector);if(old)old.hidden=true}}
 // The existing scheduled-prompt return button can become sticky while the
 // user scrolls. Keep calendar day headings below its actual visible height.
 const prompt=$('lifeosScheduledPromptReturn'),calendarHost=$('paCalendar');
 const updateCalendarInset=()=>{const visible=prompt&&!prompt.hidden&&root.getComputedStyle(prompt).display!=='none',height=visible?Math.ceil(prompt.getBoundingClientRect().height):0;calendarHost?.style.setProperty('--pa-calendar-sticky-top',height+'px')};
 if(prompt){new MutationObserver(updateCalendarInset).observe(prompt,{attributes:true,attributeFilter:['hidden','style','class']});if(typeof root.ResizeObserver==='function')new root.ResizeObserver(updateCalendarInset).observe(prompt);root.addEventListener('resize',updateCalendarInset);updateCalendarInset()}
 const taskScreen=host.querySelector('[data-v136-screen="tasks"]'),manager=$('v136TaskManager');if(manager){const notice=root.document.createElement('p');notice.id='paTaskNotice';notice.setAttribute('role','status');manager.before(notice);const details=root.document.createElement('details');details.id='paTaskEditor';details.className='v136-drawer';details.innerHTML='<summary>Advanced task tools</summary>';manager.before(details);details.append(manager)}
 const seriesPanel=root.document.createElement('details');seriesPanel.id='paSeries';seriesPanel.className='v136-drawer';seriesPanel.innerHTML='<summary>Repeat an activity</summary><form id="paSeriesForm" class="pa-series-form"><label>Activity name<input name="name" maxlength="80" required></label><label>First start<input name="start" type="datetime-local" required></label><label>First finish<input name="end" type="datetime-local" required></label><label>Repeat<select name="frequency"><option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option></select></label><label>Repeat through<input name="until" type="date" required></label><label><input name="reminder" type="checkbox" checked> Remind me</label><div><button type="submit">Preview series</button><button type="button" data-pa-series-save disabled>Approve and save</button></div><p id="paSeriesStatus" role="status">Review each occurrence before saving. Conflicts are not added automatically.</p><details id="paSeriesPreview" hidden><summary>Review occurrences</summary><ol></ol></details></form>';host.querySelector('[data-v136-screen="calendar"]').append(seriesPanel);
 let proposedSeries=null;const seriesForm=$('paSeriesForm'),seriesStatus=$('paSeriesStatus'),seriesSave=seriesForm.querySelector('[data-pa-series-save]');
 const seriesPreview=$('paSeriesPreview');const invalidateSeries=()=>{proposedSeries=null;seriesSave.disabled=true;seriesPreview.hidden=true};
 seriesForm.addEventListener('input',invalidateSeries);seriesForm.addEventListener('change',invalidateSeries);
 seriesForm.addEventListener('submit',e=>{e.preventDefault();const f=new FormData(seriesForm),id=root.crypto?.randomUUID?.()||('series-'+Date.now()+'-'+Math.random().toString(36).slice(2));const candidate={seriesId:id,name:f.get('name'),startAt:new Date(f.get('start')).getTime(),endAt:new Date(f.get('end')).getTime(),until:f.get('until'),frequency:f.get('frequency'),reminder:f.has('reminder')};try{const rows=series(candidate,read().schedule||[],Date.now());proposedSeries={...candidate,preview:seriesSignature(rows)};seriesStatus.textContent=rows.length+' activities: '+labelPeriod(rows[0].startAt,rows[rows.length-1].endAt)+'. Approve to save these plans.';seriesPreview.querySelector('ol').innerHTML=rows.map(x=>'<li>'+esc(new Date(x.startAt).toLocaleString(undefined,{weekday:'short',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}))+' – '+esc(clock(x.endAt))+'</li>').join('');seriesPreview.hidden=false;seriesPreview.open=true;seriesSave.disabled=false}catch(err){invalidateSeries();seriesStatus.textContent=err.message}});
 seriesSave.addEventListener('click',async()=>{
  if(!proposedSeries||seriesSave.disabled)return;const reviewed=proposedSeries;
  const isCurrent=()=>{const f=new FormData(seriesForm);return proposedSeries===reviewed&&f.get('name')===reviewed.name&&new Date(f.get('start')).getTime()===reviewed.startAt&&new Date(f.get('end')).getTime()===reviewed.endAt&&f.get('frequency')===reviewed.frequency&&f.get('until')===reviewed.until&&f.has('reminder')===reviewed.reminder};
  const detail={...reviewed,isCurrent,result:{ok:false}};
  seriesSave.disabled=true;seriesStatus.textContent='Confirmation opened. No plans have been added.';
  try{root.document.dispatchEvent(new CustomEvent('lifeos-plan-create-series',{detail}));const result=detail.promise?await detail.promise:detail.result;seriesStatus.textContent=result?.message||'The series was not saved.';if(result?.ok){invalidateSeries();seriesForm.reset();render('calendar')}else if(result?.stale||result?.committed){invalidateSeries();seriesForm.querySelector('button[type=submit]')?.focus({preventScroll:true})}else if(proposedSeries===reviewed){seriesSave.disabled=false;seriesSave.focus({preventScroll:true})}}
  catch(error){seriesStatus.textContent='The series could not be confirmed: '+String(error?.message||error);if(proposedSeries===reviewed)seriesSave.disabled=false}
 });
 host.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.paRange){state.range=b.dataset.paRange;calendar();return}
  if(b.dataset.paDate){state.anchor=b.dataset.paDate;state.range='day';calendar();host.querySelector('#paCalendar .pa-day-head')?.focus({preventScroll:true});return}
  if(b.dataset.paCalMove){const d=new Date(day(state.anchor)),n=+b.dataset.paCalMove;if(state.range==='month'){d.setDate(1);d.setMonth(d.getMonth()+n)}else d.setDate(d.getDate()+n*(state.range==='week'?7:state.range==='three'?3:1));state.anchor=key(d);calendar();return}
  if(b.hasAttribute('data-pa-today')){state.anchor=key(Date.now());calendar();if(state.range!=='month')root.requestAnimationFrame(jumpToCurrentTime);return}
  if(b.hasAttribute('data-pa-review-plan-times')){root.document.querySelector('#lifeosNavigation [data-view="dashboard"]')?.click();$('apTab2')?.click();root.requestAnimationFrame(()=>{const warning=root.document.querySelector('#apPage2 .ap-v1-unplaced-plan-warning,#apPage2 .ap-v1-routine-time-warning');if(warning){warning.open=true;const summary=warning.querySelector('summary');summary?.scrollIntoView({block:'center'});summary?.focus({preventScroll:true})}});return}
  if(b.dataset.paTaskMove){state.taskAnchor=shift(state.taskAnchor,+b.dataset.paTaskMove*7);tasks();return}
  if(b.hasAttribute('data-pa-task-add')){taskEditor();return}
  if(b.dataset.paTaskEdit){taskEditor(b.dataset.paTaskEdit);return}
  if(b.dataset.paDays){state.compareDays=+b.dataset.paDays;compare();return}
  if(b.dataset.paCompareMove){state.compareAnchor=shift(state.compareAnchor,+b.dataset.paCompareMove*state.compareDays);compare();return}
  if(b.dataset.paReview){host.querySelector('[data-v136-tab="review"]')?.click();host.querySelector('[data-v138-review="'+b.dataset.paReview+'"]')?.click();return}
 });
 host.addEventListener('change',e=>{const choice=e.target.closest('[data-pa-recovery-select]');if(choice){host.querySelectorAll('.pa-recovery-actions [data-pa-recovery-mode]').forEach(button=>{button.dataset.v136Recovery=choice.value;button.disabled=!choice.value});return}const input=e.target.closest('[data-pa-task-toggle]');if(!input)return;const id=input.dataset.paTaskToggle,issue=taskIdentityIssue(id),result=issue?{ok:false,message:issue}:root.lifeosTaskToggle?.(id,input.dataset.paTaskRevision,input.checked);state.taskFeedback=result?.message||'Task action unavailable. No changes were saved.';tasks();requestAnimationFrame(()=>{const next=[...host.querySelectorAll('[data-pa-task-toggle]')].find(x=>x.dataset.paTaskToggle===id);if(next&&!next.disabled)next.focus({preventScroll:true})})});
 const refresh=()=>{const tab=activeTab();if(['calendar','tasks','compare','improve'].includes(tab))render(tab)};
 for(const id of ['todoList','scheduleList']){const node=$(id);if(node)new MutationObserver(refresh).observe(node,{childList:true,subtree:true})}
 for(const event of ['lifeos-v77-tracking-changed','lifeos-v74-records-changed','lifeos-v65-plan-committed','lifeos-v75-changed','lifeos-v76-activation-changed'])root.addEventListener(event,refresh);
 return true;
}
if(root.document){const boot=()=>{if(!init())root.setTimeout(boot,250)};if(root.document.readyState==='loading')root.document.addEventListener('DOMContentLoaded',boot,{once:true});else boot()}
return {init,render,calendar,selectDate,tasks,compare,improve,recoverySuggestion,recoveryOverview,taskEditor,taskGroups,compareModel,chartScale,durationFlags,durationFlagDetail,rowsForDay,lanes,ideal,forecasts,series,seriesSignature,day,shift,week};
});
