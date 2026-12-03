/* LifeOS V6: read-only Goals and My Life visual summaries. Never updates workspace data. */
(function(){
'use strict';
const byId=id=>document.getElementById(id);
const escapeHtml=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const example=value=>!!(value?.seedBatch||value?.assumed||value?.isExample||value?.developmentExample)||value?.notes==='Synthetic Preview test record'||['development-starter','development-seed','assumed-demo','imported-example'].includes(value?.source);
const short=value=>Number(value.toFixed(1)).toLocaleString(undefined,{maximumFractionDigits:1});
const todayKey=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
let selectedRoutineDay=todayKey(new Date());
let lastLifeTarget=null,lastLifeEvidence=null,lastLifeDay=null;
function read(){try{return typeof window.lifeosReadOnlyWorkspace==='function'?window.lifeosReadOnlyWorkspace():null}catch(_){return null}}
function ranges(){
 const now=new Date(),monday=new Date(now.getFullYear(),now.getMonth(),now.getDate());
 monday.setDate(monday.getDate()-(monday.getDay()+6)%7);
 const weekEnd=new Date(monday);weekEnd.setDate(weekEnd.getDate()+7);
 const sevenStart=new Date(now.getFullYear(),now.getMonth(),now.getDate()-6);
 return {weekStart:monday.getTime(),weekEnd:weekEnd.getTime(),sevenStart:todayKey(sevenStart),sevenEnd:todayKey(now)};
}
function goalValue(goal,ws,from,to){
 const logs=ws.personalLogs||[],sessions=ws.sessions||[],workouts=ws.workouts||[];
 if(goal.category==='personal'){
  const api=window.LifeOSPersonalActivities;try{if(typeof api?.logsNeedReview!=='function'||api.logsNeedReview(ws.personalLogs,api.validDate)!==false)return null}catch(_){return null}
  const matches=logs.filter(x=>x&&typeof x.date==='string'&&x.category?.toLowerCase()===String(goal.match||'').trim().toLowerCase()&&(()=>{
   const time=new Date(x.date+'T12:00:00').getTime();return time>=from&&time<to;
  })());
  if(goal.unit!=='quantity')return matches.length;
  return matches.filter(x=>!goal.quantityUnit||String(x.unit||'').trim().toLowerCase()===String(goal.quantityUnit).trim().toLowerCase())
   .reduce((sum,x)=>sum+(x.quantity!==null&&x.quantity!==''&&Number.isFinite(Number(x.quantity))&&Number(x.quantity)>0?Number(x.quantity):0),0);
 }
 if(goal.category==='meals')return (ws.meals||[]).filter(x=>{const time=new Date(String(x.date||'')+'T12:00:00').getTime();return Number.isFinite(time)&&time>=from&&time<to;}).length;
 if(goal.category==='fitness'){
  const linked=new Map(sessions.map(s=>[s.id,s]));
  return workouts.filter(x=>{
   const session=x.sessionId?linked.get(x.sessionId):null;
   if(x.sessionId&&!session)return false;
   const timestamp=session?session.endAt:new Date(x.date+'T12:00:00').getTime();
   return Number.isFinite(timestamp)&&timestamp>=from&&timestamp<to;
  }).length;
 }
 const filtered=sessions.filter(s=>s.status==='finished'&&String(s.name||'').toLowerCase().includes(String(goal.match||'').toLowerCase())&&s.endAt>=from&&s.endAt<to);
 if(goal.unit!=='hours')return filtered.length;
 return filtered.reduce((sum,s)=>sum+(Array.isArray(s.segments)?s.segments.reduce((total,seg)=>{
  const a=Number(seg.start),b=Number(seg.end);return total+(Number.isFinite(a)&&Number.isFinite(b)&&b>a?(b-a)/3600000:0);
 },0):0),0);
}
function renderGoals(ws){
 const target=byId('loGoalsVisual');if(!target)return;
 const {weekStart,weekEnd}=ranges(),goals=Array.isArray(ws.goals)?ws.goals:[];
 const todos=Array.isArray(ws.todos)?ws.todos:[],open=todos.filter(x=>!x.done),done=todos.filter(x=>x.done);
 const cards=goals.slice(0,8).map(g=>{
  const special=['minutes','days'].includes(g.unit)||g.goalPeriodV1!==undefined&&g.goalPeriodV1!=='weekly'||g.goalDefinitionHistoryV1!==undefined||g.goalDeadlineV1!=null&&g.goalDeadlineV1!==''||['period','recurrence','frequency'].some(k=>g[k]!=null&&g[k]!==''&&!['week','weekly'].includes(String(g[k]).trim().toLowerCase())),value=special?null:goalValue(g,ws,weekStart,weekEnd),routineUnavailable=special||g.category==='personal'&&value===null,targetValue=Number(g.target),valid=Number.isFinite(targetValue)&&targetValue>0&&Number.isFinite(value);
  const progress=valid?Math.min(100,Math.max(0,value/targetValue*100)):0;
  const unit=g.unit==='quantity'?(g.quantityUnit||'units'):(g.unit||'sessions');
  return '<div class="lo-goal-row"><div class="lo-goal-row-head"><strong>'+escapeHtml(g.name)+'</strong><span>'+ (routineUnavailable?(special?'Open Goals for this counting rule':'Routine evidence unavailable'):valid?short(value)+' / '+short(targetValue)+' '+escapeHtml(unit):'Target unavailable')+'</span></div>'+(routineUnavailable?'':'<div class="lo-goal-track" role="progressbar" aria-label="'+escapeHtml(g.name)+' weekly goal progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+Math.round(progress)+'"><i style="width:'+progress.toFixed(1)+'%"></i></div>')+'</div>';
 }).join('');
 target.innerHTML='<div class="lo-visual-head"><div><span class="lo-eyebrow">Your direction</span><h2>Goals at a glance</h2><p>Current week · Recorded progress only</p></div><span class="lo-soft-chip">Review, not a score</span></div>'+
 '<div class="lo-kpi-row lo-kpi-actions"><button type="button" data-lo-jump="goalForm" aria-label="Jump to weekly goals"><span>Goals defined</span><strong>'+goals.length+'</strong><small>View goals ↗</small></button><button type="button" data-lo-jump="todoForm" aria-label="Jump to your tasks"><span>Open tasks</span><strong>'+open.length+'</strong><small>View tasks ↗</small></button><div><span>Completed tasks</span><strong>'+done.length+'</strong></div></div>'+
 '<div class="lo-goal-card"><h3>Weekly goal progress</h3>'+(cards||'<p class="lo-no-data">No goals yet. Create a goal below to see its progress here.</p>')+
 (goals.length>8?'<p class="lo-small-note">Showing 8 of '+goals.length+' goals. All goals remain available below.</p>':'')+
 '<p class="lo-small-note">Only logged activity counts. Missing records are unknown, not zero effort.</p></div>';
}
function renderLife(ws){
 const target=byId('loLifeVisual');if(!target)return;
 // Refreshes replace the visual dashboard. Keep keyboard focus on the same
 // routine day when it was focused, without pulling focus from another control.
 const active=document.activeElement;
 const focusedDay=target.contains(active)?active.closest('[data-lo-routine-day]')?.dataset.loRoutineDay:null;
 const {sevenStart,sevenEnd}=ranges(),savedLogs=ws.personalLogs,api=window.LifeOSPersonalActivities;
 let routineNeedsReview=true;try{if(typeof api?.logsNeedReview==='function')routineNeedsReview=api.logsNeedReview(savedLogs,api.validDate)!==false}catch(_){}
 const logs=(Array.isArray(savedLogs)?savedLogs:[]).filter(x=>x&&!example(x)&&typeof x.date==='string'&&x.date>=sevenStart&&x.date<=sevenEnd);
 const counts=new Map();for(const log of logs)counts.set(String(log.category||'Other'),(counts.get(String(log.category||'Other'))||0)+1);
 const top=[...counts].sort((a,b)=>b[1]-a[1]).slice(0,7),max=Math.max(1,...top.map(x=>x[1]));
 const bar=top.map(([name,count])=>'<div class="lo-life-row"><span>'+escapeHtml(name)+'</span><div class="lo-life-track"><i style="width:'+(count/max*100).toFixed(1)+'%"></i></div><strong>'+count+'</strong></div>').join('');
 const measuredSleep=logs.filter(x=>x.category==='Sleep'&&x.precision==='measured'&&Number.isFinite(x.minutes)&&x.minutes>=0);
 const estimatedSleep=logs.filter(x=>x.category==='Sleep'&&x.precision==='estimated'&&Number.isFinite(x.minutes)&&x.minutes>=0);
 const avg=arr=>arr.length?short(arr.reduce((sum,x)=>sum+x.minutes,0)/arr.length/60)+' h':'—';
 const uniqueDays=new Set(logs.map(x=>x.date)).size;
 const sleepLabel='Measured sleep average';
 const recent=items=>(items||[]).filter(x=>x&&!example(x)&&x.date>=sevenStart&&x.date<=sevenEnd);
 const cards=[['fitness','Fitness & body',recent(ws.workouts).length,'Workout records'],['nutrition','Nutrition & meals',recent(ws.meals).length,'Meal records'],['routines','Routines & habits',routineNeedsReview?'Review':logs.length,'Routine records'],['friends','Friends & challenges','↗','Manage challenges']];
 const overviewCards='<div class="lo-kpi-row lo-kpi-actions" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px">'+cards.map(([key,label,count,unit])=>'<button type="button" data-lo-life-jump="'+key+'"><span>'+label+'</span><strong>'+count+'</strong><small>'+unit+'</small></button>').join('')+'</div>';
 const today=new Date(),daily=[];
 for(let daysAgo=6;daysAgo>=0;daysAgo--){
  const date=new Date(today.getFullYear(),today.getMonth(),today.getDate()-daysAgo);
  const key=todayKey(date),entries=logs.filter(x=>x.date===key);
  daily.push({key,label:date.toLocaleDateString(undefined,{weekday:'short'}),dateLabel:date.toLocaleDateString(undefined,{weekday:'long',month:'short',day:'numeric'}),entries});
 }
 const selected=daily.find(x=>x.key===selectedRoutineDay)||daily[6];
 const maximum=Math.max(1,...daily.map(x=>x.entries.length));
 const rhythm='<div class="lo-life-rhythm-head"><strong>Seven-day routine rhythm</strong><span>Tap a day to explore</span></div>'+
 '<div class="lo-life-rhythm" role="group" aria-label="Recorded personal routine entries over seven days">'+daily.map(x=>
  '<button type="button" data-lo-routine-day="'+x.key+'" aria-pressed="'+(x.key===selected.key?'true':'false')+'" aria-label="'+escapeHtml(x.dateLabel)+': '+x.entries.length+' recorded routine entries"><strong>'+x.entries.length+'</strong><span class="lo-life-rhythm-track"><i style="height:'+(x.entries.length/maximum*100).toFixed(1)+'%"></i></span><span>'+escapeHtml(x.label)+'</span></button>'
 ).join('')+'</div>'+
 '<div class="lo-life-rhythm-detail" role="status" aria-live="polite"><strong>'+escapeHtml(selected.dateLabel)+' · '+selected.entries.length+' entries</strong>'+
 (selected.entries.length?'<p>'+escapeHtml([...new Set(selected.entries.map(x=>String(x.category||'Other')))].join(' · '))+'</p>':'<p>No personal entries recorded on this date. Missing logs are unknown.</p>')+'</div>';

 const quick='<div class="lo-goal-card"><h3>Quick logging</h3><div class="lo-kpi-row lo-kpi-actions" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px">'+[['fitness','fitnessForm','Log workout'],['nutrition','mealForm','Log meal'],['nutrition','lo25WaterForm','Log water'],['routines','personalLogForm','Log routine']].map(([key,id,label])=>'<button type="button" data-lo-life-jump="'+key+'" data-lo-life-target="'+id+'">'+label+'</button>').join('')+'</div></div>';
 // An unchanged refresh must not replace focused controls. A day choice only
 // changes the selected state and its detail; update those nodes in place.
 // The signature contains only fields used by this read-only presentation.
 const evidence=JSON.stringify([sevenStart,sevenEnd,routineNeedsReview,logs.map(x=>[x.date,x.category,x.precision,x.minutes]),recent(ws.workouts).length,recent(ws.meals).length]);
 const dayButtons=[...target.querySelectorAll('[data-lo-routine-day]')],dayDetail=target.querySelector('.lo-life-rhythm-detail');
 if(target===lastLifeTarget&&evidence===lastLifeEvidence&&routineNeedsReview&&target.querySelector('[data-lo-routine-review]'))return;
 if(target===lastLifeTarget&&evidence===lastLifeEvidence&&dayButtons.length===7&&dayDetail&&dayButtons.some(button=>button.dataset.loRoutineDay===selected.key)){
  for(const button of dayButtons){const pressed=button.dataset.loRoutineDay===selected.key?'true':'false';if(button.getAttribute('aria-pressed')!==pressed)button.setAttribute('aria-pressed',pressed)}
  if(lastLifeDay!==selected.key){
   const heading=document.createElement('strong'),detail=document.createElement('p');heading.textContent=selected.dateLabel+' · '+selected.entries.length+' entries';detail.textContent=selected.entries.length?[...new Set(selected.entries.map(x=>String(x.category||'Other')))].join(' · '):'No personal entries recorded on this date. Missing logs are unknown.';dayDetail.replaceChildren(heading,detail);
  }
  lastLifeDay=selected.key;return;
 }
 const routineContent=routineNeedsReview?'<div class="lo-goal-card" data-lo-routine-review><h3>Routine evidence unavailable</h3><p>Some saved routine logs need review; counts and averages may be incomplete. Keep the original data and verify a recovery backup.</p><button type="button" class="btn outline" style="min-height:44px" data-lo-life-jump="routines" data-lo-life-target="personalLogList">Review routine history</button></div>':
 '<div class="lo-kpi-row lo-kpi-actions"><button type="button" data-lo-life-jump="routines" aria-label="Open your routine records"><span>Personal logs</span><strong>'+logs.length+'</strong><small>View routines ↗</small></button><div><span>Days with logs</span><strong>'+uniqueDays+' <small>/ 7</small></strong></div><div><span>'+sleepLabel+'</span><strong>'+avg(measuredSleep)+'</strong></div></div>'+
 '<div class="lo-goal-card">'+rhythm+'<h3>Recorded routines by category</h3>'+(bar||'<p class="lo-no-data">No personal routine logs in the last seven dates. Add an entry below to populate this view.</p>')+
 '<p class="lo-small-note">Bars count log entries, not minutes or consistency. '+(estimatedSleep.length?'Estimated sleep average: '+avg(estimatedSleep)+'. ':'')+'Missing logs are unknown; this is not a recovery score.</p></div>';
 target.innerHTML='<div class="lo-visual-head"><div><span class="lo-eyebrow">Personal wellbeing</span><h2>My Life overview</h2><p>Last seven calendar days</p></div><span class="lo-soft-chip">Recorded evidence</span></div>'+overviewCards+quick+routineContent;
 lastLifeTarget=target;lastLifeEvidence=evidence;lastLifeDay=selected.key;
 if(focusedDay&&(document.activeElement===document.body||document.activeElement===document.documentElement)){
  const replacement=[...target.querySelectorAll('[data-lo-routine-day]')].find(button=>button.dataset.loRoutineDay===focusedDay);
  replacement?.focus({preventScroll:true});
 }
}
function init(){
 const nav=byId('lifeosNavigation'),main=document.querySelector('main.wrap'),anchor=byId('todayOverview');
 if(!nav||!main||!anchor||byId('loGoalsVisual'))return;
 for(const [id,view] of [['loGoalsVisual','goals'],['loLifeVisual','life']]){
  const section=document.createElement('section');section.id=id;section.className='lo-visual-dashboard';section.dataset.view=view;section.hidden=true;
  section.setAttribute('aria-label',view==='goals'?'Weekly goals visual summary':'Personal life visual summary');
  main.insertBefore(section,anchor);
 }
 function refresh(){
  const view=document.body.dataset.lifeosView;
  for(const id of ['loGoalsVisual','loLifeVisual']){
   const card=byId(id);if(!card)continue;
   card.hidden=card.dataset.view!==view||(id==='loLifeVisual'&&(document.body.dataset.loLifeSection||'overview')!=='overview');
  }
  if(view!=='goals'&&view!=='life')return;
  const ws=read();if(!ws)return;
  if(view==='goals')renderGoals(ws);else renderLife(ws);
 }
 document.addEventListener('click',event=>{
  const routine=event.target.closest('[data-lo-routine-day]');
  if(routine){selectedRoutineDay=routine.dataset.loRoutineDay;const workspace=read();if(workspace)renderLife(workspace);byId('loLifeVisual')?.querySelector('[data-lo-routine-day="'+selectedRoutineDay+'"]')?.focus();return;}
  const jump=event.target.closest('[data-lo-jump]');
  if(jump){
   const form=byId(jump.dataset.loJump),panel=form?.closest('section.panel');
   if(!panel)return;
   panel.scrollIntoView({behavior:'smooth',block:'start'});
   const toggle=panel.querySelector('[data-lo-form-toggle]');
   if(toggle&&toggle.getAttribute('aria-expanded')==='false')toggle.click();
   return;
  }
  const life=event.target.closest('[data-lo-life-jump]');
  if(life){
   const tab=document.querySelector('[data-lo-life-section="'+life.dataset.loLifeJump+'"]');
   tab?.click();
   if(life.dataset.loLifeTarget){setTimeout(()=>{window.LifeOSLifeNavigationV76?.choose(life.dataset.loLifeJump);window.LifeOSMyLifeV190?.openTarget(life.dataset.loLifeTarget)},180)}else tab?.scrollIntoView({behavior:'smooth',block:'center'});
  }
 });
 document.addEventListener('click',event=>{if(event.target.closest('[data-lo-life-section]'))setTimeout(refresh,80)});
 nav.addEventListener('click',()=>setTimeout(refresh,0));window.addEventListener('hashchange',()=>setTimeout(refresh,0));window.addEventListener('lifeos-goal-changed',refresh);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
 window.addEventListener('focus',refresh);
 document.addEventListener('click',event=>{if(event.target.closest('[data-todo-act],[data-delete],[data-personal-delete]'))setTimeout(refresh,70)});
 document.addEventListener('submit',event=>{if(event.target.closest('#goalForm,#personalLogForm,#todoForm,#fitnessForm'))setTimeout(refresh,70)});
 setInterval(()=>{if(!document.hidden)refresh()},30000);
 setTimeout(refresh,0);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
