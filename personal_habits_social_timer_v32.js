/* LifeOS V32: Habit records, opt-in share-card friends and visible active timer.
   No peer network access, no external data exposure, no fictional competition entries. */
(()=>{'use strict';
const $=id=>document.getElementById(id),bridge=()=>window.lifeosSocialHabitBridge;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const local=t=>{const d=new Date(t);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')};
const dateTime=s=>new Date(s+'T12:00:00').getTime();
const id=()=>typeof crypto!=='undefined'&&crypto.randomUUID?crypto.randomUUID():'habit-'+Date.now()+'-'+Math.random().toString(36).slice(2);
const read=()=>{try{return window.lifeosReadOnlyWorkspace?.()||{}}catch{return {}}};
const normal=v=>String(v||'').trim();
// Match the example markers used by Today and the shared analytics. A sample
// may be linked only after the user explicitly reviews its illustrative status.
const exampleRecord=value=>Boolean(value&&(value.seedBatch||value.assumed||value.isExample||value.developmentExample||['assumed-demo','development-starter','development-seed','imported-example'].includes(value.source)||value.notes==='Synthetic Preview test record'));
// Evidence IDs address source records, not list positions. Count every record,
// including other dates and nonmatching names, before offering a link.
const evidenceId=value=>typeof value==='string'&&value.trim()?value:typeof value==='number'&&Number.isFinite(value)&&value!==0?String(value):null;
function evidenceIdCounts(records){const counts=new Map();for(const record of Array.isArray(records)?records:[]){const key=evidenceId(record?.id);if(key!==null)counts.set(key,(counts.get(key)||0)+1)}return counts}
const HABIT_LIST_PAGE=5;
let habitSelectedDate=local(Date.now()),period=7,habitsInstalled=false,habitEditingId=null,habitWeekExpanded=false,habitFilter='all',habitListLimit=HABIT_LIST_PAGE;
let habitRenderedHost=null,habitRenderedMarkup=null,habitRenderedEditingId=null,habitRenderedDay=null,habitEditRevision=null;
const fmtMs=v=>{const seconds=Math.max(0,Math.floor(v/1000));return String(Math.floor(seconds/3600)).padStart(2,'0')+':'+String(Math.floor(seconds/60)%60).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0')};
function timespan(s,now){
 const intervals=s.segments||[];return intervals.reduce((total,seg)=>{
  const end=seg.end??(s.status==='running'?now:seg.start);
  return total+Math.max(0,end-seg.start);
 },0)
}
function dayDuration(s,now){
 const d=new Date(now);d.setHours(0,0,0,0);const midnight=d.getTime();
 return (s?.segments||[]).reduce((ms,z)=>{
  const a=Math.max(midnight,Number(z.start)),end=z.end==null?(s.status==='running'?now:z.start):Number(z.end),b=Math.min(now,end);
  return ms+(Number.isFinite(a)&&Number.isFinite(b)&&b>a?b-a:0);
 },0);
}
function timer(){
 const sessions=bridge()?.activeTimers?.()||(read().sessions||[]).filter(s=>s.status!=='finished');
 let bar=$('lo32ActiveTimer');
 if(!bar){bar=document.createElement('aside');bar.id='lo32ActiveTimer';bar.setAttribute('role','status');bar.setAttribute('aria-label','Background activity timer');document.body.append(bar)}
 const current=sessions.find(s=>s.status==='running')||sessions[0];
 if(!current){bar.hidden=true;document.title='LifeOS Personal — Your day, intelligently designed';return}
 bar.hidden=false;const now=Date.now(),elapsed=fmtMs(dayDuration(current,now));
 const suffix=sessions.length>1?' · +'+(sessions.length-1)+' other active':'';
 const label=(current.status==='paused'?'Paused':'Running')+' · Today (full '+fmtMs(timespan(current,now))+')';
 const title=normal(current.name)||'Activity';
 const identity=String(current.id);
 if(bar.dataset.currentId!==identity||bar.dataset.currentState!==current.status){
  bar.innerHTML='<div class="lo32-timer-dot" aria-hidden="true">●</div><div class="lo32-timer-info"><strong></strong><small></small></div><span class="lo32-timer-count"></span><button type="button" class="lo32-open-tracker">Review timer ↗</button><button type="button" class="lo79-minimize" aria-label="Minimize floating timer" title="Minimize floating timer">−</button>';
  bar.dataset.currentId=identity;bar.dataset.currentState=current.status;
 }
 bar.querySelector('strong').textContent=title;
 bar.querySelector('small').textContent=label+suffix;
 bar.querySelector('.lo32-timer-count').textContent=elapsed;
 const compact=document.body.dataset.lo79TimerMinimized==='true';
 bar.classList.toggle('lo79-minimized',compact);
 const toggle=bar.querySelector('.lo79-minimize');if(toggle){toggle.textContent=compact?'+':'−';toggle.setAttribute('aria-label',compact?'Expand floating timer':'Minimize floating timer');toggle.title=compact?'Expand floating timer':'Minimize floating timer'}
 if(document.querySelector('.modal:not([hidden])'))bar.hidden=true;
 document.title=elapsed+' · '+label+' '+title+' — LifeOS';
}
function scheduledDates(def,days=28){
 const start=new Date();start.setHours(12,0,0,0);start.setDate(start.getDate()-days+1);
 const created=def.startDate||local(def.createdAt||Date.now()),every=Number(def.everyDays)||1;
 const list=[];
 for(let offset=0;offset<days;offset++){
  const date=new Date(start);date.setDate(start.getDate()+offset);const key=local(date.getTime());
  if(key<created)continue;
  const diff=Math.round((dateTime(key)-dateTime(created))/86400000);
  const lifecycle=habitLifecycle(def,key);if(!lifecycle.ok)return null;
  if(diff>=0&&diff%every===0&&!lifecycle.paused)list.push(key);
 }
 return list;
}
function habitLifecycle(def,day){
 try{const api=window.LifeOSHabitLifecycleV1;if(api&&typeof api.state==='function')return api.state(def,day);return def?.habitPauseEventsV1===undefined?{ok:true,paused:false}:{ok:false}}catch(_){return {ok:false}}
}
function habitCalendarDate(value){
 const match=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value||''));if(!match)return null;
 const d=new Date(Number(match[1]),Number(match[2])-1,Number(match[3]),12);
 return d.getFullYear()===Number(match[1])&&d.getMonth()===Number(match[2])-1&&d.getDate()===Number(match[3])?d:null;
}
// A habit can point to one explicitly selected goal; the goal remains the
// source of its own progress and a habit check never creates goal evidence.
function habitGoalChoices(previous){
 const workspace=read(),goals=Array.isArray(workspace.goals)?workspace.goals:[],counts=evidenceIdCounts(goals);
 const usable=goals.filter(goal=>{const key=evidenceId(goal?.id);return key!==null&&counts.get(key)===1&&!exampleRecord(goal)});
 const prior=previous?.habitGoalIdV1,key=evidenceId(prior),validPrior=key!==null&&usable.some(goal=>String(goal.id)===key);
 let out='<option value="">No linked goal</option>';
 if(prior!==undefined&&!validPrior)out+='<option value="__keep__" selected>Saved link needs review (keep unchanged)</option>';
 return out+usable.map(goal=>'<option value="'+esc('g:'+String(goal.id))+'" data-goal-revision="'+esc(JSON.stringify(goal))+'" '+(validPrior&&String(goal.id)===key?'selected':'')+'>'+esc(goal.name||'Goal')+'</option>').join('');
}
function habitGoalDetails(def){
 if(!Object.prototype.hasOwnProperty.call(def||{},'habitGoalIdV1'))return '';
 const key=evidenceId(def.habitGoalIdV1),workspace=read(),goals=Array.isArray(workspace.goals)?workspace.goals:[],matches=key===null?[]:goals.filter(goal=>goal?.id!=null&&String(goal.id)===key);
 let detail='Linked goal needs review. Its records remain unchanged.';
 if(matches.length===1&&!exampleRecord(matches[0])){
  const goal=matches[0];detail='Linked goal: '+String(goal.name||'Goal');
  try{
   const api=window.LifeOSGoalEvidenceV175;
   if(api?.goalIdentityState?.(workspace)?.ok){
    const rows=api.rows(workspace).filter(row=>row.g?.id!=null&&String(row.g.id)===key),row=rows.length===1?rows[0]:null,pace=row&&api.assessGoal(row);
    if(row&&['reached','on_pace','below_pace','no_evidence'].includes(pace?.code)&&Number.isFinite(row.cur?.value)&&Number.isFinite(row.t)&&row.t>0){
     const fmt=value=>new Intl.NumberFormat(undefined,{maximumFractionDigits:1}).format(value);
     detail+=' · '+fmt(row.cur.value)+' / '+fmt(row.t)+' '+api.unit(goal)+' this '+api.periodWord(goal);
    }else detail+=' · Progress needs review in Goals';
   }else detail+=' · Progress needs review in Goals';
  }catch(_){detail+=' · Progress unavailable in Goals'}
 }
 return '<div class="lo32-linked-goal"><strong>'+esc(detail)+'</strong><small>Habit checks do not automatically count towards goal progress. Goals use their own evidence.</small><button type="button" data-lo32-open-goals>Open Goals ›</button></div>';
}
function habitProgress(def,checks,days=28,definitions=[]){
 const key=evidenceId(def?.id),defCounts=evidenceIdCounts(definitions),checkCounts=evidenceIdCounts(checks);
 const start=def?.startDate?habitCalendarDate(def.startDate):Number.isFinite(Number(def?.createdAt))&&Number(def.createdAt)>0?habitCalendarDate(local(Number(def.createdAt))):null;
 const interval=def?.everyDays==null?1:Number(def.everyDays);
 if(key===null||defCounts.get(key)!==1||!start||!Number.isInteger(interval)||interval<1||interval>30||!habitLifecycle(def,local(Date.now())).ok||exampleRecord(def)||checks.some(c=>!c||evidenceId(c.habitId)===null))return {available:false};
 const relevant=checks.filter(c=>String(c.habitId)===key),seen=new Set();
 for(const check of relevant){const checkKey=evidenceId(check.id);if(checkKey===null||checkCounts.get(checkKey)!==1||!habitCalendarDate(check.date)||typeof check.done!=='boolean'||seen.has(check.date))return {available:false};seen.add(check.date)}
 const dueDates=scheduledDates(def,days),now=local(Date.now()),examples=relevant.some(c=>exampleRecord(c)||c.evidenceSimulated===true);
 if(!dueDates)return {available:false};
 const done=new Set(relevant.filter(c=>c.done&&!exampleRecord(c)&&c.evidenceSimulated!==true&&c.date<=now).map(c=>c.date));
 const completed=dueDates.filter(d=>done.has(d)).length;
 let streak=0;
 for(let i=dueDates.length-1;i>=0;i--){if(dueDates[i]===now&&!done.has(now))continue;if(!done.has(dueDates[i]))break;streak++}
 return {available:true,due:dueDates.length,completed,streak,examples,dueDates,confirmedDates:[...done]};
}
function habitHistoryMarkup(def,checks,definitions){
 const progress=habitProgress(def,checks,30,definitions);
 if(!progress.available)return '<section class="lo32-history-chart" data-lo32-history><h4>Confirmation history · 30 days</h4><p>Saved history needs review; no trend is inferred.</p></section>';
 const due=new Set(progress.dueDates),confirmed=new Set(progress.confirmedDates),relevant=checks.filter(check=>String(check?.habitId)===String(def.id));
 const first=new Date();first.setHours(12,0,0,0);first.setDate(first.getDate()-29);
 const cells=Array.from({length:30},(_,offset)=>{
  const date=new Date(first);date.setDate(first.getDate()+offset);const day=local(date),check=relevant.find(entry=>entry.date===day),lifecycle=habitLifecycle(def,day);
  let kind='off',label='Not scheduled';
  if(check&&(exampleRecord(check)||check.evidenceSimulated===true)){kind='example';label='Example confirmation; review'}
  else if(confirmed.has(day)){kind=due.has(day)?'confirmed':'outside';label=lifecycle.paused?'Confirmed on paused day':due.has(day)?'Confirmed':'Confirmed outside current schedule'}
  else if(lifecycle.paused){kind='paused';label='Paused'}
  else if(due.has(day)){kind='unconfirmed';label='Not confirmed'}
  return '<span class="lo32-history-'+kind+'" role="img" data-lo32-history-date="'+esc(day)+'" aria-label="'+esc(day+': '+label)+'" title="'+esc(day+': '+label)+'"></span>';
 }).join('');
 const legend=[['confirmed','Counted'],['unconfirmed','Not confirmed'],['paused','Paused / off'],['example','Example'],['outside','Outside schedule']].map(([kind,label])=>'<span><i class="lo32-history-'+kind+'" aria-hidden="true"></i>'+label+'</span>').join('');
 return '<section class="lo32-history-chart" data-lo32-history><div class="lo32-history-head"><h4>Confirmation history</h4><strong>'+progress.completed+' / '+progress.due+' scheduled · 30 days</strong></div><div class="lo32-history-grid" role="group" aria-label="Last 30 local days">'+cells+'</div><p class="lo32-history-legend">'+legend+'</p><small>Unconfirmed does not mean missed. Past days use the current frequency; pause history is retained.</small></section>';
}

/* V196: consent-based habit completion from real finished sessions only. */
function automaticHabitCandidates(def,day,workspace,at=Date.now()){
 if(!def.autoComplete||!def.matchText||def.targetMode==='quantity'||/quit|avoid/i.test(String(def.category||''))||!habitDue(def,day))return[];
 const term=normal(def.matchText).toLowerCase();
 const threshold=Number(def.targetAmount)||0;
 const since=Number(def.autoSince)||0,counts=evidenceIdCounts(workspace.sessions);
 return (workspace.sessions||[]).filter(session=>{
  const key=evidenceId(session?.id);if(key===null||counts.get(key)!==1)return false;
  if(session.status!=='finished'||!Number.isFinite(session.endAt)||session.endAt<since||session.endAt>at||local(session.endAt)!==day)return false;
  let lifecycle;try{lifecycle=window.LifeOSHabitLifecycleV1?.stateAt?.(def,session.endAt)}catch(_){}if(!lifecycle?.ok||lifecycle.paused)return false;
  if(exampleRecord(session))return false;
  if(!String(session.name||'').toLowerCase().includes(term))return false;
  const duration=timespan(session,session.endAt);
  return duration>0&&(def.targetMode!=='minutes'||duration/60000>=threshold);
 }).sort((a,b)=>b.endAt-a.endAt);
}
let autoSyncBusy=false;
function syncAutomaticHabits(){
 if(autoSyncBusy)return 0;
 const b=bridge()?.read(),w=read();
 if(!b||!Array.isArray(b.habitDefinitions)||!Array.isArray(w.sessions))return 0;
 autoSyncBusy=true;let count=0;
 try{
  const today=local(Date.now()),checks=b.habitChecks||[];
  for(const def of b.habitDefinitions){
   if(!def.autoComplete||!def.matchText||def.targetMode==='quantity'||/quit|avoid/i.test(String(def.category||'')))continue;
   const since=Number(def.autoSince)||Date.now();
   // Process only days after the user enabled automation; no historical backfill.
   const earliest=local(since);
   const recent=[...new Set(w.sessions.filter(s=>s.status==='finished'&&Number(s.endAt)>=since&&s.endAt<=Date.now()).map(s=>local(s.endAt)))].filter(d=>d>=earliest&&d<=today).sort().slice(-7);
   for(const day of recent){
    if(checks.some(c=>c.habitId===def.id&&c.date===day))continue; // include dismissed / manual checks
    const candidate=automaticHabitCandidates(def,day,w)[0];if(!candidate)continue;
    const next={id:id(),habitId:def.id,date:day,done:true,createdAt:Date.now(),checkSource:'auto-linked-evidence',evidenceType:'session',evidenceSourceId:candidate.id,evidenceSimulated:false};
    const saved=bridge()?.saveReviewedHabitCheck?.({habitId:def.id,day,definition:JSON.stringify(def),previous:'null',next,sourceRevision:JSON.stringify(candidate)});
    if(saved?.ok){checks.push(next);count++}else if(saved?.uncertain)return count;
   }
  }
 }catch(e){console.warn('LifeOS optional habit completion not available',e)}
 finally{autoSyncBusy=false}
 return count;
}
function evidenceSources(def,day){
 const term=normal(def.matchText).toLowerCase();
 if(!term)return[];
 const w=read(),found=[],counts={session:evidenceIdCounts(w.sessions),personalLog:evidenceIdCounts(w.personalLogs),workout:evidenceIdCounts(w.workouts)};
 const hasTerm=value=>String(value||'').toLowerCase().includes(term);
 // Only finished timer sessions, with their own ID; do not create or extend session time.
 for(const s of w.sessions||[]){
  if(s.status!=='finished'||!Number.isFinite(s.endAt)||local(s.endAt)!==day)continue;
  if(!hasTerm(s.name))continue;
  const minutes=Math.round(timespan(s,s.endAt)/60000);
  found.push({sourceType:'session',sourceId:s.id,title:s.name||'Finished activity',minutes,quantity:null,unit:'',origin:'Tracked timer',simulated:exampleRecord(s),sourceRevision:JSON.stringify(s)});
 }
 for(const l of w.personalLogs||[]){
  if(l.date!==day||!hasTerm(l.category+' '+(l.notes||'')))continue;
  found.push({sourceType:'personalLog',sourceId:l.id,title:l.category||'Routine log',minutes:l.minutes===null?null:Number(l.minutes),quantity:l.quantity==null?null:Number(l.quantity),unit:l.unit||'',origin:'Routine record',simulated:exampleRecord(l),sourceRevision:JSON.stringify(l)});
 }
 for(const x of w.workouts||[]){
  if(x.date!==day||!hasTerm(x.type+' '+(x.details||'')))continue;
  found.push({sourceType:'workout',sourceId:x.id,title:x.type||'Workout',minutes:x.minutes==null?null:Number(x.minutes),quantity:null,unit:'',origin:'Fitness record',simulated:exampleRecord(x),sourceRevision:JSON.stringify(x)});
 }
 return found.slice(0,12).map(candidate=>{const key=evidenceId(candidate.sourceId);return {...candidate,identityIssue:key===null||counts[candidate.sourceType].get(key)!==1?'Identifier needs review':''}});
}
function targetStatus(def,candidate){
 const amount=Number(def.targetAmount);
 if(!Number.isFinite(amount)||amount<=0)return 'Optional evidence; review before confirming';
 if(def.targetMode==='minutes')
  return candidate.minutes===null||!Number.isFinite(candidate.minutes)?'Duration missing; review manually':
   candidate.minutes>=amount?'Duration meets your '+amount+' minute target':'Recorded '+candidate.minutes+'/'+amount+' minutes; below your target';
 if(def.targetMode==='quantity'){
  return candidate.quantity===null||!Number.isFinite(candidate.quantity)||String(candidate.unit||'').toLowerCase()!==String(def.targetUnit||'').toLowerCase()
   ?'Matching quantity not recorded; review manually':candidate.quantity>=amount?
   'Quantity meets your '+amount+' '+def.targetUnit+' target':'Recorded '+candidate.quantity+'/'+amount+' '+def.targetUnit+'; below target';
 }
 return 'Review this activity';
}
function habitDue(def,day){
 const begin=def.startDate||local(def.createdAt||Date.now());
 const diff=Math.round((dateTime(day)-dateTime(begin))/86400000);
 const lifecycle=habitLifecycle(def,day);
 return lifecycle.ok&&!lifecycle.paused&&day<=local(Date.now())&&diff>=0&&diff%(Number(def.everyDays)||1)===0;
}
function evidenceMarkup(def,check,day){
 if(!habitDue(def,day))return '<p class="lo32-muted">Not a scheduled habit day. Choose another date.</p>';
 const found=evidenceSources(def,day);
 if(!def.matchText)return '<p class="lo32-muted">To discover existing activities for this habit, set a matching word or phrase in the habit editor.</p>';
 if(check?.done&&check?.evidenceSourceId&&check?.checkSource!=='manual')
  return '<p class="lo32-muted">Confirmed using a linked '+esc(check.evidenceType||'activity')+' record. No timer time was added.</p>';
 return '<div class="lo33-evidence-list">'+(found.length?found.map(x=>
  '<div class="lo33-evidence"><div><strong>'+esc(x.title)+'</strong><small>'+esc(x.origin)+(x.simulated?' · Assumed example':'')+' · '+esc(targetStatus(def,x))+(x.identityIssue?' · '+esc(x.identityIssue):'')+'</small></div>'+
  '<button type="button" data-lo33-confirm="'+esc(def.id)+'" data-lo33-source-type="'+esc(x.sourceType)+'" data-lo33-source="'+esc(x.sourceId)+'" data-lo33-day="'+esc(day)+'" data-lo33-evidence-revision="'+esc(JSON.stringify(x))+'" data-lo33-definition-revision="'+esc(JSON.stringify(def))+'" data-lo33-check-revision="'+esc(JSON.stringify(check||null))+'" '+(x.identityIssue?'disabled title="Identifier needs review"':'')+'>Confirm link</button></div>'
 ).join(''):'<p class="lo32-muted">No matching records for this date. You can still confirm a completed habit manually.</p>')+'</div>';
}
// Weekly history shows saved confirmations, never infers missed behavior. It
// uses today's saved schedule for historical dates and explicitly says so.
function habitWeekMarkup(definitions,checks,selected){
 const parseDay=habitCalendarDate;
 const chosen=parseDay(selected);
 if(!chosen)return '<details class="lo32-habit-week" '+(habitWeekExpanded?'open':'')+'><summary>Weekly consistency</summary><p class="lo32-muted">Choose a valid date to review the week.</p></details>';
 const monday=new Date(chosen);monday.setDate(monday.getDate()-(monday.getDay()+6)%7);
 const days=Array.from({length:7},(_,i)=>{const day=new Date(monday);day.setDate(day.getDate()+i);return {key:local(day.getTime()),label:day.toLocaleDateString(undefined,{weekday:'short'}).slice(0,2),number:day.getDate()}});
 const defCounts=evidenceIdCounts(definitions),checkCounts=evidenceIdCounts(checks),today=local(Date.now());
 const readStatus=(def,day)=>{
  const key=evidenceId(def?.id),matches=checks.filter(check=>check?.habitId!=null&&String(check.habitId)===key&&check.date===day);
  if(key===null||defCounts.get(key)!==1||matches.length>1)return ['review','Needs review','!'];
  const check=matches[0];
  if(check){const checkKey=evidenceId(check.id);if(checkKey===null||checkCounts.get(checkKey)!==1||typeof check.done!=='boolean'||day>today)return ['review','Needs review','!'];
   if(exampleRecord(def)||exampleRecord(check)||check.evidenceSimulated===true)return ['example','Example; review','E'];
   return check.done?['confirmed','Confirmed','✓']:['unconfirmed','Not confirmed','○'];
  }
  if(day>today)return ['future','Future','–'];
  const start=def.startDate?parseDay(def.startDate):Number.isFinite(Number(def.createdAt))&&Number(def.createdAt)>0?parseDay(local(Number(def.createdAt))):null;
  const interval=def.everyDays==null?1:Number(def.everyDays);
  if(!start||!Number.isInteger(interval)||interval<1||interval>30)return ['review','Schedule needs review','!'];
  const lifecycle=habitLifecycle(def,day);if(!lifecycle.ok)return ['review','Pause history needs review','!'];
  if(lifecycle.paused)return ['paused','Paused','Ⅱ'];
  const delta=Math.round((dateTime(day)-start.getTime())/86400000);
  if(!Number.isFinite(delta))return ['review','Schedule needs review','!'];
  if(delta<0||delta%interval!==0)return ['off','Not scheduled','–'];
  if(exampleRecord(def))return ['example','Example; review','E'];
  return ['unconfirmed','Not confirmed','○'];
 };
 const header='<span class="lo32-week-name-head">Habit</span>'+days.map(day=>'<span class="lo32-week-day" aria-label="'+esc(day.key)+'">'+esc(day.label)+'<b>'+day.number+'</b></span>').join('');
 const rows=definitions.map(def=>'<span class="lo32-week-name" title="'+esc(def?.title||'Habit')+'">'+esc(def?.title||'Habit')+'</span>'+days.map(day=>{const [kind,label,symbol]=readStatus(def,day.key);return '<span class="lo32-week-state lo32-week-'+kind+'" role="img" data-week-habit="'+esc(def?.id??'')+'" data-week-date="'+esc(day.key)+'" aria-label="'+esc((def?.title||'Habit')+', '+day.key+': '+label)+'">'+symbol+'</span>'}).join('')).join('');
 return '<details class="lo32-habit-week" '+(habitWeekExpanded?'open':'')+'><summary>Weekly consistency</summary><p class="lo32-muted">Unconfirmed does not mean missed. Past dates use the current frequency; earlier settings may differ. Pause history is retained.</p>'+(definitions.length?'<div class="lo32-week-grid" aria-label="Habit confirmations this week">'+header+rows+'</div><p class="lo32-week-legend">✓ Confirmed · ○ Not confirmed · Ⅱ Paused · – Not scheduled / future · ! Needs review · E Example</p>':'<p class="lo32-muted">Create a habit to review its week.</p>')+'</details>';
}
function habitIcon(def){
 const icons={'Reading':'<path d="M4 5c3-1 5-.5 8 1v14c-3-1.5-5-2-8-1V5Zm16 0c-3-1-5-.5-8 1v14c3-1.5 5-2 8-1V5Z"/>','Quran & memorization':'<path d="M4 5c3-1 5-.5 8 1v14c-3-1.5-5-2-8-1V5Zm16 0c-3-1-5-.5-8 1v14c3-1.5 5-2 8-1V5Z"/>','Learning':'<path d="m2 9 10-5 10 5-10 5-10-5Zm4 2v5c4 3 8 3 12 0v-5m3-1v6"/>','Prayer':'<path d="M18 17A8 8 0 0 1 9 4a8 8 0 1 0 9 13Zm-2-12v4m-2-2h4"/>','Wellbeing':'<path d="M12 20S4 15.4 4 9.5C4 6.1 8 4.7 12 8c4-3.3 8-1.9 8 1.5C20 15.4 12 20 12 20Z"/>','Fitness':'<path d="M4 9v6M7 7v10m0-5h10m0-5v10m3-8v6"/>','Sleep':'<path d="M3 18V7m0 8h18v3M3 11h18v4H3m4-4V8h5v3"/>','Nutrition':'<path d="M5 3v7m-2-7v5c0 2 4 2 4 0V3m-2 7v11M17 3c-3 2-3 8 0 9v9m0-18v9"/>','Work':'<rect x="4" y="7" width="16" height="12" rx="2"/><path d="M9 7V5h6v2M4 12h16m-10 0v2h4v-2"/>','Quit or avoid a habit':'<path d="M12 3 5 6v5c0 5 3 8 7 10 4-2 7-5 7-10V6l-7-3Zm-3 9 2 2 4-5"/>'};
 return '<span class="lo32-habit-glyph" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+(icons[def?.category]||'<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>')+'</svg></span>';
}
const habitCategories=['Reading','Quran & memorization','Prayer','Learning','Fitness','Sleep','Nutrition','Work','Wellbeing','Quit or avoid a habit','Other'];
function habitCategoryChoices(previous){
 const prior=previous?.category,extra=typeof prior==='string'&&prior.trim()&&!habitCategories.includes(prior)?'<option value="'+esc(prior)+'">Current: '+esc(prior)+'</option>':'';
 return (previous&&(typeof prior!=='string'||!prior.trim())?'<option value="">Unspecified (keep)</option>':'')+habitCategories.map(category=>'<option value="'+esc(category)+'">'+esc(category)+'</option>').join('')+extra;
}
function habitUI({resetEditor=false}={}){
 const host=$('lo32HabitHub');if(!host)return;
 const previousWeek=host.querySelector(':scope > .lo32-habit-week');if(previousWeek)habitWeekExpanded=previousWeek.open;
 syncAutomaticHabits();
 const b=bridge()?.read()||{},defs=b.habitDefinitions||[],checks=b.habitChecks||[];
 const options=defs.slice().sort((a,b)=>Number(a.createdAt)-Number(b.createdAt));
 const visible=options.filter(def=>{const lifecycle=habitLifecycle(def,local(Date.now())),matches=checks.filter(check=>String(check?.habitId)===String(def?.id)&&check.date===habitSelectedDate);return habitFilter==='all'||habitFilter==='active'&&lifecycle.ok&&!lifecycle.paused||habitFilter==='paused'&&lifecycle.ok&&lifecycle.paused||habitFilter==='confirmed'&&matches.length===1&&matches[0].done===true});
 const cards=visible.slice(0,habitListLimit).map(def=>{
  const progress=habitProgress(def,checks,28,defs),matches=checks.filter(c=>c?.habitId!=null&&String(c.habitId)===String(def.id)&&c.date===habitSelectedDate),existing=matches.length===1?matches[0]:null;
  let issue;try{issue=typeof window.lifeosHabitIdentityIssue==='function'?window.lifeosHabitIdentityIssue(def.id,habitSelectedDate):'Habit safety checks unavailable.'}catch(_){issue='Habit safety checks unavailable.'}
  const lifecycle=habitLifecycle(def,local(Date.now())),selectedLifecycle=habitLifecycle(def,habitSelectedDate);
  const selectedIssue=typeof issue!=='string'||!!issue||matches.length>1||!!existing&&typeof existing.done!=='boolean'||!selectedLifecycle.ok;
  const due=habitDue(def,habitSelectedDate);
  const action=selectedIssue?'Review saved checks':existing?.done?'✓ Completed · Undo':due?'Mark completed':selectedLifecycle.paused?'Paused':'Not scheduled';
  const completionSource=existing?.done?(exampleRecord(existing)||existing.evidenceSimulated===true?' · Example confirmation':existing.checkSource==='auto-linked-evidence'?' · Auto-confirmed from finished activity':existing.checkSource==='linked-evidence'?' · Confirmed from linked evidence':' · Manually confirmed'):(existing?.checkSource==='auto-dismissed'?' · Auto-result dismissed':'');
  const goal=Number(def.targetAmount)>0?' · Target '+esc(def.targetAmount)+' '+esc(def.targetMode==='minutes'?'minutes':def.targetUnit||'units'):'';
  const frequency=Number(def.everyDays||1)===1?'Daily':'Every '+esc(def.everyDays)+' days';
  return '<article class="lo32-habit" data-lo32-habit-id="'+esc(def.id??'')+'"><div class="lo33-habit-copy">'+
   '<details class="lo32-habit-details"><summary>'+habitIcon(def)+'<span class="lo32-habit-title"><strong>'+esc(def.title||'Habit')+'</strong>'+
   '<small>'+esc(def.category||'Habit')+' · '+frequency+goal+(def.autoComplete?' · Automatic (finished sessions)':'')+(lifecycle.ok&&lifecycle.paused?' · Paused':!lifecycle.ok?' · Pause history needs review':'')+completionSource+'</small></span></summary>'+
   (progress.available?'<p>'+progress.completed+'/'+progress.due+' scheduled days confirmed in the last 28 days · '+progress.streak+' consecutive confirmations · Current schedule'+(progress.examples?' · Examples excluded':'')+'</p><div class="lo33-meter"><i style="width:'+((progress.due?progress.completed/progress.due:0)*100).toFixed(1)+'%"></i></div>':'<p>Habit history needs review; no progress is inferred.</p>')+habitHistoryMarkup(def,checks,defs)+(def.habitPauseEventsV1!==undefined?'<p class="lo32-muted">Paused days are excluded from scheduled totals. The last pause or resume on a day applies to that day; saved checks remain.</p>':'')+
   '<details class="lo33-evidence-panel"><summary>Review matching tracked activities'+(def.matchText?' · '+esc(def.matchText):'')+'</summary>'+
   evidenceMarkup(def,existing,habitSelectedDate)+'</details>'+habitGoalDetails(def)+
   '<div class="lo32-habit-actions"><button type="button" data-lo32-pause="'+esc(def.id)+'" data-lo32-pause-revision="'+esc(JSON.stringify(def))+'" '+(!lifecycle.ok?'disabled':'')+'>'+(lifecycle.paused?'Resume':'Pause')+' from today</button><button type="button" data-lo33-edit="'+esc(def.id)+'">Edit</button><button type="button" data-lo32-remove="'+esc(def.id)+'" data-lo32-definition-revision="'+esc(JSON.stringify(def))+'">Delete</button></div></details></div>'+
   '<div class="lo32-habit-actions lo32-check-action"><button type="button" aria-pressed="'+String(!!existing?.done)+'" data-lo32-state="'+(selectedIssue?'review':existing?.done?'done':due?'pending':'off')+'" data-lo32-check="'+esc(def.id)+'" data-lo32-check-day="'+esc(habitSelectedDate)+'" data-lo32-check-revision="'+esc(JSON.stringify(existing||null))+'" data-lo32-check-definition="'+esc(JSON.stringify(def))+'" '+(selectedIssue||!due&&!existing?'disabled':'')+'>'+action+'</button></div></article>';
 }).join('');
 const editedDefinition=habitEditingId===null?null:defs.find(def=>String(def?.id)===String(habitEditingId));
 const editor='<details class="lo188-habit-editor" '+(habitEditingId?'open':'')+'><summary>'+(habitEditingId?'Edit habit':'＋ Create habit')+'</summary><form id="lo32HabitForm" class="lo32-habit-form"><label>Habit name<input name="title" required maxlength="80" placeholder="Read a book, Quran revision, memorize a page"></label>'+
 '<label>Type<select name="category">'+habitCategoryChoices(editedDefinition)+'</select></label>'+
 '<label>Repeat every (days)<input name="everyDays" type="number" min="1" max="30" value="1" required></label>'+
 '<label>Habit start date<input name="startDate" type="date" required value="'+esc(local(Date.now()))+'"></label>'+
 '<label>Match tracked activity containing (optional)<input name="matchText" maxlength="80" placeholder="e.g. reading, Quran, gym"></label>'+
 '<label>Progress target (optional)<select name="targetMode"><option value="completion">Completion only</option><option value="minutes">Minutes per scheduled day</option><option value="quantity">Quantity per scheduled day</option></select></label>'+
 '<label>Target amount (optional)<input name="targetAmount" type="number" min="0" max="10000" step="0.1" placeholder="e.g. 30"></label>'+
 '<label>Quantity unit (if needed)<input name="targetUnit" maxlength="30" placeholder="pages, repetitions"></label>'+
 '<label>Linked goal (optional)<select name="habitGoalIdV1">'+habitGoalChoices(editedDefinition)+'</select><small>Goal progress uses its own evidence; a habit confirmation does not add goal progress.</small></label>'+
 '<label class="lo196-auto-setting"><input name="autoComplete" type="checkbox"> Automatically confirm eligible finished activities (optional)<small>Requires a matching phrase and completed session; available for attendance or minutes targets only. No previous activity is backfilled. For pages or quitting a habit, confirm manually.</small></label>'+
 '<button class="btn primary" type="submit">'+(habitEditingId?'Save habit changes':'+ Add habit')+'</button>'+
 (habitEditingId?'<button class="btn outline" type="button" id="lo33CancelHabitEdit">Cancel editing</button>':'')+'</form></details>';
 const markup='<div class="lo32-heading"><h3>Habits & personal development</h3><p>Review your habits and choose whether to link matching activity evidence.</p></div>'+
 '<nav class="lo32-habit-filters" aria-label="Habit filters">'+[['all','All'],['active','Active'],['paused','Paused'],['confirmed','Confirmed']].map(([key,label])=>'<button type="button" data-lo32-filter="'+key+'" aria-pressed="'+String(habitFilter===key)+'">'+label+'</button>').join('')+'</nav><p id="lo32HabitLifecycleStatus" role="status"></p>'+
 (visible.length?'<div class="lo32-habit-list">'+cards+'</div>':options.length?'<p class="lo32-muted">No habits in this filter.</p>':'<p class="lo32-muted">No habits created yet. Examples: read 10 pages daily, Quran revision every 3 days, or a personal wellbeing habit.</p>')+
 (visible.length>habitListLimit?'<button type="button" class="lo32-habit-more" data-lo32-more>Show more habits ('+(visible.length-habitListLimit)+' remaining)</button>':habitListLimit>HABIT_LIST_PAGE&&visible.length>HABIT_LIST_PAGE?'<button type="button" class="lo32-habit-more" data-lo32-fewer>Show fewer habits</button>':'')+
 editor+'<h4 class="lo188-habits-today">Review habit history</h4><label class="lo32-habit-date">Review habit day<input type="date" id="lo32HabitDate" value="'+esc(habitSelectedDate)+'"></label>'+habitWeekMarkup(options,checks,habitSelectedDate)+
 '<p class="lo32-muted">Habit checks can be manual or explicitly linked to a completed activity. Linked activity evidence never changes recorded session time. For habits about avoiding behavior, a completion check reflects your own report, not automatic detection.</p>';
 // Keep the editor connected while fresh evidence is rendered. Replacing the
 // whole hub on foreground refresh loses an unsaved draft and keyboard focus.
 if(!resetEditor&&host===habitRenderedHost&&markup===habitRenderedMarkup&&host.firstElementChild)return;
 const previousCards=[...host.querySelectorAll('.lo32-habit[data-lo32-habit-id]')];
 const priorOpen=new Map();
 if(host===habitRenderedHost&&habitRenderedDay===habitSelectedDate){
  for(const card of previousCards){
   const key=card.dataset.lo32HabitId,detail=card.querySelector('.lo32-habit-details'),panel=card.querySelector('.lo33-evidence-panel');
   if(!key||!detail?.open||previousCards.filter(other=>other.dataset.lo32HabitId===key).length!==1)continue;
   const copy=panel?.cloneNode(true);copy?.querySelector('.lo33-refresh-notice')?.remove();
   priorOpen.set(key,{evidenceOpen:!!panel?.open,contents:copy?.innerHTML,focused:!!panel?.contains(document.activeElement),detailFocused:detail.contains(document.activeElement)});
  }
 }
 // The focus module owns this heading. Keep it when only habit evidence changes.
 const oldToolbar=host.querySelector(':scope > .lo190-toolbar');
 const oldEditor=host.querySelector(':scope > .lo188-habit-editor');
 const keepEditor=!resetEditor&&host===habitRenderedHost&&habitEditingId===habitRenderedEditingId&&oldEditor;
 const template=document.createElement('template');template.innerHTML=markup;
 const incomingEditor=template.content.querySelector('.lo188-habit-editor');
 if(keepEditor&&incomingEditor){
  const nodes=[...template.content.childNodes],at=nodes.indexOf(incomingEditor);
  for(const node of [...host.childNodes])if(node!==oldEditor&&node!==oldToolbar)node.remove();
  oldEditor.before(...nodes.slice(0,at));oldEditor.after(...nodes.slice(at+1));
 }else if(oldToolbar){
  for(const node of [...host.childNodes])if(node!==oldToolbar)node.remove();
  oldToolbar.after(template.content);
 }else host.replaceChildren(template.content);
 const currentCards=[...host.querySelectorAll('.lo32-habit[data-lo32-habit-id]')];
 for(const card of currentCards){
  const key=card.dataset.lo32HabitId,previous=priorOpen.get(key),detail=card.querySelector('.lo32-habit-details'),panel=card.querySelector('.lo33-evidence-panel');
  if(!previous||!detail||!panel||currentCards.filter(other=>other.dataset.lo32HabitId===key).length!==1)continue;
  detail.open=true;
  if(!previous.evidenceOpen){if(previous.detailFocused)detail.querySelector('summary')?.focus({preventScroll:true});continue}
  panel.open=true;
  if(previous.contents!==panel.innerHTML){
   const notice=document.createElement('p');notice.className='lo32-muted lo33-refresh-notice';notice.setAttribute('role','status');
   notice.textContent='Evidence changed. Review the updated details before confirming.';
   panel.querySelector('summary')?.after(notice);
  }
  if(previous.focused)panel.querySelector('summary')?.focus({preventScroll:true});
 }
 habitRenderedHost=host;habitRenderedMarkup=markup;habitRenderedEditingId=habitEditingId;habitRenderedDay=habitSelectedDate;
}
function saveHabit(form){
 const title=normal(form.elements.namedItem('title').value),category=normal(form.elements.namedItem('category').value);
 const everyDays=Number(form.elements.namedItem('everyDays').value);
 const matchText=normal(form.elements.namedItem('matchText').value).slice(0,80);
 const startDate=form.elements.namedItem('startDate').value;
 const targetMode=normal(form.elements.namedItem('targetMode').value);
 const rawAmount=form.elements.namedItem('targetAmount').value;
 const targetAmount=rawAmount===''?null:Number(rawAmount);
 const targetUnit=normal(form.elements.namedItem('targetUnit').value).slice(0,30);
 const autoComplete=!!form.elements.namedItem('autoComplete')?.checked;
 if(!title||title.length>80||!Number.isInteger(everyDays)||everyDays<1||everyDays>30||!habitCalendarDate(startDate)||
  !['completion','minutes','quantity'].includes(targetMode)||targetAmount!==null&&(!Number.isFinite(targetAmount)||targetAmount<=0||targetAmount>10000)||
  targetMode!=='completion'&&targetAmount===null||targetMode==='quantity'&&!targetUnit||autoComplete&&(!matchText||targetMode==='quantity'||/quit|avoid/i.test(category)))
  return alert('Check the habit name, interval and optional progress target.');
 const definitions=bridge()?.read().habitDefinitions||[],matches=habitEditingId===null?[]:definitions.filter(x=>x&&String(x.id)===String(habitEditingId));
 const prior=matches.length===1?matches[0]:null;
 if(habitEditingId!==null&&(!prior||JSON.stringify(prior)!==habitEditRevision))return alert('This habit changed or is no longer uniquely identifiable. Your draft is retained; review the saved habit before trying again.');
 if(!category&&!prior)return alert('Choose a habit type before saving.');
 const item={...(prior||{}),id:prior?prior.id:id(),title,category,everyDays,matchText,
  targetMode,targetAmount,targetUnit,startDate,createdAt:prior?.createdAt||Date.now(),autoComplete,
  autoSince:autoComplete?(prior?.autoComplete&&prior.autoSince||Date.now()):null};
 if(!category&&prior){if(Object.prototype.hasOwnProperty.call(prior,'category'))item.category=prior.category;else delete item.category}
 const goalSelect=form.elements.namedItem('habitGoalIdV1'),chosen=goalSelect?.value;
 if(chosen==='')delete item.habitGoalIdV1;
 else if(chosen==='__keep__'){if(!prior||!Object.prototype.hasOwnProperty.call(prior,'habitGoalIdV1'))return alert('The linked goal needs review. Your draft is retained.')}
 else if(typeof chosen==='string'&&chosen.startsWith('g:')){
  const goalId=chosen.slice(2),same=prior&&evidenceId(prior.habitGoalIdV1)===goalId,goals=read().goals,matching=Array.isArray(goals)?goals.filter(goal=>goal?.id!=null&&String(goal.id)===goalId):[];
  if(!same&&(matching.length!==1||exampleRecord(matching[0])||JSON.stringify(matching[0])!==goalSelect.selectedOptions[0]?.dataset.goalRevision))return alert('The selected goal changed or needs review. Your draft is retained.');
  item.habitGoalIdV1=same?prior.habitGoalIdV1:goalId;
 }else return alert('The linked goal needs review. Your draft is retained.');
 const result=bridge()?.saveReviewedHabitDefinition?.({id:item.id,previous:prior?habitEditRevision:'null',next:item});
 if(!result?.ok)return alert(result?.error||'Habit save verification is unavailable. Existing records were retained.');
 habitEditingId=null;habitEditRevision=null;habitUI({resetEditor:true});
}
function updateHabitCheck(idValue,day,evidence,expected,expectedDefinition){
 const b=bridge()?.read()||{},def=b.habitDefinitions?.find(x=>String(x.id)===String(idValue));
 if(!def)return {ok:false,error:'This habit no longer exists.'};
 if(typeof window.lifeosHabitIdentityIssue!=='function'||typeof bridge()?.saveReviewedHabitCheck!=='function')return {ok:false,error:'Habit safety checks are unavailable. Existing records were retained.'};
 let issue;try{issue=window.lifeosHabitIdentityIssue(idValue,day)}catch(_){return {ok:false,error:'Habit safety checks are unavailable. Existing records were retained.'}}
 if(typeof issue!=='string')return {ok:false,error:'Habit safety checks are unavailable. Existing records were retained.'};
 if(issue)return {ok:false,error:issue+' Existing records were retained.'};
 const current=(b.habitChecks||[]).find(c=>String(c.habitId)===String(idValue)&&c.date===day);
 if(!current&&!habitDue(def,day))return {ok:false,error:'This habit is not scheduled for this day.'};
 if(expected!==undefined&&JSON.stringify(current||null)!==expected)return {ok:false,error:'This habit changed. Review its current status and try again.'};
 if(expectedDefinition!==undefined&&JSON.stringify(def)!==expectedDefinition)return {ok:false,error:'This habit changed. Review its current settings and try again.'};
 let next;
 if(current?.done){
  // Retain the existing check and evidence when a user undoes a completion.
  // An explicit dismissal also prevents optional auto-completion from rechecking it.
  next={...current,done:false,previousCheckSource:current.checkSource||null,checkSource:current.checkSource==='auto-linked-evidence'?'auto-dismissed':'manual-dismissed',updatedAt:Date.now()};
 }else{
  next={...current,id:current?.id||id(),habitId:def.id,date:day,done:true,createdAt:current?.createdAt||Date.now(),checkSource:evidence?'linked-evidence':'manual',
   evidenceType:evidence?.sourceType||current?.evidenceType||null,evidenceSourceId:evidence?.sourceId||current?.evidenceSourceId||null,updatedAt:Date.now()};
 }
 const saved=bridge().saveReviewedHabitCheck({habitId:idValue,day,definition:JSON.stringify(def),previous:JSON.stringify(current||null),next});
 if(!saved?.ok)return saved||{ok:false,error:'Habit check could not be saved. Existing records were retained.'};
 try{habitUI()}catch(error){console.warn('Habit check saved but its view could not refresh.',error)}
 return {ok:true,done:next.done};
}
function toggleHabit(button){
 const {lo32Check:idValue,lo32CheckDay:day,lo32CheckRevision:expected,lo32CheckDefinition:definition}=button.dataset;
 if(day!==habitSelectedDate||typeof expected!=='string'||typeof definition!=='string')return alert('This habit changed. Review its current status and try again.');
 const result=updateHabitCheck(idValue,day,null,expected,definition);
 if(!result.ok)alert(result.error);
}
// Today invokes the same saved-check workflow with an exact stale-state check.
window.lifeosHabitToggleToday=(idValue,day,expected,expectedDefinition)=>{
 if(day!==local(Date.now())||typeof expected!=='string')return {ok:false,error:'The selected day changed. Refresh Today and try again.'};
 const records=bridge()?.read()||{},def=(records.habitDefinitions||[]).find(x=>String(x.id)===String(idValue));
 if(!def||!habitDue(def,day))return {ok:false,error:'This habit is no longer scheduled for today.'};
 if((records.habitChecks||[]).filter(c=>String(c.habitId)===String(idValue)&&c.date===day).length>1)return {ok:false,error:'Multiple checks exist for today. Review this habit in My Life.'};
 return updateHabitCheck(idValue,day,null,expected,expectedDefinition);
};
function ownShare(){
 const w=read(),b=bridge()?.read()||{};
 const since=local(Date.now()-6*86400000),today=local(Date.now());
 const workoutDays=new Set((w.workouts||[]).filter(x=>x.date>=since&&x.date<=today&&!x.seedBatch&&x.source!=='assumed-demo').map(x=>x.date)).size;
 const checkDays=new Set((b.habitChecks||[]).filter(x=>x.done&&x.date>=since&&x.date<=today).map(x=>x.date)).size;
 return {type:'lifeos-progress-card-v1',periodStart:since,periodEnd:today,workoutDays,habitDays:checkDays};
}
function safeShare(input){
 if(!input||typeof input!=='object'||input.type!=='lifeos-progress-card-v1')return null;
 const fields=['periodStart','periodEnd'];for(const k of fields)if(!/^\d{4}-\d{2}-\d{2}$/.test(String(input[k]||'')))return null;
 const now=local(Date.now());if(input.periodEnd>now||input.periodStart>input.periodEnd)return null;
 const nums=['workoutDays','habitDays'];for(const k of nums)if(!Number.isInteger(input[k])||input[k]<0||input[k]>7)return null;
 return {type:'lifeos-progress-card-v1',periodStart:input.periodStart,periodEnd:input.periodEnd,workoutDays:input.workoutDays,habitDays:input.habitDays};
}
function friendsUI(options={}){
 const host=$('lo32FriendHub');if(!host)return;
 // Other Friends modules own siblings in this hub; refreshing the local card
 // must not replace their panels, handlers, or unfinished forms.
 let content=host.querySelector('#lo32FriendContent');
 if(!content){content=document.createElement('div');content.id='lo32FriendContent';host.prepend(content)}
 if(!options.force&&content.contains(document.activeElement))return;
 const form=content.querySelector('#lo32FriendImport');
 const draft=!options.clearDraft&&form?{name:form.elements.namedItem('name').value,card:form.elements.namedItem('card').value}:null;
 const b=bridge()?.read()||{},people=b.friendShares||[];
 const yours=ownShare(),sorted=people.map(p=>({name:p.name,card:p.card,id:p.id})).concat([{name:'You',card:yours,id:'you'}]).sort((a,b)=>(b.card.workoutDays+b.card.habitDays)-(a.card.workoutDays+a.card.habitDays));
 content.innerHTML='<h3>Friends & progress sharing</h3><p class="lo32-muted">Private by default. Export only a weekly count summary, then import a card your friend chooses to share. No names, prayer records, notes, locations, or individual activities are sent automatically.</p>'+
 '<div class="lo32-own-share"><strong>My optional weekly progress card</strong><p>'+yours.workoutDays+' workout days · '+yours.habitDays+' habit-completion days (last 7 days)</p><button type="button" class="btn outline" id="lo32ExportShare">Download progress card</button></div>'+
 '<form id="lo32FriendImport"><label>Friend display name<input name="name" maxlength="60" required placeholder="Friend nickname"></label><label>Paste their shared progress-card JSON<textarea name="card" rows="3" maxlength="2000" required placeholder="Progress card shared by your friend"></textarea></label><button type="submit" class="btn primary">Add / update shared card</button></form>'+
 '<h4>Local leaderboard · self-reported shares</h4>'+
 '<div class="lo32-board">'+sorted.map((p,i)=>'<div class="lo32-board-row"><span>'+esc(String(i+1))+'. '+esc(p.name)+'</span><small>'+p.card.workoutDays+' workout days · '+p.card.habitDays+' habit days</small>'+(p.id==='you'?'':'<button type="button" data-lo32-friend-remove="'+esc(p.id)+'">Remove</button>')+'</div>').join('')+'</div>'+
 '<p class="lo32-muted">These cards are not verified and are not live synchronized. A real friends network with invitations, consent, account separation and revocation needs dedicated authentication and backend permissions.</p>';
 if(draft){const next=content.querySelector('#lo32FriendImport');next.elements.namedItem('name').value=draft.name;next.elements.namedItem('card').value=draft.card}
}
function exportShare(){
 const payload=JSON.stringify(ownShare(),null,2),blob=new Blob([payload],{type:'application/json'});
 const a=document.createElement('a'),u=URL.createObjectURL(blob);
 a.href=u;a.download='lifeos-weekly-progress-card.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000);
}
function importShare(form){
 const name=normal(form.elements.namedItem('name').value).slice(0,60);
 let card;try{card=safeShare(JSON.parse(form.elements.namedItem('card').value))}catch{}
 if(!name||!card)return alert('Use a valid progress card JSON and a display name.');
 const friends=bridge()?.read().friendShares||[],same=friends.find(x=>x.name.toLowerCase()===name.toLowerCase());
 const item={id:same?.id||id(),name,card,updatedAt:Date.now()};
 if(!bridge()?.mutate('friendShares','upsert',item))return alert('Friend card could not be saved.');
 friendsUI({force:true,clearDraft:true});
}
function setup(){
 const routines=$('personalActivityPanel');
 if(routines&&!habitsInstalled){
  habitsInstalled=true;
  const panel=document.createElement('section');panel.id='lo32HabitHub';panel.className='lo32-hub';panel.dataset.view='life';routines.after(panel);
  const tabGroup=$('loLifeSectionTabs');
  if(tabGroup&&!tabGroup.querySelector('[data-lo-life-section="habits"]')){
   const btn=document.createElement('button');btn.type='button';btn.dataset.loLifeSection='habits';btn.textContent='Habits';
   btn.setAttribute('aria-pressed','false');tabGroup.append(btn);
   btn.addEventListener('click',()=>{
    document.body.dataset.loLifeSection='habits';
    for(const target of ['personalActivityPanel','fitnessForm','mealForm']){
     const el=target==='personalActivityPanel'?$(target):$(target)?.closest('section.panel');
     el?.classList.add('lo-life-inactive');
    }
    for(const other of tabGroup.querySelectorAll('button'))other.setAttribute('aria-pressed',String(other===btn));
    $('loLifeVisual')?.setAttribute('hidden','');
    habitUI();panel.scrollIntoView({block:'start',behavior:'smooth'});
   });
   tabGroup.addEventListener('click',e=>{
    const selected=e.target.closest('[data-lo-life-section]');if(!selected||selected===btn)return;
    if(document.body.dataset.loLifeSection!=='habits')return;
   });
  }
  habitUI();
  panel.addEventListener('submit',e=>{if(e.target.id==='lo32HabitForm'){e.preventDefault();saveHabit(e.target)}});
  panel.addEventListener('change',e=>{if(e.target.id==='lo32HabitDate'){habitSelectedDate=e.target.value;habitUI()}});
  panel.addEventListener('click',e=>{
   const button=e.target.closest('button');if(!button)return;
   if(button.dataset.lo32Filter){if(['all','active','paused','confirmed'].includes(button.dataset.lo32Filter)){habitFilter=button.dataset.lo32Filter;habitListLimit=HABIT_LIST_PAGE;habitUI();panel.querySelector('[data-lo32-filter="'+habitFilter+'"]')?.focus({preventScroll:true})}return}
   if(button.hasAttribute('data-lo32-more')){const previous=habitListLimit;habitListLimit+=HABIT_LIST_PAGE;habitUI();panel.querySelectorAll('.lo32-habit-details > summary')[previous]?.focus({preventScroll:true});return}
   if(button.hasAttribute('data-lo32-fewer')){habitListLimit=HABIT_LIST_PAGE;habitUI();panel.querySelector('[data-lo32-more]')?.focus({preventScroll:true});return}
   if(button.dataset.lo32Pause){
    const message=text=>{const status=$('lo32HabitLifecycleStatus');if(status)status.textContent=text};
    const habitId=button.dataset.lo32Pause,expected=button.dataset.lo32PauseRevision,definitions=bridge()?.read()?.habitDefinitions;
    if(button.disabled||!button.isConnected||document.body.dataset.lifeosView!=='life'||document.body.dataset.loLifeSection!=='habits'||!Array.isArray(definitions)||typeof expected!=='string')return;
    const matches=definitions.filter(def=>def&&String(def.id)===habitId),def=matches.length===1?matches[0]:null;
    if(!def||evidenceId(def.id)===null||JSON.stringify(def)!==expected){message('This habit changed or needs review. Existing records were retained.');return}
    if(habitEditingId!==null&&String(habitEditingId)===habitId){message('Finish or cancel the habit edit before changing its pause status.');return}
    const now=Date.now(),api=window.LifeOSHabitLifecycleV1,current=api?.state?.(def,local(now));
    if(!current?.ok){message('Habit pause history needs review. Existing records were retained.');return}
    const next=api.transition(def,current.paused?'resume':'pause',now);
    if(!next?.ok){message(next?.reason||'Pause status could not be verified.');return}
    const result=bridge()?.saveReviewedHabitDefinition?.({id:def.id,previous:expected,next:next.next});
    if(!result?.ok){message(result?.error||'Pause status could not be saved. Existing records were retained.');return}
    habitUI();message(current.paused?'Habit resumed from today. Earlier paused days and confirmations are retained.':'Habit paused from today. Existing confirmations and plans are retained.');return;
   }
   if(button.hasAttribute('data-lo32-open-goals')){document.querySelector('#lifeosNavigation [data-view="goals"]')?.click();return}
   if(button.id==='lo33CancelHabitEdit'){habitEditingId=null;habitEditRevision=null;habitUI({resetEditor:true});return}
   if(button.dataset.lo33Edit){
    const matches=(bridge()?.read().habitDefinitions||[]).filter(x=>x&&String(x.id)===button.dataset.lo33Edit);
    if(matches.length!==1||evidenceId(matches[0].id)===null)return alert('This habit is no longer uniquely identifiable. Existing records were retained.');
    const def=matches[0];habitEditingId=def.id;habitEditRevision=JSON.stringify(def);habitUI({resetEditor:true});
    const form=$('lo32HabitForm'),set=(name,value)=>{const el=form?.elements.namedItem(name);if(el)el.value=value??''};
    set('title',def.title);set('category',typeof def.category==='string'?def.category:'');set('everyDays',def.everyDays);
    set('matchText',def.matchText);set('targetMode',def.targetMode||'completion');
    set('targetAmount',def.targetAmount);set('targetUnit',def.targetUnit);set('startDate',def.startDate||local(def.createdAt));
    const auto=form?.elements.namedItem('autoComplete');if(auto)auto.checked=!!def.autoComplete;
    form?.scrollIntoView({behavior:'smooth',block:'start'});return
   }
   if(button.dataset.lo32Check)toggleHabit(button);
   if(button.dataset.lo33Confirm){
    if(button.disabled)return;
    const habitId=button.dataset.lo33Confirm,day=button.dataset.lo33Day,expectedDef=button.dataset.lo33DefinitionRevision,expectedCheck=button.dataset.lo33CheckRevision,expectedEvidence=button.dataset.lo33EvidenceRevision;
    // Recheck the exact displayed habit, check and source before and after the
    // confirmation. A changed record or duplicate ID must never select another.
    const reviewed=()=>{
     if(day!==habitSelectedDate||typeof window.lifeosHabitIdentityIssue!=='function')return null;
     let issue;try{issue=window.lifeosHabitIdentityIssue(habitId,day)}catch(_){return null}if(typeof issue!=='string'||issue)return null;
     const b=bridge()?.read()||{},defs=Array.isArray(b.habitDefinitions)?b.habitDefinitions.filter(x=>String(x?.id)===habitId):[],checks=Array.isArray(b.habitChecks)?b.habitChecks.filter(x=>String(x?.habitId)===habitId&&x.date===day):[];
     if(defs.length!==1||checks.length>1)return null;const def=defs[0],existing=checks[0]||null;
     if(JSON.stringify(def)!==expectedDef||JSON.stringify(existing)!==expectedCheck||!habitDue(def,day))return null;
     const matches=evidenceSources(def,day).filter(x=>String(x.sourceId)===button.dataset.lo33Source&&x.sourceType===button.dataset.lo33SourceType);
     if(matches.length!==1||matches[0].identityIssue||JSON.stringify(matches[0])!==expectedEvidence)return null;
     return {def,existing,evidence:matches[0]};
    };
    let state=reviewed();if(!state)return alert('This habit or source changed or needs review. No records were changed.');
    if(state.evidence.simulated&&!confirm('This evidence is an assumed example, not a real tracked result. Link it to the habit anyway?'))return;
    const targetMessage=targetStatus(state.def,state.evidence);
    if(!confirm('Confirm this habit completed using '+state.evidence.origin+': '+state.evidence.title+'? '+targetMessage+'. This will not create new tracked time.'))return;
    state=reviewed();if(!state)return alert('This habit or source changed during confirmation. Review it again; no records were changed.');
    const {def,existing,evidence}=state;
    const newCheck={...existing,id:existing?.id||id(),habitId:def.id,date:day,done:true,createdAt:existing?.createdAt||Date.now(),
      checkSource:'linked-evidence',evidenceType:evidence.sourceType,evidenceSourceId:evidence.sourceId,evidenceSimulated:evidence.simulated};
    const saved=bridge()?.saveReviewedHabitCheck?.({habitId:def.id,day,definition:expectedDef,previous:expectedCheck,next:newCheck,sourceRevision:evidence.sourceRevision});
    if(!saved?.ok)return alert(saved?.error||'Evidence link was not saved.');
    habitUI();friendsUI();
   }
   if(button.dataset.lo32Remove){
    const habitId=button.dataset.lo32Remove,expected=button.dataset.lo32DefinitionRevision;
    const reviewed=()=>{const definitions=bridge()?.read()?.habitDefinitions;if(!Array.isArray(definitions)||typeof expected!=='string')return null;const matches=definitions.filter(x=>x&&String(x.id)===habitId);return matches.length===1&&evidenceId(matches[0].id)!==null&&JSON.stringify(matches[0])===expected?matches[0]:null};
    if(!reviewed())return alert('This habit changed or its identifier needs review. Existing records were retained.');
    if(!confirm('Delete this habit definition? Existing completion records remain private and stored.'))return;
    if(!button.isConnected||document.body.dataset.loLifeSection!=='habits'||!reviewed())return alert('This habit changed while being reviewed. Existing records were retained.');
    const result=bridge()?.saveReviewedHabitDefinition?.({id:habitId,previous:expected,next:null});
    if(!result?.ok)return alert(result?.error||'Habit deletion could not be verified. Existing records were retained.');
    habitUI();
   }
  });
 }
 const friendsParent=$('lo32HabitHub')||$('personalActivityPanel');
 if(friendsParent&&!$('lo32FriendHub')){
  const box=document.createElement('section');box.id='lo32FriendHub';box.className='lo32-hub';
  box.dataset.view='life';friendsParent.after(box);
  const tabGroup=$('loLifeSectionTabs');
  if(tabGroup&&!tabGroup.querySelector('[data-lo-life-section="friends"]')){
   const friendTab=document.createElement('button');friendTab.type='button';
   friendTab.dataset.loLifeSection='friends';friendTab.textContent='Friends';
   friendTab.setAttribute('aria-pressed','false');tabGroup.append(friendTab);
   friendTab.addEventListener('click',()=>{
    document.body.dataset.loLifeSection='friends';
    for(const target of ['personalActivityPanel','fitnessForm','mealForm']){
     const el=target==='personalActivityPanel'?$(target):$(target)?.closest('section.panel');
     el?.classList.add('lo-life-inactive');
    }
    for(const other of tabGroup.querySelectorAll('button'))other.setAttribute('aria-pressed',String(other===friendTab));
    $('loLifeVisual')?.setAttribute('hidden','');
    friendsUI();box.scrollIntoView({block:'start',behavior:'smooth'});
   });
  }
  friendsUI();
  box.addEventListener('click',e=>{
   if(e.target.id==='lo32ExportShare')exportShare();
   const button=e.target.closest('[data-lo32-friend-remove]');if(button){
    const entry=bridge()?.read().friendShares.find(p=>p.id===button.dataset.lo32FriendRemove);
    if(entry&&confirm('Remove this shared progress card?')&&bridge()?.mutate('friendShares','remove',entry))friendsUI({force:true});
   }
  });
  box.addEventListener('submit',e=>{if(e.target.id==='lo32FriendImport'){e.preventDefault();importShare(e.target)}});
 }
 timer();
 document.addEventListener('click',e=>{
  const sectionTab=e.target.closest('#loLifeSectionTabs [data-lo-life-section]');
  if(sectionTab&&sectionTab.dataset.loLifeSection!=='habits'){
   $('lo32HabitHub')?.classList.remove('lo32-habits-active');
  }else if(sectionTab&&sectionTab.dataset.loLifeSection==='habits'){
   $('lo32HabitHub')?.classList.add('lo32-habits-active');
  }
  if(e.target.closest('.lo79-minimize')){document.body.dataset.lo79TimerMinimized=String(document.body.dataset.lo79TimerMinimized!=='true');timer();return;}
  if(e.target.closest('.lo32-open-tracker'))document.querySelector('#lifeosNavigation [data-view="tracking"]')?.click();
  if(e.target.closest('#lifeosNavigation'))setTimeout(()=>{timer();habitUI();friendsUI()},100);
 });
 document.addEventListener('visibilitychange',()=>{timer();if(!document.hidden){habitUI();friendsUI()}});
 window.addEventListener('lifeos-v77-tracking-changed',()=>{const updated=syncAutomaticHabits();if(updated)habitUI()});
 window.addEventListener('lifeos-goal-changed',()=>habitUI());
 window.addEventListener('focus',()=>{if(syncAutomaticHabits())habitUI()});
 window.setInterval(timer,1000);
 window.setInterval(()=>{
  if(document.hidden)return;
  // Preserve unfinished form text and the currently focused input.
  const habitPanel=$('lo32HabitHub'),friendPanel=$('lo32FriendHub');
  if(document.body.dataset.loLifeSection==='habits'&&habitPanel&&!habitPanel.contains(document.activeElement))habitUI();
  if(document.body.dataset.loLifeSection==='friends'&&friendPanel&&!friendPanel.contains(document.activeElement))friendsUI();
 },60000);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',setup,{once:true});else setup();
})();
