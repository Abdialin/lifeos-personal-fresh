/* Plan Overview: read-only summaries with actions delegated to existing editors. */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.LifeOSPlanOverview=api;})(typeof globalThis!=='undefined'?globalThis:this,function(root){
'use strict';
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const key=t=>{const d=new Date(t);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')};
const clock=t=>new Date(t).toLocaleTimeString(undefined,{hour:'2-digit',minute:'2-digit',hour12:false});
const hours=ms=>(Math.round(ms/360000)/10).toLocaleString(undefined,{maximumFractionDigits:1})+'h';
const duration=ms=>{const m=Math.round(Math.max(0,ms)/60000);return m>=60?Math.floor(m/60)+'h'+(m%60?' '+m%60+'m':''):m+'m'};
const workloadDuration=ms=>ms>0&&ms<60000?'<1m':duration(ms);
const numeric=x=>(typeof x==='number'||typeof x==='string'&&!!x.trim())&&Number.isFinite(+x)&&Number.isFinite(new Date(+x).getTime());
const validPlan=p=>p&&numeric(p.startAt)&&numeric(p.endAt)&&+p.endAt>+p.startAt&&!['cancelled','skipped','deleted'].includes(String(p.status||'').trim().toLowerCase());
const realSession=s=>s&&s.status!=='discarded'&&!s.assumed&&!s.isExample&&!s.developmentExample&&!s.seedBatch&&s.notes!=='Synthetic Preview test record'&&!['development-starter','development-seed','assumed-demo','imported-example'].includes(s.source);
const intersects=(x,a,b)=>+x.startAt<b&&+x.endAt>a;
const validDate=s=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&key(new Date(s+'T12:00:00').getTime())===s;
// Older task records without a done field have historically meant open.
const knownTaskState=t=>t&&(!Object.prototype.hasOwnProperty.call(t,'done')||typeof t.done==='boolean');
const taskIdentityIssue=id=>{try{if(typeof root.lifeosTaskIdentityIssue!=='function')return 'Task checks are unavailable.';const result=root.lifeosTaskIdentityIssue(id);return typeof result==='string'?result:'Task checks are unavailable.'}catch(_){return 'Task checks are unavailable.'}};
function isoWeek(ms){const d=new Date(ms),u=new Date(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate()));u.setUTCDate(u.getUTCDate()+4-(u.getUTCDay()||7));const start=new Date(Date.UTC(u.getUTCFullYear(),0,1));return Math.ceil((((u-start)/86400000)+1)/7)}
function bounds(now){const d=new Date(now),today=new Date(d.getFullYear(),d.getMonth(),d.getDate()),monday=new Date(today);monday.setDate(today.getDate()-(today.getDay()+6)%7);const days=Array.from({length:8},(_,i)=>new Date(monday.getFullYear(),monday.getMonth(),monday.getDate()+i).getTime());return {today:+today,tomorrow:new Date(today.getFullYear(),today.getMonth(),today.getDate()+1).getTime(),days,start:days[0],end:days[7]}}
// The weekly count is read-only, but it must not certify ambiguous records as
// completed. IDs are compared in the same way as the existing habit editor.
function summarizeHabits(habitData,b,now){
 const rawDefinitions=habitData.habitDefinitions,rawChecks=habitData.habitChecks;
 const definitions=Array.isArray(rawDefinitions)?rawDefinitions:[],checks=Array.isArray(rawChecks)?rawChecks:[];
 const usable=value=>typeof value==='string'?!!value.trim():typeof value==='number'&&Number.isFinite(value)&&value!==0;
 const definitionIds=new Map(),checkIds=new Map(),pairs=new Map();
 let unavailable=(rawDefinitions!==undefined&&!Array.isArray(rawDefinitions))||(rawChecks!==undefined&&!Array.isArray(rawChecks));
 for(const item of definitions){if(!item||typeof item!=='object'||!usable(item.id)){unavailable=true;continue}const id=String(item.id);definitionIds.set(id,(definitionIds.get(id)||0)+1)}
 if([...definitionIds.values()].some(count=>count!==1))unavailable=true;
 for(const item of checks){
  if(!item||typeof item!=='object'){unavailable=true;continue}
  if(item.id!=null){const id=String(item.id);checkIds.set(id,(checkIds.get(id)||0)+1)}
  if(item.habitId!=null&&typeof item.date==='string'){const pair=JSON.stringify([String(item.habitId),item.date]);pairs.set(pair,(pairs.get(pair)||0)+1)}
  if(!validDate(item.date))unavailable=true;
 }
 const weekStart=key(b.start),weekEnd=key(b.end),today=key(now),checked=new Set();
 for(const item of checks){
  if(!item||typeof item!=='object'||!validDate(item.date)||item.date<weekStart||item.date>=weekEnd||item.date>today)continue;
  if(typeof item.done!=='boolean'){unavailable=true;continue}
  if(!item.done)continue;
  const id=String(item.id),habitId=String(item.habitId),pair=JSON.stringify([habitId,item.date]);
  if(!usable(item.id)||!usable(item.habitId)||checkIds.get(id)!==1||definitionIds.get(habitId)!==1||pairs.get(pair)!==1){unavailable=true;continue}
  checked.add(habitId);
 }
 const eligible=definitions.filter(item=>{
  if(!item||typeof item!=='object')return false;
  let active=false;
  for(const point of b.days.slice(0,7)){const day=key(point);if(day>today)break;let state;
   try{state=root.LifeOSHabitLifecycleV1?.state?.(item,day)??(item.habitPauseEventsV1===undefined?{ok:true,paused:false}:{ok:false})}catch(_){state={ok:false}}
   if(!state?.ok){unavailable=true;return true}if(!state.paused)active=true;
  }
  return active;
 });
 return {habits:{total:eligible.length,checked:eligible.filter(item=>checked.has(String(item.id))).length},habitValidationUnavailable:unavailable||!!root.lifeosTrackingCheckpointUnverified};
}
function build(workspace,now,analytics,habitData={}){
 const b=bounds(now),today=key(now),plans=(Array.isArray(workspace?.schedule)?workspace.schedule:[]).filter(validPlan),sessions=(Array.isArray(workspace?.sessions)?workspace.sessions:[]).filter(realSession),todos=(Array.isArray(workspace?.todos)?workspace.todos:[]).filter(t=>t&&typeof t==='object');
 let planTimesUnavailable=false,planTimeNoun='routine';try{
  if(workspace?.schedule!==undefined&&!Array.isArray(workspace.schedule))throw Error('Schedule unavailable');
  const active=(workspace?.schedule||[]).filter(p=>p&&typeof p==='object'&&!Array.isArray(p)&&!['cancelled','skipped','deleted'].includes(String(p.status||'').trim().toLowerCase()));
  const isRoutine=p=>typeof p.idealProposalId==='string'&&!!p.idealProposalId.trim();
  const locallyUnplaced=active.filter(p=>!numeric(p.startAt)||!numeric(p.endAt)||+p.endAt<=+p.startAt);
  const unplaced=typeof analytics?.unplacedPlans==='function'?analytics.unplacedPlans(workspace):locallyUnplaced;
  const routines=typeof analytics?.unplacedRoutinePlans==='function'?analytics.unplacedRoutinePlans(workspace):active.filter(isRoutine);
  if(!Array.isArray(unplaced)||!Array.isArray(routines))throw Error('Plan time validation unavailable');
  planTimesUnavailable=locallyUnplaced.length>0||unplaced.length>0||routines.length>0;planTimeNoun=locallyUnplaced.some(p=>!isRoutine(p))||unplaced.some(p=>!p||!isRoutine(p))?'plan':'routine';
 }catch(_){planTimesUnavailable=true;planTimeNoun='plan'}
 const todayPlans=plans.filter(p=>intersects(p,b.today,b.tomorrow)).sort((a,c)=>+a.startAt- +c.startAt);
 const next=todayPlans.find(p=>+p.startAt>now),todayTasks=todos.filter(t=>String(t.due||'').slice(0,10)===today).sort((a,c)=>String(a.startTime||a.dueTime||'99:99').localeCompare(String(c.startTime||c.dueTime||'99:99')));
 const lastDeadline=new Date(b.today);lastDeadline.setDate(lastDeadline.getDate()+7);const maxDate=key(+lastDeadline);
 const deadlines=todos.filter(t=>{const date=String(t.due||'').slice(0,10);return t.done!==true&&validDate(date)&&date<=maxDate}).sort((a,c)=>String(a.due).localeCompare(String(c.due))||String(a.dueTime||'99:99').localeCompare(String(c.dueTime||'99:99')));
 const weekPlans=plans.filter(p=>intersects(p,b.start,b.end)).sort((a,c)=>+a.startAt- +c.startAt),conflicts=[];
 for(let i=0;i<weekPlans.length;i++)for(let j=i+1;j<weekPlans.length&&+weekPlans[j].startAt<+weekPlans[i].endAt;j++){
  const a=weekPlans[i],c=weekPlans[j],from=Math.max(+a.startAt,+c.startAt,b.start),to=Math.min(+a.endAt,+c.endAt,b.end);
  if(to>from)conflicts.push({a,c,from,to});
 }
 const normalized={sessions,schedule:plans};
 const weekly=analytics.summarize(normalized,{start:b.start,end:b.end,now});
 const days=b.days.slice(0,7).map((start,i)=>({start,end:b.days[i+1],...analytics.summarize(normalized,{start,end:b.days[i+1],now})}));
 let planLinks=null;try{planLinks=analytics.planLinkIndex?.(workspace)||null}catch(_){/* Withhold linked outcomes when the index is unavailable. */}
 let linkValidationUnavailable=planTimesUnavailable;
 const ids=new Map();for(const plan of (Array.isArray(workspace?.schedule)?workspace.schedule:[]))if(plan?.id!=null&&String(plan.id).trim()){const id=String(plan.id);ids.set(id,(ids.get(id)||0)+1)}
 const uniquePlan=p=>{const id=p?.id,usable=typeof id==='string'?!!id.trim():typeof id==='number'&&Number.isFinite(id)&&id!==0;return usable&&ids.get(String(id))===1};
 const confirmed=weekPlans.filter(p=>{
  if(!uniquePlan(p)){linkValidationUnavailable=true;return false}
  const state=analytics.routineConfirmationState?.(p,now),manual=analytics.commitmentConfirmationState?.(p,now),audit=Array.isArray(p.planOutcomeAuditV1)?p.planOutcomeAuditV1:[],last=audit.at(-1);
  const reopened=last?.action==='commitment-reopen'&&p.status==='planned';
  const unknownManual=(typeof analytics.routineConfirmationState!=='function'&&last?.action==='routine-confirm')||(typeof analytics.commitmentConfirmationState!=='function'&&!reopened&&audit.some(entry=>entry?.action==='commitment-confirm'));
  let link=null;try{
   link=planLinks?.inspect(p);
   const missing=(!link&&p.sessionId!=null&&p.sessionId!==''),invalid=link&&!['none','activity-only','linked','ambiguous'].includes(link.status);
   if(missing||invalid||(link?.status==='linked'&&!link.session))linkValidationUnavailable=true;
  }catch(_){linkValidationUnavailable=true}
  const linked=link?.status==='linked'&&realSession(link.session)&&link.session.status==='finished';
  return (['completed','finished'].includes(p.status)&&state!=='stale'&&manual!=='stale'&&!unknownManual)||linked;
 }).length;
 const habitSummary=summarizeHabits(habitData,b,now);
 return {bounds:b,todayPlans,next,todayTasks,deadlines,weekPlans,conflicts,weekly,days,confirmed,linkValidationUnavailable,planTimesUnavailable,planTimeNoun,...habitSummary};
}
const paths={calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/>',task:'<rect x="4" y="4" width="16" height="16" rx="2"/><path d="m8 12 2.5 2.5L16 9"/>',chart:'<path d="M4 20V11m6 9V5m6 15v-7m4 7H2"/>',alert:'<path d="M12 3 2 20h20L12 3Zm0 6v5m0 3v.1"/>',flag:'<path d="M5 21V4m0 1c5-3 9 3 14 0v10c-5 3-9-3-14 0"/>',target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><path d="m12 12 8-8m-3 0h3v3"/>',plan:'<path d="M3 8h18M5 8v11h14V8M8 4v4m8-4v4M8 12h8m-8 4h5"/>',study:'<path d="m2 9 10-5 10 5-10 5L2 9Zm4 2v5c4 3 8 3 12 0v-5m3-1v6"/>',fitness:'<path d="M5 8 3 10l3 3 2-2m8-3 2-2 3 3-2 2M8 11l8-3m-8 3 3 3m5-6 3 3M4 13l2 2m12-8 2 2"/>',work:'<rect x="4" y="7" width="16" height="12" rx="2"/><path d="M9 7V5h6v2M4 12h16m-10 0v2h4v-2"/>',prayer:'<path d="M18 17A8 8 0 0 1 9 4a8 8 0 1 0 9 13Zm-2-12v4m-2-2h4"/>',food:'<path d="M5 3v7m-2-7v5c0 2 4 2 4 0V3m-2 7v11M17 3c-3 2-3 8 0 9v9m0-18v9"/>',time:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 2"/>'};
const icon=(name,cls='')=>'<span class="pov-icon '+cls+'" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+(paths[name]||paths.plan)+'</svg></span>';
const planIcon=p=>({'University':'study','Study':'study','Fitness':'fitness','Work & business':'work','Prayer':'prayer','Nutrition':'food'})[root.lifeosActivityClassification?.(p)?.group]||'plan';
const heading=(name,title,side='')=>'<div class="pov-card-head">'+icon(name)+'<h3>'+title+'</h3>'+side+'</div>';
const dateLabel=t=>new Date(t).toLocaleDateString(undefined,{weekday:'short',day:'numeric',month:'short'});
let host,query='',observer,taskFeedback='',lastMarkup=null;
function model(){const workspace=root.lifeosReadOnlyWorkspace?.()||{},habitData=root.lifeosSocialHabitBridge?.read?.()||{};return build(workspace,Date.now(),root.LifeOSUnifiedAnalytics,habitData)}
function render(force=false){
 if(!host||!root.LifeOSUnifiedAnalytics)return;
 const d=model(),today=key(Date.now()),matches=x=>!query||String(x||'').toLocaleLowerCase().includes(query);
 const plans=d.todayPlans.filter(p=>matches(p.name)),tasks=d.todayTasks.filter(t=>matches(t.name)),deadlines=d.deadlines.filter(t=>matches(t.name));
 const identityForTask=t=>taskIdentityIssue(t.id);
 const issueForTask=t=>!knownTaskState(t)?'Task completion status needs review.':identityForTask(t);
 const done=d.todayTasks.filter(t=>t.done===true).length,count=d.todayTasks.length,taskIssue=d.todayTasks.map(issueForTask).find(Boolean),progress=count?Math.round(done/count*100):0;
 const planRows=plans.slice(0,3).map(p=>'<button type="button" class="pov-plan-row" data-v137-activity="plan" data-v137-id="'+esc(p.id)+'">'+icon(planIcon(p),'pov-row-icon')+'<span><strong>'+esc(p.name||'Planned activity')+'</strong><small>'+(!d.planTimesUnavailable&&p===d.next?'Next · ':'')+clock(+p.startAt)+' – '+clock(+p.endAt)+'</small></span></button>').join('');
 const taskRows=tasks.slice(0,4).map(t=>{const issue=issueForTask(t),completed=t.done===true;return '<label class="pov-task-row"><input type="checkbox" data-pov-todo="'+esc(t.id)+'" data-pov-task-revision="'+esc(JSON.stringify(t))+'" '+(completed?'checked ':'')+(issue?'disabled title="'+esc(issue)+'" ':'')+'aria-label="'+(issue?'Review task: ':completed?'Mark open: ':'Complete: ')+esc(t.name)+'"><span><span class="'+(completed?'is-done':'')+'">'+esc(t.name)+'</span>'+(issue?'<small>Needs review</small>':'')+'</span></label>'}).join('');
 const top='<div class="pov-pair"><section class="pov-card">'+heading('calendar','Today’s Commitments','<button type="button" class="pov-text-button" data-v136-tab="calendar">All ›</button>')+(planRows||'<p class="pov-empty">'+(d.planTimesUnavailable?'Some saved '+d.planTimeNoun+' times need review.':query?'No matching commitments':'No commitments today')+'</p>')+(planRows&&d.planTimesUnavailable?'<p class="pov-empty">Some saved '+d.planTimeNoun+' times need review.</p>':'')+'</section><section class="pov-card">'+heading('task','Today’s Tasks','<span class="pov-muted">'+(taskIssue?'Review':done+' / '+count)+'</span>')+(taskRows||'<p class="pov-empty">'+(query?'No matching tasks':'No tasks due today')+'</p>')+'<div class="pov-progress-row"><div class="pov-progress" role="progressbar" aria-label="Tasks due today completed" aria-valuemin="0" aria-valuemax="100"'+(taskIssue?' aria-valuetext="Task progress needs review"':' aria-valuenow="'+progress+'"'+(count?'':' aria-valuetext="No tasks due today"'))+'><i style="width:'+(taskIssue?0:progress)+'%"></i></div><span>'+(taskIssue?'—':count?progress+'%':'—')+'</span></div><p class="pov-task-message" role="status">'+esc(taskFeedback||taskIssue||'')+'</p><button type="button" class="pov-text-button pov-task-link" data-v136-tab="tasks">View tasks ›</button></section></div>';
 const max=Math.max(1,...d.days.map(x=>Math.max(x.uniqueRecordedMs,d.planTimesUnavailable?0:x.uniquePlannedMs)));
 const bars=d.days.map(x=>{const active=key(x.start)===today,label=new Date(x.start).toLocaleDateString(undefined,{weekday:'short'}),desc=label+': '+hours(x.uniqueRecordedMs)+' recorded, '+(d.planTimesUnavailable?'planned time unavailable':hours(x.uniquePlannedMs)+' planned');return '<div class="pov-bar-day '+(active?'is-today':'')+'" title="'+esc(desc)+'"><small>'+(d.planTimesUnavailable?'—':hours(x.uniquePlannedMs))+'</small><div class="pov-bars"><i style="height:'+(x.uniqueRecordedMs/max*100)+'%"></i><i style="height:'+(d.planTimesUnavailable?0:x.uniquePlannedMs/max*100)+'%"></i></div><span>'+esc(label)+'</span></div>'}).join('');
 const dayValues=d.days.map(x=>'<tr data-pov-day="'+esc(key(x.start))+'"><th scope="row">'+esc(dateLabel(x.start))+'</th><td>'+esc(workloadDuration(x.uniqueRecordedMs))+'</td><td>'+(d.planTimesUnavailable?'Unavailable':esc(workloadDuration(x.uniquePlannedMs)))+'</td></tr>').join('');
 const chart='<section class="pov-card pov-workload">'+heading('chart','Weekly Workload','<span class="pov-muted">'+(d.planTimesUnavailable?'Planned time unavailable':hours(d.weekly.uniquePlannedMs)+' planned')+' · '+hours(d.weekly.uniqueRecordedMs)+' recorded</span>')+'<div class="pov-chart"><div class="pov-week-bars" role="img" aria-label="'+(d.planTimesUnavailable?'Unique recorded time for each day of this week; planned time unavailable':'Unique recorded and planned time for each day of this week')+'">'+bars+'</div><div class="pov-legend"><div><i></i>Recorded <b>'+hours(d.weekly.uniqueRecordedMs)+'</b></div><div><i></i>Planned <b>'+(d.planTimesUnavailable?'—':hours(d.weekly.uniquePlannedMs))+'</b></div><small>Overlaps counted once</small></div></div><details id="povWorkloadDetails" class="pov-workload-details"><summary><span>Show daily workload values</span></summary><table><thead><tr><th scope="col">Day</th><th scope="col">Recorded</th><th scope="col">Planned</th></tr></thead><tbody>'+dayValues+'</tbody></table><small>Unique time, rounded for display.</small></details></section>';
 const conflictRows=d.conflicts.slice(0,1).map(c=>'<button type="button" class="pov-conflict-row" data-v137-activity="plan" data-v137-id="'+esc(c.a.id)+'"><small>'+clock(c.from)+' – '+clock(c.to)+'</small><strong>'+esc(c.a.name||'Plan')+' vs '+esc(c.c.name||'Plan')+'</strong><span>Overlapping '+duration(c.to-c.from)+' · review ›</span></button>').join('');
 const deadlineRows=deadlines.slice(0,2).map(t=>{const identity=identityForTask(t),statusUnknown=!knownTaskState(t);return '<button type="button" class="pov-deadline-row" data-pov-task-edit="'+esc(t.id)+'" '+(identity?'disabled title="'+esc(identity)+'"':'')+'>'+icon('task','pov-row-icon')+'<span><strong>'+esc(t.name)+'</strong><small>'+esc(dateLabel(new Date(String(t.due).slice(0,10)+'T12:00:00').getTime()))+' · '+esc(t.priority||'normal')+(identity||statusUnknown?' · Needs review':'')+'</small></span><b>›</b></button>'}).join('');
 const deadlineIssue=d.deadlines.some(t=>!knownTaskState(t)||!!identityForTask(t));
 const middle='<div class="pov-pair"><section class="pov-card">'+heading('alert','Schedule Conflicts','<span class="pov-badge">'+(d.planTimesUnavailable?'—':d.conflicts.length)+'</span>')+(conflictRows||'<p class="pov-empty">'+(d.planTimesUnavailable?'Some '+d.planTimeNoun+' times need review.':'No overlapping plans this week.')+'</p>')+(d.conflicts.length>1?'<button type="button" class="pov-text-button" data-v136-tab="calendar">View calendar ›</button>':'')+'</section><section class="pov-card">'+heading('flag','Important Deadlines','<span class="pov-badge"'+(deadlineIssue?' aria-label="Deadline count needs review"':'')+'>'+(deadlineIssue?'—':d.deadlines.length)+'</span>')+(deadlineRows||'<p class="pov-empty">No upcoming deadlines.</p>')+(deadlines.length>2?'<button type="button" class="pov-text-button" data-v136-tab="tasks" aria-label="View all deadlines">View all deadlines ›</button>':'')+'</section></div>';
 const start=new Date(d.bounds.start),end=new Date(d.bounds.end-1),week='Week '+isoWeek(+start)+' · '+start.toLocaleDateString(undefined,{day:'numeric',month:'short'})+' – '+end.toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'});
 const summary='<section class="pov-card pov-summary">'+heading('target','Weekly Summary','<span class="pov-muted">'+esc(week)+'</span>')+'<div class="pov-summary-grid"><div><strong>'+(d.linkValidationUnavailable?'—':d.confirmed+' / '+d.weekPlans.length)+'</strong><small>'+(d.linkValidationUnavailable?'Plan confirmation unavailable':'Plans confirmed')+'</small></div><div><strong>'+hours(d.weekly.uniqueRecordedMs)+'</strong><small>Unique recorded</small></div><div><strong>'+(d.planTimesUnavailable?'—':hours(d.weekly.uniquePlannedMs))+'</strong><small>Unique planned</small></div><div'+(d.habitValidationUnavailable?' role="group" aria-label="Weekly habit total unavailable; saved habit records need review"':'')+'><strong>'+(d.habitValidationUnavailable?'—':d.habits.total?d.habits.checked+' / '+d.habits.total:'—')+'</strong><small>'+(d.habitValidationUnavailable?'Habits need review':'Habits checked')+'</small></div></div></section>';
 const markup=top+chart+middle+summary;
 // Background refreshes should not replace an identical, focused control.
 // Actions can still force a redraw to restore a rejected checkbox change.
 if(!force&&lastMarkup===markup&&host.childElementCount)return;
 const active=root.document.activeElement,previousDetails=host.querySelector('#povWorkloadDetails'),detailsOpen=!!previousDetails?.open,restoreFocus=previousDetails?.querySelector('summary')===active;
 // A data refresh can replace an otherwise unchanged focused control. Restore
 // it only when its exact markup still identifies one enabled visible control.
 const focusedMarkup=host.contains(active)&&active.matches?.('button,input,select,textarea,summary,a[href]')?active.outerHTML:null;
 host.innerHTML=markup;lastMarkup=markup;
 const details=host.querySelector('#povWorkloadDetails');if(details&&detailsOpen){details.open=true;details.querySelector('summary span').textContent='Hide daily workload values';if(restoreFocus)details.querySelector('summary').focus({preventScroll:true})}
 if(focusedMarkup&&!restoreFocus){const matches=[...host.querySelectorAll('button,input,select,textarea,summary,a[href]')].filter(node=>node.outerHTML===focusedMarkup&&!node.disabled&&node.getClientRects().length);if(matches.length===1)matches[0].focus({preventScroll:true})}
}
function nativeTask(id,action){return [...(root.document?.querySelectorAll('#todoList [data-todo-act="'+action+'"]')||[])].find(x=>String(x.dataset.todoId)===String(id))}
function init(){
 const workspace=root.document?.getElementById('v136Workspace');host=root.document?.getElementById('lifeosPlanOverview');if(!workspace||!host)return false;if(host.dataset.ready)return true;host.dataset.ready='true';
 workspace.addEventListener('click',event=>{
  if(event.target.closest('[data-pov-search-toggle]')){if(workspace.querySelector('[data-v136-tab="overview"]')?.getAttribute('aria-selected')!=='true')workspace.querySelector('[data-v136-tab="overview"]')?.click();const panel=workspace.querySelector('.pov-search');panel.hidden=!panel.hidden;if(!panel.hidden)workspace.querySelector('#povSearch')?.focus();else{query='';workspace.querySelector('#povSearch').value='';render()}return}
  if(event.target.closest('[data-pov-theme]')){root.document.querySelector('.lifeos-theme-toggle')?.click();workspace.querySelector('.pov-settings').open=false;return}
  if(event.target.closest('[data-pov-settings]')){workspace.querySelector('.pov-settings').open=false;const button=root.document.getElementById('lo14SettingsButton')||root.document.querySelector('.lifeos-settings-action');if(button)button.click();else workspace.querySelector('[data-v136-tab="more"]')?.click();return}
  const edit=event.target.closest('[data-pov-task-edit]');if(edit){workspace.querySelector('[data-v136-tab="tasks"]')?.click();if(root.LifeOSPlanConcept?.taskEditor)root.LifeOSPlanConcept.taskEditor(edit.dataset.povTaskEdit);else nativeTask(edit.dataset.povTaskEdit,'edit')?.click();return}
 });
 workspace.addEventListener('input',event=>{if(event.target.id==='povSearch'){query=event.target.value.trim().toLocaleLowerCase();render()}});
 workspace.addEventListener('toggle',event=>{if(event.target.id!=='povWorkloadDetails')return;const label=event.target.querySelector('summary span');if(label)label.textContent=event.target.open?'Hide daily workload values':'Show daily workload values'},true);
 workspace.addEventListener('change',event=>{const input=event.target.closest('[data-pov-todo]');if(!input)return;const id=input.dataset.povTodo,issue=taskIdentityIssue(id),result=issue?{ok:false,message:issue}:root.lifeosTaskToggle?.(id,input.dataset.povTaskRevision,input.checked);taskFeedback=result?.ok?'':result?.message||'Task action unavailable. No changes were saved.';render(true);root.requestAnimationFrame(()=>{const next=[...host.querySelectorAll('[data-pov-todo]')].find(x=>x.dataset.povTodo===id);if(next&&!next.disabled)next.focus({preventScroll:true})})});
 const refresh=()=>{if(root.document.body.dataset.lifeosView==='schedule')render()};
 for(const name of ['lifeos-v77-tracking-changed','lifeos-v74-records-changed','lifeos-v65-plan-committed','lifeos-v76-activation-changed'])root.addEventListener(name,refresh);
 root.document.querySelector('#lifeosNavigation [data-view="schedule"]')?.addEventListener('click',()=>root.setTimeout(refresh,50));
 for(const id of ['todoList','scheduleList']){const node=root.document.getElementById(id);if(node){observer??=new MutationObserver(refresh);observer.observe(node,{childList:true,subtree:true})}}
 root.document.addEventListener('visibilitychange',()=>{if(!root.document.hidden)refresh()});root.setInterval(()=>{if(!root.document.hidden)refresh()},60000);
 render();return true;
}
if(root.document){const boot=()=>{if(!init())root.setTimeout(boot,250)};if(root.document.readyState==='loading')root.document.addEventListener('DOMContentLoaded',boot,{once:true});else boot()}
return {build,bounds,render,init};
});
