/* My Life hub: navigation and read-only category evidence. Existing forms stay canonical. */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.LifeOSMyLifeHubV1=api;})(typeof globalThis!=='undefined'?globalThis:this,function(root){
'use strict';
const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const duration=ms=>{if(!Number.isFinite(ms)||ms<0)return 'Unavailable';if(ms>0&&ms<60000)return ms<1000?'<1s':Math.round(ms/1000)===60?'1m':Math.round(ms/1000)+'s';const minutes=Math.round(ms/60000);return minutes<60?minutes+'m':Math.floor(minutes/60)+'h'+(minutes%60?' '+minutes%60+'m':'')};
const example=value=>!!(value?.seedBatch||value?.assumed||value?.isExample||value?.developmentExample)||value?.notes==='Synthetic Preview test record'||['development-starter','development-seed','assumed-demo','imported-example'].includes(value?.source);
const dayKey=date=>[date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
const validDay=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(new Date(s+'T12:00:00Z').getTime())&&new Date(s+'T12:00:00Z').toISOString().slice(0,10)===s;
// The counts are observations of saved records, not measures of wellbeing or completion.
// Unknown dates or identities can belong to any period: withhold that group rather
// than quietly counting an incomplete subset. Original data is never changed.
function overviewModel(workspace,period='week',now=Date.now(),personal=root.LifeOSPersonalActivities,habits=null,validateHabit=null){
 const today=new Date(now);if(!Number.isFinite(today.getTime())||!workspace||typeof workspace!=='object')return null;
 const current=dayKey(today),monday=new Date(today.getFullYear(),today.getMonth(),today.getDate()-(today.getDay()+6)%7),start=period==='month'?dayKey(new Date(today.getFullYear(),today.getMonth(),1)):period==='all'?null:dayKey(monday);
 const groups={},combined=[];
 for(const name of ['workouts','meals','personalLogs']){
  const rows=workspace[name];let available=Array.isArray(rows),ids=new Set(),usable=[];
  if(available)for(const row of rows){
   if(!row||typeof row!=='object'||Array.isArray(row)){available=false;break}
   const id=row.id;
   if(typeof id==='string'&&id.trim()&&id===id.trim()){if(ids.has(id)){available=false;break}ids.add(id)}else if(!example(row)){available=false;break}
   if(example(row))continue;
   if(!validDay(row.date)){available=false;break}
   usable.push(row);
  }
  if(name==='personalLogs'&&available){try{available=typeof personal?.logsNeedReview==='function'&&personal.logsNeedReview(rows,personal.validDate)===false}catch(_){available=false}}
  const selected=available?usable.filter(x=>(start===null||x.date>=start)&&x.date<=current):[];
  groups[name]={available,count:available?selected.length:null};
  if(available)combined.push(...selected);
 }
 // Habit checks stay separate from personal logs and use the application's
 // existing identity guard, including collisions with example records.
 let habitAvailable=Array.isArray(habits?.habitDefinitions)&&Array.isArray(habits?.habitChecks),habitCount=0;
 if(habitAvailable)for(const check of habits.habitChecks){
  if(!check||typeof check!=='object'||Array.isArray(check)){habitAvailable=false;break}
  if(example(check))continue;
  if(!validDay(check.date)||typeof check.done!=='boolean'){habitAvailable=false;break}
  if(!check.done)continue;
  const defs=habits.habitDefinitions.filter(def=>def?.id!=null&&String(def.id)===String(check.habitId));
  if(defs.length===1&&example(defs[0]))continue;
  let issue;try{issue=typeof validateHabit==='function'?validateHabit(check.habitId,check.date):null}catch(_){issue=null}
  if(defs.length!==1||typeof issue!=='string'||issue){habitAvailable=false;break}
  if((start===null||check.date>=start)&&check.date<=current)habitCount++;
 }
 groups.habits={available:habitAvailable,count:habitAvailable?habitCount:null};
 const available=['workouts','meals','personalLogs'].every(name=>groups[name].available),days=[];
 if(available){for(let i=0;i<7;i++){const d=new Date(monday.getFullYear(),monday.getMonth(),monday.getDate()+i),key=dayKey(d);let count=0;for(const name of ['workouts','meals','personalLogs'])for(const row of workspace[name])if(!example(row)&&row.date===key&&key<=current)count++;days.push({key,label:d.toLocaleDateString(undefined,{weekday:'short'}),count,future:key>current})}}
 return {groups,days:available?days:null,daysWithRecords:available?new Set(combined.map(x=>x.date)).size:null,elapsedDays:period==='all'?null:period==='month'?today.getDate():(today.getDay()+6)%7+1};
}
const tiles=[['overview','Overview','overview'],['routines','Routines','calendar'],['fitness','Fitness','fitness'],['nutrition','Nutrition','nutrition'],['habits','Habits','habit'],['areas','Life Areas','layers'],['friends','Friends & challenges','friends'],['settings','Settings','settings']];
function glyph(name){const paths={overview:'<path d="M4 20v-6h3v6M10 20V9h3v11M16 20V4h3v16"/>',calendar:'<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 3v4m8-4v4M4 10h16m-11 4 2 2 4-4"/>',fitness:'<path d="M4 9v6M7 7v10m0-5h10m0-5v10m3-8v6"/>',nutrition:'<path d="M5 3v7a3 3 0 0 0 6 0V3M8 3v18M17 3c-2 2-2 7 0 9v9m0-18v9"/>',habit:'<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M10 3h4m5 2 2 2"/>',layers:'<path d="m12 3-9 5 9 5 9-5-9-5ZM3 12l9 5 9-5M3 16l9 5 9-5"/>',friends:'<circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M3 20v-2a6 6 0 0 1 12 0v2M15 14a5 5 0 0 1 6 5v1"/>',settings:'<circle cx="12" cy="12" r="3"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M19 5l-1.5 1.5m-11 11L5 19"/>'};return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(paths[name]||paths.overview)+'</svg>'}
function mount(){
 const doc=root.document,title=doc?.getElementById('lifeosViewTitle'),nav=doc?.getElementById('lifeosNavigation');if(!title||!nav||doc.getElementById('mlv1-app'))return;
 const host=doc.createElement('section');host.id='mlv1-app';host.setAttribute('aria-label','My Life');
 const menu='<details class="mlv1-menu"><summary aria-label="My Life actions">⋮</summary><div><button type="button" data-ml-action="theme">Change theme</button><button type="button" data-ml-action="refresh">Refresh display</button><button type="button" data-ml-action="guided">Guided setup</button><button type="button" data-ml-action="settings">Settings &amp; data</button>'+(doc.querySelector('header.top a.lo154-logout')?'<a href="/logout">Log out</a>':'')+'</div></details>';
 host.innerHTML='<div id="mlv1-timer-slot"></div><div id="mlv1-hub"><header class="mlv1-header"><div><small>LifeOS Personal</small><h1>My Life</h1><p>Manage your personal life, wellbeing and development.</p></div>'+menu+'</header><div class="mlv1-grid">'+tiles.map(([id,label,icon])=>'<button type="button" data-ml-open="'+id+'"><span class="mlv1-icon">'+glyph(icon)+'</span><strong>'+label+'</strong></button>').join('')+'</div></div><div id="mlv1-subbar" hidden><button type="button" data-ml-back aria-label="Back to My Life">‹ <span>My Life</span></button>'+menu+'</div><p class="mlv1-status" role="status" aria-live="polite" hidden></p><div id="mlv1-overview" hidden></div><div id="mlv1-routine-start" hidden></div><div id="mlv1-areas" hidden></div>';
 title.before(host);const hub=host.querySelector('#mlv1-hub'),bar=host.querySelector('#mlv1-subbar'),overview=host.querySelector('#mlv1-overview'),routineStart=host.querySelector('#mlv1-routine-start'),areas=host.querySelector('#mlv1-areas'),status=host.querySelector('.mlv1-status');let pane='hub',period='week',overviewSignature='',routineCandidates=new Map(),startBusy=false,routineLimit=8;
 const announce=message=>{status.hidden=!message;status.textContent=message||''};
 const renderAreas=()=>{let data=null;try{const w=root.lifeosReadOnlyWorkspace?.(),api=root.LifeOSInsightsLiveV1,now=Date.now(),start=api?.weekStart?.(now);if(!root.lifeosRecoveryBlocked&&!root.lifeosTrackingCheckpointUnverified&&api?.report&&Number.isFinite(start))data=api.report(w,{start,end:Math.max(now,start+1),now})}catch(_){}const rows=data?.available?data.categories.map(group=>'<button type="button" class="mlv1-area" data-ml-area="'+escape(group.name)+'"><span>'+glyph('layers')+'</span><strong>'+escape(group.name)+'</strong><small>'+escape(duration(group.recordedMs))+' recorded</small><b aria-hidden="true">›</b></button>').join(''):'';areas.innerHTML='<header class="mlv1-area-header"><h2 tabindex="-1">Life Areas</h2><p>Recorded activity categories this week.</p></header><section class="mlv1-area-list">'+(data?.available?(rows||'<p>No qualifying activity records this week. Unlogged time is unknown.</p>'):'<p>Activity evidence is unavailable or needs review. Saved records are unchanged.</p>')+'</section><p class="mlv1-note">Custom life areas and targets are not available here yet. Open a category to explore its recorded activity in Insights.</p>'};
 function renderOverview(){
  let data=null,weekly=null,goals=null;const now=Date.now(),needsRecovery=!!(root.lifeosRecoveryBlocked||root.lifeosTrackingCheckpointUnverified);
  try{
   const workspace=needsRecovery?null:root.lifeosReadOnlyWorkspace?.();data=overviewModel(workspace,period,now,root.LifeOSPersonalActivities,root.lifeosSocialHabitBridge?.read?.(),root.lifeosHabitIdentityIssue);
   const api=root.LifeOSInsightsLiveV1,start=api?.weekStart?.(now);if(Number.isFinite(start))weekly=api.report(workspace,{start,end:Math.max(now,start+1),now});
   goals=workspace?root.LifeOSInsightsV257?.goalsSummary?.(workspace):null;
  }catch(_){}
  const usableWeek=weekly?.available&&Array.isArray(weekly.records)&&weekly.records.every(record=>record.inspectable),connected={tracking:usableWeek?duration(weekly.uniqueMs)+' unique this week':'Activity evidence needs review',analytics:usableWeek?duration(weekly.overlapMs)+' overlap this week':'Activity evidence needs review',goals:goals?.available&&Array.isArray(goals.rows)?goals.rows.length+' measurable active goals':'Goal evidence needs review',schedule:'Open upcoming commitments'};
  const signature=JSON.stringify([period,data,connected,needsRecovery]);if(signature===overviewSignature)return;overviewSignature=signature;
  const active=overview.contains(doc.activeElement)?doc.activeElement:null,focusAttrs=['mlPeriod','mlJump','mlQuick','mlSection'],focusKey=focusAttrs.find(key=>active?.dataset[key]),focusValue=focusKey?active.dataset[focusKey]:null,focusDetails=!!active?.matches('.mlv1-connected summary'),detailsOpen=!!overview.querySelector('.mlv1-connected')?.open;
  const periods=[['week','This week'],['month','This month'],['all','All time']].map(([id,label])=>'<button type="button" data-ml-period="'+id+'" aria-pressed="'+(period===id)+'">'+label+'</button>').join('');
  const rows=[['fitness','Fitness','workouts'],['nutrition','Nutrition','meals'],['habits','Habits','habits'],['routines','Routines','personalLogs']].map(([id,label,key])=>{const group=data?.groups?.[key],unit=key==='habits'?(group?.count===1?'check':'checks'):(group?.count===1?'record':'records');return '<button type="button" data-ml-jump="'+id+'"><span>'+glyph(id==='routines'?'calendar':id==='habits'?'habit':id)+'</span><strong>'+label+'</strong><small>'+(group?.available?group.count+' '+unit:'Needs review')+'</small><b aria-hidden="true">›</b></button>'}).join('');
  const known=data?.daysWithRecords!==null&&data?.daysWithRecords!==undefined,ring=known&&data.elapsedDays?Math.round(100*data.daysWithRecords/data.elapsedDays):0;
  const ringLabel=known?String(data.daysWithRecords)+(data.elapsedDays?' / '+data.elapsedDays:''):'—';
  const max=data?.days?Math.max(1,...data.days.map(x=>x.count)):1;
  const bars=data?.days?data.days.map(day=>'<div class="mlv1-day'+(day.future?' future':'')+'" aria-label="'+escape(day.label)+': '+(day.future?'future day':day.count+' saved records')+'"><span>'+(day.future?'–':day.count)+'</span><i><b style="height:'+(day.count/max*100).toFixed(1)+'%"></b></i><small>'+escape(day.label)+'</small></div>').join(''):'<p class="mlv1-unavailable">Some saved records need review. The chart is unavailable; your data is unchanged.</p>';
  const quick=[['fitness','fitnessForm','Log workout','fitness'],['nutrition','mealForm','Log meal','nutrition'],['habits','lo188-habit-editor','Add habit','habit']].map(([section,id,label,icon])=>'<button type="button" data-ml-quick="'+section+'" data-ml-target="'+id+'">'+glyph(icon)+'<span>'+label+'</span></button>').join('')+'<button type="button" data-ml-start-routines>'+glyph('calendar')+'<span>Start routine</span></button>';
  overview.innerHTML='<header class="mlv1-overview-head"><h2 tabindex="-1">Overview</h2><p>Your saved personal records.</p></header>'+(needsRecovery?'<p class="mlv1-recovery" role="status">Saved data needs recovery review. Existing records remain unchanged; use the recovery warning to export a bundle.</p>':'')+'<div class="mlv1-period" role="group" aria-label="Overview period">'+periods+'</div><section class="mlv1-overview-summary"><div class="mlv1-ring" style="--mlv1-ring:'+ring+'%"><div><strong>'+ringLabel+'</strong><small>'+(known?'days with records':'Needs review')+'</small></div></div><div class="mlv1-overview-rows">'+rows+'</div></section><p class="mlv1-note">Days with a workout, meal or routine record. Missing records are unknown, not a wellbeing score.</p><section class="mlv1-overview-chart"><h3>Saved records this week</h3><div class="mlv1-bars" role="group" aria-label="Saved personal records by day this week">'+bars+'</div></section><section class="mlv1-quick"><h3>Quick actions</h3><div>'+quick+'</div><button type="button" class="mlv1-routine-log" data-ml-quick="routines" data-ml-target="personalLogForm">Log a past routine ›</button></section><button type="button" class="mlv1-detail" data-ml-detail>Detailed personal history and charts <span aria-hidden="true">›</span></button><details class="mlv1-connected"><summary>Connected sections</summary><div>'+[['tracking','Track'],['goals','Goals'],['analytics','Insights'],['schedule','Plan']].map(([id,label])=>'<button type="button" data-ml-section="'+id+'"><span><strong>'+label+'</strong><small>'+escape(connected[id])+'</small></span><b aria-hidden="true">›</b></button>').join('')+'</div></details>';
  const disclosure=overview.querySelector('.mlv1-connected');if(disclosure&&detailsOpen)disclosure.open=true;
  const replacement=focusKey?[...overview.querySelectorAll('button')].find(node=>node.dataset[focusKey]===focusValue):focusDetails?overview.querySelector('.mlv1-connected summary'):null;replacement?.focus({preventScroll:true});
 }
 // A routine is started only from an existing scheduled routine, through the
 // same confirmation and guarded save path used by Today. Never start a timer
 // merely by opening this read-only picker.
 function renderRoutineStart(){
  routineCandidates=new Map();let workspace=null,index=null;const blocked=!!(root.lifeosRecoveryBlocked||root.lifeosTrackingCheckpointUnverified),now=Date.now();
  try{if(!blocked)workspace=root.lifeosReadOnlyWorkspace?.();if(Array.isArray(workspace?.schedule)&&Array.isArray(workspace?.sessions))index=root.LifeOSUnifiedAnalytics?.planLinkIndex?.(workspace)}catch(_){}
  const available=Array.isArray(workspace?.schedule)&&Array.isArray(workspace?.sessions),ids=new Map();
  if(available)for(const p of workspace.schedule){const id=p?.id;if(id!=null&&String(id).trim())ids.set(String(id),(ids.get(String(id))||0)+1)}
  const stamp=value=>(typeof value==='number'||typeof value==='string'&&!!value.trim())&&Number.isFinite(Number(value))&&Number.isFinite(new Date(Number(value)).getTime())?Number(value):NaN;
  const routines=available?workspace.schedule.filter(p=>p&&typeof p==='object'&&!example(p)&&p.idealProposalId!=null&&p.idealProposalId!==''):[],statusNeedsReview=routines.some(p=>typeof p.idealProposalId!=='string'||!p.idealProposalId.trim()||!['planned','started','finished','completed','skipped','cancelled','deleted'].includes(p.status));
  const candidates=routines.filter(p=>p.status==='planned'&&typeof p.idealProposalId==='string'&&p.idealProposalId.trim()),invalidTime=candidates.some(p=>!Number.isFinite(stamp(p.startAt))||!Number.isFinite(stamp(p.endAt))||stamp(p.endAt)<=stamp(p.startAt));
  const plans=candidates.filter(p=>Number.isFinite(stamp(p.startAt))&&Number.isFinite(stamp(p.endAt))&&stamp(p.endAt)>stamp(p.startAt)&&stamp(p.endAt)>now).sort((a,b)=>stamp(a.startAt)-stamp(b.startAt));
  const rows=plans.slice(0,routineLimit).map(p=>{
   const id=p.id,usable=typeof id==='string'?!!id.trim():typeof id==='number'&&Number.isFinite(id)&&id!==0;let link=null;try{link=index?.inspect?.(p)}catch(_){}
   const safe=usable&&ids.get(String(id))===1&&link?.status==='none'&&typeof root.lifeosConfirmTodayStartPlan==='function';
   if(safe)routineCandidates.set(String(id),JSON.stringify(p));
   const when=new Date(Number(p.startAt)).toLocaleString(undefined,{weekday:'short',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});
   return '<div class="mlv1-routine-row"><div><strong>'+escape(String(p.name||'Unnamed routine'))+'</strong><small>'+escape(when)+'</small>'+(safe?'':'<small>Start unavailable: plan or activity link needs review.</small>')+'</div><button type="button" data-ml-start-id="'+escape(String(id??''))+'" '+(safe?'':'disabled')+' aria-label="Start '+escape(String(p.name||'routine'))+'">Start</button></div>';
  }).join('');
  routineStart.innerHTML='<header class="mlv1-overview-head"><h2 tabindex="-1">Start a routine</h2><p>Choose a scheduled routine. Starting it records an activity; other timers continue.</p></header>'+(available?((invalidTime||statusNeedsReview?'<p class="mlv1-routine-empty">Some routine details need review before they can be started.</p>':'')+(rows||(!invalidTime&&!statusNeedsReview?'<p class="mlv1-routine-empty">No upcoming scheduled routines. Create or review a routine in your plans.</p>':''))):'<p class="mlv1-routine-empty">Scheduled routines are unavailable or need recovery review. No activity was started.</p>')+(available&&plans.length>routineLimit?'<button type="button" class="mlv1-routine-more" data-ml-start-more>Show more routines ('+(plans.length-routineLimit)+' remaining)</button>':'')+'<div class="mlv1-routine-actions"><button type="button" data-ml-jump="routines">Open routines</button><button type="button" data-ml-overview-back>Back to overview</button><button type="button" data-ml-section="tracking">Open Track</button></div>';
 }
 function show(next){pane=next;doc.body.dataset.mlv1Pane=next;hub.hidden=next!=='hub';bar.hidden=next==='hub';overview.hidden=next!=='overview';routineStart.hidden=next!=='start';areas.hidden=next!=='areas';announce('');if(next==='areas')renderAreas();if(next==='overview')renderOverview();if(next==='start')renderRoutineStart();root.lifeosPlaceOngoingTimer?.();}
 const openLegacy=key=>{const tab=doc.querySelector('#loLifeSectionTabs [data-lo-life-section="'+key+'"]');if(!tab){announce('This section is still loading or unavailable.');return}show('legacy');tab.click();root.LifeOSLifeNavigationV76?.choose?.(key);root.scrollTo?.({top:0,behavior:'instant'});bar.querySelector('[data-ml-back]')?.focus({preventScroll:true});};
 const wrapRoute=()=>{const api=root.LifeOSLifeNavigationV76,original=api?.choose;if(typeof original!=='function'||original.__mlv1Wrapped)return;function route(key){const result=original.apply(this,arguments);if(doc.body.dataset.lifeosView==='life'&&['overview','routines','fitness','nutrition','habits','friends'].includes(key))show('legacy');return result}route.__mlv1Wrapped=true;api.choose=route};
 function openCategory(category){const button=doc.querySelector('#lifeosNavigation [data-view="analytics"]');if(!button){announce('Insights is unavailable.');return}button.click();let attempts=0;const open=()=>{if(doc.body.dataset.lifeosView!=='analytics')return;const list=doc.querySelector('#ilv1-app [data-ilv-activities]');if(!list){if(attempts++<20)root.setTimeout(open,100);return}list.click();const categoryButton=[...doc.querySelectorAll('#ilv1-app [data-ilv-category]')].find(n=>n.dataset.ilvCategory===category);categoryButton?.click()};root.setTimeout(open,0)}
 host.addEventListener('click',async event=>{const target=event.target.closest('button');if(!target||!host.contains(target))return;
  if(target.dataset.mlOpen){const key=target.dataset.mlOpen;if(key==='overview'){show('overview');root.scrollTo?.({top:0,behavior:'instant'});overview.querySelector('h2')?.focus?.({preventScroll:true})}else if(key==='areas'){show('areas');root.scrollTo?.({top:0,behavior:'instant'});host.querySelector('#mlv1-areas h2')?.focus?.({preventScroll:true})}else if(key==='settings'){const button=doc.getElementById('lo14SettingsButton');if(button)button.click();else announce('Settings are unavailable.')}else openLegacy(key);return}
  if(target.hasAttribute('data-ml-start-routines')){routineLimit=8;show('start');root.scrollTo?.({top:0,behavior:'instant'});routineStart.querySelector('h2')?.focus({preventScroll:true});return}
  if(target.hasAttribute('data-ml-start-more')){routineLimit+=8;renderRoutineStart();(routineStart.querySelector('[data-ml-start-more]')||routineStart.querySelector('h2'))?.focus({preventScroll:true});announce('More scheduled routines are shown.');return}
  if(target.hasAttribute('data-ml-overview-back')){show('overview');root.scrollTo?.({top:0,behavior:'instant'});overview.querySelector('h2')?.focus({preventScroll:true});return}
  if(target.hasAttribute('data-ml-start-id')){
   if(startBusy||target.disabled)return;const id=target.dataset.mlStartId,expected=routineCandidates.get(id);let current=null;
   try{const w=root.lifeosReadOnlyWorkspace?.(),rows=(w?.schedule||[]).filter(p=>p?.id!=null&&String(p.id)===id);if(rows.length===1&&JSON.stringify(rows[0])===expected&&!example(rows[0]))current=rows[0]}catch(_){}
   if(!current||typeof root.lifeosConfirmTodayStartPlan!=='function'||root.lifeosRecoveryBlocked||root.lifeosTrackingCheckpointUnverified){renderRoutineStart();announce('This routine changed or cannot be verified. No activity was started.');return}
   startBusy=true;target.disabled=true;let result;try{result=await root.lifeosConfirmTodayStartPlan(current.id,expected)}catch(_){result={ok:false,message:'Start confirmation is unavailable. No activity was started.'}}finally{startBusy=false}
   if(doc.body.dataset.lifeosView==='life'&&pane==='start'){renderRoutineStart();announce(result?.ok?'Routine started. Open Track to manage it.':result?.cancelled?'No activity was started.':result?.message||'The routine could not be started. Review it before trying again.');const replacement=[...routineStart.querySelectorAll('[data-ml-start-id]')].find(button=>button.dataset.mlStartId===id&&!button.disabled);(replacement||routineStart.querySelector('h2'))?.focus({preventScroll:true});root.lifeosPlaceOngoingTimer?.()}return;
  }
  if(target.dataset.mlPeriod){period=target.dataset.mlPeriod;renderOverview();return}
  if(target.dataset.mlJump){openLegacy(target.dataset.mlJump);return}
  if(target.dataset.mlQuick){const section=target.dataset.mlQuick,id=target.dataset.mlTarget;openLegacy(section);root.setTimeout(()=>{if(doc.body.dataset.lifeosView==='life'&&doc.body.dataset.mlv1Pane==='legacy'&&!root.LifeOSMyLifeV190?.openTarget?.(id))announce('This editor is still loading or unavailable.')},180);return}
  if(target.hasAttribute('data-ml-detail')){openLegacy('overview');return}
  if(target.dataset.mlSection){doc.querySelector('#lifeosNavigation [data-view="'+target.dataset.mlSection+'"]')?.click();return}
  if(target.hasAttribute('data-ml-back')){show('hub');root.scrollTo?.({top:0,behavior:'instant'});host.querySelector('[data-ml-open="overview"]')?.focus({preventScroll:true});return}
  if(target.dataset.mlArea){openCategory(target.dataset.mlArea);return}
  if(target.dataset.mlAction){const action=target.dataset.mlAction,selector={theme:'.lifeos-theme-toggle',refresh:'#lifeosManualRefreshV273',guided:'#lo81-open',settings:'#lo14SettingsButton'}[action],control=selector&&doc.querySelector(selector);const menu=target.closest('details'),summary=menu.querySelector('summary');menu.open=false;if(control){control.click();if(action==='theme')summary.focus({preventScroll:true})}else announce('This action is unavailable.');return}
 });
 nav.addEventListener('click',event=>{const button=event.target.closest('[data-view]');if(!button)return;if(button.dataset.view==='life')show('hub')});
 doc.addEventListener('click',event=>{const tab=event.target.closest('#loLifeSectionTabs [data-lo-life-section]');if(tab&&doc.body.dataset.lifeosView==='life')show('legacy')});
 for(const name of ['lifeos-v77-tracking-changed','lifeos-v74-records-changed','lifeos-goal-changed'])root.addEventListener?.(name,()=>{if(doc.body.dataset.lifeosView==='life'&&pane==='areas')renderAreas();if(doc.body.dataset.lifeosView==='life'&&pane==='overview')renderOverview()});
 root.addEventListener('focus',()=>{if(doc.body.dataset.lifeosView==='life'&&pane==='overview')renderOverview()});root.setInterval(()=>{if(!doc.hidden&&doc.body.dataset.lifeosView==='life'&&pane==='overview')renderOverview()},30000);
 wrapRoute();root.setTimeout(wrapRoute,1000);root.addEventListener('load',wrapRoute,{once:true});show('hub');
}
if(root.document){if(root.document.readyState==='loading')root.document.addEventListener('DOMContentLoaded',mount,{once:true});else mount()}
return Object.freeze({mount,duration,overviewModel});
});
