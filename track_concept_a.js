
/* LifeOS Track Concept A: one isolated presentation, no duplicate data store. */
(function(){
'use strict';
if(window.__lifeosConceptAIndependent)return;
window.__lifeosConceptAIndependent=true;
const $=id=>document.getElementById(id);
const e=(tag,cls,textValue)=>{
 const node=document.createElement(tag);
 if(cls)node.className=cls;
 if(textValue!==undefined)node.textContent=textValue;
 return node;
};
const state={tab:'live',historyPeriod:'week',historyMonth:localMonthKey(new Date()),historyAnchor:localKey(new Date()),historyFrom:localKey(new Date()),historyTo:localKey(new Date()),historyDraftFrom:localKey(new Date()),historyDraftTo:localKey(new Date()),historyCategory:'',historyActivity:'',historyTag:'',historyOrder:'newest',historyPage:0,reviewPeriod:'week',reviewGrouping:'category',query:'',history:[],lastHistory:0,lastReview:0};
let shell,dialog,dialogBody,previousFocus,selectedGap=null,selectedMove=null,selectedPlanRepair=null,navAnchor=null,gapDraftBaseline=null,moveDraftBaseline=null,planRepairDraftBaseline=null,routineDraftBaseline=null,routineEditing=null,routineShowAll=false,dialogVersion=0,transitionPending=false;
let manualMode='single',manualBatch=[],manualBatchBaseline=null,manualBatchPending=false;
const finishPending=new Map();
const localInput=ms=>{const d=new Date(ms);return new Date(ms-d.getTimezoneOffset()*60000).toISOString().slice(0,23)};
function htmlEscape(value){return String(value==null?'':value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function durationMs(text){
 const t=String(text||'').trim().toLowerCase();let minutes=0;
 const h=t.match(/(\d+(?:\.\d+)?)\s*h/),m=t.match(/(\d+(?:\.\d+)?)\s*m(?!s)/);
 if(h||m)minutes=(h?Number(h[1])*60:0)+(m?Number(m[1]):0);
 else if(/^\d+:\d+(?::\d+)?$/.test(t)){const units=t.split(':').map(Number);minutes=(units.length===3?units[0]*60+units[1]+units[2]/60:units[0]*60+units[1]);}
 return Math.max(0,minutes*60000);
}
function durationLabel(ms){
 if(!Number.isFinite(ms)||ms<=0)return '0m';
 if(ms<1000)return '<1s';
 if(ms<60000)return exactDuration(ms);
 const mins=Math.round(ms/60000);
 return ((mins>=60?Math.floor(mins/60)+'h ':'')+(mins%60?mins%60+'m':mins<60?'0m':'')).trim();
}
function categoryShare(ms,total){
 if(!(total>0))return '—';
 const rounded=Math.round(ms/total*100);
 if(ms>0&&rounded===0)return '<1%';
 if(ms<total&&rounded>=100)return '>99%';
 return rounded+'%';
}
function exactDuration(ms){
 const n=Math.max(0,Math.round(ms/1000));const hours=Math.floor(n/3600),minutes=Math.floor(n/60)%60,seconds=n%60;
 if(ms>0&&n===0)return '<1s';
 return [hours?hours+'h':'',minutes?minutes+'m':'',seconds||(!hours&&!minutes)?String(seconds)+'s':''].filter(Boolean).join(' ');
}
function gapOffsetLabel(value){
 const minutes=-new Date(value).getTimezoneOffset(),sign=minutes<0?'-':'+',absolute=Math.abs(minutes);
 return 'UTC'+sign+String(Math.floor(absolute/60)).padStart(2,'0')+':'+String(absolute%60).padStart(2,'0');
}
function gapClockChangeDay(day){return !!day&&(day.end-day.start!==86400000||new Date(day.start).getTimezoneOffset()!==new Date(day.end-1).getTimezoneOffset())}
function clockChangeAt(value){
 if(!Number.isFinite(value))return false;
 const start=new Date(value);start.setHours(0,0,0,0);const end=new Date(start);end.setDate(end.getDate()+1);
 return gapClockChangeDay({start:start.getTime(),end:end.getTime()});
}
function gapClock(value,seconds,showOffset){return new Date(value).toLocaleTimeString(undefined,{hour:'2-digit',minute:'2-digit',...(seconds?{second:'2-digit'}:{})})+(showOffset?' '+gapOffsetLabel(value):'')}
// A local datetime can occur twice when clocks go back, or not at all when
// they go forward. Never silently substitute the browser's preferred offset.
function gapLocalOccurrences(value){
 if(!value)return [];
 const parsed=new Date(value),at=parsed.getTime();if(!Number.isFinite(at))return [];
 try{if(!localInput(at).startsWith(value))return []}catch(_){return []}
 const day=new Date(at);day.setHours(0,0,0,0);const offsets=new Set();
 for(let n=-48;n<=96;n++)offsets.add(new Date(day.getTime()+n*1800000).getTimezoneOffset());
 const current=parsed.getTimezoneOffset(),matches=[];
 for(const offset of offsets){const candidate=at+(offset-current)*60000;try{if(localInput(candidate).startsWith(value))matches.push(candidate)}catch(_){}}
 return [...new Set(matches)].sort((a,b)=>a-b);
}
function refreshActivityEditOccurrence(id){
 const input=$(id),wrap=$(id+'OccurrenceWrap'),select=$(id+'Occurrence');if(!input||!wrap||!select)return;
 let choices=[];try{choices=input.disabled?[]:(window.lifeosActivityEditTimeChoices?.(input.value)||[])}catch(_){}
 if(!Array.isArray(choices)||choices.length<2){wrap.hidden=true;select.replaceChildren();select.dataset.localValue=input.value;return}
 if(select.dataset.localValue===input.value&&select.options.length)return;
 select.replaceChildren(new Option('Choose an occurrence',''));for(const item of choices)select.add(new Option(item.label,String(item.at)));
 select.dataset.localValue=input.value;select.value='';wrap.hidden=false;
 const original=Number(input.dataset.editOriginalMs);if(Number.isSafeInteger(original)&&input.value===input.dataset.editOriginalValue){const match=choices.find(item=>new Date(item.at).getTimezoneOffset()===new Date(original).getTimezoneOffset());if(match)select.value=String(match.at)}
}
function editOccurrenceChoice(id){const input=$(id),select=$(id+'Occurrence');return input&&select?.dataset.localValue===input.value?select.value:''}
function gapOccurrenceId(id){return id==='caPastStart'?'caGapStartOccurrence':'caGapEndOccurrence'}
function refreshGapOccurrence(input){
 if((!selectedGap&&dialog?.dataset.caContext!=='track-past')||!input||!['caPastStart','caPastEnd'].includes(input.id))return;
 const id=gapOccurrenceId(input.id),wrapperId=id+'Wrap',options=gapLocalOccurrences(input.value);let wrapper=$(wrapperId);
 if(options.length<2){wrapper?.remove();return}
 if(!wrapper){
  wrapper=e('div','ca-gap-occurrence');wrapper.id=wrapperId;
  const label=e('label','ca-form-label',input.id==='caPastStart'?'Start time occurrence':'End time occurrence');label.htmlFor=id;
  const select=e('select','ca-input');select.id=id;select.required=true;
  wrapper.append(label,select);input.after(wrapper);
 }
 const select=$(id);if(select.dataset.localValue===input.value)return;
 select.replaceChildren();select.add(new Option('Choose an occurrence',''));
 options.forEach((value,index)=>select.add(new Option((index===0?'First occurrence':index===1?'Second occurrence':'Occurrence '+(index+1))+' · '+gapOffsetLabel(value),String(value))));
 select.dataset.localValue=input.value;select.value='';
 if(!input.dataset.gapEdited&&input.value===input.dataset.gapInitial){
  const original=Number(input.dataset.gapExact),match=options.find(value=>new Date(value).getTimezoneOffset()===new Date(original).getTimezoneOffset());
  if(match!==undefined)select.value=String(match);
 }
}
function missingGapOccurrence(){return ['caGapStartOccurrence','caGapEndOccurrence'].some(id=>$(id)&&!$(id).value)}
function clearOccurrenceError(){const error=$('caPastError');if(!missingGapOccurrence()&&error?.textContent==='This local time occurs twice. Choose its first or second occurrence.')error.textContent=''}
function gapInputTime(id){
 const input=$(id);if(!input?.value)return NaN;
 const options=gapLocalOccurrences(input.value),untouched=!input.dataset.gapEdited&&input.value===input.dataset.gapInitial;
 if(!options.length)return NaN;
 if(options.length===1)return untouched?Number(input.dataset.gapExact):options[0];
 const choice=$(gapOccurrenceId(id)),selected=choice?.value?Number(choice.value):NaN;
 if(!Number.isFinite(selected)||!options.includes(selected))return NaN;
 if(!untouched)return selected;
 const original=Number(input.dataset.gapExact),originalChoice=options.find(value=>new Date(value).getTimezoneOffset()===new Date(original).getTimezoneOffset());
 return Number.isFinite(original)&&originalChoice!==undefined?original+selected-originalChoice:NaN;
}
function updateManualPastDuration(){
 const output=dialog?.dataset.caContext==='track-past'?dialogBody?.querySelector('[data-ca-manual-duration]'):null;
 if(!output)return;
 const startInput=$('caPastStart'),endInput=$('caPastEnd');
 if(!startInput?.value||!endInput?.value){output.textContent='Choose start and finish';return}
 if(missingGapOccurrence()){output.textContent='Choose each time occurrence';return}
 const start=gapInputTime('caPastStart'),end=gapInputTime('caPastEnd');
 if(!Number.isFinite(start)||!Number.isFinite(end)){output.textContent='Choose valid local times';return}
 if(end<=start){output.textContent='Finish must follow start';return}
 if(end>Date.now()){output.textContent='Finish must be in the past';return}
 const duration=end-start;output.textContent=(duration%1000?'≈':'')+exactDuration(duration);
}
// Move is limited to a finished, uninterrupted record. Complex pause histories
// stay in the existing detailed editor rather than being flattened or guessed.
function movableTodayRecord(record){
 if(!record||record.status!=='finished'||record.seedBatch||['development-starter','assumed-demo'].includes(record.source)||!Array.isArray(record.segments)||record.segments.length!==1)return false;
 const segment=record.segments[0],start=record.startAt,end=record.endAt;
 return Number.isSafeInteger(start)&&Number.isSafeInteger(end)&&start>=946684800000&&end>start&&end<=Date.now()&&end-start<=36*3600000&&segment?.start===start&&segment?.end===end;
}
function moveDateTime(at){return new Date(at).toLocaleString(undefined,{dateStyle:'medium',timeStyle:at%60000?'medium':'short'})+' '+gapOffsetLabel(at)}
function moveLinkedIssue(workspace,id){
 let checks;try{checks=window.lifeosSocialHabitBridge?.read?.()?.habitChecks}catch(_){checks=null}
 if(!Array.isArray(workspace?.workouts)||!Array.isArray(workspace?.meals)||!Array.isArray(checks))return 'Linked-record review is unavailable. No activity was changed.';
 const linked=workspace.workouts.some(x=>x?.sessionId!=null&&String(x.sessionId)===id)||workspace.meals.some(x=>x?.sessionId!=null&&String(x.sessionId)===id)||checks.some(x=>x?.evidenceSourceId!=null&&String(x.evidenceSourceId)===id);
 return linked?'This activity is linked to a workout, meal or habit. Review the linked records before correcting its time. No activity was changed.':'';
}
function moveDraft(){return JSON.stringify([$('caMoveStart')?.value??null,$('caMoveOccurrence')?.value??null])}
function moveStart(){
 const input=$('caMoveStart');if(!selectedMove||!input?.value)return NaN;
 const candidates=gapLocalOccurrences(input.value);if(!candidates.length)return NaN;
 const sameVisible=input.value===input.dataset.moveInitial;
 if(candidates.length===1)return sameVisible?selectedMove.start:candidates[0];
 const choice=$('caMoveOccurrence')?.value,at=choice?Number(choice):NaN;if(!candidates.includes(at))return NaN;
 if(!sameVisible)return at;
 const originalChoice=candidates.find(value=>new Date(value).getTimezoneOffset()===new Date(selectedMove.start).getTimezoneOffset());
 return originalChoice===undefined?NaN:selectedMove.start+at-originalChoice;
}
function moveEvidence(start,end){
 const workspace=window.lifeosReadOnlyWorkspace?.(),engine=window.LifeOSUnifiedAnalytics;
 if(!workspace||!Array.isArray(workspace.sessions)||typeof engine?.sessionIntervals!=='function'||typeof engine?.intersectionDuration!=='function')throw Error('Activity timing is unavailable. No changes were made.');
 const matches=workspace.sessions.filter(x=>x&&String(x.id)===selectedMove.id);
 if(matches.length!==1||JSON.stringify(matches[0])!==selectedMove.expected||!movableTodayRecord(matches[0]))throw Error('This activity changed. Reopen it before moving.');
 const linkedIssue=moveLinkedIssue(workspace,selectedMove.id);if(linkedIssue)throw Error(linkedIssue);
 const overlaps=[];
 for(const other of workspace.sessions){
  if(other===matches[0])continue;
  if(!other||typeof other!=='object'||(other.segments!==undefined&&(!Array.isArray(other.segments)||!other.segments.length)))throw Error('Some activity timing needs review before overlaps can be checked. No changes were made.');
  const parse=value=>typeof value==='number'?value:typeof value==='string'&&value.trim()?(Number.isFinite(Number(value))?Number(value):Date.parse(value)):NaN;
  const raw=Array.isArray(other.segments)?other.segments:[{start:other.startAt??other.start??other.startedAt,end:other.endAt??other.end??other.endedAt}];let expected=0;
  for(const part of raw){if(!part||typeof part!=='object')throw Error('Some activity timing needs review before overlaps can be checked. No changes were made.');const a=parse(part.start??part.startAt),b=part.end==null&&part.endAt==null&&other.status==='running'?Date.now():parse(part.end??part.endAt);if(!Number.isFinite(a)||!Number.isFinite(b)||b<a)throw Error('Some activity timing needs review before overlaps can be checked. No changes were made.');if(b>a)expected++}
  const intervals=engine.sessionIntervals(other,Date.now());if(intervals.length!==expected)throw Error('Some activity timing needs review before overlaps can be checked. No changes were made.');
  const ms=engine.intersectionDuration([{start,end}],intervals);
  if(ms>0)overlaps.push({id:String(other.id??''),name:String(other.name||'Unnamed activity'),ms});
 }
 overlaps.sort((a,b)=>a.id.localeCompare(b.id)||a.name.localeCompare(b.name)||a.ms-b.ms);
 return {overlaps,signature:JSON.stringify(overlaps)};
}
function refreshTodayMove(resetChoice=false){
 if(!selectedMove)return;const input=$('caMoveStart'),wrap=$('caMoveOccurrenceWrap'),select=$('caMoveOccurrence'),status=$('caMovePreview'),save=dialogBody.querySelector('[data-ca-move-save]');if(!input||!wrap||!select||!status||!save)return;
 const candidates=gapLocalOccurrences(input.value),oldChoice=select.value;
 if(resetChoice||select.dataset.localValue!==input.value){
  select.replaceChildren(new Option('Choose an occurrence',''));candidates.forEach((at,index)=>select.add(new Option((index===0?'First occurrence':index===1?'Second occurrence':'Occurrence '+(index+1))+' · '+gapOffsetLabel(at),String(at))));select.dataset.localValue=input.value;select.value='';
  if(!input.dataset.moveEdited&&input.value===input.dataset.moveInitial){const match=candidates.find(at=>new Date(at).getTimezoneOffset()===new Date(selectedMove.start).getTimezoneOffset());if(match!==undefined)select.value=String(match)}
 }else select.value=oldChoice;
 wrap.hidden=candidates.length<2;const start=moveStart(),end=start+selectedMove.duration;
 if(!candidates.length){status.textContent='Choose an existing local date and time.';save.disabled=true;return}
 if(!Number.isSafeInteger(start)){status.textContent='Choose which occurrence of this repeated local time you mean.';save.disabled=true;return}
 if(start<946684800000||!Number.isSafeInteger(end)||end>Date.now()){status.textContent='Choose a past time with a finish no later than now.';save.disabled=true;return}
 if(start===selectedMove.start){status.textContent='Choose a different start time. Recorded duration stays '+exactDuration(selectedMove.duration)+'.';save.disabled=true;return}
 try{const evidence=moveEvidence(start,end);status.textContent='New time: '+moveDateTime(start)+' – '+moveDateTime(end)+' · '+exactDuration(selectedMove.duration)+'. '+(evidence.overlaps.length?'Overlaps: '+evidence.overlaps.map(x=>x.name+' ('+exactDuration(x.ms)+')').join(', ')+'.':'No overlapping recorded activities found.');save.disabled=false}catch(error){status.textContent=String(error?.message||error);save.disabled=true}
}
function openTodayMove(id,expected){
 const workspace=window.lifeosReadOnlyWorkspace?.(),matches=Array.isArray(workspace?.sessions)?workspace.sessions.filter(x=>x&&String(x.id)===String(id)):[],record=matches[0];
 if(matches.length!==1||JSON.stringify(record)!==expected||!movableTodayRecord(record)){openDialog('Move unavailable','No saved records were changed.','<p class="ca-editor-footnote ca-move-note">This activity changed or needs detailed review. Open it in Track History before correcting its time.</p><button type="button" class="ca-sheet-secondary" data-ca-close>Close</button>');dialog.dataset.caContext='details';syncTodayModalNavigation();return}
 const linkedIssue=moveLinkedIssue(workspace,String(id));if(linkedIssue){openDialog('Move unavailable','No saved records were changed.','<p class="ca-editor-footnote ca-move-note">'+htmlEscape(linkedIssue)+'</p><button type="button" class="ca-sheet-primary" data-ca-today-record="'+htmlEscape(id)+'" data-ca-today-status="finished" data-ca-today-day="'+htmlEscape(localKey(new Date(record.startAt)))+'">Open in History</button><button type="button" class="ca-sheet-secondary" data-ca-close>Close</button>');dialog.dataset.caContext='details';syncTodayModalNavigation();return}
 const initial=localInput(record.startAt).slice(0,16),original=moveDateTime(record.startAt);
 const body='<div class="ca-today-identity"><div class="ca-today-identity-icon" aria-hidden="true">◷</div><div><strong>'+htmlEscape(record.name)+'</strong><small>Currently starts '+htmlEscape(original)+' · '+htmlEscape(exactDuration(record.endAt-record.startAt))+'</small></div></div>'
  +'<label class="ca-form-label" for="caMoveStart">New start date and time</label><input type="datetime-local" step="60" id="caMoveStart" class="ca-input" value="'+htmlEscape(initial)+'" required>'
  +'<div id="caMoveOccurrenceWrap" hidden><label class="ca-form-label" for="caMoveOccurrence">Repeated time occurrence</label><select id="caMoveOccurrence" class="ca-input"></select></div>'
  +'<p id="caMovePreview" class="ca-editor-footnote ca-move-note" role="status"></p><p class="ca-editor-footnote ca-move-note">Duration and activity identity stay the same. The correction is recorded in the audit; no activity is deleted. Plans are not rescheduled. Review overlaps before confirming.</p>'
  +'<div class="ca-today-actions"><button type="button" class="ca-sheet-primary" data-ca-move-save disabled>Review move</button><button type="button" class="ca-sheet-secondary" data-ca-close>Cancel</button></div>';
 openDialog('Move activity','Correct the time of this recorded activity.',body);selectedMove={id:String(record.id),name:String(record.name||'Activity'),start:record.startAt,end:record.endAt,duration:record.endAt-record.startAt,expected};dialog.dataset.caContext='details';$('caMoveStart').dataset.moveInitial=initial;refreshTodayMove(true);moveDraftBaseline=moveDraft();syncTodayModalNavigation();
}
function todayRoutineDraft(){return JSON.stringify(['caRoutineName','caRoutineWeekday','caRoutineTime','caRoutineMinutes'].map(id=>$(id)?.value??null))}
function todayRoutinePreferences(){
 try{const workspace=window.lifeosReadOnlyWorkspace?.();return workspace&&Array.isArray(workspace.idealRoutines)?workspace.idealRoutines:null}catch(_){return null}
}
function renderTodayRoutinePreferences(){
 const list=$('caRoutinePreferences');if(!list)return;
 const rows=todayRoutinePreferences();
 if(!rows){list.innerHTML='<p class="ca-editor-footnote ca-move-note">Routine preferences need recovery review. Existing records were not changed.</p>';return}
 list.dataset.caRoutineSnapshot=JSON.stringify(rows);
 const days=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
 if(!rows.length){list.innerHTML='<p class="ca-routine-empty">No weekly preferences yet.</p>';return}
 const counts=new Map();for(const row of rows)if(row?.id!=null){const key=String(row.id);counts.set(key,(counts.get(key)||0)+1)}
 const item=row=>{
  if(!row||typeof row!=='object')return '<div class="ca-routine-row">Preference needs review.</div>';
  const day=days[row.dayOfWeek]||'Day unavailable',name=String(row.name||'Unnamed routine'),start=typeof row.start==='string'?row.start:'Time unavailable',minutes=Number.isFinite(row.durationMinutes)?row.durationMinutes+' min':'Duration unavailable',id=row.id;
  const count=typeof id==='string'&&!!id.trim()?(counts.get(id)||0):0,duplicate=count>1;
  let usable=typeof id==='string'&&!!id.trim()&&count===1;
  try{if(usable)window.LifeOSIdealPlanning.validateRoutine(row)}catch(_){usable=false}
  const revision=htmlEscape(JSON.stringify(row)),attributes=' data-ca-routine-revision="'+revision+'" '+(usable?'':'disabled ');
  return '<div class="ca-routine-row"><div class="ca-routine-summary"><strong>'+htmlEscape(name)+'</strong><small>'+htmlEscape(day+' · '+start+' · '+minutes)+(usable?'':' · Needs review')+'</small></div><div class="ca-routine-buttons"><button type="button" data-ca-routine-edit="'+htmlEscape(id??'')+'"'+attributes+'aria-label="Edit weekly preference '+htmlEscape(name)+'">Edit</button><button type="button" data-ca-routine-remove="'+htmlEscape(id??'')+'"'+attributes+'aria-label="Remove weekly preference '+htmlEscape(name)+'">Remove</button></div>'+(duplicate?'<button type="button" class="ca-routine-repair" data-ca-routine-repair="'+htmlEscape(id)+'" aria-label="Review duplicate identifiers for '+htmlEscape(name)+'">Review duplicate IDs</button>':'')+'</div>';
 };
 const duplicates=rows.some(row=>row&&typeof row.id==='string'&&row.id.trim()&&(counts.get(row.id)||0)>1);
 list.innerHTML=(duplicates?'<p class="ca-routine-empty">Duplicate identifiers need review. Export and verify a recovery backup first.</p><button type="button" class="ca-routine-show" data-ca-routine-backup>Export recovery backup</button>':'')+(routineShowAll?rows:rows.slice(0,3)).map(item).join('')+(rows.length>3?'<button type="button" class="ca-routine-show" data-ca-routine-show aria-expanded="'+routineShowAll+'">'+(routineShowAll?'Show fewer':'Show all '+rows.length+' preferences')+'</button>':'');
}
function resetTodayRoutineEditor(){
 routineEditing=null;$('caRoutineName').value='';$('caRoutineTime').value='';$('caRoutineMinutes').value='';$('caRoutineForm').querySelector('button[type="submit"]').textContent='Save weekly preference';$('caRoutineCancelEdit').hidden=true;routineDraftBaseline=todayRoutineDraft();
}
function beginTodayRoutineEdit(id,expected){
 const matches=(todayRoutinePreferences()||[]).filter(row=>row&&row.id!=null&&String(row.id)===id);
 if(matches.length!==1||typeof matches[0].id!=='string'||JSON.stringify(matches[0])!==expected){$('caRoutineStatus').textContent='This routine changed. Review the current preferences before editing.';renderTodayRoutinePreferences();return}
 const row=matches[0];routineEditing={id,expected};$('caRoutineName').value=row.name;$('caRoutineWeekday').value=String(row.dayOfWeek);$('caRoutineTime').value=row.start;$('caRoutineMinutes').value=String(row.durationMinutes);
 $('caRoutineForm').querySelector('button[type="submit"]').textContent='Save changes';$('caRoutineCancelEdit').hidden=false;$('caRoutineStatus').textContent='Editing '+row.name+'. Existing plans will not change.';routineDraftBaseline=todayRoutineDraft();$('caRoutineName').focus({preventScroll:true});$('caRoutineName').scrollIntoView({block:'nearest'});
}
function disableTodayRoutineActions(){dialogBody.querySelectorAll('[data-ca-routine-edit],[data-ca-routine-remove],[data-ca-routine-repair],[data-ca-routine-show]:not([data-ca-routine-backup]),#caRoutineForm button[type="submit"]').forEach(button=>button.disabled=true)}
function renderTodayRoutineSuggestions(){
 const list=$('caRoutineSuggestions');if(!list)return;
 try{if(!window.lifeosTodayRenderRoutineSuggestions?.(Number(list.dataset.caRoutineAt),list))list.textContent='Routine suggestions are unavailable. Existing plans were not changed.'}
 catch(_){list.textContent='Routine suggestions are unavailable. Existing plans were not changed.'}
}
window.lifeosTrackOpenTodayRoutines=function(at,selection){
 if(!dialog||document.body.dataset.lifeosView!=='dashboard')return false;
 requestTodayTransition(()=>{
  if(selection&&document.body.dataset.lifeosView!=='dashboard')return;
  const supplied=new Date(Number(at)),date=Number.isFinite(supplied.getTime())?supplied:new Date(),weekday=date.getDay(),days=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'],available=!!todayRoutinePreferences();
  const body='<p class="ca-editor-footnote ca-move-note">A weekly preference does not create a commitment or record tracked time. Existing plans stay unchanged. Past ideal comparisons use current preferences.</p>'
   +'<h3 class="ca-detail-heading">Weekly preferences</h3><p id="caRoutineIdentityStatus" class="ca-editor-footnote ca-move-note" role="status" tabindex="-1"></p><div id="caRoutinePreferences"></div>'
   +'<form id="caRoutineForm"><label class="ca-form-label" for="caRoutineName">Routine name</label><input class="ca-input" id="caRoutineName" maxlength="80" autocomplete="off" required>'
   +'<div class="ca-routine-grid"><div><label class="ca-form-label" for="caRoutineWeekday">Day</label><select class="ca-input" id="caRoutineWeekday">'+days.map((name,i)=>'<option value="'+i+'" '+(i===weekday?'selected':'')+'>'+name+'</option>').join('')+'</select></div><div><label class="ca-form-label" for="caRoutineTime">Start time</label><input class="ca-input" id="caRoutineTime" type="time" required></div></div>'
   +'<label class="ca-form-label" for="caRoutineMinutes">Duration in minutes</label><input class="ca-input" id="caRoutineMinutes" type="number" min="5" max="1440" step="1" inputmode="numeric" required>'
   +'<button type="submit" class="ca-sheet-primary" '+(available?'':'disabled')+'>Save weekly preference</button><button type="button" class="ca-sheet-secondary" id="caRoutineCancelEdit" data-ca-routine-cancel hidden>Cancel edit</button><p id="caRoutineStatus" class="ca-editor-footnote ca-move-note" role="status"></p></form>'
   +'<h3 class="ca-detail-heading">Suggestions for '+htmlEscape(date.toLocaleDateString(undefined,{weekday:'short',day:'numeric',month:'short',year:'numeric'}))+'</h3><p class="ca-routine-empty">Each occurrence requires your approval. No tracked time is added.</p><div id="caRoutineSuggestions" class="ca-routine-proposals" data-ca-routine-at="'+date.getTime()+'"></div>'
   +'<button type="button" class="ca-sheet-secondary" data-ca-routine-tools>More planning tools</button>';
  openDialog('Manage routines','Create weekly preferences and review individual occurrences.',body);dialog.dataset.caContext='details';routineShowAll=!!selection;renderTodayRoutinePreferences();renderTodayRoutineSuggestions();routineDraftBaseline=todayRoutineDraft();syncTodayModalNavigation();
  if(selection){const rows=todayRoutinePreferences(),matches=Array.isArray(rows)&&typeof selection.id==='string'?rows.filter(row=>row&&String(row.id)===selection.id):[],row=matches.length===1?matches[0]:null,button=[...dialogBody.querySelectorAll('[data-ca-routine-edit]')].find(item=>item.dataset.caRoutineEdit===selection.id);if(!row||typeof selection.expected!=='string'||JSON.stringify(row)!==selection.expected||!button||button.disabled){$('caRoutineStatus').textContent='This preference changed or needs review. No records were changed.';return}beginTodayRoutineEdit(selection.id,selection.expected)}
 });return true;
};
function syncGapTime(input){
 if(!selectedGap)return false;
 if(['caGapStartOccurrence','caGapEndOccurrence'].includes(input.id)){clearOccurrenceError();updateGapSummary();return true}
 const fullId=input.id==='caGapStartTime'?'caPastStart':input.id==='caGapEndTime'?'caPastEnd':null;
 if(fullId){
  const full=$(fullId);if(!full)return true;
  const date=full.value.slice(0,10)||selectedGap.simpleDate;
  full.value=input.value?date+'T'+input.value:'';full.dataset.gapEdited='1';refreshGapOccurrence(full);clearOccurrenceError();updateGapSummary();return true;
 }
 const compactId=input.id==='caPastStart'?'caGapStartTime':input.id==='caPastEnd'?'caGapEndTime':null;
 if(compactId){
  const compact=$(compactId);if(compact)compact.value=input.value.split('T')[1]||'';
  input.dataset.gapEdited='1';refreshGapOccurrence(input);clearOccurrenceError();updateGapSummary();return true;
 }
 return false;
}
function updateGapSummary(){
 const summary=$('caGapSummary');if(!selectedGap||!summary)return;
 const a=gapInputTime('caPastStart'),b=gapInputTime('caPastEnd');
 if(missingGapOccurrence()){summary.textContent='This local time occurs twice. Choose its first or second occurrence.';return}
 if(!Number.isFinite(a)||!Number.isFinite(b)){summary.textContent='Choose valid local times; some times do not exist when clocks change.';return}
 if(a>=b||a<selectedGap.a||b>selectedGap.b){summary.textContent='Choose a start and end within the selected unlogged interval.';return}
 summary.textContent='Recording '+exactDuration(b-a)+' · Remaining unlogged '+exactDuration((selectedGap.b-selectedGap.a)-(b-a));
}
function activeSessions(){
 const rows=Array.from(document.querySelectorAll('#sessions details.lo17-session')).map(node=>{
  const meta=node.querySelector('.lo17-meta')?.textContent.trim()||'';
  return {id:node.dataset.sessionId||'',name:node.querySelector('.session-title')?.textContent.trim()||'Activity',
    clock:(node.querySelector('.lo17-clock')?.title.match(/Full activity:\s+([0-9]+:[0-9]{2}:[0-9]{2})/i)?.[1]||meta.match(/Total\s+([0-9]+:[0-9]{2}:[0-9]{2})/i)?.[1]||node.querySelector('.lo17-clock')?.textContent.trim()||'00:00:00'),
    meta,status:/paused/i.test(meta)?'paused':'running'};
 });
 // Honor the existing primary timer choice if the original Live activity panel identifies it.
 const heading=Array.from(document.querySelectorAll('h1,h2,h3')).find(node=>node.textContent.trim().toLowerCase()==='your live activity');
 const container=heading?.closest('section,.panel,article');
 if(container){
  const content=container.textContent||'';
  const matches=rows.filter(row=>content.includes(row.name));
  if(matches.length===1){const pos=rows.indexOf(matches[0]);if(pos>0)rows.unshift(rows.splice(pos,1)[0])}
 }
 return rows;
}
function originalAction(id,action){
 const control=Array.from(document.querySelectorAll('#sessions [data-act]')).find(b=>b.dataset.id===id&&b.dataset.act===action);
 if(control){delete control.dataset.lifeosActionResult;control.click();return control.dataset.lifeosActionResult!=='failed'}return false;
}
function pendingFinish(id){
 const expires=finishPending.get(String(id))||0;
 if(expires<=Date.now()){finishPending.delete(String(id));return false}
 return true;
}
function finishActivity(id){
 const control=Array.from(document.querySelectorAll('#sessions [data-act="finish"]')).find(b=>b.dataset.id===id);
 if(!control)return {ok:false,pending:false};
 delete control.dataset.lifeosActionResult;
 control.click();
 if(control.dataset.lifeosActionResult==='failed'||window.lifeosTrackingCheckpointUnverified){finishPending.delete(String(id));return {ok:false,pending:false}}
 const saved=window.lifeosReadOnlyWorkspace?.()?.sessions?.find(s=>String(s.id)===String(id));
 const finished=!!saved&&saved.status==='finished',pending=!finished&&/tap again to finish/i.test(control.textContent||'');
 if(pending)finishPending.set(String(id),Date.now()+15000);else finishPending.delete(String(id));
 return {ok:pending||finished,pending};
}
function originalHistory(id,action){
 if(window.lifeosActivityIdentityIssue?.(id))return false;
 if(typeof window.lifeosOpenHistoryActivity==='function')return window.lifeosOpenHistoryActivity(id,action)===true;
 // Compatibility for an older host that has no direct reviewed-action bridge.
 updateHistorySource();
 const control=Array.from(document.querySelectorAll('#history [data-act]')).find(b=>b.dataset.id===id&&b.dataset.act===action);
 if(control){control.click();return true}return false;
}
function readHistory(source){
 // The saved workspace is authoritative. Building and re-parsing thousands of
 // hidden legacy DOM rows on every refresh made long histories unusable.
 const workspace=source||historyWorkspace();if(!workspace||!Array.isArray(workspace.sessions))return [];
 const clock=new Intl.DateTimeFormat(undefined,{hour:'2-digit',minute:'2-digit'}),dayFormat=new Intl.DateTimeFormat(undefined,{weekday:'long',day:'numeric'}),days=new Map(),parts=[];
 for(const session of workspace.sessions){
  if(!session||session.status!=='finished')continue;
  const segments=Array.isArray(session.segments)&&session.segments.length?session.segments:[{start:session.startAt,end:session.endAt}];
  const provenance=session.seedBatch||session.source==='development-starter'?'Development example':session.precision==='retrospective-approximate'?'Estimated':'Recorded';
  for(const segment of segments){
   const from=Number(segment?.start),until=Number(segment?.end);if(!Number.isFinite(from)||!Number.isFinite(until)||until<=from)continue;
   let cursor=from,guard=0;
   while(cursor<until&&guard++<10000){
    const date=new Date(cursor),next=new Date(date.getFullYear(),date.getMonth(),date.getDate()+1).getTime(),end=Math.min(until,next);
    if(!Number.isFinite(next)||end<=cursor)break;
    const dateKey=localKey(date);let day=days.get(dateKey);if(!day){day=dayFormat.format(new Date(date.getFullYear(),date.getMonth(),date.getDate(),12));days.set(dateKey,day)}
    parts.push({id:session.id==null?'':String(session.id),day,dateKey,name:String(session.name||'Activity').trim()||'Activity',rawDurationMs:end-cursor,time:clock.format(new Date(cursor))+'–'+clock.format(new Date(end))+' · '+provenance+' · Day portion',start:cursor});
    cursor=end;
   }
  }
 }
 // Match the existing newest-first local-day grouping while retaining raw
 // millisecond totals and each original activity's identity.
 parts.sort((a,b)=>b.start-a.start);const combined=[],bySessionDay=new Map();
 for(const record of parts){
  const key=record.id&&record.dateKey?record.id+'\u0000'+record.dateKey:'',existing=key?bySessionDay.get(key):null;
  if(!existing){delete record.start;record.parts=1;record.duration=durationLabel(record.rawDurationMs);combined.push(record);if(key)bySessionDay.set(key,record);continue}
  existing.rawDurationMs+=record.rawDurationMs;existing.parts++;existing.duration=durationLabel(existing.rawDurationMs);
  const original=(existing.time.split(' · ').slice(1).join(' · ')||'Recorded');existing.time=existing.parts+' recorded intervals · '+original.replace(/^\d+ recorded intervals · /,'');
 }
 return combined;
}
function dayDate(record){
 if(record.dateKey){
  const d=new Date(record.dateKey+'T12:00:00');
  if(Number.isFinite(d.getTime()))return d;
 }
 const current=new Date();let d=new Date(record.day+' '+current.getFullYear());
 if(!Number.isFinite(d.getTime()))return null;
 if(d.getTime()>current.getTime()+86400000)d.setFullYear(d.getFullYear()-1);
 return d;
}
function matchesPeriod(record,period){
 if(period==='all')return true;
 // Unknown dates are excluded from date-scoped summaries rather than
 // silently counted in the wrong week or month.
 if(!record.dateKey)return false;
 const d=dayDate(record);if(!d)return false;
 const now=new Date(),today=localKey(now);
 if(record.dateKey>today)return false;
 if(period==='today')return record.dateKey===today;
 if(period==='week'){
  const monday=new Date(now.getFullYear(),now.getMonth(),now.getDate());
  monday.setDate(monday.getDate()-(monday.getDay()+6)%7);
  return record.dateKey>=localKey(monday);
 }
 if(period==='month')return record.dateKey.slice(0,7)===today.slice(0,7);
 return true;
}
function build(){
 if($('loTrackConceptA'))return;
 const nav=$('lifeosNavigation');
 if(!nav||!nav.parentElement)return;
 shell=e('section');shell.id='loTrackConceptA';shell.setAttribute('aria-label','Track Concept A');
 shell.innerHTML=[
 '<div class="ca-workspaces">',
 '<div class="ca-brand"><div><span class="ca-logo">◈</span><b>'+(window.lifeosIsPreviewEnvironment?.()?'LifeOS Preview':'LifeOS Beta')+'</b></div><span class="ca-brand-end">● Personal</span></div>',
 '<h1 class="ca-heading">Track</h1><p class="ca-subtitle">Track time, focus and activities</p>',
 '<div class="ca-tabs" role="tablist" aria-label="Track workspaces">',
 '<button class="ca-tab" type="button" data-ca-tab="live" role="tab" aria-selected="true">▷ &nbsp;Live</button>',
 '<button class="ca-tab" type="button" data-ca-tab="history" role="tab" aria-selected="false">▣ &nbsp;History</button>',
 '<button class="ca-tab" type="button" data-ca-tab="review" role="tab" aria-selected="false">▥ &nbsp;Review</button>',
 '</div>',
 '<div id="caLive" role="tabpanel"></div><div id="caHistory" role="tabpanel" hidden></div><div id="caReview" role="tabpanel" hidden></div>',
 '</div>'
 ].join('');
 nav.insertAdjacentElement('afterend',shell);
 dialog=e('div');dialog.id='loCADialog';dialog.hidden=true;dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');dialog.setAttribute('aria-labelledby','caDialogTitle');
 dialog.innerHTML='<div class="ca-sheet" role="document"><div class="ca-sheet-head"><div><h2 id="caDialogTitle">Details</h2><p id="caDialogSubtitle"></p></div><button type="button" class="ca-x" data-ca-close aria-label="Close">×</button></div><div id="caDialogBody"></div></div>';
 document.body.append(dialog);dialogBody=$('caDialogBody');
 nav.addEventListener('click',event=>{
  const guardingToday=!dialog.hidden&&['details','gap'].includes(dialog.dataset.caContext)&&document.body.dataset.lifeosView==='dashboard';
  if(!dialog.contains(nav)&&!guardingToday)return;
  const button=event.target.closest('button[data-view]');if(!button||!nav.contains(button))return;
  event.preventDefault();event.stopImmediatePropagation();
  requestTodayTransition(()=>{closeDialog();if(button.isConnected)button.click()});
 },true);
 window.addEventListener('resize',syncTodayModalNavigation);
 window.addEventListener('resize',syncTodayCategoryLayout);
 new ResizeObserver(()=>updateTodayModalNavHeight(nav)).observe(nav);
 shell.addEventListener('click',handleClick);
 // Handle manual entry before legacy document-level bubbling handlers.
 shell.addEventListener('click',event=>{const button=event.target.closest('[data-ca-sheet="past"]');if(!button)return;event.preventDefault();event.stopImmediatePropagation();sheet('past');},true);
 shell.addEventListener('input',event=>{
  if(event.target.id==='caHistoryFrom'){state.historyDraftFrom=event.target.value;return}
  if(event.target.id==='caHistoryTo'){state.historyDraftTo=event.target.value;return}
  if(event.target.id==='caHistorySearch'){
   state.query=event.target.value;state.historyPage=0;const caret=event.target.selectionStart;
   renderHistory();const replacement=$('caHistorySearch');
   if(replacement){replacement.focus();if(caret!==null)replacement.setSelectionRange(caret,caret)}
  }
 });
 shell.addEventListener('change',event=>{
  const key=event.target.dataset.caHistoryFilter;
  if(key==='category')state.historyCategory=event.target.value;
  else if(key==='activity')state.historyActivity=event.target.value;
  else if(key==='tag')state.historyTag=event.target.value;
  else if(key==='order')state.historyOrder=event.target.value;
  else return;
  state.historyPage=0;renderHistory();
 });
 dialog.addEventListener('click',handleDialogClick);
 dialog.addEventListener('submit',event=>{
  if(event.target.id!=='caRoutineForm')return;event.preventDefault();
  const status=$('caRoutineStatus'),button=event.target.querySelector('button[type="submit"]'),save=routineEditing?window.lifeosEditIdealRoutinePreference:window.lifeosCreateIdealRoutinePreference;
  if(!button||button.disabled)return;if(typeof save!=='function'){if(status)status.textContent='Routine saving is unavailable. No records were changed.';return}
  const fields={name:$('caRoutineName')?.value,dayOfWeek:$('caRoutineWeekday')?.value,start:$('caRoutineTime')?.value,durationMinutes:$('caRoutineMinutes')?.value};
  let result;try{result=routineEditing?save(routineEditing.id,routineEditing.expected,fields):save(fields)}catch(_){result={ok:false,uncertain:true,message:'The save could not be verified. Preserve your backup and review routines before trying again.'}}
  if(status)status.textContent=result?.message||'The preference could not be saved. Existing records were retained.';
  if(result?.uncertain){disableTodayRoutineActions();return}
  if(result?.ok){resetTodayRoutineEditor();renderTodayRoutinePreferences();renderTodayRoutineSuggestions()}
  else renderTodayRoutinePreferences();
 });
 dialog.addEventListener('focusin',event=>{if(event.target.id==='caTodayCategory')revealTodayCategorySave()});
 dialog.addEventListener('input',event=>{
  if(dialog.dataset.caContext==='track-recover-timer'&&event.target.id==='caRecoveryEnd'){refreshActivityEditOccurrence('caRecoveryEnd');resetTimerRecoveryReview();return}
  if(dialog.dataset.caContext==='track-edit-record'&&['caEditStart','caEditEnd'].includes(event.target.id)){refreshActivityEditOccurrence(event.target.id);if($('caEditError'))$('caEditError').textContent='';return}
  if(syncGapTime(event.target))return;
  if(dialog.dataset.caContext==='track-past'&&['caPastStart','caPastEnd'].includes(event.target.id)){event.target.dataset.gapEdited='1';refreshGapOccurrence(event.target);clearOccurrenceError();updateManualPastDuration();return}
  if(event.target.id==='caMoveStart'){event.target.dataset.moveEdited='1';refreshTodayMove(true);return}
  if(event.target.id==='caExpectedMinutes'){updateTimerSave();return}
  if(event.target.id==='caDistractionTrigger'){updateDistractionSave();return}
  if(event.target.id==='caHistoryTags'){
   const button=dialogBody.querySelector('[data-ca-history-tags-save]'),message=$('caHistoryTagsMessage');
   if(button)button.disabled=event.target.value===event.target.dataset.caSavedTags;
   if(message)message.textContent='';return;
  }
  if(event.target.id!=='caStartSearch')return;
  const value=event.target.value.trim().toLocaleLowerCase();
  for(const option of dialogBody.querySelectorAll('[data-ca-quick]')){
   option.hidden=!option.textContent.toLocaleLowerCase().includes(value);
  }
 });
 dialog.addEventListener('change',event=>{
  if(dialog.dataset.caContext==='track-recover-timer'&&['caRecoveryEnd','caRecoveryEndOccurrence'].includes(event.target.id)){if(event.target.id==='caRecoveryEnd')refreshActivityEditOccurrence('caRecoveryEnd');resetTimerRecoveryReview();return}
  if(dialog.dataset.caContext==='track-edit-record'&&['caEditStart','caEditEnd'].includes(event.target.id)){refreshActivityEditOccurrence(event.target.id);if($('caEditError'))$('caEditError').textContent='';return}
  if(dialog.dataset.caContext==='track-edit-record'&&['caEditStartOccurrence','caEditEndOccurrence'].includes(event.target.id)){if($('caEditError'))$('caEditError').textContent='';return}
  if(syncGapTime(event.target))return;
  if(dialog.dataset.caContext==='track-past'&&['caPastStart','caPastEnd'].includes(event.target.id)){event.target.dataset.gapEdited='1';refreshGapOccurrence(event.target);clearOccurrenceError();updateManualPastDuration();return}
  if(dialog.dataset.caContext==='track-past'&&['caGapStartOccurrence','caGapEndOccurrence'].includes(event.target.id)){clearOccurrenceError();updateManualPastDuration();return}
  if(event.target.id==='caFocusActivity'){const custom=$('caFocusCustomActivity');if(custom)custom.hidden=event.target.value!=='__focus_custom__';dialogBody.querySelectorAll('[data-ca-focus-preset]').forEach(button=>button.setAttribute('aria-pressed',String(event.target.value==='__focus_'+button.dataset.caFocusPreset+'__')));return}
  if(event.target.id==='caFocusDuration'){const custom=$('caFocusCustomDuration');if(custom)custom.hidden=event.target.value!=='custom';return}
  if(event.target.id==='caFocusCycles'){const auto=$('caFocusAutoBreak'),group=$('caFocusBreakOptions');if(auto){auto.disabled=Number(event.target.value)<2;if(auto.disabled)auto.checked=false}if(group)group.hidden=!auto?.checked;return}
  if(event.target.id==='caFocusAutoBreak'){const group=$('caFocusBreakOptions');if(group)group.hidden=!event.target.checked;return}
  if(event.target.id==='caTodayCategory'){revealTodayCategorySave();return}
  if(event.target.id==='caMoveOccurrence'){refreshTodayMove();return}
  if(event.target.id==='caLimitActivity'){syncTimerForm();return}
  if(event.target.id==='caLimitAction'){updateTimerSave();return}
  if(event.target.id==='caProfileType'){syncProfileForm();return}
  if(event.target.id==='caDistractionCategory'){updateDistractionSave();return}
  if(event.target.id==='caHistoryCategory'){
   const button=dialogBody.querySelector('[data-ca-history-category-save]'),message=$('caHistoryCategoryMessage');
   if(button)button.disabled=event.target.value===event.target.dataset.caSavedCategory;
   if(message)message.textContent='';return;
  }
  const key=event.target.dataset.caFocusAlert;if(!['sound','vibration'].includes(key))return;
  const source=$(key==='sound'?'lo221-sound':'lo221-vibrate'),engine=window.LifeOSAlertEngineV221,status=$('caFocusAlertStatus');
  if(!source||!engine?.load){if(status)status.textContent='Alert settings are unavailable.';return}
  source.checked=event.target.checked;source.dispatchEvent(new Event('change',{bubbles:true}));
  const saved=Boolean(engine.load()[key]);
  if(saved!==event.target.checked){source.checked=saved;event.target.checked=saved;if(status)status.textContent='Could not save alert settings; previous setting restored.'}
  else if(status)status.textContent='Alert settings saved.';
 });

 dialog.addEventListener('click',event=>{if(event.target===dialog)closeTodaySheetSafely()});
 dialog.addEventListener('keydown',event=>{
  if(event.key==='Escape'){event.preventDefault();event.stopPropagation();closeTodaySheetSafely();return}
  const tab=event.target.closest('[data-ca-today-tab]');
  if(tab&&['ArrowLeft','ArrowRight','Home','End'].includes(event.key)){
   const tabs=Array.from(dialog.querySelectorAll('[data-ca-today-tab]')),current=tabs.indexOf(tab);
   const next=event.key==='Home'?0:event.key==='End'?tabs.length-1:(current+(event.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length;
   event.preventDefault();selectTodayDetailTab(tabs[next].dataset.caTodayTab);tabs[next].focus();return;
  }
  if(event.key==='Tab'){const focusable=Array.from(dialog.querySelectorAll('button,input,select,textarea,summary,a[href],[tabindex]')).filter(x=>!x.disabled&&x.tabIndex>=0&&x.getClientRects().length);if(focusable.length){if(event.shiftKey&&document.activeElement===focusable[0]){event.preventDefault();focusable[focusable.length-1].focus()}else if(!event.shiftKey&&document.activeElement===focusable[focusable.length-1]){event.preventDefault();focusable[0].focus()}}}
 });
 chooseTab('live');renderLive();renderHistory();renderReview();
 const historyEl=$('history');
 if(historyEl)new MutationObserver(()=>{state.lastHistory=0;state.lastReview=0;if(document.body.dataset.lifeosView==='tracking'){if(state.tab==='history')renderHistory();if(state.tab==='review')renderReview()}}).observe(historyEl,{childList:true,subtree:true});
 let previousView=document.body.dataset.lifeosView;
 const viewObserver=new MutationObserver(()=>{
  const nextView=document.body.dataset.lifeosView;
  if(nextView===previousView)return;
  previousView=nextView;
  if(nextView==='tracking')refresh();
  else if(!dialog.hidden)closeDialog();
 });
 viewObserver.observe(document.body,{attributes:true,attributeFilter:['data-lifeos-view']});
 document.body.classList.add('lo-ca-ready');
 window.addEventListener('lifeos-v221-focus-changed',event=>{
  if(dialog?.dataset.caFocusStarting==='1'){
   const session=readRealFocusState();
   if(session&&session.kind==='focus'){
    // Native focus layer is displayed after the save event. Hide that
    // duplicate surface after it finishes and keep the real engine running.
    window.requestAnimationFrame(()=>{
     const native=$('lo207-focus-layer');
     if(native){native.hidden=true;native.style.display='none'}
     showRealFocus();
    });
   }
  }else if(dialog?.dataset.caFocusLive==='1'){
   if(event.detail&&dialog._caFocusRevision===event.detail.before)dialog._caFocusRevision=event.detail.after;
   if(!readRealFocusState())closeDialog();else window.setTimeout(updateRealFocusScreen,0);
  }
  if(state.tab==='live')renderLive();
 });
 window.addEventListener('lifeos-v221-focus-save-error',event=>{
  if(!dialog||dialog.hidden)return;
  const message=String(event.detail?.message||'Could not save Focus. Review the current session.'),uncertain=!!event.detail?.uncertain;
  if(dialog.dataset.caFocusStarting==='1'){
   delete dialog.dataset.caFocusStarting;
   const error=$('caFocusError'),button=dialogBody.querySelector('[data-ca-focus-start]');
   if(error)error.textContent=message;if(button){button.textContent='Start Focus';button.disabled=uncertain}
  }else if(dialog.dataset.caFocusLive==='1'){
   dialog._caFocusSaveFailed=true;focusActionProblem(message,uncertain);
  }else if(dialog.dataset.caFocusEdit==='1'){
   const error=$('caFocusEditError'),button=dialogBody.querySelector('[data-ca-focus-edit-save]');
   if(error)error.textContent=message;if(button&&uncertain)button.disabled=true;
  }
 });
 window.setInterval(()=>{if(document.body.dataset.lifeosView==='tracking')refresh()},1000);
 window.addEventListener('focus',()=>{if(document.body.dataset.lifeosView==='tracking')refresh()});
}
// Invalidate both views after a save, but render only the currently visible
// Track tab. Entering either tab always renders it from the latest records.
function invalidateHistoryReview(){
 state.lastHistory=0;state.lastReview=0;const history=$('caHistory');if(history)delete history.dataset.caSignature;
 if(document.body.dataset.lifeosView==='tracking'){
  if(state.tab==='history')renderHistory();else if(state.tab==='review')renderReview();
 }
}
function chooseTab(name){
 if(!['live','history','review'].includes(name))return;
 state.tab=name;shell.dataset.caActiveTab=name;
 for(const view of ['live','history','review']){
  const tab=shell.querySelector('[data-ca-tab="'+view+'"]');
  tab.setAttribute('aria-selected',String(view===name));tab.tabIndex=view===name?0:-1;
  $('ca'+view[0].toUpperCase()+view.slice(1)).hidden=view!==name;
 }
 if(name==='history')renderHistory();
 if(name==='review')renderReview();
 if(name==='live')renderLive();
 shell.scrollIntoView({block:'start',behavior:'auto'});
}
// Expose the existing manual entry without replacing an open sheet or draft.
window.lifeosTrackOpenManualPast=function(){
 if(window.lifeosRecoveryBlocked||window.lifeosTrackingCheckpointUnverified)return false;
 if(!dialog)build();if(!dialog||!dialog.hidden)return false;
 sheet('past');return !dialog.hidden&&dialog.dataset.caContext==='track-past';
};
// Open the existing History filters without changing any activity records.
window.lifeosTrackOpenCategoryHistory=function(category){
 if(!shell||typeof category!=='string'||!category.trim())return false;
 const nav=document.querySelector('#lifeosNavigation [data-view="tracking"]');if(!nav)return false;
 nav.click();if(document.body.dataset.lifeosView!=='tracking')return false;
 state.historyPeriod='all';state.historyPage=0;state.historyAnchor=localKey(new Date());state.historyMonth=localMonthKey(new Date());state.historyCategory=category;state.historyActivity='';state.historyTag='';state.historyOrder='newest';state.query='';chooseTab('history');return true;
};
function liveIcon(name){
 const paths={pause:'<path d="M7 5h3v14H7zm7 0h3v14h-3z" fill="currentColor" stroke="none"/>',play:'<path d="M8 5v14l11-7z" fill="currentColor" stroke="none"/>',finish:'<rect x="6" y="6" width="12" height="12" rx="1" fill="currentColor" stroke="none"/>',break:'<path d="M4 7h12v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V7Zm12 1h2a3 3 0 0 1 0 6h-2M4 21h13"/>',switch:'<path d="M4 8h15m-4-4 4 4-4 4M20 16H5m4-4-4 4 4 4"/>',edit:'<path d="m4 20 4-.8L19 8l-3-3L5 16l-1 4Zm10-13 3 3"/>',details:'<circle cx="5" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.5" fill="currentColor" stroke="none"/>'};
 return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(paths[name]||paths.details)+'</svg>';
}
function categoryGlyph(category){
 const source=({'University':'Studying','Study':'Studying','Work & business':'Work','Fitness':'Fitness','Nutrition':'Eating','Sleep':'Sleep','Prayer':'Prayer','Quran & Arabic':'Quran'})[category];
 return Array.from(document.querySelectorAll('#quick button[data-name]')).find(b=>b.dataset.name===source)?.querySelector('.lo-quick-glyph')?.innerHTML||'◷';
}
// Reuse the same trusted decorative glyphs in Today without changing records.
window.lifeosTrackCategoryGlyph=categoryGlyph;
function activityCategories(current){
 const categories=['Other / review','Prayer','University','Study','Fitness','Nutrition','Sleep','Quran & Arabic','Work & business','Distraction'];
 const coreIds=new Set(['prayer','study','fitness','nutrition','sleep','quran','work','distraction']);
 for(const item of window.LifeOSActivityIntelligenceV251?.catalog||[])if(!coreIds.has(item.id)&&!categories.includes(item.title))categories.push(item.title);
 if(current&&!categories.includes(current))categories.push(current);
 return categories;
}
window.lifeosTrackActivityCategories=()=>activityCategories();
function liveMarkup(today){
 const rows=activeSessions(),first=rows[0],others=rows.slice(1);
 const metrics=today?.metrics||{},firstLive=today?.active?.find(x=>String(x.id)===String(first?.id));
 const time=firstLive&&Number.isFinite(firstLive.startAt)?new Date(firstLive.startAt).toLocaleTimeString(undefined,{hour:'2-digit',minute:'2-digit'}):'';
 const category=today?.recorded?.find(x=>String(x.id)===String(first?.id))?.category,activityIcon=categoryGlyph(category);
 let markup='<div class="ca-live-overview"><div class="ca-live-count" aria-label="'+rows.length+' active sessions"><strong>'+rows.length+'</strong><small>Active '+(rows.length===1?'session':'sessions')+'</small></div><div class="ca-live-overview-stats"><div><span>Unique tracked today</span><strong data-ca-live-unique>'+htmlEscape(durationLabel(metrics.unique||0))+'</strong></div><div><span>Total recorded today</span><strong data-ca-live-total>'+htmlEscape(durationLabel(metrics.total||0))+'</strong></div><small>Overlapping time is counted once in unique time.</small></div></div><p id="caTimerActionStatus" class="ca-live-start-status" role="alert"></p>';
 if(first){
  markup+='<div class="ca-panel ca-primary"><div class="ca-overline"><span>Current session</span><span class="ca-pill">'+htmlEscape(first.status==='running'?'● Running':'Ⅱ Paused')+'</span></div>';
  markup+='<div class="ca-live-primary-row"><div class="ca-live-activity-icon" aria-hidden="true">'+activityIcon+'</div><div class="ca-live-primary-copy"><div class="ca-activity-name">'+htmlEscape(first.name)+'</div><p class="ca-timer-meta">'+(time?'Started '+htmlEscape(time)+' · ':'')+'Total session time</p></div><div class="ca-clock" id="caMainClock">'+htmlEscape(first.clock)+'</div></div>';
  // No goal percentage is displayed unless a real goal source is available.
  markup+='<div class="ca-control-grid">';
  markup+='<button type="button" data-ca-act="'+(first.status==='running'?'pause':'resume')+'" data-ca-id="'+htmlEscape(first.id)+'" class="ca-emphasis">'+liveIcon(first.status==='running'?'pause':'play')+(first.status==='running'?'Pause':'Resume')+'</button>';
  markup+='<button type="button" data-ca-act="break" data-ca-id="'+htmlEscape(first.id)+'" '+(first.status==='paused'?'disabled aria-label="Resume this activity before starting a break"':'')+'>'+liveIcon('break')+'Break</button>';
  markup+='<button type="button" data-ca-act="finish" data-ca-id="'+htmlEscape(first.id)+'" aria-label="'+(pendingFinish(first.id)?'Confirm finish ':'Finish ')+htmlEscape(first.name)+'">'+liveIcon('finish')+(pendingFinish(first.id)?'Confirm finish':'Finish')+'</button>';
  markup+='<button type="button" data-ca-sheet="activity" data-ca-id="'+htmlEscape(first.id)+'">'+liveIcon('details')+'Details</button>';
  markup+='</div>'+(first.status==='paused'?'<p class="ca-break-unavailable">Resume this activity to start a break.</p>':'')+'</div>';
 }else{
  markup+='<div class="ca-panel ca-primary"><div class="ca-overline">◎ ACTIVE ACTIVITY</div><div class="ca-empty"><strong style="display:block;color:#f3fffa;font-size:20px;margin-bottom:8px">Ready for your next activity?</strong>No timer is running. Start a new activity to see its live clock here.</div></div>';
 }
 if(others.length){
  markup+='<div class="ca-panel ca-secondary"><h3>Other active ('+others.length+')</h3>';
  for(const row of others)markup+='<div class="ca-mini-item"><i class="ca-dot"></i><strong title="'+htmlEscape(row.name)+'">'+htmlEscape(row.name)+'</strong><time>'+htmlEscape(row.clock)+'</time><button type="button" class="ca-mini-action" data-ca-act="'+(row.status==='running'?'pause':'resume')+'" data-ca-id="'+htmlEscape(row.id)+'" aria-label="'+(row.status==='running'?'Pause ':'Resume ')+htmlEscape(row.name)+'">'+liveIcon(row.status==='running'?'pause':'play')+'</button><button type="button" class="ca-mini-action" data-ca-act="finish" data-ca-id="'+htmlEscape(row.id)+'" aria-label="'+(pendingFinish(row.id)?'Confirm finish ':'Finish ')+htmlEscape(row.name)+'">'+(pendingFinish(row.id)?'Confirm':liveIcon('finish'))+'</button><button type="button" class="ca-mini-action" data-ca-sheet="activity" data-ca-id="'+htmlEscape(row.id)+'" aria-label="Open '+htmlEscape(row.name)+'">›</button></div>';
  markup+='</div>';
 }
 const available=Array.from(document.querySelectorAll('#quick button[data-name]'));
 const options=[['Studying','Study'],['Work','Work'],['Fitness','Exercise'],['Reading','Reading'],['Eating','Eating'],['Sleep','Sleep'],['Prayer','Prayer']].map(([name,label])=>({name,label,source:available.find(b=>b.dataset.name===name)})).filter(x=>x.source);
 markup+='<section class="ca-live-quick"><div class="ca-live-quick-head"><h3>Quick start</h3><button type="button" data-ca-sheet="start">＋ Custom</button></div><p id="caLiveStartStatus" class="ca-live-start-status" role="status"></p><div class="ca-live-quick-grid">';
 for(const option of options)markup+='<button type="button" data-ca-quick-start="'+htmlEscape(option.name)+'" aria-label="Start '+htmlEscape(option.name)+(rows.length?' alongside current sessions':'')+'"><span aria-hidden="true">'+(option.source.querySelector('.lo-quick-glyph')?.innerHTML||'▷')+'</span><strong>'+htmlEscape(option.label)+'</strong></button>';
 markup+='<button type="button" data-ca-sheet="start"><span aria-hidden="true">⋯</span><strong>More</strong></button></div></section>';
 markup+='<button type="button" class="ca-main-button" data-ca-sheet="start">＋ &nbsp; Start Activity</button>';
 const focus=readRealFocusState();
 markup+='<div class="ca-quiet-actions"><button type="button" class="ca-soft-button" data-ca-sheet="focus">'+(focus?'● Focus '+htmlEscape(focus.mode):'◎ Focus Mode')+'</button><button type="button" class="ca-soft-button" data-ca-sheet="timer">◷ Timer settings</button></div>';
 return markup;
}
function renderLive(){
 if(!shell)return;
 const target=$('caLive');if(!target)return;
 const previous=target.querySelector('#caMainClock')?.textContent;
 const today=window.lifeosTodayAPlusSnapshot?.(),next=liveMarkup(today);
 const focus=readRealFocusState();
 const categories=new Map((today?.recorded||[]).map(x=>[String(x.id),x.category]));
 const signature=activeSessions().map(x=>x.id+'|'+x.name+'|'+x.status+'|'+pendingFinish(x.id)+'|'+String(categories.get(String(x.id))||'')).join('|')+'|focus:'+String(focus?.mode||'none')+'|'+String(focus?.label||'');
 if(target.dataset.signature!==signature){
  target.innerHTML=next;target.dataset.signature=signature;
 }else{
  const sessions=activeSessions();
  if(sessions[0]&&$('caMainClock'))$('caMainClock').textContent=sessions[0].clock;
  const unique=target.querySelector('[data-ca-live-unique]'),total=target.querySelector('[data-ca-live-total]');
  if(unique)unique.textContent=durationLabel(today?.metrics?.unique||0);if(total)total.textContent=durationLabel(today?.metrics?.total||0);
  const timers=target.querySelectorAll('.ca-mini-item time');
  sessions.slice(1).forEach((s,i)=>{if(timers[i])timers[i].textContent=s.clock});
 }
}
function updateHistorySource(){
 const select=$('loHistoryPeriod');
 if(select&&select.value!=='all'){select.value='all';select.dispatchEvent(new Event('input',{bubbles:true}));select.dispatchEvent(new Event('change',{bubbles:true}))}
}
function withFullHistorySource(action){
 if(typeof window.lifeosOpenHistoryActivity==='function')return action();
 // Today selections are independent of a previously filtered legacy list.
 const search=$('loHistorySearch'),prior=search?.value||'';
 try{if(prior){search.value='';search.dispatchEvent(new Event('input',{bubbles:true}))}return action()}
 finally{if(prior){search.value=prior;search.dispatchEvent(new Event('input',{bubbles:true}))}}
}
// Calendar months contain ISO weeks (Monday–Sunday), then individual days.
// A day portion is assigned to the week of its own date; historical data is never altered.
function localMonthKey(date){
 return date.getFullYear()+'-'+String(date.getMonth()+1).padStart(2,'0');
}
function monthTitle(monthKey){
 const parts=/^(\d{4})-(\d{2})$/.exec(monthKey||'');
 if(!parts)return 'Unknown month';
 const date=new Date(Number(parts[1]),Number(parts[2])-1,1,12);
 return date.toLocaleDateString(undefined,{month:'long',year:'numeric'});
}
function isoWeekInfo(dateKey){
 const parts=/^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey||'');
 if(!parts)return {key:'undated',label:'Date needs review'};
 const current=new Date(Date.UTC(Number(parts[1]),Number(parts[2])-1,Number(parts[3])));
 if(current.getUTCFullYear()!==Number(parts[1])||current.getUTCMonth()!==Number(parts[2])-1||current.getUTCDate()!==Number(parts[3]))return {key:'undated',label:'Date needs review'};
 const monday=new Date(current);
 monday.setUTCDate(monday.getUTCDate()-(monday.getUTCDay()+6)%7);
 const thursday=new Date(monday);thursday.setUTCDate(thursday.getUTCDate()+3);
 const year=thursday.getUTCFullYear();
 const first=new Date(Date.UTC(year,0,4));
 first.setUTCDate(first.getUTCDate()-(first.getUTCDay()+6)%7);
 const week=1+Math.round((monday-first)/604800000);
 const sunday=new Date(monday);sunday.setUTCDate(sunday.getUTCDate()+6);
 const fmt=date=>date.toLocaleDateString(undefined,{month:'short',day:'numeric',timeZone:'UTC'});
 const key=year+'-W'+String(week).padStart(2,'0');
 return {key,label:'Week '+week+' · '+fmt(monday)+' – '+fmt(sunday)};
}
function historyDate(key){
 const match=/^(\d{4})-(\d{2})-(\d{2})$/.exec(key||'');
 if(!match)return null;
 const date=new Date(Number(match[1]),Number(match[2])-1,Number(match[3]),12);
 return localKey(date)===key?date:null;
}
function historyWindow(period){
 const now=new Date(),today=new Date(now.getFullYear(),now.getMonth(),now.getDate(),12);
 let anchor=historyDate(state.historyAnchor)||today;
 if(period==='month')anchor=historyDate(state.historyMonth+'-01')||today;
 if(period==='custom')anchor=historyDate(state.historyFrom)||today;
 const start=new Date(anchor),end=new Date(anchor);
 if(period==='week'){
  start.setDate(start.getDate()-(start.getDay()+6)%7);end.setTime(start.getTime());end.setDate(end.getDate()+7);
 }else if(period==='month'){
  start.setDate(1);end.setTime(start.getTime());end.setMonth(end.getMonth()+1);
 }else if(period==='year'){
  start.setMonth(0,1);end.setFullYear(start.getFullYear()+1,0,1);
 }else if(period==='custom'){
  end.setTime((historyDate(state.historyTo)||today).getTime());end.setDate(end.getDate()+1);
 }else{end.setDate(end.getDate()+1)}
 const futureLimit=new Date(today);futureLimit.setDate(futureLimit.getDate()+1);
 return {start,end,limit:end<futureLimit?end:futureLimit,today};
}
function historyWindowLabel(period,window){
 const fmt=date=>date.toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'});
 if(period==='all')return 'All saved history';
 if(period==='today')return fmt(window.start);
 if(period==='month')return monthTitle(localMonthKey(window.start));
 if(period==='year')return String(window.start.getFullYear());
 const last=new Date(window.end);last.setDate(last.getDate()-1);
 const firstLabel=window.start.toLocaleDateString(undefined,{day:'numeric',month:'short',...(window.start.getFullYear()===last.getFullYear()?{}:{year:'numeric'})});
 return firstLabel+' – '+fmt(last);
}
function historyDuration(record){return Number.isFinite(record.rawDurationMs)?Math.max(0,record.rawDurationMs):durationMs(record.duration)}
function historyTagValues(session){
 if(!session||typeof session!=='object')return null;
 const details=session.activityDetailsV252;
 if(details==null)return [];
 if(typeof details!=='object'||Array.isArray(details))return null;
 if(!Object.prototype.hasOwnProperty.call(details,'historyTagsV1'))return [];
 return typeof window.lifeosHistoryTagValues==='function'?window.lifeosHistoryTagValues(details.historyTagsV1):null;
}
function historyPlanOverlap(workspace,range,period,items,periodItems,identityCounts,originals){
 const explanation='Clock overlap does not prove completion; unrecorded time remains unknown.';
 const unavailable=reason=>({label:'—',note:reason+' '+explanation});
 const engine=window.LifeOSUnifiedAnalytics,now=Date.now();
 if(window.lifeosRecoveryBlocked||window.lifeosTrackingCheckpointUnverified)return unavailable('Plan overlap is unavailable while saved copies need review.');
 if(!engine?.summarize||!engine?.unplacedPlans||!engine?.sessionIntervals||!Array.isArray(workspace?.schedule))return unavailable('Saved plan data is unavailable.');
 if(state.historyTag&&periodItems.some(item=>item.tags===null))return unavailable('Some saved tags need review before filtered plan overlap can be calculated.');
 const example=value=>!!(value?.seedBatch||value?.assumed||value?.isExample||value?.developmentExample||['assumed-demo','development-starter','development-seed','imported-example'].includes(value?.source)||value?.notes==='Synthetic Preview test record');
 let excludedExamples=false;const plans=[];
 for(const plan of workspace.schedule){
  if(!plan||typeof plan!=='object'||Array.isArray(plan))return unavailable('Some saved plans need review.');
  if(['cancelled','canceled','skipped','deleted'].includes(String(plan.status||'').trim().toLowerCase()))continue;
  if(example(plan)){excludedExamples=true;continue}
  if(!Number.isSafeInteger(Number(plan.startAt))||!Number.isSafeInteger(Number(plan.endAt)))return unavailable('Some saved plans need review.');
  plans.push(plan);
 }
 try{if(engine.unplacedPlans({schedule:plans}).length)return unavailable('Some saved plans need review.')}catch(_){return unavailable('Saved plan data is unavailable.')}
 const sessions=[],seen=new Set();
 for(const item of items){
  const id=String(item.id||'');if(!id||identityCounts.get(id)!==1)return unavailable('Some activity identities need review.');
  if(seen.has(id))continue;seen.add(id);
  const source=originals.get(id);if(!source)return unavailable('Some activity records need review.');
  if(example(source)){excludedExamples=true;continue}
  let parts;try{parts=engine.sessionIntervals(source,now)}catch(_){return unavailable('Some activity intervals need review.')}
  if(!parts.length||(Array.isArray(source.segments)&&parts.length!==source.segments.length)||parts.some(part=>!Number.isSafeInteger(part.start)||!Number.isSafeInteger(part.end)||part.end<=part.start))return unavailable('Some activity intervals need review.');
  sessions.push(source);
 }
 if(!plans.length)return unavailable('No elapsed scheduled time in this period.'+(excludedExamples?' Examples are excluded.':''));
 const midnight=date=>new Date(date.getFullYear(),date.getMonth(),date.getDate()).getTime();
 const earliest=plans.reduce((value,plan)=>Math.min(value,Number(plan.startAt)),now);
 const start=period==='all'?midnight(new Date(earliest)):midnight(range.start),end=Math.min(now,midnight(range.end));
 // All-history ends now rather than at the ordinary day window's end.
 const limit=period==='all'?now:end;
 if(!Number.isFinite(start)||!Number.isFinite(limit)||limit<=start)return unavailable('No elapsed scheduled time in this period.');
 let report;try{report=engine.summarize({sessions,schedule:plans},{start,end:limit,now})}catch(_){return unavailable('Plan overlap could not be calculated.')}
 const scheduled=report.uniquePlannedMs,recorded=report.recordedDuringPlannedMs;
 if(!Number.isSafeInteger(scheduled)||!Number.isSafeInteger(recorded)||scheduled<0||recorded<0||recorded>scheduled)return unavailable('Plan overlap could not be verified.');
 if(!scheduled)return unavailable('No elapsed scheduled time in this period.');
 const percent=100*recorded/scheduled,label=percent===0?'0%':percent>=100?'100%':percent<1?'<1%':percent>99?'>99%':Math.round(percent)+'%';
 const format=value=>value>0&&value<1000?'<1s':value>0&&value<3600000&&value%60000?exactDuration(value):durationLabel(value);
 return {label,note:format(recorded)+' of '+format(scheduled)+' elapsed scheduled time overlaps selected History records. Based on current saved plans. '+explanation+(excludedExamples?' Examples are excluded.':'')};
}
function historyDaySpan(a,b){
 const day=d=>Date.UTC(d.getFullYear(),d.getMonth(),d.getDate());
 return Math.max(0,Math.round((day(b)-day(a))/86400000));
}
function historyColor(name){
 const known={'University':'#65dfc0','Study':'#65dfc0','Work & business':'#65b8ee','Fitness':'#6bd7a0','Nutrition':'#e7bd54','Sleep':'#829ab5','Prayer':'#b89ae5','Quran & Arabic':'#a99aeb','Distraction':'#e38d8d','Other / review':'#a6bcd0'};
 return known[name]||'#a6bcd0';
}
function historyChart(records,period,window){
 const bins=new Map();
 function bin(key,label){if(!bins.has(key))bins.set(key,{key,label,groups:new Map(),total:0});return bins.get(key)}
 const span=historyDaySpan(window.start,window.end);
 const unit=period==='all'?'year':period==='year'?'month':period==='month'?'week':period==='custom'?(span<=7?'day':span<=77?'week':span<=365?'month':'year'):'day';
 function keyFor(date){
  if(unit==='year')return String(date.getFullYear());
  if(unit==='month')return localMonthKey(date);
  if(unit==='week'){const monday=new Date(date);monday.setDate(monday.getDate()-(monday.getDay()+6)%7);return localKey(monday)}
  return localKey(date);
 }
 function labelFor(date){
  if(unit==='year')return String(date.getFullYear());
  if(unit==='month')return date.toLocaleDateString(undefined,{month:'short',...(period==='custom'?{year:'2-digit'}:{})});
  if(unit==='week'){const monday=new Date(date);monday.setDate(monday.getDate()-(monday.getDay()+6)%7);return monday.toLocaleDateString(undefined,{day:'numeric',month:'short'})}
  return date.toLocaleDateString(undefined,{weekday:'short',...(['today','custom'].includes(period)?{day:'numeric'}:{})});
 }
 if(period==='all'){
  for(const record of records){const d=historyDate(record.dateKey);if(d)bin(String(d.getFullYear()),String(d.getFullYear()))}
 }else{
  const d=new Date(window.start);
  if(unit==='year')d.setMonth(0,1);
  else if(unit==='month')d.setDate(1);
  else if(unit==='week')d.setDate(d.getDate()-(d.getDay()+6)%7);
  for(;d<window.end;){
   bin(keyFor(d),labelFor(d));
   if(unit==='year')d.setFullYear(d.getFullYear()+1);
   else if(unit==='month')d.setMonth(d.getMonth()+1);
   else d.setDate(d.getDate()+(unit==='week'?7:1));
  }
 }
 for(const record of records){
  const d=historyDate(record.dateKey);if(!d)continue;
  const key=keyFor(d);
  const value=historyDuration(record),group=record.category||'Other / review',bucket=bins.get(key);
  if(!bucket)continue;
  bucket.total+=value;bucket.groups.set(group,(bucket.groups.get(group)||0)+value);
 }
 let displayed=Array.from(bins.values()).sort((a,b)=>a.key.localeCompare(b.key));
 const groupedEarlier=displayed.length>12;
 if(groupedEarlier){
  const old=displayed.slice(0,-11),earlier={key:'earlier',label:'Earlier',details:'Earlier '+old[0].label+' – '+old[old.length-1].label,groups:new Map(),total:0};
  for(const bucket of old){earlier.total+=bucket.total;for(const [name,ms] of bucket.groups)earlier.groups.set(name,(earlier.groups.get(name)||0)+ms)}
  displayed=[earlier,...displayed.slice(-11)];
 }
 const categories=new Map();for(const bucket of displayed)for(const [name,ms] of bucket.groups)categories.set(name,(categories.get(name)||0)+ms);
 const groups=Array.from(categories).sort((a,b)=>b[1]-a[1]).map(([name])=>name),max=Math.max(1,...displayed.map(b=>b.total));
 let html='<div class="ca-history-chart" aria-label="Recorded time by category">';
 if(!displayed.some(b=>b.total>0))html+='<p class="ca-history-chart-empty">No recorded time in this period.</p>';
 else{
  const axis=ms=>ms>0&&ms<60000?exactDuration(ms):durationLabel(ms);
  const density=displayed.length>=10?'dense':displayed.length>=6&&displayed.some(bucket=>bucket.label.length>4)?'crowded':'normal';
  const description=b=>(b.details||b.label)+' · '+durationLabel(b.total)+Array.from(b.groups).map(([name,ms])=>' · '+name+' '+durationLabel(ms)).join('');
  html+='<div class="ca-history-chart-plot"><div class="ca-history-axis" aria-hidden="true"><span>'+htmlEscape(axis(max))+'</span><span>'+htmlEscape(axis(max/2))+'</span><span>0m</span></div><div class="ca-history-bars" data-ca-density="'+density+'">';
  for(const b of displayed){
   html+='<div class="ca-history-bar-column"><div class="ca-history-bar" role="img" aria-label="'+htmlEscape(description(b))+'" title="'+htmlEscape(description(b))+'">';
   for(const [name,ms] of b.groups)html+='<span title="'+htmlEscape(name+' · '+durationLabel(ms))+'" style="height:'+Math.max(0,ms/max*100)+'%;background:'+historyColor(name)+'"></span>';
   html+='</div><small>'+htmlEscape(b.label)+'</small></div>';
  }
  html+='</div></div><div class="ca-history-legend">';
  for(const name of groups)html+='<span><i style="background:'+historyColor(name)+'"></i>'+htmlEscape(name)+'</span>';
  html+='</div>';
  if(density!=='normal')html+='<details class="ca-history-chart-values"><summary><span class="ca-chart-values-show">Show</span><span class="ca-chart-values-hide">Hide</span> chart values</summary><ul>'+displayed.map(bucket=>'<li>'+htmlEscape(description(bucket))+'</li>').join('')+'</ul></details>';
 }
 const undated=records.filter(r=>!historyDate(r.dateKey)).length;
 return html+'<small class="ca-history-chart-note">'+(groupedEarlier?'Earlier '+unit+'s grouped · ':'')+'Recorded duration, including concurrent time.'+(undated?' '+undated+' undated '+(undated===1?'entry':'entries')+' excluded from chart.':'')+'</small></div>';
}
function historyRecoveryMode(){
 if(window.lifeosTrackingCheckpointUnverified)return 'unavailable';
 if(!window.lifeosRecoveryBlocked)return 'verified';
 try{return window.lifeosCanInspectRecoveryCopy?.()?'recovery-copy':'unavailable'}catch(_){return 'unavailable'}
}
function historyWorkspace(){
 // An unverified save or unreadable recovery data is not an empty history.
 // A validated recovery copy can be shown as explicitly provisional and read-only.
 if(historyRecoveryMode()==='unavailable')return null;
 try{
  if(typeof window.lifeosReadOnlyWorkspace!=='function')return null;
  const workspace=window.lifeosReadOnlyWorkspace();
  return workspace&&Array.isArray(workspace.sessions)?workspace:null;
 }catch(_){return null}
}
function historyRecoveryNotice(){
 return '<div class="ca-panel ca-history-recovery-copy" data-ca-history-recovery role="status"><strong>Viewing a recovery copy</strong><p>Other saved copies may differ. This view is read-only; saving and sync are paused. Export a recovery bundle and keep your existing data.</p></div>';
}
function renderHistoryUnavailable(target,review){
 const signature='activity-history-unavailable';
 if(target.dataset.caSignature!==signature){
  target.innerHTML='<div class="ca-section-head"><span class="ca-section-icon">'+(review?'▥':'▣')+'</span><div><h2>'+(review?'Review & Insights':'Activity History')+'</h2></div></div>'+
   '<div class="ca-panel ca-history-unavailable" data-ca-history-unavailable role="status"><strong>Activity history unavailable</strong><p>Saved activity data could not be verified. Totals and activity details are unavailable. If a recovery warning is shown, use its recovery export and keep your existing app data.</p></div>';
  target.dataset.caSignature=signature;
 }
 if(review)state.lastReview=Date.now();else{state.history=[];state.lastHistory=Date.now()}
}
function renderHistory(){
 if(!shell)return;
 const target=$('caHistory');if(!target)return;
 const workspace=historyWorkspace();if(!workspace){renderHistoryUnavailable(target,false);return}
 const recoveryCopy=!!window.lifeosRecoveryBlocked;
 state.history=readHistory(workspace);
 const range=historyWindow(state.historyPeriod);
 const originals=new Map((workspace?.sessions||[]).map(s=>[String(s.id),s]));
 const identityCounts=new Map();for(const source of workspace.sessions){if(source?.id==null)continue;const id=String(source.id);identityCounts.set(id,(identityCounts.get(id)||0)+1)}
 for(const item of state.history){
  const id=String(item.id),source=identityCounts.get(id)===1?originals.get(id):null;
  item.category=window.lifeosActivityClassification?.(source||{name:item.name})?.group||'Other / review';item.tags=historyTagValues(source);
 }
 const periodItems=state.history.filter(x=>state.historyPeriod==='all'||(x.dateKey&&x.dateKey>=localKey(range.start)&&x.dateKey<localKey(range.limit)));
 const tags=new Map();for(const item of periodItems)for(const tag of item.tags||[]){const key=tag.toLocaleLowerCase();if(!tags.has(key))tags.set(key,tag)}
 if(state.historyTag&&!tags.has(state.historyTag))state.historyTag='';
 const filtered=periodItems.filter(x=>(!state.historyCategory||x.category===state.historyCategory)&&(!state.historyActivity||x.name===state.historyActivity)&&(!state.historyTag||(x.tags||[]).some(tag=>tag.toLocaleLowerCase()===state.historyTag))
  &&(x.name+' '+x.time+' '+x.day).toLowerCase().includes(state.query.toLowerCase()));
 filtered.sort((a,b)=>{
  const direction=state.historyOrder==='oldest'?1:-1,day=(a.dateKey||'').localeCompare(b.dateKey||'');
  const first=Number(originals.get(String(a.id))?.startAt)||0,second=Number(originals.get(String(b.id))?.startAt)||0;
  return direction*(day||(first-second));
 });
 const planOverlap=historyPlanOverlap(workspace,range,state.historyPeriod,filtered,periodItems,identityCounts,originals);
 const groupedHistory=['month','year','all'].includes(state.historyPeriod)||(state.historyPeriod==='custom'&&historyDaySpan(range.start,range.end)>31);
 const monthCount=groupedHistory?new Set(filtered.map(item=>/^\d{4}-\d{2}-\d{2}$/.test(item.dateKey||'')?item.dateKey.slice(0,7):'undated')).size:0;
 const monthPageSize=12,monthPages=Math.max(1,Math.ceil(monthCount/monthPageSize));state.historyPage=Math.max(0,Math.min(state.historyPage,monthPages-1));
 const signature=[recoveryCopy?'recovery-copy':'verified',state.historyPage,state.historyPeriod,state.historyMonth,state.historyAnchor,state.historyFrom,state.historyTo,state.historyCategory,state.historyActivity,state.historyTag,state.historyOrder,state.query,localKey(range.today),periodItems.map(x=>[x.id,x.dateKey,x.duration,x.rawDurationMs,x.time,x.name,x.category,JSON.stringify(x.tags)].join(':')).join('|')].join('|');
 if(target.dataset.caSignature===signature){
  const value=target.querySelector('[data-ca-history-plan-overlap]'),note=target.querySelector('[data-ca-history-plan-note]');
  if(value)value.textContent=planOverlap.label;if(note)note.textContent=planOverlap.note;
  state.lastHistory=Date.now();return
 }
 const openDays=new Set(Array.from(target.querySelectorAll('details.ca-day[open]')).map(el=>el.dataset.caDay));
 const openWeeks=new Set(Array.from(target.querySelectorAll('details.ca-history-week[open]')).map(el=>el.dataset.caWeek));
 const openMonths=new Set(Array.from(target.querySelectorAll('details.ca-history-month[open]')).map(el=>el.dataset.caMonth));
 // Opening the monthly or all-history view starts with its most recent month visible.
 const wasMonthView=['month','year','all','custom'].includes(target.dataset.caPeriod);
 const customPanel=target.querySelector('#caHistoryCustom'),customOpen=(!!customPanel&&!customPanel.hidden)||state.historyPeriod==='custom';
 const queryActive=Boolean(state.query.trim());
 let page='<div class="ca-section-head"><span class="ca-section-icon">▣</span><div><h2>Activity History</h2><p>Your recorded activities and sessions</p></div></div>';
 if(recoveryCopy)page+=historyRecoveryNotice();
 page+='<div class="ca-toolbar"><input id="caHistorySearch" class="ca-search" type="search" placeholder="⌕  Search activities..." aria-label="Search activity history" value="'+htmlEscape(state.query)+'"></div>';
 page+='<div class="ca-filter-row">';
 for(const [key,label] of [['today','Day'],['week','Week'],['month','Month'],['year','Year'],['all','All']])
  page+='<button type="button" class="ca-chip" data-ca-period="'+key+'" aria-pressed="'+(state.historyPeriod===key)+'" '+(key==='all'?'aria-label="All time"':'')+'>'+label+'</button>';
 page+='<button type="button" class="ca-chip" data-ca-history-custom-toggle aria-controls="caHistoryCustom" aria-expanded="'+customOpen+'" aria-pressed="'+(state.historyPeriod==='custom')+'">Custom</button>';
 page+='</div>';
 if(!['all','custom'].includes(state.historyPeriod)){
  const atCurrent=range.end>range.today;
  page+='<div class="ca-month-navigation"><button type="button" data-ca-history-move="-1" aria-label="Previous '+htmlEscape(state.historyPeriod==='today'?'day':state.historyPeriod)+'">‹</button>';
  page+='<strong>'+htmlEscape(historyWindowLabel(state.historyPeriod,range))+'</strong>';
  page+='<button type="button" data-ca-history-move="1" '+(atCurrent?'disabled':'')+' aria-label="Next '+htmlEscape(state.historyPeriod==='today'?'day':state.historyPeriod)+'">›</button></div>';
 }else page+='<p class="ca-history-range">'+htmlEscape(state.historyPeriod==='all'?'All saved history':historyWindowLabel('custom',range))+'</p>';
 page+='<div id="caHistoryCustom" class="ca-history-custom" '+(customOpen?'':'hidden')+'><div><label>From<input id="caHistoryFrom" type="date" max="'+htmlEscape(localKey(range.today))+'" value="'+htmlEscape(state.historyDraftFrom)+'"></label><label>To<input id="caHistoryTo" type="date" max="'+htmlEscape(localKey(range.today))+'" value="'+htmlEscape(state.historyDraftTo)+'"></label><button type="button" data-ca-history-apply>View</button></div><p role="status" id="caHistoryRangeError"></p></div>';
 const total=items=>items.reduce((acc,r)=>acc+historyDuration(r),0),sum=total(filtered),dates=new Set(filtered.map(r=>r.dateKey).filter(Boolean));
 const first=Array.from(dates).sort()[0],avgStart=state.historyPeriod==='all'?historyDate(first):range.start;
 const days=avgStart?historyDaySpan(avgStart,state.historyPeriod==='all'?new Date(range.today.getFullYear(),range.today.getMonth(),range.today.getDate()+1,12):range.limit):0;
 const avg=days&&!filtered.some(r=>!r.dateKey)?durationLabel(sum/days):'—';
 page+='<div class="ca-history-metrics"><div><strong data-ca-history-total>'+htmlEscape(durationLabel(sum))+'</strong><small>Recorded</small></div><div><strong data-ca-history-average>'+htmlEscape(avg)+'</strong><small>Daily average</small></div><div><strong data-ca-history-count>'+new Set(filtered.map(r=>r.id)).size+'</strong><small>Activities</small></div><div><strong data-ca-history-plan-overlap aria-describedby="caHistoryPlanNote">'+htmlEscape(planOverlap.label)+'</strong><small>Plan-time overlap</small></div></div>';
 page+=historyChart(filtered,state.historyPeriod,range);
 const names=Array.from(new Set(periodItems.map(x=>x.name))).sort((a,b)=>a.localeCompare(b));
 const categories=Array.from(new Set(periodItems.map(x=>x.category))).sort((a,b)=>a.localeCompare(b));
 const select=(key,label,values,value)=>'<label><span class="ca-visually-hidden">'+label+'</span><select data-ca-history-filter="'+key+'" aria-label="'+label+'"><option value="">All '+(key==='activity'?'activities':'categories')+'</option>'+values.map(v=>'<option value="'+htmlEscape(v)+'" '+(v===value?'selected':'')+'>'+htmlEscape(v)+'</option>').join('')+'</select></label>';
 const tagOptions=Array.from(tags).sort((a,b)=>a[1].localeCompare(b[1])).map(([key,label])=>'<option value="'+htmlEscape(key)+'" '+(key===state.historyTag?'selected':'')+'>'+htmlEscape(label)+'</option>').join('');
 page+='<div class="ca-history-filters">'+select('activity','Filter activities',names,state.historyActivity)+select('category','Filter categories',categories,state.historyCategory)+'<label><span class="ca-visually-hidden">Filter tags</span><select data-ca-history-filter="tag" aria-label="Filter tags"><option value="">All tags</option>'+tagOptions+'</select></label><label><span class="ca-visually-hidden">Sort activities</span><select data-ca-history-filter="order" aria-label="Sort activities"><option value="newest" '+(state.historyOrder==='newest'?'selected':'')+'>Newest</option><option value="oldest" '+(state.historyOrder==='oldest'?'selected':'')+'>Oldest</option></select></label></div>';
 if(state.historyTag&&periodItems.some(item=>item.tags===null))page+='<p class="ca-history-time-note">Some saved tag data is unavailable and cannot be included in this filter.</p>';
 page+='<p class="ca-history-time-note"><span data-ca-history-days>'+dates.size+'</span> active '+(dates.size===1?'day':'days')+' · Summed activity time includes overlaps; it can exceed unique time.<span id="caHistoryPlanNote" data-ca-history-plan-note>'+htmlEscape(planOverlap.note)+'</span></p>';
 if(!filtered.length)page+='<div class="ca-panel ca-empty">No recorded sessions match these filters.</div>';
 // Each row is a recorded day portion. It belongs to exactly one day and week.
 const dayGroups=new Map();
 for(const rec of filtered){
  const dayKey=rec.dateKey||rec.day;
  if(!dayGroups.has(dayKey))dayGroups.set(dayKey,{key:dayKey,label:rec.day,items:[]});
  dayGroups.get(dayKey).items.push(rec);
 }
 const firstDay=dayGroups.keys().next().value,initialPeriod=!target.dataset.caSignature||target.dataset.caPeriod!==state.historyPeriod;
 const activityCount=items=>new Set(items.map((item,index)=>item.id?'id:'+item.id:'unknown:'+index)).size;
 function dayMarkup(group){
  const items=group.items,count=activityCount(items);
  const dayOpen=queryActive||openDays.has(group.key)||(initialPeriod&&!groupedHistory&&group.key===firstDay);
  let out='<details class="ca-day" data-ca-day="'+htmlEscape(group.key)+'" '+(dayOpen?'open':'')+'>';
  out+='<summary class="ca-day-summary"><span class="ca-day-main"><strong>'+htmlEscape(group.label)+'</strong><small>'+count+' '+(count===1?'activity':'activities')+' · '+' summed '+htmlEscape(durationLabel(total(items)))+'</small></span>';
  out+='<span class="ca-day-toggle"><span class="ca-day-show">Show activities</span><span class="ca-day-hide">Hide activities</span><span class="ca-day-arrow" aria-hidden="true">⌄</span></span></summary>';
  out+='<div class="ca-day-activities">';
  for(const record of items){
   out+='<button type="button" class="ca-history-item" data-ca-sheet="record" data-ca-id="'+htmlEscape(record.id)+'" data-ca-day-key="'+htmlEscape(record.dateKey||'')+'" aria-label="'+htmlEscape(record.name+' · '+record.category+' · '+record.time+' · '+record.duration)+'"><i class="ca-dot" style="background:'+historyColor(record.category)+'"></i><span class="ca-h-text"><strong title="'+htmlEscape(record.name)+'">'+htmlEscape(record.name)+'</strong><small>'+htmlEscape(record.time)+'</small></span><span class="ca-h-category" title="'+htmlEscape(record.category)+'">'+htmlEscape(record.category)+'</span><span class="ca-h-duration">'+htmlEscape(record.duration)+'</span><span aria-hidden="true">›</span></button>';
  }
  return out+'</div></details>';
 }
 if(groupedHistory){
  const months=new Map();
  for(const day of dayGroups.values()){
   const monthKey=/^\d{4}-\d{2}-\d{2}$/.test(day.key)?day.key.slice(0,7):'undated';
   const week=isoWeekInfo(day.key);
   if(!months.has(monthKey))months.set(monthKey,{key:monthKey,weeks:new Map(),items:[]});
   const month=months.get(monthKey);month.items.push(...day.items);
   if(!month.weeks.has(week.key))month.weeks.set(week.key,{...week,days:[],items:[]});
   const weekGroup=month.weeks.get(week.key);
   weekGroup.days.push(day);weekGroup.items.push(...day.items);
  }
  // Limit mounted history to twelve months at a time. Totals and charts above
  // continue to use every matching record; older months remain reachable.
  const allMonths=[...months.values()],visibleMonths=allMonths.slice(state.historyPage*monthPageSize,(state.historyPage+1)*monthPageSize);
  if(allMonths.length>monthPageSize){const first=state.historyPage*monthPageSize+1,last=Math.min(allMonths.length,first+monthPageSize-1);page+='<div class="ca-history-pages" role="group" aria-label="History month pages"><span aria-live="polite">Months '+first+'–'+last+' of '+allMonths.length+' · totals include all matches</span><div><button type="button" data-ca-history-page="-1" '+(state.historyPage===0?'disabled':'')+'>Previous months</button><button type="button" data-ca-history-page="1" '+(state.historyPage>=monthPages-1?'disabled':'')+'>Next months</button></div></div>'}
  let monthIndex=0;
  for(const month of visibleMonths){
   const monthOpen=queryActive||state.historyPeriod==='month'||openMonths.has(month.key)||(!wasMonthView&&monthIndex===0),monthCount=activityCount(month.items);
   page+='<details class="ca-history-month" data-ca-month="'+htmlEscape(month.key)+'" '+(monthOpen?'open':'')+'>';
   page+='<summary class="ca-history-month-summary"><span class="ca-history-group-main"><strong>'+htmlEscape(monthTitle(month.key))+'</strong><small>'+month.weeks.size+' '+(month.weeks.size===1?'week':'weeks')+' · '+monthCount+' '+(monthCount===1?'activity':'activities')+' · '+' summed '+htmlEscape(durationLabel(total(month.items)))+'</small></span><span class="ca-history-group-toggle"><span class="ca-history-group-show">Show weeks</span><span class="ca-history-group-hide">Hide weeks</span><span class="ca-history-group-arrow" aria-hidden="true">⌄</span></span></summary>';
   page+='<div class="ca-history-month-body">';
   for(const week of month.weeks.values()){
    const weekKey=month.key+'|'+week.key,weekCount=activityCount(week.items);
    page+='<details class="ca-history-week" data-ca-week="'+htmlEscape(weekKey)+'" '+(queryActive||openWeeks.has(weekKey)?'open':'')+'>';
    page+='<summary class="ca-history-week-summary"><span class="ca-history-group-main"><strong>'+htmlEscape(week.label)+'</strong><small>'+week.days.length+' '+(week.days.length===1?'day':'days')+' · '+weekCount+' '+(weekCount===1?'activity':'activities')+' · '+' summed '+htmlEscape(durationLabel(total(week.items)))+'</small></span>';
    page+='<span class="ca-history-group-toggle"><span class="ca-history-group-show">Show days</span><span class="ca-history-group-hide">Hide days</span><span class="ca-history-group-arrow" aria-hidden="true">⌄</span></span></summary>';
    page+='<div class="ca-history-week-body">';
    for(const day of week.days)page+=dayMarkup(day);
    page+='</div></details>';
   }
   page+='</div></details>';
   monthIndex++;
  }
 }else{
  for(const day of dayGroups.values())page+=dayMarkup(day);
 }
 if(!recoveryCopy)page+='<button type="button" class="ca-compact-link" data-ca-sheet="past">＋ Log a past activity</button>';
 target.innerHTML=page;target.dataset.caSignature=signature;target.dataset.caPeriod=state.historyPeriod;state.lastHistory=Date.now();
}
function readOverview(){
 return {total:$('tracked')?.textContent.trim()||'—',unique:$('uniqueTime')?.textContent.trim()||'—',
   overlap:$('overlapTime')?.textContent.trim()||'—',completed:$('completed')?.textContent.trim()||'0',
   distraction:$('distractionHint')?.textContent.trim()||'No distraction currently running'};
}
function renderReview(){
 if(!shell)return;
 const target=$('caReview');if(!target)return;
 const workspace=historyWorkspace();if(!workspace){renderHistoryUnavailable(target,true);return}
 const recoveryCopy=!!window.lifeosRecoveryBlocked;
 const stats=readOverview();
 const today=window.lifeosTodayAPlusSnapshot?.().metrics;
 const records=readHistory(workspace).filter(x=>matchesPeriod(x,state.reviewPeriod));
 const originals=new Map(workspace.sessions.map(s=>[String(s.id),s]));
 for(const record of records)record.category=window.lifeosActivityClassification?.(originals.get(String(record.id))||{name:record.name})?.group||'Other / review';
 const at=Date.now(),begin=new Date(at);begin.setHours(0,0,0,0);
 if(state.reviewPeriod==='week')begin.setDate(begin.getDate()-(begin.getDay()+6)%7);
 else if(state.reviewPeriod==='month')begin.setDate(1);
 const averageStart=state.reviewPeriod==='all'?-8640000000000000:begin.getTime();
 let averageReport=null;
 try{if(state.reviewGrouping==='activity')averageReport=window.LifeOSUnifiedAnalytics?.activityAverages?.(workspace,{start:averageStart,end:at,now:at})||null}catch(error){console.warn('Activity averages unavailable',error)}
 const signature=(recoveryCopy?'recovery-copy':'verified')+'|'+state.reviewPeriod+'|'+state.reviewGrouping+'|'+localKey(new Date())+'|'+records.map(x=>[x.id,x.dateKey,x.duration,x.rawDurationMs,x.name,x.category].join(':')).join('|')+'|'+stats.unique+'|'+stats.overlap+'|'+stats.distraction+'|'+Math.round((today?.total||0)/60000)+'|'+JSON.stringify(averageReport);
 if(target.dataset.caSignature===signature){state.lastReview=Date.now();return}
 const moreOpen=Boolean(target.querySelector('.ca-review-more')?.open);
 const averageMoreOpen=Boolean(target.querySelector('.ca-average-more')?.open);
 const groups=new Map(),activityGroups=new Map(),dates=new Map(),ids=new Set();
 let recordedMs=0;
 for(const x of records){
  const ms=(x.rawDurationMs??durationMs(x.duration));
  recordedMs+=ms;
  const group=state.reviewGrouping==='category'?x.category:x.name;
  groups.set(group,(groups.get(group)||0)+ms);activityGroups.set(x.name,(activityGroups.get(x.name)||0)+ms);
  const date=x.dateKey||(dayDate(x)?localKey(dayDate(x)):'');
  if(date)dates.set(date,(dates.get(date)||0)+ms);
  if(x.id)ids.add(x.id);
 }
 const sessionCount=ids.size||records.length;
 const sorted=[...groups].filter(([,ms])=>ms>0).sort((a,b)=>b[1]-a[1]),activities=[...activityGroups].filter(([,ms])=>ms>0).sort((a,b)=>b[1]-a[1]),top=sorted;
 const sum=top.reduce((n,x)=>n+x[1],0),palette=['#78efb9','#76bbff','#b790ff','#f2cd67','#e4a079','#b8c8d8'];
 const color=(name,index)=>state.reviewGrouping==='category'?historyColor(name):palette[index%palette.length];
 let angle=0;const parts=[];
 for(let i=0;i<top.length;i++){
  const next=angle+100*top[i][1]/(sum||1);
  parts.push(color(top[i][0],i)+' '+angle.toFixed(2)+'% '+next.toFixed(2)+'%');
  angle=next;
 }
 const scope={today:'Today',week:'This week',month:'This month',all:'All saved history'}[state.reviewPeriod]||'Recorded time';
 let page='<div class="ca-section-head"><span class="ca-section-icon">▥</span><div><h2>Review & Insights</h2><p>Understand your time, focus and distractions</p></div></div>';
 if(recoveryCopy)page+=historyRecoveryNotice();
 page+='<div class="ca-filter-row">';
 for(const [key,label] of [['today','Today'],['week','This Week'],['month','This Month'],['all','All']])
  page+='<button type="button" class="ca-chip" data-ca-review-period="'+key+'" aria-pressed="'+(state.reviewPeriod===key)+'">'+label+'</button>';
 page+='</div><p class="ca-review-scope">'+scope+' · confirmed finished activity portions</p>';
 const average=sessionCount?durationLabel(recordedMs/sessionCount):'—';
 const mainMetrics=[
  ['◎',sessionCount?durationLabel(recordedMs):'0m','Finished activity time'],
  ['▱',String(sessionCount),'Finished sessions'],
  ['◷',average,'Average per session'],
  ['◇',activities.length?activities[0][0]:'—','Most tracked activity']
 ];
 page+='<div class="ca-metrics">';
 for(const [icon,value,title] of mainMetrics)
  page+='<div class="ca-metric"><div class="ca-micon">'+icon+'</div><b>'+htmlEscape(value)+'</b><span>'+title+'</span></div>';
 page+='</div>';
 if(state.reviewPeriod==='today')
  page+='<div class="ca-inline-note">Today, including ongoing activity: total recorded <b>'+htmlEscape(durationLabel(today?.total||0))+'</b>; unique tracked <b>'+htmlEscape(durationLabel(today?.unique||0))+'</b>; additional overlap <b>'+htmlEscape(durationLabel(today?.overlap||0))+'</b>. The finished activity total above excludes ongoing sessions.</div>';
 page+='<div class="ca-panel"><div class="ca-review-chart-head"><h3 class="ca-card-heading">Recorded time</h3><div class="ca-review-group" role="group" aria-label="Group recorded time"><button type="button" data-ca-review-group="category" aria-pressed="'+(state.reviewGrouping==='category')+'">Category</button><button type="button" data-ca-review-group="activity" aria-pressed="'+(state.reviewGrouping==='activity')+'">Activity</button></div></div>';
 if(!top.length)page+='<div class="ca-empty">No finished activity time in this period. Your historical data remains available under All.</div>';
 else {
  page+='<div class="ca-donut-area"><div class="ca-donut" role="img" aria-label="'+htmlEscape('Finished recorded time '+durationLabel(sum))+'" style="background:conic-gradient('+parts.join(',')+')"><div class="ca-donut-inner"><strong>'+htmlEscape(durationLabel(sum))+'</strong><small>Finished</small></div></div><div class="ca-legend">';
  const legend=(item,i)=>{const duration=durationLabel(item[1]),share=categoryShare(item[1],sum);return '<button type="button" class="ca-legend-row" data-ca-review-drill="'+htmlEscape(item[0])+'" aria-label="'+htmlEscape('Review '+item[0]+', '+duration+', '+share)+'"><span class="ca-legend-label"><i class="ca-dot" style="background:'+color(item[0],i)+'"></i><span>'+htmlEscape(item[0])+'</span></span><b>'+htmlEscape(duration+' · '+share)+'</b></button>'};
  top.slice(0,5).forEach((item,i)=>{page+=legend(item,i)});
  if(top.length>5)page+='<details class="ca-review-more" '+(moreOpen?'open':'')+'><summary><span class="ca-review-show">Show</span><span class="ca-review-hide">Hide</span> '+(top.length-5)+' more</summary>'+top.slice(5).map((item,i)=>legend(item,i+5)).join('')+'</details>';
  page+='</div></div>';
 }
 page+='</div>';
 if(state.reviewGrouping==='activity'){
  page+='<section class="ca-panel ca-activity-averages"><h3 class="ca-card-heading">Activity averages</h3><p>Finished sessions · '+htmlEscape(scope)+'. Grouped by saved name. Only time within this period is counted; paused time is excluded.</p>';
  if(!averageReport)page+='<div class="ca-empty">Activity averages are unavailable.</div>';
  else if(!averageReport.activities.length)page+='<div class="ca-empty">No eligible finished activities in this period.</div>';
  else{
   const avgLabel=ms=>ms<60000?exactDuration(ms):durationLabel(ms);
   const avgRow=x=>'<button type="button" class="ca-average-row" data-ca-review-drill="'+htmlEscape(x.name)+'" aria-label="'+htmlEscape('Review '+x.name+', average '+avgLabel(x.averageMs)+' over '+x.sessions+' finished '+(x.sessions===1?'session':'sessions'))+'"><span><strong>'+htmlEscape(x.name)+'</strong><small>'+x.sessions+' finished '+(x.sessions===1?'session':'sessions')+'</small></span><b>'+htmlEscape(avgLabel(x.averageMs))+' <small>avg</small></b></button>';
   page+=averageReport.activities.slice(0,5).map(avgRow).join('');
   if(averageReport.activities.length>5){const remaining=averageReport.activities.length-5;page+='<details class="ca-average-more" '+(averageMoreOpen?'open':'')+'><summary><span class="ca-average-show">Show</span><span class="ca-average-hide">Hide</span> '+remaining+' more '+(remaining===1?'activity':'activities')+'</summary>'+averageReport.activities.slice(5).map(avgRow).join('')+'</details>'}
  }
  if(averageReport?.excluded)page+='<p>Some sessions were excluded because their identifiers or segment timings need review.</p>';
  page+='<p>Examples and active sessions are not included. Select an activity to inspect its history.</p></section>';
 }
 page+='<div class="ca-panel"><h3 class="ca-card-heading">Recorded time by day</h3>';
 const current=new Date(),count=state.reviewPeriod==='today'?1:state.reviewPeriod==='week'?(current.getDay()+6)%7+1:state.reviewPeriod==='month'?Math.min(current.getDate(),14):14;
 let days=[];
 for(let i=count-1;i>=0;i--){
  const d=new Date();d.setHours(12,0,0,0);d.setDate(d.getDate()-i);
  const key=localKey(d);
  days.push({key,label:d.toLocaleDateString(undefined,{weekday:'short'}),ms:dates.get(key)||0});
 }
 const max=Math.max(1,...days.map(x=>x.ms));
 if(days.some(x=>x.ms>0)){
  page+='<div class="ca-bars" aria-label="Time by day">';
  for(const item of days)page+='<div class="ca-bar '+(item.ms?'':'ca-zero')+'" style="height:'+(item.ms?Math.max(3,Math.round(item.ms/max*100)):0)+'%" title="'+htmlEscape(item.key+' · '+durationLabel(item.ms))+'"><span>'+htmlEscape(item.label)+'</span></div>';
  const chartScope=state.reviewPeriod==='week'?'This week through today':state.reviewPeriod==='month'?'Latest '+count+' days of this month':state.reviewPeriod==='all'?'Latest '+count+' days':'Today';
  page+='</div><div class="ca-chart-caption">'+chartScope+' · total recorded time from saved finished activities; simultaneous activities may overlap.</div>';
 }else page+='<div class="ca-empty">No completed activity time found for the displayed days.</div>';
 page+='</div>';
 if(!recoveryCopy)page+='<div class="ca-panel ca-distraction-band"><div><b>△ &nbsp; Distraction review</b><p>'+htmlEscape(stats.distraction)+'</p></div><button type="button" class="ca-soft-button" data-ca-sheet="distraction">Review ›</button></div>';
 if(activities.length){
  page+='<div class="ca-panel ca-insights-panel"><h3 class="ca-card-heading">Your activity insights</h3><div class="ca-insight-row"><span class="ca-insight-icon">✓</span><span><strong>'+htmlEscape(activities[0][0])+'</strong> is your most tracked finished activity in this period.</span></div>';
  page+='<div class="ca-insight-row"><span class="ca-insight-icon">✓</span><span>'+sessionCount+' finished session'+(sessionCount===1?'':'s')+' · '+htmlEscape(durationLabel(recordedMs))+' recorded.</span></div></div>';
 }
 target.innerHTML=page;target.dataset.caSignature=signature;state.lastReview=Date.now();
}
function localKey(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
function readRealFocusState(){
 try{
  const raw=window.localStorage.getItem('lifeos.personal.focus.v207');
  const value=raw?JSON.parse(raw):null;
  return value&&value.kind==='focus'&&['running','paused','break','ringing'].includes(value.mode)?value:null;
 }catch{return null}
}
function readFocusRevision(){try{return {ok:true,raw:window.localStorage.getItem('lifeos.personal.focus.v207')}}catch(_){return {ok:false,raw:null}}}
function focusActionProblem(message,lock=false){
 let note=$('caFocusActionError');if(!note){note=e('p','ca-inline-error');note.id='caFocusActionError';note.setAttribute('role','alert');dialogBody.querySelector('.ca-focus-live-actions')?.after(note)}
 if(note)note.textContent=message;
 if(lock)dialogBody.querySelectorAll('[data-ca-focus-control],button[data-ca-focus-edit]').forEach(button=>{button.disabled=true});
}
function readRunningAlarm(){
 try{
  const raw=window.localStorage.getItem('lifeos.personal.focus.v207');
  const value=raw?JSON.parse(raw):null;
  return value&&value.kind==='alarm'&&value.mode==='running'&&Number.isFinite(Number(value.end))&&Number(value.end)>Date.now()?value:null;
 }catch{return null}
}
function focusRemainingMs(value){
 return Math.max(0,value?.mode==='running'?Number(value.end)-Date.now():value?.mode==='break'&&Number.isFinite(value.autoBreakUntil)?value.autoBreakUntil-Date.now():Number(value?.remainingMs)||0);
}
function focusClock(ms){
 const sec=Math.floor(Math.max(0,ms)/1000);
 return String(Math.floor(sec/3600)).padStart(2,'0')+':'+String(Math.floor(sec/60)%60).padStart(2,'0')+':'+String(sec%60).padStart(2,'0');
}
function focusDeviceControls(){
 const status=typeof window.Notification==='function'&&window.Notification.permission==='granted'?'Permission granted':'Manage notification permission';
 const native=Boolean(window.LifeOSNative&&typeof window.LifeOSNative.postMessage==='function');
 return '<section class="ca-focus-device-panel" aria-label="Focus notifications and Do Not Disturb">'
  +'<div class="ca-focus-device-row"><span class="ca-focus-device-icon" aria-hidden="true">♧</span>'
  +'<div class="ca-focus-device-copy"><strong>Notifications</strong><small>'+status+' · Android may restrict background delivery</small></div>'
  +'<div class="ca-focus-device-buttons"><button type="button" data-ca-focus-notifications>Allow</button><button type="button" data-ca-focus-notification-settings>'+ (native?'Settings':'Help')+'</button></div></div>'
  +'<details class="ca-focus-dnd"><summary><span class="ca-focus-device-icon" aria-hidden="true">☾</span><span class="ca-focus-device-copy"><strong>Do Not Disturb</strong><small>Controlled by Android, not by LifeOS</small></span><span class="ca-focus-device-link">How to enable ⌄</span></summary>'
  +'<p>On Android, swipe down twice from the top to open Quick Settings. Tap <strong>Do Not Disturb</strong> to turn it on or off. Touch and hold the tile to choose which calls and notifications may interrupt you. LifeOS does not change this setting automatically.</p></details>'
  +'</section>';
}
function focusAlertControls(){
 const settings=window.LifeOSAlertEngineV221?.load?.(),available=Boolean(settings&&$('lo221-sound')&&$('lo221-vibrate'));
 return '<div class="ca-focus-alerts" aria-label="Focus alert settings">'
  +[['sound','Sound'],['vibration','Vibration']].map(([key,label])=>'<label><span>'+label+'</span><input type="checkbox" data-ca-focus-alert="'+key+'" '+(settings?.[key]?'checked ':'')+(available?'':'disabled')+'></label>').join('')
  +'</div><p class="ca-focus-alert-status" id="caFocusAlertStatus" role="status">'+(available?'':'Alert settings unavailable.')+'</p>';
}
function timerSession(id){return (window.lifeosReadOnlyWorkspace?.()?.sessions||[]).find(s=>String(s.id)===String(id))}
function timerFingerprint(session){return session?JSON.stringify({id:session.id,status:session.status,startAt:session.startAt,segments:session.segments,guard:session.durationGuardV78||null}):''}
function updateTimerSave(){
 const select=$('caLimitActivity'),input=$('caExpectedMinutes'),mode=$('caLimitAction'),button=$('caTimerSave');if(!select||!input||!mode||!button)return;
 const n=Number(input.value),valid=Boolean(select.value&&input.value&&Number.isSafeInteger(n)&&n>=5&&n<=1440);
 button.disabled=!valid||(button.dataset.caSavedId===select.value&&button.dataset.caSavedMinutes===String(n)&&button.dataset.caSavedMode===mode.value);
 for(const preset of dialogBody.querySelectorAll('[data-ca-limit]'))preset.setAttribute('aria-pressed',String(Number(preset.dataset.caLimit)===n&&Boolean(input.value)));
}
function syncTimerForm(){
 const select=$('caLimitActivity'),input=$('caExpectedMinutes'),mode=$('caLimitAction'),button=$('caTimerSave');if(!select||!input||!mode||!button)return;
 const session=timerSession(select.value),guard=window.LifeOSDurationGuardV78?.valid?.(session);
 input.value=guard?String(guard.targetMinutes):'';mode.value=guard?.mode||'warn';
 button.dataset.caSavedId=guard?select.value:'';button.dataset.caSavedMinutes=guard?String(guard.targetMinutes):'';button.dataset.caSavedMode=guard?.mode||'';
 const status=$('caTimerStatus');if(status)status.textContent='';updateTimerSave();
}
function syncProfileForm(){
 const select=$('caProfileType'),input=$('caProfileMinutes');if(!select||!input)return;
 let saved;try{saved=window.LifeOSDurationProfilesV80?.savedProfiles?.(window.localStorage)?.[select.value]}catch{}input.value=saved?String(saved.minutes):'';
 const status=$('caProfileStatus');if(status)status.textContent='';
}
function distractionFingerprint(session){
 return session?JSON.stringify({group:window.lifeosActivityClassification?.(session)?.group,category:session.distractionCategory??null,trigger:session.distractionTrigger??null,nestedCategory:session.activityDetailsV252?.distractionCategory??null,nestedTrigger:session.activityDetailsV252?.distractionTrigger??null}):'';
}
function updateDistractionSave(){
 const select=$('caDistractionCategory'),input=$('caDistractionTrigger'),button=dialogBody.querySelector('[data-ca-save-distraction]');if(!select||!input||!button)return;
 const valid=window.LifeOSAccountabilityV74?.CATEGORIES?.includes(select.value)&&input.value.trim().length<=100;
 button.disabled=!valid||button.dataset.caConflict==='true'||(select.value===button.dataset.caSavedCategory&&input.value.trim()===button.dataset.caSavedTrigger);
}
function showRealFocus(){
 const session=readRealFocusState();
 if(!session)return;
 const remaining=focusRemainingMs(session),label=session.label||'Focus';
 const content='<div class="ca-focus-hero"><div class="ca-focus-icon">◎</div><h3>'+htmlEscape(label)+'</h3><p>Stay with one meaningful activity.</p></div>'
  +'<div class="ca-focus-ring ca-focus-real-ring" id="caFocusLiveRing"><div><strong id="caFocusLiveClock">'+focusClock(remaining)+'</strong><small id="caFocusLiveMode">Focus running</small></div></div>'
  +'<p class="ca-focus-cycle-status" id="caFocusCycleStatus" hidden></p><div class="ca-distraction-stats"><div><b id="caFocusProgress">'+(session.plannedMs?Math.round((1-remaining/session.plannedMs)*100):0)+'%</b><span id="caFocusProgressLabel">Focus progress</span></div>'
  +'<div><b id="caFocusLiveStatus">'+htmlEscape(session.mode)+'</b><span>Current status</span></div></div>'
  +'<div class="ca-preview-actions ca-focus-live-actions"><button type="button" class="ca-sheet-secondary" data-ca-focus-control="pause" id="caFocusPause">Pause</button>'
  +'<button type="button" class="ca-sheet-secondary" data-ca-focus-control="break" id="caFocusBreak">Break</button>'
  +'<button type="button" class="ca-sheet-secondary ca-focus-edit" data-ca-focus-edit>Edit focus</button>'
  +'<button type="button" class="ca-sheet-primary" data-ca-close>Minimize</button>'
  +'<button type="button" class="ca-sheet-secondary ca-focus-end" data-ca-focus-control="end">End focus</button></div>'
  +focusAlertControls()+'<details class="ca-focus-options"><summary>Notifications and Do Not Disturb</summary>'+focusDeviceControls()+'</details>'
  +'<p class="ca-feature-footnote">Tracked activities run separately. Alerts depend on device permissions.</p>';
 openDialog('Focus session','Stay focused',content);
 dialog.dataset.caContext='focus-live';dialog.dataset.caFocusLive='1';
 const revision=readFocusRevision();dialog._caFocusRevision=revision.ok?revision.raw:undefined;
 delete dialog.dataset.caFocusStarting;
 updateRealFocusScreen();
}
function showRealFocusEdit(){
 const revision=readFocusRevision(),session=readRealFocusState();
 if(!revision.ok||revision.raw!==dialog._caFocusRevision||!session||window.lifeosFocusSaveUnverified){focusActionProblem('Focus changed. Close and reopen it before editing.',true);return}
 const minutes=Number(session.plannedMs)/60000,autoBreak=session.mode==='break'&&Number.isFinite(session.autoBreakUntil);
 const note=autoBreak?'The duration applies to the next and later cycles.':'Elapsed Focus time stays counted; this duration applies to the current and later cycles.';
 const content='<label class="ca-form-label" for="caFocusEditName">Activity name</label><input class="ca-input" id="caFocusEditName" maxlength="80" value="'+htmlEscape(session.label||'Focus')+'">'
  +'<label class="ca-form-label" for="caFocusEditMinutes">Duration in minutes (1–240)</label><input class="ca-input" id="caFocusEditMinutes" type="number" inputmode="numeric" min="1" max="240" step="1" value="'+(Number.isInteger(minutes)?minutes:'')+'">'
  +'<p class="ca-feature-footnote">'+note+' Tracked activities are not changed.</p><p class="ca-inline-error" id="caFocusEditError" role="alert"></p>'
  +'<div class="ca-preview-actions"><button type="button" class="ca-sheet-secondary" data-ca-focus-edit-cancel>Cancel</button><button type="button" class="ca-sheet-primary" data-ca-focus-edit-save>Save changes</button></div>';
 openDialog('Edit Focus','Update this focus timer',content);dialog.dataset.caContext='focus-edit';dialog.dataset.caFocusEdit='1';dialog._caFocusEditRevision=revision.raw;
}
function updateRealFocusScreen(){
 if(!dialog||dialog.hidden||dialog.dataset.caFocusLive!=='1')return;
 const revision=readFocusRevision();
 if(!revision.ok||revision.raw!==dialog._caFocusRevision||window.lifeosFocusSaveUnverified){focusActionProblem(window.lifeosFocusSaveUnverified?'The Focus save could not be verified. Review the saved session before retrying.':'Focus changed. Close and reopen it before using its controls.',true);return}
 const session=readRealFocusState();
 if(!session){closeDialog();return}
 const remaining=focusRemainingMs(session);
 const clock=$('caFocusLiveClock');if(clock)clock.textContent=focusClock(remaining);
 const modes={running:'Focus running',paused:'Focus paused',break:'Break in progress',ringing:'Focus complete'};
 const status=$('caFocusLiveStatus');if(status)status.textContent=modes[session.mode]||session.mode;
 const note=$('caFocusLiveMode');if(note)note.textContent=modes[session.mode]||session.mode;
 const autoBreak=session.mode==='break'&&Number.isFinite(session.autoBreakUntil),base=autoBreak?Number(session.cyclePlanV1?.breakMs):session.plannedMs;
 const progress=base?Math.max(0,Math.min(100,Math.round((1-remaining/base)*100))):0;
 const percent=$('caFocusProgress');if(percent)percent.textContent=progress+'%';
 const progressLabel=$('caFocusProgressLabel');if(progressLabel)progressLabel.textContent=autoBreak?'Break progress':'Focus progress';
 const cycle=$('caFocusCycleStatus'),plan=session.cyclePlanV1,validPlan=plan&&Number.isInteger(plan.index)&&Number.isInteger(plan.total)&&plan.index>=1&&plan.index<=plan.total&&plan.total<=8;
 if(cycle){cycle.hidden=!validPlan;if(validPlan)cycle.textContent='Cycle '+plan.index+' of '+plan.total+(autoBreak?' · Automatic break':'')}
 const pause=$('caFocusPause'),br=$('caFocusBreak'),onBreak=session.mode==='break';
 if(pause){if(onBreak&&document.activeElement===pause&&br)br.focus();pause.hidden=onBreak;pause.textContent=session.mode==='running'?'Pause':'Resume'}
 if(br){br.textContent=autoBreak?'Skip break':onBreak?'Resume focus':'Break';br.classList.toggle('ca-focus-break-wide',onBreak)}
 const ring=$('caFocusLiveRing');if(ring)ring.style.setProperty('--ca-focus-percent',progress+'%');
}
function refresh(){
 if(state.tab==='live')renderLive();
 const mode=historyRecoveryMode(),shown=target=>target?.querySelector('[data-ca-history-unavailable]')?'unavailable':target?.querySelector('[data-ca-history-recovery]')?'recovery-copy':'verified';
 if(state.tab==='history'&&(mode!==shown($('caHistory'))||Date.now()-state.lastHistory>8000))renderHistory();
 if(state.tab==='review'&&(mode!==shown($('caReview'))||Date.now()-state.lastReview>8000))renderReview();
 updateActiveActivityScreen();
 updateRealFocusScreen();
}
function activePlanFact(id){
 try{
  const workspace=window.lifeosReadOnlyWorkspace?.(),matches=(workspace?.sessions||[]).filter(s=>s&&String(s.id)===String(id));
  if(matches.length!==1||typeof window.LifeOSTimerFocusV77?.duration!=='function')return null;
  const evidence=todayActivityEvidence(matches[0],workspace),planned=evidence?.plannedMs,elapsed=window.LifeOSTimerFocusV77.duration(matches[0],Date.now());
  if(!['planned','started'].includes(evidence?.plannedStatus)||!Number.isFinite(planned)||planned<=0||!Number.isFinite(elapsed)||elapsed<0)return null;
  const percent=Math.round(elapsed/planned*100);if(!Number.isFinite(percent))return null;
  return {planned,elapsed,percent};
 }catch(_){return null}
}
function activePauseFacts(session,time){
 const segments=session?.segments;if(!Array.isArray(segments)||!segments.length)return {rows:[],incomplete:true};
 const rows=[];let incomplete=false;
 for(let i=0;i<segments.length;i++){
  const part=segments[i],start=part?.start==null?NaN:Number(part.start),end=part?.end==null?null:Number(part.end),valid=t=>Number.isFinite(t)&&Number.isFinite(new Date(t).getTime())&&t<=time;
  if(!valid(start)||end!==null&&(!valid(end)||end<start)||end===null&&(i!==segments.length-1||session.status!=='running')||i===segments.length-1&&session.status==='running'&&end!==null)incomplete=true;
  if(i){const previous=segments[i-1],from=Number(previous?.end),previousStart=previous?.start==null?NaN:Number(previous.start),to=start;if(previous?.end==null||!valid(previousStart)||!valid(from)||from<previousStart||!valid(to)||to<from)incomplete=true;else if(to-from>=60000)rows.push({from,to})}
 }
 if(session.status==='paused'){
  const last=segments[segments.length-1],from=Number(last?.end);
  if(last?.end==null||last?.start==null||!Number.isFinite(from)||!Number.isFinite(new Date(from).getTime())||from>time||!Number.isFinite(Number(last.start))||from<Number(last.start))incomplete=true;
  else if(time-from>=60000)rows.push({from,to:null});
 }
 return {rows,incomplete};
}
function updateActiveActivityScreen(){
 if(!dialog||dialog.hidden||dialog.dataset.caContext!=='track-activity')return;
 const id=dialog.dataset.caActivityId,row=activeSessions().find(item=>String(item.id)===id),notice=$('caActivityChangedStatus');
 let revision=null,source=null;try{const rows=(window.lifeosReadOnlyWorkspace?.()?.sessions||[]).filter(item=>item&&String(item.id)===id);if(rows.length===1){source=rows[0];revision=JSON.stringify(source)}}catch(_){}
 if(!row||row.status!==dialog.dataset.caActivityStatus||!revision||revision!==dialog._caActivityRevision){if(notice)notice.textContent='This activity changed. Close and reopen it before using its controls.';dialogBody.querySelectorAll('[data-ca-act]').forEach(button=>{button.disabled=true});return}
 for(const node of dialogBody.querySelectorAll('[data-ca-active-clock]'))if(node.textContent!==row.clock)node.textContent=row.clock;
 const pausePanel=dialogBody.querySelector('[data-ca-active-pauses]');
 if(pausePanel){
  const time=Date.now(),facts=activePauseFacts(source,time),count=pausePanel.querySelector('[data-ca-pause-count]'),list=pausePanel.querySelector('[data-ca-pause-list]');
  count.textContent=String(facts.rows.length);
  const format=at=>new Date(at).toLocaleString(undefined,{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
  const lines=facts.rows.map(item=>'<div class="ca-active-pause-row"><span>'+htmlEscape(format(item.from))+' – '+htmlEscape(item.to===null?'Now':format(item.to))+'</span><strong>'+htmlEscape(exactDuration((item.to??time)-item.from))+'</strong></div>').join('');
  const text=lines+(facts.incomplete?'<p>Some pause times need review.</p>':facts.rows.length?'':'<p>No pauses of one minute or longer.</p>');
  if(list.innerHTML!==text)list.innerHTML=text;
 }
 const plan=dialogBody.querySelector('[data-ca-active-plan]'),fact=activePlanFact(row.id);
 if(plan){
  plan.hidden=!fact;
  if(fact){const remain=Math.abs(fact.planned-fact.elapsed),label=fact.percent+'% of planned time · '+exactDuration(remain)+(fact.elapsed>fact.planned?' over plan':' remaining'),bar=plan.querySelector('[role="progressbar"]');plan.querySelector('[data-ca-plan-duration]').textContent=exactDuration(fact.planned);plan.querySelector('[data-ca-plan-label]').textContent=label;bar.setAttribute('aria-valuenow',String(Math.min(100,fact.percent)));bar.setAttribute('aria-valuetext',label);bar.firstElementChild.style.width=Math.min(100,fact.percent)+'%'}
 }
}
function openDialog(title,subtitle,content){
 restoreTodayModalNavigation();dialogVersion++;gapDraftBaseline=null;selectedMove=null;moveDraftBaseline=null;selectedPlanRepair=null;planRepairDraftBaseline=null;routineDraftBaseline=null;routineEditing=null;
 manualMode='single';manualBatch=[];manualBatchBaseline=null;manualBatchPending=false;
 delete dialog._caActivityRevision;delete dialog._caRecordRevision;delete dialog._caRecovery;
 delete dialog._caFocusRevision;delete dialog._caFocusSaveFailed;delete dialog._caFocusEditRevision;delete dialog._caAlarmRevision;
 dialog.querySelector('.ca-today-header-history')?.remove();
 delete dialog.dataset.caFocusLive;
 delete dialog.dataset.caFocusStarting;
 delete dialog.dataset.caFocusEdit;
 delete dialog.dataset.caContext;
 delete dialog.dataset.caEditRecord;
 delete dialog.dataset.caCompactDetails;
 delete dialog.dataset.caActivityId;
 delete dialog.dataset.caActivityStatus;
 previousFocus=document.activeElement;
 $('caDialogTitle').textContent=title;
 $('caDialogSubtitle').textContent=subtitle||'';
 if(subtitle)dialog.setAttribute('aria-describedby','caDialogSubtitle');else dialog.removeAttribute('aria-describedby');
 dialogBody.innerHTML=content;
 dialog.hidden=false;document.body.classList.add('lo-ca-modal-open');
 dialog.querySelector('.ca-x').setAttribute('aria-label','Close');
 dialog.querySelector('.ca-x').focus();
}
function closeDialog(){
 selectedGap=null;selectedMove=null;moveDraftBaseline=null;selectedPlanRepair=null;planRepairDraftBaseline=null;routineDraftBaseline=null;
 manualMode='single';manualBatch=[];manualBatchBaseline=null;manualBatchPending=false;
 restoreTodayModalNavigation();gapDraftBaseline=null;dialogVersion++;
 if(!dialog)return;dialog.hidden=true;document.body.classList.remove('lo-ca-modal-open');
 dialog.querySelector('.ca-today-header-history')?.remove();
 delete dialog.dataset.caFocusLive;
 delete dialog.dataset.caFocusStarting;
 delete dialog.dataset.caFocusEdit;
 delete dialog.dataset.caContext;
 delete dialog.dataset.caCompactDetails;
 delete dialog.dataset.caActivityId;
 delete dialog.dataset.caActivityStatus;
 delete dialog._caActivityRevision;delete dialog._caRecordRevision;delete dialog._caRecovery;
 delete dialog._caFocusRevision;delete dialog._caFocusSaveFailed;delete dialog._caFocusEditRevision;delete dialog._caAlarmRevision;
 dialogBody.innerHTML='';
 if(previousFocus&&previousFocus.isConnected&&previousFocus.focus)previousFocus.focus();
 // Let Today redraw reviewed activity details after the opener regains focus.
 try{window.dispatchEvent(new Event('lifeos-track-dialog-closed'))}catch(error){console.warn('Optional Today refresh unavailable',error)}
}
function restoreTodayModalNavigation(){
 const nav=$('lifeosNavigation');if(!navAnchor)return;
 if(nav&&navAnchor.parentNode)navAnchor.parentNode.insertBefore(nav,navAnchor);
 navAnchor.remove();navAnchor=null;
}
function updateTodayModalNavHeight(nav){
 if(!dialog?.contains(nav))return;
 const height=nav.getBoundingClientRect().height;
 if(height>0){const value=height+'px';if(dialog.style.getPropertyValue('--ca-modal-nav-height')!==value)dialog.style.setProperty('--ca-modal-nav-height',value)}
}
function syncTodayModalNavigation(){
 const nav=$('lifeosNavigation'),eligible=dialog&&!dialog.hidden&&['details','gap'].includes(dialog.dataset.caContext)&&document.body.dataset.lifeosView==='dashboard'&&window.matchMedia('(max-width:750px)').matches;
 const back=dialog?.querySelector('.ca-x');if(back)back.setAttribute('aria-label',eligible?'Back to Today':'Close');
 if(!eligible||!nav){restoreTodayModalNavigation();return}
 if(!dialog.contains(nav)){if(!nav.parentNode)return;navAnchor=document.createComment('LifeOS navigation position');nav.parentNode.insertBefore(navAnchor,nav);dialog.append(nav)}
 updateTodayModalNavHeight(nav);
}
function gapDraft(){return JSON.stringify(['caPastName','caPastStart','caPastEnd','caPastNotes','caPastCategory','caGapStartTime','caGapEndTime','caGapStartOccurrence','caGapEndOccurrence'].map(id=>$(id)?.value??null))}
function planRepairDraft(){return JSON.stringify(['caPlanRepairStart','caPlanRepairEnd'].map(id=>$(id)?.value??null))}
function todayDraftDirty(){
 if(!dialog||dialog.hidden)return false;
 if(dialog.dataset.caContext==='track-past'&&manualMode==='multiple')return manualBatch.length>0||(manualBatchBaseline!==null&&gapDraft()!==manualBatchBaseline);
 if(dialog.dataset.caContext==='gap'&&gapDraftBaseline!==null&&$('caPastName'))return gapDraft()!==gapDraftBaseline;
 if(dialog.dataset.caContext==='details'&&selectedMove&&moveDraftBaseline!==null&&$('caMoveStart'))return moveDraft()!==moveDraftBaseline;
 if(dialog.dataset.caContext==='details'&&selectedPlanRepair&&planRepairDraftBaseline!==null&&$('caPlanRepairStart'))return planRepairDraft()!==planRepairDraftBaseline;
 if(dialog.dataset.caContext==='details'&&routineDraftBaseline!==null&&$('caRoutineForm'))return todayRoutineDraft()!==routineDraftBaseline;
 const category=dialog.dataset.caContext==='details'?$('caTodayCategory'):null;
 return !!category&&!category.disabled&&category.value!==category.dataset.caSavedCategory;
}
function requestTodayTransition(action){
 if(transitionPending)return;
 if(!todayDraftDirty()){action();return}
 const confirm=window.lifeosConfirmDiscardTodayDraft;
 if(typeof confirm!=='function'){
  let message=$('caTransitionError');if(!message){message=e('p','ca-inline-error');message.id='caTransitionError';message.setAttribute('role','alert');dialogBody.append(message)}
  message.textContent='Save your changes or restore confirmation before leaving. Your entry is still here.';return;
 }
 const version=dialogVersion,focus=document.activeElement;transitionPending=true;
 Promise.resolve().then(()=>confirm()).then(allowed=>{if(version!==dialogVersion||dialog.hidden)return;if(allowed)action();else if(focus?.isConnected)focus.focus({preventScroll:true})}).catch(()=>{if(version===dialogVersion&&!dialog.hidden){let message=$('caTransitionError');if(!message){message=e('p','ca-inline-error');message.id='caTransitionError';message.setAttribute('role','alert');dialogBody.append(message)}message.textContent='Could not open confirmation. Your entry is still here.'}}).finally(()=>{transitionPending=false});
}
function closeTodaySheetSafely(){
 if(dialog&&((['details','gap'].includes(dialog.dataset.caContext)&&document.body.dataset.lifeosView==='dashboard')||(dialog.dataset.caContext==='track-past'&&manualMode==='multiple')))requestTodayTransition(()=>closeDialog());else closeDialog();
}
function manualBatchStamp(value){return new Date(value).toLocaleString(undefined,{dateStyle:'medium',timeStyle:value%60000?'medium':'short'})+' '+gapOffsetLabel(value)}
function renderManualBatch(){
 const list=$('caManualList'),queue=$('caManualQueue'),single=dialogBody.querySelector('[data-ca-save-past]');if(!list||!queue||!single)return;
 queue.hidden=manualMode!=='multiple';single.hidden=manualMode==='multiple';
 dialogBody.querySelectorAll('[data-ca-manual-mode]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.caManualMode===manualMode)));
 list.innerHTML=manualBatch.length?manualBatch.map((item,i)=>'<li><div><strong>'+htmlEscape(item.name)+'</strong><small>'+htmlEscape(manualBatchStamp(item.startAt)+' – '+manualBatchStamp(item.endAt))+'</small><small>'+htmlEscape(item.category||'Automatic / review')+'</small></div><button type="button" data-ca-manual-remove="'+i+'" aria-label="Remove '+htmlEscape(item.name)+' from drafts">Remove</button></li>').join(''):'<li class="ca-manual-empty">No activities added yet.</li>';
 const review=dialogBody.querySelector('[data-ca-manual-review]');review.textContent='Review and save '+manualBatch.length+(manualBatch.length===1?' activity':' activities');review.disabled=!manualBatch.length||manualBatchPending||!!window.lifeosTrackingCheckpointUnverified;
}
function clearManualBatchFields(){
 for(const id of ['caPastName','caPastStart','caPastEnd','caPastNotes','caPastCategory']){const input=$(id);if(!input)continue;input.value='';delete input.dataset.gapEdited;delete input.dataset.gapInitial;delete input.dataset.gapExact}
 $('caGapStartOccurrenceWrap')?.remove();$('caGapEndOccurrenceWrap')?.remove();if($('caPastError'))$('caPastError').textContent='';updateManualPastDuration();manualBatchBaseline=gapDraft();
}
function manualBatchRecovery(button){
 if($('caPastRecoveryExport'))return;
 const recovery=e('button','ca-sheet-secondary','Export recovery bundle'),status=e('p','ca-editor-footnote');recovery.type='button';recovery.id='caPastRecoveryExport';status.id='caPastRecoveryStatus';status.setAttribute('role','status');
 recovery.addEventListener('click',async()=>{recovery.disabled=true;status.textContent='Requesting recovery export. Verify that the file is saved.';try{status.textContent=typeof window.lifeosRequestRecoveryExport==='function'?await window.lifeosRequestRecoveryExport():'Recovery export is unavailable here. Keep the existing app data and use Settings recovery tools.'}catch(_){status.textContent='Recovery export could not be confirmed. Keep the existing app data.'}finally{if(recovery.isConnected)recovery.disabled=false}});
 button.before(recovery,status);recovery.focus({preventScroll:true});
}
window.lifeosTrackOpenUnplacedPlan=function(id,expected){
 let reviewed;try{reviewed=window.lifeosTodayUnplacedPlanReview?.(id,expected)}catch(_){}
 if(!reviewed?.ok||!reviewed.plan)return false;
 if(!dialog)build();if(!dialog)return false;
 const plan=reviewed.plan,raw=key=>{if(!Object.prototype.hasOwnProperty.call(plan,key))return 'Not saved';const value=JSON.stringify(plan[key]);return typeof value==='string'&&value.length>120?value.slice(0,120)+'…':value};
 const body='<div class="ca-editor-footnote"><strong>'+htmlEscape(plan.name||'Unnamed plan')+'</strong><br>Saved start: '+htmlEscape(raw('startAt'))+'<br>Saved finish: '+htmlEscape(raw('endAt'))+'</div>'+
  '<p class="ca-editor-footnote">Enter the intended local times. The saved plan and its original values will remain in the correction history.</p>'+
  '<label class="ca-form-label" for="caPlanRepairStart">Correct start<input class="ca-input" id="caPlanRepairStart" type="datetime-local" step="60" required></label>'+
  '<label class="ca-form-label" for="caPlanRepairEnd">Correct finish<input class="ca-input" id="caPlanRepairEnd" type="datetime-local" step="60" required></label>'+
  '<p class="ca-editor-footnote">Times skipped or repeated by a clock change need separate review. No tracked activity will be changed.</p>'+
  '<p class="ca-inline-error" id="caPlanRepairStatus" role="status" aria-live="polite"></p><button type="button" class="ca-sheet-primary" data-ca-plan-time-save>Review corrected time</button>';
 openDialog('Correct plan time','Review this saved plan before changing it.',body);selectedPlanRepair={id,expected};dialog.dataset.caContext='details';planRepairDraftBaseline=planRepairDraft();syncTodayModalNavigation();return true;
};
function gapContext(gap,day){
 const closest=(records,before)=>{
  const candidates=records.filter(x=>before?x.b<=gap.a:x.a>=gap.b);
  if(!candidates.length)return [];
  const edge=candidates.reduce((value,x)=>before?Math.max(value,x.b):Math.min(value,x.a),before?-Infinity:Infinity),seen=new Set();
  return candidates.filter(x=>{if((before?x.b:x.a)!==edge)return false;const key=JSON.stringify([x.id,x.name]);if(seen.has(key))return false;seen.add(key);return true});
 };
 let before=closest(day.recorded,true),after=closest(day.recorded,false);
 if(!before.length&&gap.a===day.start){
  const prior=new Date(day.start);prior.setDate(prior.getDate()-1);
  before=closest(window.lifeosTodayAPlusSnapshot(Date.now(),prior.getTime()).recorded,true);
 }
 if(!after.length&&gap.b===day.end&&day.end<Date.now())
  after=closest(window.lifeosTodayAPlusSnapshot(Date.now(),day.end).recorded,false);
 return {before:before[0],after:after[0],moreBefore:before.slice(1),moreAfter:after.slice(1)};
}
function gapNeighborLabel(record,more,fallback){return (record?.name||fallback)+(more.length?' (+'+more.length+' more)':'')}
function gapNeighborDisclosure(moreBefore,moreAfter){
 const count=moreBefore.length+moreAfter.length;if(!count)return null;
 const group=e('details','ca-gap-neighbors'),summary=e('summary'),label=count+' other neighboring '+(count===1?'activity':'activities');
 summary.append(e('span','ca-gap-neighbor-show','Show '+label),e('span','ca-gap-neighbor-hide','Hide '+label));group.append(summary);for(const [label,rows] of [['Before',moreBefore],['After',moreAfter]])for(const row of rows)group.append(e('p','',label+': '+(row.name||'Activity')));
 return group;
}
function gapPlanRecords(){try{if(typeof window.lifeosReadOnlyWorkspace!=='function')return null;const plans=window.lifeosReadOnlyWorkspace()?.schedule;return Array.isArray(plans)?plans:null}catch(_){return null}}
function renderGapPlanChoices(){
 const panel=$('caGapPlanChoices');if(!panel||!selectedGap)return;
 panel.replaceChildren();
 panel.append(e('p','ca-editor-footnote','Choose a commitment to use its name. Confirm what happened before saving; the plan and selected times will not change.'));
 const openPlan=()=>{const button=e('button','ca-sheet-secondary','Open Plan');button.type='button';button.dataset.caTodayNav='schedule';return button};
 const rows=gapPlanRecords(),counts=new Map();
 if(!rows){const message=e('p','ca-inline-error','Plans are unavailable. Your entry has not changed.');message.id='caGapPlanMessage';message.setAttribute('role','status');panel.append(message,openPlan());return}
 for(const plan of rows)if(plan?.id!=null)counts.set(String(plan.id),(counts.get(String(plan.id))||0)+1);
 const timestamp=value=>(typeof value==='number'||typeof value==='string'&&value.trim())&&Number.isFinite(Number(value))?Number(value):NaN;
 const candidates=rows.filter(plan=>{const a=timestamp(plan?.startAt),b=timestamp(plan?.endAt),status=String(plan?.status||'').trim().toLowerCase();return Number.isFinite(a)&&Number.isFinite(b)&&b>a&&a<selectedGap.b&&b>selectedGap.a&&!['cancelled','deleted','skipped'].includes(status)}).sort((a,b)=>timestamp(a.startAt)-timestamp(b.startAt));
 if(!candidates.length)panel.append(e('p','ca-editor-footnote','No saved commitments overlap this interval. You can still enter an activity manually.'));
 for(const plan of candidates){
  const usable=typeof plan.id==='string'?!!plan.id.trim():typeof plan.id==='number'&&Number.isFinite(plan.id)&&plan.id!==0;
  const name=typeof plan.name==='string'?plan.name.trim():'',unique=usable&&counts.get(String(plan.id))===1&&name&&name.length<=80;
  const row=e(unique?'button':'div','ca-gap-plan-option');if(unique){row.type='button';row.dataset.caGapPlan=String(plan.id);row.dataset.caGapPlanRevision=JSON.stringify(plan)}
  const start=new Date(timestamp(plan.startAt)),end=new Date(timestamp(plan.endAt)),endLabel=localKey(start)===localKey(end)?end.toLocaleTimeString(undefined,{hour:'2-digit',minute:'2-digit'}):end.toLocaleString(undefined,{weekday:'short',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
  const title=e('strong','',name||'Unnamed commitment'),description=e('small','',start.toLocaleString(undefined,{weekday:'short',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})+' – '+endLabel+(unique?'':' · Review in Plan'));
  row.append(title,description);panel.append(row);
 }
 const message=e('p','ca-inline-error');message.id='caGapPlanMessage';message.setAttribute('role','status');panel.append(message,openPlan());
}
function selectGapMode(mode){
 const manual=$('caGapManual'),choices=$('caGapPlanChoices');if(!manual||!choices)return;
 if(mode==='plan')renderGapPlanChoices();manual.hidden=mode==='plan';choices.hidden=mode!=='plan';
 dialogBody.querySelectorAll('[data-ca-gap-mode="manual"],[data-ca-gap-mode="plan"]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.caGapMode===mode)));
}
function addGapModes(){
 const manual=e('div','ca-gap-manual');manual.id='caGapManual';while(dialogBody.firstChild)manual.append(dialogBody.firstChild);
 const modes=e('div','ca-gap-modes');modes.setAttribute('role','group');modes.setAttribute('aria-label','Activity entry options');
 modes.innerHTML='<button type="button" data-ca-gap-mode="track">Track now</button><button type="button" data-ca-gap-mode="manual" aria-pressed="true">Manual log</button><button type="button" data-ca-gap-mode="plan" aria-pressed="false">From plan</button>';
 const choices=e('section','ca-gap-plan-list');choices.id='caGapPlanChoices';choices.hidden=true;choices.setAttribute('aria-label','Commitments in this interval');
 dialogBody.append(modes,manual,choices);
}
window.lifeosTrackOpenGap=function(gap){
 if(!dialog)build();
 if(!dialog||!window.lifeosTodayAPlusGapValid?.(gap,gap.a,gap.b))return false;
 sheet('past');selectedGap={a:gap.a,b:gap.b};
 $('caPastDuration')?.remove();
 $('caManualModes')?.remove();$('caManualQueue')?.remove();
 const manualEndHead=dialogBody.querySelector('.ca-past-end-head'),manualEndLabel=manualEndHead?.querySelector('label');
 if(manualEndHead&&manualEndLabel)manualEndHead.replaceWith(manualEndLabel);
 $('caPastPrecisionStatus')?.remove();
 const d=window.lifeosTodayAPlusSnapshot(Date.now(),gap.a);
 const {before,after,moreBefore,moreAfter}=gapContext(gap,d);
 const context=e('p','ca-editor-footnote');context.id='caGapContext';
 const clockChangeDay=gapClockChangeDay(d);
 const time=v=>gapClock(v,gap.b-gap.a<60000,clockChangeDay);
 context.textContent='Unlogged '+time(gap.a)+'–'+time(gap.b)+' · Before: '+gapNeighborLabel(before,moreBefore,'Start of day')+' · After: '+gapNeighborLabel(after,moreAfter,gap.b>=d.end?'End of day':'Now');
 const guidance=dialogBody.querySelector('.ca-editor-footnote');
 if(guidance)guidance.textContent='Stay in this gap; do not overlap activities.';
 dialogBody.prepend(context);const neighboring=gapNeighborDisclosure(moreBefore,moreAfter);if(neighboring)context.after(neighboring);dialog.dataset.caContext='gap';
 const precision=gap.b-gap.a<120000?19:16;
 for(const [id,value] of [['caPastStart',gap.a],['caPastEnd',gap.b]]){
  const input=$(id);input.step=precision===19?'1':'60';input.value=localInput(value).slice(0,precision);
  input.dataset.gapInitial=input.value;input.dataset.gapExact=String(value);
 }
 // Compact time controls are safe when both boundaries belong to the same
 // local date and UTC offset, and parsing them selects the same occurrence.
 // Midnight and clock-change intervals retain the full date/time controls.
 const startLocal=localInput(gap.a),endLocal=localInput(gap.b),sameOccurrence=value=>Math.floor(new Date(localInput(value).slice(0,19)).getTime()/1000)===Math.floor(value/1000);
 const offset=new Date(gap.a).getTimezoneOffset();let stableOffset=new Date(gap.b).getTimezoneOffset()===offset;
 for(let at=gap.a+60000;stableOffset&&at<gap.b;at+=60000)stableOffset=new Date(at).getTimezoneOffset()===offset;
 const compact=!clockChangeDay&&startLocal.slice(0,10)===endLocal.slice(0,10)&&stableOffset&&sameOccurrence(gap.a)&&sameOccurrence(gap.b);
 let summaryAnchor=$('caPastEnd');
 if(compact){
  selectedGap.simpleDate=startLocal.slice(0,10);
  const start=$('caPastStart'),end=$('caPastEnd'),startLabel=dialogBody.querySelector('label[for="caPastStart"]'),endLabel=dialogBody.querySelector('label[for="caPastEnd"]');
  const advanced=e('details','ca-gap-advanced');advanced.id='caGapAdvanced';
  const dateLabel=e('span','ca-form-label ca-gap-date-label');dateLabel.textContent='Date & time';
  const date=e('summary'),dateText=new Date(gap.a).toLocaleDateString(undefined,{weekday:'short',day:'numeric',month:'short',year:'numeric'});
  date.setAttribute('aria-label','Adjust date and time · '+dateText);
  const icon=e('span','ca-gap-date-icon');icon.setAttribute('aria-hidden','true');icon.innerHTML='<svg viewBox="0 0 24 24"><rect x="4" y="5" width="16" height="16" rx="2"/><path d="M8 3v4m8-4v4M4 10h16m-12 4h2m3 0h2m-7 3h2m3 0h2"/></svg>';
  date.append(icon,document.createTextNode(dateText),e('span','ca-gap-date-adjust','Adjust'));advanced.append(date);
  const times=e('div','ca-gap-times');times.innerHTML='<label>Start time<input type="time" id="caGapStartTime" class="ca-input" required></label><label>End time<input type="time" id="caGapEndTime" class="ca-input" required></label>';
  startLabel.before(dateLabel,advanced,times);startLabel.textContent='Start date and time';endLabel.textContent='End date and time';advanced.append(startLabel,start,endLabel,end);
  $('caGapStartTime').step=start.step;$('caGapEndTime').step=end.step;$('caGapStartTime').value=start.value.split('T')[1];$('caGapEndTime').value=end.value.split('T')[1];summaryAnchor=times;
 }
 const durationLabel=e('span','ca-form-label ca-gap-duration-label');durationLabel.id='caGapDurationLabel';durationLabel.textContent='Duration';
 const summary=e('p','ca-gap-summary');summary.id='caGapSummary';summary.setAttribute('role','status');summary.setAttribute('aria-labelledby',durationLabel.id);
 summaryAnchor.after(durationLabel,summary);$('caPastNotes').rows=1;refreshGapOccurrence($('caPastStart'));refreshGapOccurrence($('caPastEnd'));updateGapSummary();
 $('caDialogTitle').textContent='Add activity';dialogBody.querySelector('[data-ca-save-past]').textContent='Save activity';
 $('caDialogSubtitle').textContent='Record all or part of this unlogged interval.';
 addGapModes();
 gapDraftBaseline=gapDraft();syncTodayModalNavigation();
 return true;
};
// A concurrent session may have several pause/resume segments. Summarize its
// elapsed intersection once without changing or rounding the source segments.
function usableTodayId(value){return typeof value==='string'?!!value.trim():typeof value==='number'&&Number.isFinite(value)&&value!==0}
function sameTodayId(a,b){return usableTodayId(a)&&usableTodayId(b)&&String(a)===String(b)}
function todayConcurrentSessions(own,recorded,id,workspace){
 const intersect=window.LifeOSUnifiedAnalytics?.intersectionDuration;if(typeof intersect!=='function')return null;
 const groups=new Map(),counts=new Map();
 for(const session of Array.isArray(workspace?.sessions)?workspace.sessions:[])if(usableTodayId(session?.id)){const key=String(session.id);counts.set(key,(counts.get(key)||0)+1)}
 recorded.forEach((z,index)=>{
  if(sameTodayId(z.id,id))return;
  if(!own.some(x=>z.a<x.end&&z.b>x.start))return;
  const key=usableTodayId(z.id)?'id:'+String(z.id):'missing:'+index;
  let group=groups.get(key);if(!group){group={z,intervals:[],ambiguous:!usableTodayId(z.id)||counts.get(String(z.id))!==1};groups.set(key,group)}
  group.intervals.push({start:z.a,end:z.b});
 });
 return [...groups.values()].map(group=>({z:group.z,ms:intersect(own,group.intervals),ambiguous:group.ambiguous})).filter(x=>x.ms>=60000).sort((a,b)=>b.ms-a.ms);
}
function selectTodayDetailTab(name){
 for(const tab of dialog.querySelectorAll('[data-ca-today-tab]')){const selected=tab.dataset.caTodayTab===name;tab.setAttribute('aria-selected',String(selected));tab.tabIndex=selected?0:-1}
 for(const panel of dialog.querySelectorAll('[data-ca-today-panel]'))panel.hidden=panel.dataset.caTodayPanel!==name;
}
// Only show plan and focus facts explicitly saved for this session. Conflicting
// links or disagreeing focus fields are left for review instead of guessed.
function todayActivityEvidence(session,workspace){
 const key=value=>typeof value==='string'&&value.trim()?value:typeof value==='number'&&Number.isFinite(value)&&value!==0?String(value):null;
 const present=value=>value!==null&&value!==undefined&&value!=='';
 const id=key(session?.id),planned=key(session?.plannedId),plans=Array.isArray(workspace?.schedule)?workspace.schedule:[];
 let plannedMs=null,plannedStatus=null;
 if(id&&(!present(session?.plannedId)||planned)){
  const linked=plans.filter(plan=>plan&&((key(plan.sessionId)===id)||(planned&&key(plan.id)===planned)));
  if(linked.length===1){
   const plan=linked[0],planId=key(plan.id),sessionId=key(plan.sessionId);
   const stamp=value=>(typeof value==='number'||typeof value==='string'&&!!value.trim())&&Number.isFinite(Number(value))?Number(value):NaN;
   const start=stamp(plan.startAt),end=stamp(plan.endAt);
   // A plan may be referenced by a second activity even when the current
   // activity has just one matching plan. Use the same read-only identity
   // validation as the rest of Today before displaying plan-duration facts.
   let safelyLinked=false;try{const index=Array.isArray(workspace?.sessions)&&window.LifeOSUnifiedAnalytics?.planLinkIndex?.(workspace),result=index?.inspect?.(plan);safelyLinked=['linked','activity-only'].includes(result?.status)&&result.session===session}catch(_){}
   if(safelyLinked&&planId&&plans.filter(p=>p&&key(p.id)===planId).length===1&&(!planned||planned===planId)&&(!present(plan.sessionId)||sessionId===id)&&Number.isFinite(start)&&Number.isFinite(end)&&Math.abs(start)<=Number.MAX_SAFE_INTEGER&&Math.abs(end)<=Number.MAX_SAFE_INTEGER&&end>start&&end-start<=Number.MAX_SAFE_INTEGER){plannedMs=end-start;plannedStatus=plan.status}
  }
 }
 const focus=[session?.activityDetailsV252?.studyFocus,session?.activityDetails?.focusLevel].filter(value=>typeof value==='string'&&value.trim()).map(value=>value.trim());
 const value=focus.length&&!/^not specified$/i.test(focus[0])&&focus.every(item=>item.toLocaleLowerCase()===focus[0].toLocaleLowerCase())?focus[0]:null;
 return {plannedMs,plannedStatus,focus:value?value[0].toLocaleUpperCase()+value.slice(1):null};
}
window.lifeosTodayActivityEvidence=todayActivityEvidence;
function showActivityIdentityReview(issue,context){
 openDialog('Activity needs review','No saved records were changed.','<p class="ca-editor-footnote ca-identity-issue">'+htmlEscape(issue)+' Preserve a backup and review the activity records.</p><button type="button" class="ca-sheet-secondary" data-ca-close>Close</button>');
 dialog.dataset.caContext=context;
 if(context==='details')syncTodayModalNavigation();
}
function syncTodayCategoryLayout(){
 const select=$('caTodayCategory'),row=select?.closest('.ca-today-category-row'),full=$('caTodayCategoryFull');
 if(!select||!row||!full||!select.getClientRects().length)return;
 const text=select.selectedOptions[0]?.textContent||'';full.textContent=text;full.hidden=true;row.classList.remove('ca-today-category-wrap');
 const style=getComputedStyle(select),canvas=document.createElement('canvas'),context=canvas.getContext('2d');
 if(!context){row.classList.add('ca-today-category-wrap');full.hidden=false;return}
 context.font=[style.fontStyle,style.fontWeight,style.fontSize,style.fontFamily].join(' ');
 const needed=context.measureText(text).width+(parseFloat(style.paddingLeft)||0)+(parseFloat(style.paddingRight)||0)+24;
 if(needed>select.clientWidth+1)row.classList.add('ca-today-category-wrap');
 if(needed>select.clientWidth+1)full.hidden=false;
}
function revealTodayCategorySave(){
 const select=$('caTodayCategory'),save=select?.closest('.ca-today-category-row')?.querySelector('[data-ca-category-save]');
 if(!select||select.disabled||!save)return;save.hidden=false;syncTodayCategoryLayout();
}
function showTodayGapUnavailable(){
 openDialog('Unlogged interval unavailable','No activity was saved.','<p class="ca-editor-footnote" role="status">Unable to verify this interval. Try again after the Timeline refreshes. No activity was saved by this selection.</p><button type="button" class="ca-sheet-primary" data-ca-close>Close</button>');
 dialog.dataset.caContext='details';syncTodayModalNavigation();return true;
}
// Today details use the same accessible Track sheet and existing history/review actions.
window.lifeosTrackOpenTodayItem=function(kind,key,at){
 if(!dialog)build();
 if(!dialog)return false;
 if(typeof window.lifeosTodayAPlusSnapshot!=='function')return kind==='gap'?showTodayGapUnavailable():false;
 const selectionAt=kind==='gap'?Number(String(key).split(':')[0]):kind==='active'?Date.now():Number(at);
 let d;try{d=window.lifeosTodayAPlusSnapshot(Date.now(),Number.isFinite(selectionAt)?selectionAt:Date.now())}catch(error){if(kind==='gap')return showTodayGapUnavailable();throw error}
 const time=(v,seconds=false)=>new Date(v).toLocaleString(undefined,{year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',...(seconds?{second:'2-digit'}:{})});
 const line=(label,value,title='')=>'<div class="ca-record-detail"><span>'+htmlEscape(label)+'</span><strong'+(title?' title="'+htmlEscape(title)+'"':'')+'>'+htmlEscape(value)+'</strong></div>';
 // The status is a saved fact, not an editable completion control. Only
 // recognized states receive a color; unknown states remain plain text.
 const statusLine=value=>{const state=String(value).toLowerCase();if(!['finished','completed','running','paused'].includes(state))return line('Status',value);return '<div class="ca-record-detail"><span>Status</span><strong class="ca-today-status '+(state==='paused'?'ca-today-status-paused':'ca-today-status-positive')+'">'+htmlEscape(value)+'</strong></div>'};
 const notes=value=>typeof value==='string'&&value.trim()?'<details class="ca-today-notes" open><summary>Notes</summary><p>'+htmlEscape(value)+'</p></details>':'<p class="ca-editor-footnote">No notes saved for this activity.</p>';
 const concurrent=(items,noun)=>items===null?'<p class="ca-editor-footnote">Concurrent details are unavailable.</p>':items.length?items.filter(item=>!item.ambiguous).map(({z,ms})=>'<button type="button" class="ca-sheet-secondary" data-ca-today-kind="record" data-ca-today-id="'+htmlEscape(z.id)+'" data-ca-today-at="'+z.a+'">'+htmlEscape(z.name)+' · '+htmlEscape(exactDuration(ms))+'</button>').join('')+(items.some(item=>item.ambiguous)?'<p class="ca-editor-footnote ca-identity-issue">Some concurrent activity identifiers need review. Their details cannot be matched safely.</p>':''):'<p class="ca-editor-footnote">No concurrent '+noun+' of one minute or longer.</p>';
 const timeOnly=(value,seconds=false)=>new Date(value).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit',...(seconds?{second:'2-digit'}:{})});
 const ordinaryDay=d.end-d.start===86400000&&new Date(d.start).getTimezoneOffset()===new Date(d.end-1).getTimezoneOffset();
 const offset=value=>{const minutes=-new Date(value).getTimezoneOffset(),sign=minutes<0?'-':'+',absolute=Math.abs(minutes);return 'UTC'+sign+String(Math.floor(absolute/60)).padStart(2,'0')+':'+String(absolute%60).padStart(2,'0')};
 const intervalLine=(label,value,seconds=false)=>{const full=time(value,seconds)+(ordinaryDay?'':' · '+offset(value)),sameDay=value>=d.start&&value<d.end;return line(label,ordinaryDay&&sameDay?timeOnly(value,seconds):full,full)};
 const intervalClock=(value,seconds=false)=>timeOnly(value,seconds)+(ordinaryDay?'':' '+offset(value));
 const selectedDay=new Date(d.start),today=new Date();today.setHours(0,0,0,0);
 const shifted=amount=>{const date=new Date(selectedDay);date.setDate(date.getDate()+amount);return date};
 const dateButton=(date,label,text,extra='')=>'<button type="button" data-ca-today-date="'+localKey(date)+'" '+extra+' aria-label="'+htmlEscape(label+' · '+date.toLocaleDateString(undefined,{weekday:'short',day:'numeric',month:'short',year:'numeric'}))+'" '+(date.getTime()>today.getTime()?'disabled':'')+'>'+text+'</button>';
 const fullDay=htmlEscape(selectedDay.toLocaleDateString(undefined,{weekday:'short',day:'numeric',month:'short',year:'numeric'})),shortDay=htmlEscape(selectedDay.toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'}));
 const timelineRecord=kind==='record'&&document.body.dataset.lifeosView==='dashboard'&&$('apTab1')?.getAttribute('aria-selected')==='true';
 const dateNavigation='<nav class="ca-today-date" id="caTodayDateNavigation" aria-label="Open a Timeline day">'+dateButton(shifted(-1),'Open previous day in Timeline','‹')+dateButton(selectedDay,'Open this day in Timeline','<span class="ca-today-date-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="4" y="5" width="16" height="16" rx="2"/><path d="M8 3v4m8-4v4M4 10h16m-12 4h2m3 0h2m-7 3h2m3 0h2"/></svg></span> <span class="ca-today-date-wide">'+(timelineRecord?'':'Timeline · ')+fullDay+'</span><span class="ca-today-date-narrow">'+(timelineRecord?'':'Map · ')+shortDay+'</span>','data-ca-today-date-current')+dateButton(shifted(1),'Open next day in Timeline','›','data-ca-today-next')+'</nav>';
 const tabbed=(name,category,summary,details,noteContent,overlap,actions,identityAction='')=>{
  const identity='<div class="ca-today-identity"><div class="ca-today-identity-icon" aria-hidden="true">'+categoryGlyph(category)+'</div><div><strong>'+htmlEscape(name)+'</strong><small>'+htmlEscape(summary)+'</small></div>'+identityAction+'</div>';
  const tabs='<div class="ca-today-tabs" role="tablist" aria-label="Activity information">'+[['details','Details'],['notes','Notes'],['overlap','Overlap']].map(([id,label],i)=>'<button type="button" id="caTodayTab-'+id+'" role="tab" data-ca-today-tab="'+id+'" aria-selected="'+(i===0)+'" aria-controls="caTodayPanel-'+id+'" tabindex="'+(i===0?'0':'-1')+'">'+label+'</button>').join('')+'</div>';
  const panel=(id,html)=>'<section id="caTodayPanel-'+id+'" role="tabpanel" aria-labelledby="caTodayTab-'+id+'" data-ca-today-panel="'+id+'" '+(id==='details'?'':'hidden')+'>'+html+'</section>';
  return dateNavigation+identity+tabs+panel('details',details)+panel('notes',noteContent)+panel('overlap',overlap)+'<div class="ca-today-actions">'+actions+'</div>';
 };
 let content='';
 if(kind==='gap'){
  const [a,b]=String(key).split(':').map(Number);
  let gapValid=null;
  try{if(typeof window.lifeosTodayAPlusGapValid==='function')gapValid=window.lifeosTodayAPlusGapValid({a,b},a,b)}catch(_){}
  if(typeof gapValid!=='boolean')return showTodayGapUnavailable();
  if(!gapValid){
   // Limit suggestions to the original selection and keep the exact bounds.
   // Opening any suggestion runs the same fresh-boundary check again.
   const validBounds=Number.isSafeInteger(a)&&Number.isSafeInteger(b)&&a<b&&a>=d.start&&b<=d.end&&b<=Date.now();
   const remaining=validBounds?d.gaps.map(g=>({a:Math.max(a,g.a),b:Math.min(b,g.b)})).filter(g=>g.b>g.a):[];
   const choices=remaining.map(g=>{
    const seconds=g.b-g.a<60000;
    const stamp=value=>value===d.end?(seconds?'24:00:00':'24:00')+(ordinaryDay?'':' '+offset(value)):intervalClock(value,seconds);
    const label=stamp(g.a)+'–'+stamp(g.b)+' · '+exactDuration(g.b-g.a);
    return '<button type="button" class="ca-sheet-secondary" data-ca-today-kind="gap" data-ca-today-id="'+g.a+':'+g.b+'" data-ca-today-at="'+g.a+'" aria-label="'+htmlEscape('Review unlogged interval '+label)+'">'+htmlEscape(label)+'</button>';
   }).join('');
   const explanation=(remaining.length?'This interval is no longer available. Select a remaining unlogged interval to review.':validBounds?'This interval is no longer unlogged. Review the updated Timeline.':'This interval is no longer available. Select a remaining unlogged interval in Timeline.')+' No activity was saved by this selection.';
   openDialog('Unlogged interval changed','No activity was saved.','<p class="ca-editor-footnote" role="status">'+htmlEscape(explanation)+'</p>'+(choices?'<h3 class="ca-detail-heading">Remaining unlogged</h3>'+choices:'')+'<button type="button" class="ca-sheet-primary" data-ca-close>Close</button>');
   dialog.dataset.caContext='details';syncTodayModalNavigation();return true;
  }
  const {before,after,moreBefore,moreAfter}=gapContext({a,b},d),neighboring=gapNeighborDisclosure(moreBefore,moreAfter);
  const gapTime=value=>time(value,b-a<60000)+(ordinaryDay?'':' · '+offset(value));
  content=line('Activity','Unlogged interval')+line('Category','Unknown')+line('Start',gapTime(a))+line('End',gapTime(b))+line('Duration',exactDuration(b-a))+line('Status','Unlogged / unknown')+line('Before',gapNeighborLabel(before,moreBefore,'Start of day'))+line('After',gapNeighborLabel(after,moreAfter,b>=d.end?'End of day':'Now'))+line('Concurrent','None recorded')+(neighboring?neighboring.outerHTML:'');
  content+='<button type="button" class="ca-sheet-primary" data-ca-gap="'+a+':'+b+'">Log activity</button><button type="button" class="ca-sheet-secondary" data-ca-close>Leave unknown</button>';
  openDialog('Unlogged interval','Review this time without assigning a category.',dateNavigation+content);dialog.dataset.caContext='details';syncTodayModalNavigation();return true;
 }
 const workspace=window.lifeosReadOnlyWorkspace?.()||{};
 if(kind==='record'||kind==='active'){
  const issue=typeof window.lifeosActivityIdentityIssue==='function'?window.lifeosActivityIdentityIssue(key):'Activity identity validation is unavailable. No records were changed.';
  const matches=(Array.isArray(workspace.sessions)?workspace.sessions:[]).filter(s=>s&&sameTodayId(s.id,key));
  if(issue||matches.length!==1){showActivityIdentityReview(issue||'This activity has a missing or shared identifier. No records were changed.','details');return true}
 }
 if(kind==='active'){
  const active=d.active.find(z=>sameTodayId(z.id,key));
  const original=(Array.isArray(workspace.sessions)?workspace.sessions:[]).find(z=>z&&sameTodayId(z.id,key));
  if(!active||!original)return false;
  const lastEnd=original.segments?.at(-1)?.end;
  const endLabel=active.status==='running'?'In progress':Number.isFinite(lastEnd)?time(lastEnd):'Paused';
  const category=window.lifeosActivityClassification?.(original)?.group||'Other / review';
  const evidence=todayActivityEvidence(original,workspace);
  const details='<div class="ca-today-facts" role="group" aria-label="Activity timing and status">'+intervalLine('Start',active.startAt)+line('End',endLabel)+line('Duration',exactDuration(active.elapsedMs))+line('Category',category)+(evidence.plannedMs===null?'':line('Current planned time',exactDuration(evidence.plannedMs)))+statusLine(active.status==='paused'?'Paused':'Running')+(evidence.focus?line('Focus level',evidence.focus):'')+'</div>';
  const own=d.recorded.filter(z=>sameTodayId(z.id,active.id));
  const overlaps=todayConcurrentSessions(own.map(z=>({start:z.a,end:z.b})),d.recorded,active.id,workspace);
  const overlap='<h3 class="ca-detail-heading">Concurrent activities today</h3>'+concurrent(overlaps,'activities');
  const actions='<button type="button" class="ca-sheet-primary" data-ca-today-record="'+htmlEscape(active.id)+'" data-ca-today-status="'+htmlEscape(active.status)+'">Open in Track</button><button type="button" class="ca-sheet-secondary" data-ca-close>Close</button>';
  content=tabbed(active.name,category,timeOnly(active.startAt)+' · '+exactDuration(active.elapsedMs)+' · '+(active.status==='paused'?'Paused':'Running'),details,notes(original.notes),overlap,actions);
  openDialog('Activity in progress','Recorded activity details',content);dialog.dataset.caContext='details';syncTodayModalNavigation();return true;
 }
 const planned=kind==='plan';
 const unavailable=message=>{openDialog('Commitment needs review','No saved records were changed.','<p class="ca-editor-footnote">'+htmlEscape(message)+'</p><button type="button" class="ca-sheet-primary" data-ca-today-nav="schedule">Open Plan</button><button type="button" class="ca-sheet-secondary" data-ca-close>Close</button>');dialog.dataset.caContext='details';syncTodayModalNavigation();return true};
 let planSource=null;
 if(planned){
  const matches=(Array.isArray(workspace.schedule)?workspace.schedule:[]).filter(z=>z&&sameTodayId(z.id,key));
  const id=matches[0]?.id,usable=typeof id==='string'?!!id.trim():typeof id==='number'&&Number.isFinite(id)&&id!==0;
  if(matches.length!==1||!usable)return unavailable('This commitment has a missing or shared identifier. Review the saved plans before making changes.');
  planSource=matches[0];
 }
 const x=planned?d.plans.find(z=>sameTodayId(z.id,key)&&z.startAt===Number(at)):d.recorded.find(z=>sameTodayId(z.id,key)&&z.a===Number(at));
 if(!x)return planned?unavailable('This commitment changed or is no longer available. Review the current plan.'):false;
 const a=planned?x.startAt:x.a,b=planned?x.endAt:x.b;
 const source=workspace.sessions,original=planned?planSource:Array.isArray(source)?source.find(z=>z&&sameTodayId(z.id,x.id)):null;
 const status=String(planned?(x.status||'planned'):(x.status||'finished'));
 const statusLabel=planned&&(x.routineConfirmation==='stale'||x.manualConfirmation==='stale')?'Confirmation needs review':planned&&x.manualConfirmation==='partial'?'Partially complete · amount unknown':planned&&x.manualConfirmation==='confirmed'?'Completed · manually confirmed':status.charAt(0).toUpperCase()+status.slice(1);
 const category=planned?(original?(window.lifeosActivityClassification?.(original)?.group||'Other / review'):'Unavailable'):x.category;
 const evidence=!planned&&original?todayActivityEvidence(original,workspace):{plannedMs:null,focus:null};
 const locked=!planned&&original&&(original.seedBatch||['development-starter','assumed-demo'].includes(original.source));
 const categorySave=!planned&&original&&!locked?'<button type="button" class="ca-today-category-save" aria-label="Save category" data-ca-category-save="'+htmlEscape(x.id)+'" data-ca-category-revision="'+htmlEscape(JSON.stringify(original))+'" hidden>Save</button>':'';
 const categoryLine=planned?line('Category',category):'<div class="ca-record-detail ca-today-category-row"><span>Category</span><select id="caTodayCategory" class="ca-today-category-inline" aria-label="Review category" data-ca-saved-category="'+htmlEscape(x.category)+'" '+(locked||!original?'disabled':'')+'>'+activityCategories(x.category).map(c=>'<option '+(c===x.category?'selected':'')+'>'+htmlEscape(c)+'</option>').join('')+'</select>'+categorySave+'<small id="caTodayCategoryFull" class="ca-today-category-full" aria-hidden="true" hidden></small></div>';
 const facts=!planned&&original?historyRecordFacts(x.id):null,intervalOnly=!planned&&(!facts?.intervals.length||facts.start!==a||facts.end!==b||facts.recorded!==b-a);
 content=(planned?line('Activity',x.name):'')+intervalLine(planned?'Start':intervalOnly?'Interval start':'Start time',a,b-a<60000)+intervalLine(planned?'End':intervalOnly?'Interval end':'End time',b,b-a<60000)+line(planned?'Duration':intervalOnly?'Interval duration':'Duration',exactDuration(b-a))+categoryLine+(evidence.plannedMs===null?'':line('Current planned time',exactDuration(evidence.plannedMs)))+statusLine(statusLabel)+(evidence.focus?line('Focus level',evidence.focus):'');
 if(!planned&&original){
  if(facts.intervals.length&&intervalOnly){const fullEnd=original.status==='running'?'In progress':original.status==='paused'?'Paused':Number.isFinite(facts.end)?time(facts.end):'Unavailable';
   content+=line('Full start',Number.isFinite(facts.start)?time(facts.start):'Unavailable')+line('Full end',fullEnd)+line('Full duration',exactDuration(facts.recorded));}
 }
 content='<div class="ca-today-facts" role="group" aria-label="Activity timing and status">'+content+'</div>';
 let overlap='';
 if(planned){
  const counts=new Map();for(const plan of Array.isArray(workspace.schedule)?workspace.schedule:[])if(usableTodayId(plan?.id)){const key=String(plan.id);counts.set(key,(counts.get(key)||0)+1)}
  const others=d.plans.filter(z=>!sameTodayId(z.id,x.id)&&!['cancelled','skipped'].includes(z.status)).map(z=>({z,ms:Math.max(0,Math.min(b,z.endAt)-Math.max(a,z.startAt))})).filter(z=>z.ms>=60000);
  overlap='<h3 class="ca-detail-heading">Concurrent commitments</h3>'+(others.length?others.map(({z,ms})=>usableTodayId(z.id)&&counts.get(String(z.id))===1?'<button type="button" class="ca-sheet-secondary" data-ca-today-kind="plan" data-ca-today-id="'+htmlEscape(z.id)+'" data-ca-today-at="'+z.startAt+'">'+htmlEscape(z.name)+' · '+htmlEscape(exactDuration(ms))+'</button>':'<p class="ca-editor-footnote ca-identity-issue">'+htmlEscape(z.name||'Commitment')+' · '+htmlEscape(exactDuration(ms))+' · Identifier needs review.</p>').join(''):'<p class="ca-editor-footnote">No concurrent commitments of one minute or longer.</p>');
 }else{
  const own=d.recorded.filter(z=>sameTodayId(z.id,x.id)).map(z=>({start:z.a,end:z.b}));
  overlap='<h3 class="ca-detail-heading">Concurrent activities on this day</h3>'+concurrent(todayConcurrentSessions(own,d.recorded,x.id,workspace),'activities');
 }
 let actions='',compactActions=false;
 if(planned){
  const audit=Array.isArray(original?.planOutcomeAuditV1)?original.planOutcomeAuditV1:[],last=audit.at(-1),linked=(workspace.sessions||[]).some(session=>session?.plannedId!=null&&String(session.plannedId)===String(original?.id)),routineTag=original?.idealProposalId!=null&&(typeof original.idealProposalId!=='string'||!!original.idealProposalId.trim()),ordinary=typeof original?.id==='string'&&!!original.id.trim()&&original.sessionId==null&&!routineTag&&!linked&&(!Object.prototype.hasOwnProperty.call(original,'planOutcomeAuditV1')||Array.isArray(original.planOutcomeAuditV1))&&Number.isFinite(original.startAt)&&Number.isFinite(original.endAt)&&original.endAt>original.startAt&&original.endAt<=Date.now();
  const canConfirm=ordinary&&(status==='planned'||status==='completed'&&x.manualConfirmation==='stale'&&last?.action==='commitment-confirm'),canUndo=ordinary&&status==='completed'&&x.manualConfirmation==='confirmed';
  if(canConfirm||canUndo)actions+='<button type="button" class="ca-sheet-primary" data-ca-today-plan-confirm="'+htmlEscape(original.id)+'" data-ca-plan-revision="'+htmlEscape(JSON.stringify(original))+'" data-ca-plan-at="'+original.startAt+'" data-ca-plan-confirm="'+(canConfirm?'true':'false')+'">'+(canConfirm?'Confirm completion':'Undo confirmation')+'</button>';
  actions+='<button type="button" class="'+(canConfirm||canUndo?'ca-sheet-secondary':'ca-sheet-primary')+'" data-ca-today-nav="schedule">Open planning</button>';
  content+='<p id="caTodayPlanMessage" class="ca-editor-footnote" role="status"></p>';
 }else{
  content+=!original?'<p class="ca-editor-footnote">Activity details are unavailable.</p>':locked?'<p class="ca-editor-footnote">Example records cannot be edited here.</p>':'<p id="caCategoryMessage" class="ca-editor-footnote" role="status"></p>';
  const canMove=movableTodayRecord(original);
  if(canMove){
   compactActions=true;
   actions+='<button type="button" class="ca-sheet-secondary" data-ca-today-edit-footer="'+htmlEscape(x.id)+'" aria-label="Open Track editor for '+htmlEscape(x.name)+'"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l4-.8L19.5 7.7a2.1 2.1 0 0 0-3-3L5 16.2 4 20zM14.8 6.5l2.7 2.7"/></svg>Edit</button>';
   actions+='<button type="button" class="ca-sheet-secondary" data-ca-today-move="'+htmlEscape(x.id)+'" data-ca-move-revision="'+htmlEscape(JSON.stringify(original))+'"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="5" width="16" height="16" rx="2"/><path d="M8 3v4m8-4v4M4 10h16m-11 5h6m-3-3v6"/></svg>Move</button>';
  }
  actions+='<button type="button" class="'+(canMove?'ca-sheet-secondary':'ca-sheet-primary')+'" data-ca-today-record="'+htmlEscape(x.id)+'" data-ca-today-status="'+htmlEscape(status)+'" data-ca-today-day="'+htmlEscape(localKey(new Date(x.a)))+'" '+(canMove?'aria-label="Open in History / edit" title="Open in History"':'')+'>'+(canMove?'<span class="ca-history-label">History</span><svg class="ca-history-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4v5h5M4.5 9a8 8 0 1 1-.1 6M12 7v5l3 2"/></svg>':status==='finished'?'Open in History / edit':'Open in Track')+'</button>';
 }
 if(!compactActions)actions+='<button type="button" class="ca-sheet-secondary" data-ca-close>Close</button>';
 const edit=(!planned&&original&&status==='finished')?'<button type="button" class="ca-today-edit" data-ca-today-edit="'+htmlEscape(x.id)+'" data-ca-today-day="'+htmlEscape(localKey(new Date(x.a)))+'" aria-label="Edit '+htmlEscape(x.name)+' in Track" title="Edit activity"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l4-.8L19.5 7.7a2.1 2.1 0 0 0-3-3L5 16.2 4 20zM14.8 6.5l2.7 2.7"/></svg></button>':'';
 content=tabbed(x.name,category,intervalClock(a,b-a<60000)+'–'+intervalClock(b,b-a<60000)+' · '+exactDuration(b-a),content,notes(original?.notes),overlap,actions,edit);
 const title=planned?'Planned commitment':timelineRecord?'Timeline – Details':'Activity details';
 openDialog(title,planned?'Planning details':'Recorded interval details',content);dialog.dataset.caContext='details';
 if(compactActions){dialog.dataset.caCompactDetails='true';const history=dialogBody.querySelector('[data-ca-today-record]');if(history){history.classList.add('ca-today-header-history');dialog.querySelector('.ca-sheet-head').append(history)}}
 syncTodayModalNavigation();syncTodayCategoryLayout();document.fonts?.ready.then(syncTodayCategoryLayout);return true;
};
function historyRecordFacts(id){
 const workspace=window.lifeosReadOnlyWorkspace?.(),sessions=Array.isArray(workspace?.sessions)?workspace.sessions:[],matches=sessions.filter(s=>s&&sameTodayId(s.id,id)),session=matches.length===1?matches[0]:null,engine=window.LifeOSUnifiedAnalytics;
 if(!session||!engine?.sessionIntervals||!engine?.unionDuration||!engine?.intersectionDuration)return {session:null,intervals:[],pauses:[],concurrent:[]};
 const timestamp=value=>value==null?NaN:(Number.isFinite(Number(value))?Number(value):Date.parse(value));
 const now=Date.now(),intervals=engine.sessionIntervals(session,now).slice().sort((a,b)=>a.start-b.start);
 const recorded=intervals.reduce((sum,x)=>sum+x.end-x.start,0),start=timestamp(session.startAt),end=timestamp(session.endAt);
 const merged=[];
 for(const item of intervals){const last=merged[merged.length-1];if(last&&item.start<=last.end)last.end=Math.max(last.end,item.end);else merged.push({start:item.start,end:item.end})}
 const events=(Array.isArray(workspace.events)?workspace.events:[]).filter(e=>e&&sameTodayId(e.sessionId,id));
 const pauseLabel=at=>events.some(e=>['PAUSE','BREAK_START'].includes(e.type)&&Math.abs(timestamp(e.time)-at)<1000)?'Paused':'Unrecorded interval';
 const pauses=[];
 for(let i=1;i<merged.length;i++)if(merged[i].start-merged[i-1].end>=60000)pauses.push({start:merged[i-1].end,end:merged[i].start,label:pauseLabel(merged[i-1].end),resumed:true});
 if(Number.isFinite(end)&&merged.length&&end-merged[merged.length-1].end>=60000){const a=merged[merged.length-1].end;pauses.push({start:a,end,label:pauseLabel(a),resumed:false})}
 const validBounds=Number.isFinite(start)&&Number.isFinite(end)&&end>=start&&intervals.length>0;
 const clipped=validBounds?intervals.map(x=>({start:Math.max(start,x.start),end:Math.min(end,x.end)})).filter(x=>x.end>x.start):[];
 const unrecorded=validBounds?Math.max(0,end-start-engine.unionDuration(clipped)):null;
 const concurrent=[],counts=new Map();for(const item of sessions)if(usableTodayId(item?.id)){const key=String(item.id);counts.set(key,(counts.get(key)||0)+1)}
 for(const other of sessions){
  if(!other||sameTodayId(other.id,id))continue;
  const overlap=engine.intersectionDuration(intervals,engine.sessionIntervals(other,now));
  if(overlap>=60000)concurrent.push({id:usableTodayId(other.id)&&counts.get(String(other.id))===1?String(other.id):null,name:String(other.name||'Activity'),status:other.status,overlap});
 }
 concurrent.sort((a,b)=>b.overlap-a.overlap||a.name.localeCompare(b.name));
 return {session,intervals,recorded,start,end,unrecorded,pauses,concurrent};
}
// The Settings recovery list opens the same reviewed Track activity sheet.
// A stale selection or unavailable sheet never changes a timer.
window.lifeosTrackReviewRunningActivity=function(id,expected){
 if(!shell||!dialog||!dialog.hidden||typeof id!=='string'||!id.trim()||typeof expected!=='string'||typeof window.lifeosActivityIdentityIssue!=='function'||window.lifeosRecoveryBlocked||window.lifeosTrackingCheckpointUnverified)return false;
 const current=()=>{try{const rows=window.lifeosReadOnlyWorkspace?.()?.sessions?.filter(s=>s&&String(s.id)===id);return rows?.length===1&&rows[0].status==='running'&&JSON.stringify(rows[0])===expected&&!window.lifeosActivityIdentityIssue?.(id)}catch(_){return false}};
 if(!current())return false;const nav=document.querySelector('#lifeosNavigation [data-view="tracking"]');if(!nav)return false;nav.click();if(document.body.dataset.lifeosView!=='tracking'||!current())return false;
 chooseTab('live');sheet('activity',id);return !dialog.hidden&&dialog.dataset.caContext==='track-activity'&&dialog.dataset.caActivityId===id&&dialog._caActivityRevision===expected;
};
// A reviewed earlier finish corrects only the open segment of a running timer.
// The draft and source record are checked again by the persistence layer at save.
function resetTimerRecoveryReview(){
 if(dialog?._caRecovery)dialog._caRecovery.draft=null;
 const summary=$('caRecoverySummary'),confirm=$('caRecoveryConfirm'),status=$('caRecoveryStatus');
 if(summary){summary.hidden=true;summary.textContent=''}if(confirm)confirm.hidden=true;if(status){status.textContent='';delete status.dataset.caSuccess}
}
function openTimerRecovery(id,expected){
 if(!expected||typeof window.lifeosFinishTimerEarlier!=='function')return false;
 let session;try{session=JSON.parse(expected)}catch(_){return false}
 if(session.status!=='running'||String(session.id)!==String(id))return false;
 const origin=previousFocus;
 openDialog('Review finish time','Correct a timer that ended earlier.',
  '<p class="ca-editor-footnote">Choose when this activity ended. Earlier pauses and other running timers stay unchanged.</p>'
  +'<label class="ca-form-label" for="caRecoveryEnd">Actual finish</label><input id="caRecoveryEnd" type="datetime-local" step="60" class="ca-input" required>'
  +'<div id="caRecoveryEndOccurrenceWrap" hidden><label class="ca-form-label" for="caRecoveryEndOccurrence">Time occurrence</label><select id="caRecoveryEndOccurrence" class="ca-input"></select></div>'
  +'<p id="caRecoveryStatus" class="ca-inline-error" role="status" aria-live="polite"></p>'
  +'<button type="button" class="ca-sheet-secondary" data-ca-recovery-review>Review finish</button>'
  +'<p id="caRecoverySummary" class="ca-editor-footnote" role="status" hidden></p>'
  +'<button type="button" id="caRecoveryConfirm" class="ca-sheet-primary" data-ca-recovery-confirm hidden>Confirm finish</button>'
  +'<button type="button" class="ca-sheet-secondary" data-ca-recovery-cancel>Back to activity</button>');
 previousFocus=origin;dialog.dataset.caContext='track-recover-timer';dialog._caRecovery={id:String(id),expected,draft:null,done:false};
 return true;
}
function reviewTimerRecovery(){
 const recovery=dialog._caRecovery,input=$('caRecoveryEnd'),status=$('caRecoveryStatus');if(!recovery||!input||!status)return;
 resetTimerRecoveryReview();
 let rows;try{rows=(window.lifeosReadOnlyWorkspace?.()?.sessions||[]).filter(row=>row&&String(row.id)===recovery.id)}catch(_){status.textContent='Saved activities are unavailable. No activity changed.';return}const session=rows[0];
 if(rows.length!==1||JSON.stringify(session)!==recovery.expected||window.lifeosActivityIdentityIssue?.(recovery.id)){status.textContent='This activity changed. Reopen it before finishing.';return}
 let choices=[];try{choices=window.lifeosActivityEditTimeChoices?.(input.value)||[]}catch(_){}
 if(!choices.length){status.textContent='Choose a valid local finish time. Times skipped by a clock change cannot be used.';return}
 const choice=editOccurrenceChoice('caRecoveryEnd');
 if(choices.length>1&&!choice){status.textContent='This local time occurs twice. Choose its first or second occurrence.';return}
 const candidate=choices.length===1?choices[0]:choices.find(item=>String(item.at)===choice);
 const last=Array.isArray(session.segments)?session.segments.at(-1):null;
 if(!candidate||!last||!Number.isSafeInteger(last.start)||last.end!==null||candidate.at<=last.start||candidate.at>Date.now()){status.textContent='Choose a finish after the latest resume and no later than now.';return}
 const draft={value:input.value,choice,version:dialogVersion};recovery.draft=draft;
 const when=new Date(candidate.at).toLocaleString(undefined,{year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});
 const summary=$('caRecoverySummary');summary.textContent='Finish “'+String(session.name||'this activity')+'” at '+when+' · '+gapOffsetLabel(candidate.at)+'. Earlier pauses and other timers will be retained.';summary.hidden=false;
 $('caRecoveryConfirm').hidden=false;$('caRecoveryConfirm').focus();
}
function confirmTimerRecovery(){
 const recovery=dialog._caRecovery,draft=recovery?.draft,button=$('caRecoveryConfirm'),status=$('caRecoveryStatus');if(!draft||!button||!status)return;
 const current=()=>!dialog.hidden&&dialog.dataset.caContext==='track-recover-timer'&&dialogVersion===draft.version&&dialog._caRecovery===recovery&&recovery.draft===draft&&$('caRecoveryEnd')?.value===draft.value&&editOccurrenceChoice('caRecoveryEnd')===draft.choice;
 if(!current()){resetTimerRecoveryReview();status.textContent='The finish time changed. Review it again.';return}
 button.disabled=true;let result;
 try{result=window.lifeosFinishTimerEarlier(recovery.id,recovery.expected,draft.value,draft.choice,current)}catch(_){try{window.lifeosManualBatchNeedsReview?.()}catch(__){}result={ok:false,uncertain:true,message:'The save could not be verified. Export a recovery backup and review the activity before trying again.'}}
 status.textContent=result?.message||'The finish could not be saved. Existing activities were retained.';
 if(result?.ok){status.dataset.caSuccess='1';recovery.done=true;recovery.draft=null;button.hidden=true;$('caRecoveryEnd').disabled=true;const select=$('caRecoveryEndOccurrence');if(select)select.disabled=true;dialogBody.querySelector('[data-ca-recovery-review]').hidden=true;dialogBody.querySelector('[data-ca-recovery-cancel]').textContent='Close';setTimeout(refresh,100);return}
 if(result?.uncertain){dialogBody.querySelectorAll('input,select,button').forEach(control=>{control.disabled=true});return}
 button.disabled=false;
}
function sheet(type,id,dayKey){
 if(type==='past'){
  selectedGap=null;
  openDialog('Log a past activity','Record an activity that already happened.',
   '<div id="caManualModes" class="ca-manual-modes" role="group" aria-label="Past activity entry mode"><button type="button" data-ca-manual-mode="single" aria-pressed="true">Single</button><button type="button" data-ca-manual-mode="multiple" aria-pressed="false">Multiple</button></div>'
   +'<label class="ca-form-label" for="caPastName">Activity name</label><input id="caPastName" maxlength="80" class="ca-input" placeholder="e.g. Studying, travelling, prayer" required>'
   +'<label class="ca-form-label" for="caPastStart">Started</label><input id="caPastStart" type="datetime-local" step="60" class="ca-input" required>'
   +'<div class="ca-past-end-head"><label class="ca-form-label" for="caPastEnd">Finished</label><button type="button" class="ca-past-precision" data-ca-manual-precision aria-pressed="false">Use precise times</button></div><input id="caPastEnd" type="datetime-local" step="60" class="ca-input" required><p id="caPastPrecisionStatus" class="ca-inline-error" role="status"></p>'
   +'<div id="caPastDuration" class="ca-past-duration"><span>Duration</span><strong data-ca-manual-duration role="status">Choose start and finish</strong></div>'
   +'<label class="ca-form-label" for="caPastCategory">Category (optional)</label><select id="caPastCategory" class="ca-input"><option value="">Automatic / review</option>'+activityCategories().map(category=>'<option value="'+htmlEscape(category)+'">'+htmlEscape(category)+'</option>').join('')+'</select>'
   +'<label class="ca-form-label" for="caPastNotes">Notes (optional)</label><textarea id="caPastNotes" rows="2" class="ca-input ca-edit-textarea" placeholder="Any relevant details"></textarea>'
   +'<p class="ca-editor-footnote">Only past times can be saved. Activities may overlap; overlapping time is not unique time.</p>'
   +'<p id="caPastError" class="ca-inline-error" role="alert" aria-live="polite"></p>'
   +'<section id="caManualQueue" class="ca-manual-queue" aria-label="Activities to save" hidden><button type="button" class="ca-sheet-secondary" data-ca-manual-add>Add activity to list</button><h3>Activities to save</h3><p>Drafts are not saved until you review and confirm the list.</p><ul id="caManualList"></ul><button type="button" class="ca-sheet-primary" data-ca-manual-review disabled>Review and save 0 activities</button></section>'
   +'<button type="button" class="ca-sheet-primary" data-ca-save-past>Save past activity</button>');
  dialog.dataset.caContext='track-past';
  manualBatchBaseline=gapDraft();renderManualBatch();
  return;
 }
 
 const live=activeSessions();
 const current=id?live.find(x=>x.id===id):live[0];
 if(type==='start'){
  let choices=Array.from(document.querySelectorAll('#quick button')).filter(x=>!/(show all|hide|more)/i.test(x.textContent||'')).slice(0,10);
  let content='<div class="ca-toolbar"><input id="caStartSearch" class="ca-input" placeholder="Search or choose an activity..." aria-label="Search activities"></div><p id="caQuickStartStatus" class="ca-inline-error" role="status" aria-live="polite"></p><div class="ca-sheet-grid" id="caQuickChoices">';
  for(let i=0;i<choices.length;i++)content+='<button type="button" class="ca-choice" data-ca-quick="'+i+'">▷ &nbsp;'+htmlEscape(choices[i].textContent.trim())+'</button>';
  content+='</div><label class="ca-form-label" for="caCustomName">Custom activity</label><input class="ca-input" id="caCustomName" maxlength="80" placeholder="e.g. Studying, LifeOS planning"><p id="caStartStatus" class="ca-inline-error" role="status" aria-live="polite"></p><button class="ca-sheet-primary" data-ca-custom-start>＋ Start activity</button>';
  openDialog('Start Activity','Choose a recent activity or create a new one.',content);
  dialog.dataset.caContext='track-start';
  dialog.dataset.choices=choices.length;dialog._choices=choices;
  return;
 }
 if(type==='activity'&&current){
  const issue=window.lifeosActivityIdentityIssue?.(current.id);
  if(issue){showActivityIdentityReview(issue,'history-record');return}
  let content='<div class="ca-detail-hero"><span class="ca-detail-kicker">◎ &nbsp; ACTIVE ACTIVITY</span>'
   +'<div class="ca-detail-title">'+htmlEscape(current.name)+'</div>'
   +'<div class="ca-detail-big-clock" data-ca-active-clock role="timer" aria-label="Elapsed activity time">'+htmlEscape(current.clock)+'</div>'
   +'<div class="ca-detail-status"><i></i>'+htmlEscape(current.status==='running'?'Currently running':'Currently paused')+'</div></div>';
  content+='<section class="ca-active-plan" data-ca-active-plan hidden><div><span>Planned duration</span><strong data-ca-plan-duration></strong></div><div class="ca-active-plan-bar" role="progressbar" aria-label="Time against current plan" aria-valuemin="0" aria-valuemax="100"><i></i></div><small data-ca-plan-label></small></section>';
  content+='<h3 class="ca-detail-heading">Activity controls</h3><div class="ca-detail-actions">'
   +'<button class="ca-detail-action ca-detail-action-mint" data-ca-act="'+(current.status==='running'?'pause':'resume')+'" data-ca-id="'+htmlEscape(current.id)+'"><b>'+liveIcon(current.status==='running'?'pause':'play')+'</b><span>'+(current.status==='running'?'Pause':'Resume')+'</span></button>'
   +'<button class="ca-detail-action" data-ca-act="break" data-ca-id="'+htmlEscape(current.id)+'" '+(current.status==='paused'?'disabled aria-label="Resume this activity before starting a break"':'')+'><b>'+liveIcon('break')+'</b><span>Break</span></button>'
   +'<button class="ca-detail-action" data-ca-act="switch" data-ca-id="'+htmlEscape(current.id)+'"><b>'+liveIcon('switch')+'</b><span>Switch</span></button>'
   +'<button class="ca-detail-action" data-ca-act="edit" data-ca-id="'+htmlEscape(current.id)+'"><b>'+liveIcon('edit')+'</b><span>Edit</span></button></div>';
  content+='<p id="caActivityChangedStatus" class="ca-inline-error" role="status" aria-live="polite"></p><button class="ca-detail-finish" data-ca-act="finish" data-ca-id="'+htmlEscape(current.id)+'">■ &nbsp; '+(pendingFinish(current.id)?'Confirm finish':'Finish activity')+'</button>';
  if(current.status==='running')content+='<button type="button" class="ca-recovery-link" data-ca-recover-open>Activity ended earlier? Review finish time</button>';
  content+='<div class="ca-detail-metrics"><div><span>Current status</span><strong>'+htmlEscape(current.status==='running'?'Running':'Paused')+'</strong></div>'
   +'<div><span>Recorded time</span><strong data-ca-active-clock>'+htmlEscape(current.clock)+'</strong></div></div>';
  const source=timerSession(current.id),startAt=source?.startAt==null?NaN:Number(source.startAt),startDate=new Date(startAt);
  const sessionInfo=Number.isFinite(startDate.getTime())?'Started '+startDate.toLocaleString(undefined,{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}):current.meta.replace(/\s*·\s*Total\s+\d+:\d{2}:\d{2}.*$/i,'');
  let category=null;try{if(source)category=window.lifeosActivityClassification?.(source)?.group||null}catch(_){}
  content+='<div class="ca-detail-information"><div class="ca-detail-line"><span>Session information</span><strong>'+htmlEscape(sessionInfo)+'</strong></div>'+(category?'<div class="ca-detail-line"><span>Category</span><strong>'+htmlEscape(category)+'</strong></div>':'')+(source?.notes?'<div class="ca-detail-line"><span>Notes</span><strong>'+htmlEscape(source.notes)+'</strong></div>':'')+'</div>';
  content+='<details class="ca-active-pauses" data-ca-active-pauses><summary>Pauses (<span data-ca-pause-count>0</span>)</summary><div data-ca-pause-list></div><small>Pauses shorter than one minute stay in the original record.</small></details>';
  openDialog('Activity in progress','Timer details and advanced controls',content);
  dialog.dataset.caContext='track-activity';dialog.dataset.caActivityId=String(current.id);dialog.dataset.caActivityStatus=current.status;
  try{const matches=(window.lifeosReadOnlyWorkspace?.()?.sessions||[]).filter(s=>s&&String(s.id)===String(current.id));dialog._caActivityRevision=matches.length===1?JSON.stringify(matches[0]):null}catch(_){dialog._caActivityRevision=null}
  updateActiveActivityScreen();
  return;
 }
 if(type==='record'){
  const issue=window.lifeosActivityIdentityIssue?.(id);
  if(issue){showActivityIdentityReview(issue,'history-record');return}
  const history=readHistory(),rec=history.find(x=>x.id===id&&(!dayKey||x.dateKey===dayKey))||history.find(x=>x.id===id);if(!rec)return;
  const facts=historyRecordFacts(id),source=facts.session,recoveryCopy=!!window.lifeosRecoveryBlocked,label=(rec.time||'').includes('Development example')?'Development example':(rec.time||'').includes('Estimated')?'Estimated':'Recorded';
  const category=source?(window.lifeosActivityClassification?.(source)?.group||'Other / review'):'Unavailable';
  const spansOffsets=Number.isFinite(facts.start)&&Number.isFinite(facts.end)&&new Date(facts.start).getTimezoneOffset()!==new Date(facts.end).getTimezoneOffset();
  const stamp=value=>Number.isFinite(value)?new Date(value).toLocaleString(undefined,{year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})+(spansOffsets||clockChangeAt(value)?' · '+gapOffsetLabel(value):''):'Unavailable';
  const line=(name,value,attribute='')=>'<div class="ca-record-detail"><span>'+htmlEscape(name)+'</span><strong '+attribute+'>'+htmlEscape(value)+'</strong></div>';
  const dayDuration=Number.isFinite(rec.rawDurationMs)?exactDuration(rec.rawDurationMs):rec.duration;
  let content='<div class="ca-record-hero"><div class="ca-record-icon" aria-hidden="true">'+categoryGlyph(category)+'</div><div><h3>'+htmlEscape(rec.name)+'</h3><p><span data-ca-record-hero-category>'+htmlEscape(category)+'</span> · '+htmlEscape(label)+'</p></div></div>';
  if(recoveryCopy)content+='<div class="ca-editor-footnote">Read-only recovery copy. Other saved copies may differ; export a recovery bundle before repair.</div>';
  content+='<div class="ca-record-stats"><div><small>Selected day</small><strong data-ca-record-day>'+htmlEscape(dayDuration)+'</strong></div>'
   +'<div><small>Full recorded time</small><strong data-ca-record-full>'+htmlEscape(facts.intervals.length?exactDuration(facts.recorded):'Unavailable')+'</strong></div></div>';
  const status=source?.status==='finished'?'Finished':source?.status==='paused'?'Paused':source?.status==='running'?'Running':'Unavailable';
  content+=line('Category',category,'data-ca-record-category')+line('Status',status)+line('Start',stamp(facts.start),'data-ca-record-start')+line('Finish',stamp(facts.end),'data-ca-record-end')
   +line('Selected day',rec.day)+line('Time and source',rec.time)+line('Unrecorded within session',facts.unrecorded==null?'Unavailable':exactDuration(facts.unrecorded));
  content+='<h3 class="ca-history-detail-heading">Pause and resume</h3>';
  if(!source||!facts.intervals.length)content+='<p class="ca-history-detail-empty">Pause details are unavailable.</p>';
  else if(!facts.pauses.length)content+='<p class="ca-history-detail-empty">No intervals of one minute or longer.</p>';
  else for(const pause of facts.pauses)content+='<div class="ca-history-pause"><strong>'+htmlEscape(pause.label)+' · '+htmlEscape(exactDuration(pause.end-pause.start))+'</strong><small>'+htmlEscape(stamp(pause.start))+' – '+htmlEscape(stamp(pause.end))+(pause.resumed?' · Resumed':' · Ended')+'</small></div>';
  content+='<h3 class="ca-history-detail-heading">Concurrent activities</h3>';
  if(!source)content+='<p class="ca-history-detail-empty">Concurrent details are unavailable.</p>';
  else if(!facts.concurrent.length)content+='<p class="ca-history-detail-empty">No overlaps of one minute or longer.</p>';
  else for(const other of facts.concurrent){
   const active=other.status==='running'||other.status==='paused',available=other.id!==null&&(!recoveryCopy||!active)&&(active||history.some(item=>sameTodayId(item.id,other.id)));
   content+=available?'<button type="button" class="ca-history-related" data-ca-sheet="'+(active?'activity':'record')+'" data-ca-id="'+htmlEscape(other.id)+'"><span>'+htmlEscape(other.name)+'</span><strong>'+htmlEscape(exactDuration(other.overlap))+' overlap ›</strong></button>':'<p class="ca-history-detail-empty">'+htmlEscape(other.name)+' · '+htmlEscape(exactDuration(other.overlap))+' overlap</p>';
  }
  if(source&&!recoveryCopy){
   const locked=source.seedBatch||['development-starter','assumed-demo'].includes(source.source);
   content+='<details class="ca-history-category"><summary>Correct category</summary><label class="ca-form-label" for="caHistoryCategory">Category</label><select id="caHistoryCategory" class="ca-input" data-ca-saved-category="'+htmlEscape(category)+'" '+(locked?'disabled':'')+'>'+activityCategories(category).map(c=>'<option '+(c===category?'selected':'')+'>'+htmlEscape(c)+'</option>').join('')+'</select>';
   content+=locked?'<p class="ca-editor-footnote">Example records cannot be edited here.</p>':'<button type="button" class="ca-sheet-secondary" data-ca-history-category-save="'+htmlEscape(rec.id)+'" data-ca-category-revision="'+htmlEscape(JSON.stringify(source))+'" disabled>Save category</button><p id="caHistoryCategoryMessage" class="ca-history-category-status" role="status"></p>';
   content+='</details>';
   const tags=historyTagValues(source),tagText=tags?.join(', ')||'';
   content+='<details class="ca-history-tags"><summary>Tags'+(tags?.length?' ('+tags.length+')':'')+'</summary>';
   if(tags===null)content+='<p class="ca-editor-footnote">Saved tags are unavailable in this version. Their original data is preserved.</p>';
   else{
    content+='<label class="ca-form-label" for="caHistoryTags">Tags for this activity</label><input id="caHistoryTags" class="ca-input" maxlength="240" autocomplete="off" placeholder="e.g. Project, Focus" value="'+htmlEscape(tagText)+'" data-ca-saved-tags="'+htmlEscape(tagText)+'" '+(locked?'disabled':'')+'><p class="ca-editor-footnote">Separate tags with commas. Tags are only added when you save them.</p>';
    content+=locked?'<p class="ca-editor-footnote">Example records cannot be edited here.</p>':'<button type="button" class="ca-sheet-secondary" data-ca-history-tags-save="'+htmlEscape(rec.id)+'" data-ca-tags-revision="'+htmlEscape(JSON.stringify(source))+'" disabled>Save tags</button><p id="caHistoryTagsMessage" class="ca-history-category-status" role="status"></p>';
   }
   content+='</details>';
   const kinds=window.LifeOSAccountabilityV74?.CATEGORIES;
   if(category==='Distraction'&&Array.isArray(kinds)){
    const stored=typeof source.distractionCategory==='string'?source.distractionCategory:(source.activityDetailsV252?.distractionCategory||''),saved=kinds.includes(stored)?stored:'',trigger=String(typeof source.distractionTrigger==='string'?source.distractionTrigger:(source.activityDetailsV252?.distractionTrigger||''));
    content+='<details class="ca-history-category"><summary>Distraction details</summary><label class="ca-form-label" for="caDistractionCategory">Type</label><select id="caDistractionCategory" class="ca-input" '+(locked?'disabled':'')+'><option value="">Not classified</option>'+kinds.map(kind=>'<option value="'+htmlEscape(kind)+'" '+(kind===saved?'selected':'')+'>'+htmlEscape(kind)+'</option>').join('')+'</select>';
    content+='<label class="ca-form-label" for="caDistractionTrigger">Trigger (optional)</label><input id="caDistractionTrigger" class="ca-input" maxlength="100" value="'+htmlEscape(trigger)+'" '+(locked?'disabled':'')+'>';
    content+=locked?'<p class="ca-editor-footnote">Example records cannot be edited here.</p>':'<button type="button" class="ca-sheet-secondary" data-ca-save-distraction="'+htmlEscape(rec.id)+'" data-ca-saved-category="'+htmlEscape(saved)+'" data-ca-saved-trigger="'+htmlEscape(trigger)+'" data-ca-fingerprint="'+htmlEscape(distractionFingerprint(source))+'" disabled>Save distraction details</button><p id="caDistractionMessage" class="ca-history-category-status" role="status"></p>';
    content+='</details>';
   }
  }
  content+='<h3 class="ca-history-detail-heading">Notes</h3><p class="ca-history-notes">'+htmlEscape(source?.notes||'No notes')+'</p>';
  if(source&&!recoveryCopy)content+='<p id="caLogAgainStatus" class="ca-inline-error" role="status"></p>';
  content+='<div class="ca-record-foot">'+(recoveryCopy?'':(source?'<button type="button" class="ca-sheet-secondary" data-ca-log-again="'+htmlEscape(rec.id)+'">Log again</button>':'')+'<button type="button" class="ca-sheet-primary" data-ca-edit-record="'+htmlEscape(rec.id)+'">Edit</button>'
   +'<button type="button" class="ca-sheet-secondary ca-record-delete" data-ca-delete-record="'+htmlEscape(rec.id)+'">Delete</button>')
   +'<button type="button" class="ca-sheet-secondary" data-ca-close>Close</button></div>';
  openDialog('Activity details','Saved activity record',content);dialog.dataset.caContext='history-record';dialog._caRecordRevision=source?JSON.stringify(source):null;return;
 }
 if(type==='editRecord'){
  // The original Edit dialog is the existing source of truth for stored records.
  // Capture those populated values, keeping the new visual editor separate.
  const form='<label for="caEditName" class="ca-form-label">Activity name</label>'
   +'<input id="caEditName" class="ca-input" maxlength="80" value="'+htmlEscape($('editName')?.value||'')+'">'
   +'<label for="caEditStart" class="ca-form-label">Start time</label>'
   +'<input id="caEditStart" type="datetime-local" class="ca-input" value="'+htmlEscape($('editStart')?.value||'')+'">'
   +'<div id="caEditStartOccurrenceWrap" hidden><label for="caEditStartOccurrence" class="ca-form-label">Start time occurrence</label><select id="caEditStartOccurrence" class="ca-input"></select></div>'
   +'<label for="caEditEnd" class="ca-form-label">End time</label>'
   +'<input id="caEditEnd" type="datetime-local" class="ca-input" value="'+htmlEscape($('editEnd')?.value||'')+'" '+($('editEnd')?.disabled?'disabled':'')+'>'
   +'<div id="caEditEndOccurrenceWrap" hidden><label for="caEditEndOccurrence" class="ca-form-label">End time occurrence</label><select id="caEditEndOccurrence" class="ca-input"></select></div>'
   +'<label for="caEditNote" class="ca-form-label">Notes</label>'
   +'<textarea id="caEditNote" class="ca-input ca-edit-textarea" rows="4" placeholder="What did you work on?">'+htmlEscape($('editNote')?.value||'')+'</textarea>'
   +'<div class="ca-editor-footnote">Your saved activity times and any pause/resume segments are preserved unless you explicitly save changes.</div>'
   +'<p class="ca-inline-error" id="caEditError" role="alert"></p>'
   +'<div class="ca-record-foot"><button class="ca-sheet-primary" type="button" data-ca-save-edit>Save changes</button>'
   +'<button class="ca-sheet-secondary" type="button" data-ca-close>Cancel</button></div>';
  openDialog('Edit Activity','Update an existing activity',form);dialog.dataset.caContext='track-edit-record';
  for(const [id,legacy] of [['caEditStart','editStart'],['caEditEnd','editEnd']]){const input=$(id),source=$(legacy);if(input&&source){input.dataset.editOriginalValue=source.value;input.dataset.editOriginalMs=source.dataset.editOriginalMs||'';refreshActivityEditOccurrence(id)}}
  return;
 }
 if(type==='break'){
  const activity=live.find(x=>x.id===id)||current;
  const content='<div class="ca-focus-hero"><div class="ca-focus-icon">☕</div><h3>Time to recharge</h3><p>Pause briefly, then return to what matters.</p></div>'
   +'<div class="ca-focus-ring"><div><strong>10:00</strong><small>Suggested break · no timer set</small></div></div>'
   +'<div class="ca-sheet-metric"><span>Activity</span><strong>'+htmlEscape(activity?.name||'No active activity')+'</strong></div>'
   +'<div class="ca-break-tips"><strong>Break suggestions</strong><span>Get some fresh air</span><span>Stretch and move your body</span><span>Hydrate and rest your eyes</span></div><p id="caActivityChangedStatus" class="ca-inline-error" role="alert"></p>'
   +(activity?'<button class="ca-sheet-primary" data-ca-act="break" data-ca-id="'+htmlEscape(activity.id)+'">☕ Start break</button>':'');
  openDialog('Break Mode','Take a short break and recharge.',content);return;
 }
 if(type==='focus'){
  const running=readRealFocusState();
  if(running&&running.kind==='focus'&&running.mode!=='ringing'){
   showRealFocus();
   return;
  }
  const alarm=readRunningAlarm();
  if(alarm){
   const when=new Date(Number(alarm.end)).toLocaleString(undefined,{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});
   const content='<div class="ca-focus-hero"><div class="ca-focus-icon">◷</div><h3>'+htmlEscape(alarm.label||'Alarm')+'</h3><p>Scheduled · '+htmlEscape(when)+'</p></div>'
    +'<p class="ca-feature-footnote">Alert delivery depends on browser and device settings.</p><p id="caSnoozedAlarmError" class="ca-inline-error" role="alert"></p>'
    +'<div class="ca-preview-actions"><button type="button" class="ca-sheet-secondary" data-ca-close>Keep alarm</button><button type="button" class="ca-sheet-primary" data-ca-stop-alarm>End alarm</button></div>';
   openDialog('Active alarm','Review your active alarm',content);
   dialog.dataset.caContext='focus-alarm';dialog.dataset.caAlarmSnapshot=JSON.stringify(alarm);
   const revision=readFocusRevision();try{dialog._caAlarmRevision=revision.ok&&JSON.stringify(JSON.parse(revision.raw))===JSON.stringify(alarm)?revision.raw:null}catch(_){dialog._caAlarmRevision=null}
   return;
  }
  const choices=live.length?live:[{id:'',name:'Studying'}];
  let content='<div class="ca-focus-hero"><div class="ca-focus-icon">◎</div><h3>Focus on what matters</h3><p>Choose an activity and duration.</p></div>';
  content+='<div class="ca-focus-presets" role="group" aria-label="Quick focus activities"><button type="button" data-ca-focus-preset="study" aria-pressed="false">Study</button><button type="button" data-ca-focus-preset="deep" aria-pressed="false">Deep work</button><button type="button" data-ca-focus-preset="gym" aria-pressed="false">Gym</button></div>';
  content+='<label class="ca-form-label" for="caFocusActivity">Focus activity</label><select class="ca-input" id="caFocusActivity">';
  for(const row of choices)content+='<option value="'+htmlEscape(row.id)+'">'+htmlEscape(row.name)+'</option>';
  content+='<option value="__focus_study__">Studying</option><option value="__focus_deep__">Deep work</option><option value="__focus_gym__">Gym</option><option value="__focus_custom__">Custom activity…</option>';
  content+='</select><div id="caFocusCustomActivity" hidden><label class="ca-form-label" for="caFocusCustomName">Activity name</label><input class="ca-input" id="caFocusCustomName" maxlength="80" autocomplete="off"></div>';
  content+='<label class="ca-form-label" for="caFocusDuration">Focus duration</label>';
  content+='<select id="caFocusDuration" class="ca-input"><option value="25">25 minutes</option><option value="45" selected>45 minutes</option><option value="50">50 minutes</option><option value="60">60 minutes</option><option value="90">90 minutes</option><option value="custom">Custom duration…</option></select><div id="caFocusCustomDuration" hidden><label class="ca-form-label" for="caFocusCustomMinutes">Minutes (1–240)</label><input class="ca-input" id="caFocusCustomMinutes" type="number" inputmode="numeric" min="1" max="240" step="1"></div>';
  content+='<details class="ca-focus-cycle-options"><summary>Cycles &amp; breaks</summary><label class="ca-form-label" for="caFocusCycles">Number of cycles</label><select id="caFocusCycles" class="ca-input">'+Array.from({length:8},(_,i)=>'<option value="'+(i+1)+'">'+(i+1)+' '+(i?'cycles':'cycle')+'</option>').join('')+'</select><label class="ca-focus-auto"><input id="caFocusAutoBreak" type="checkbox" disabled> Time breaks automatically between cycles</label><div id="caFocusBreakOptions" hidden><label class="ca-form-label" for="caFocusBreakDuration">Break minutes (1–60)</label><input id="caFocusBreakDuration" class="ca-input" type="number" inputmode="numeric" min="1" max="60" step="1" value="10"></div><p class="ca-feature-footnote">Without automatic breaks, start each next cycle yourself. Automatic timing updates while LifeOS is open or when reopened; Android may alert at cycle boundaries. Focus does not alter tracked activities.</p></details>';
  content+=focusAlertControls();
  content+='<p id="caFocusError" role="alert" class="ca-inline-error"></p><button class="ca-sheet-primary" data-ca-focus-start>Start Focus</button>';
  content+='<details class="ca-focus-options"><summary>Notifications and Do Not Disturb</summary>'+focusDeviceControls()+'</details>';
  content+='<p class="ca-feature-footnote">Tracked activities run separately. Alerts depend on device permissions.</p>';
  openDialog('Focus Mode','Choose your session',content);dialog.dataset.caContext='focus-setup';return;
 }
 if(type==='timer'){
  const choices=live.filter(row=>row.status==='running'),nativeProfiles=$('lo80-type');
  let content='<p class="ca-timer-intro">Set a limit for recorded active time. Pauses do not count.</p>';
  content+='<label class="ca-form-label" for="caLimitActivity">Running activity</label><select class="ca-input" id="caLimitActivity" '+(!choices.length?'disabled':'')+'>';
  if(!choices.length)content+='<option value="">No running activity</option>';
  for(const row of choices)content+='<option value="'+htmlEscape(row.id)+'">'+htmlEscape(row.name)+'</option>';
  content+='</select><label class="ca-form-label" for="caExpectedMinutes">Expected duration</label>';
  content+='<input type="number" id="caExpectedMinutes" class="ca-input" min="5" max="1440" step="1" placeholder="Minutes, 5–1440" inputmode="numeric" '+(!choices.length?'disabled':'')+'>';
  content+='<div class="ca-preset-grid">';
  for(const val of [15,30,45,60])content+='<button type="button" class="ca-preset" data-ca-limit="'+val+'" aria-pressed="false" '+(!choices.length?'disabled':'')+'>'+val+' min</button>';
  content+='</div><label class="ca-form-label" for="caLimitAction">When the limit is reached</label>';
  content+='<select class="ca-input" id="caLimitAction" '+(!choices.length?'disabled':'')+'><option value="warn">Remind me to review</option><option value="auto">Automatically finish · requires confirmation</option></select>';
  content+='<p class="ca-feature-footnote">Reminders depend on device notification settings. Automatic finish is optional and may use an estimated end time.</p><p id="caTimerStatus" class="ca-timer-status" role="status"></p><button type="button" class="ca-sheet-primary" id="caTimerSave" data-ca-timer-save disabled>Save duration</button>';
  content+='<details class="ca-more-settings"><summary>Duration profiles for new activities</summary><p class="ca-feature-footnote">Profiles apply to new activities. Existing timers are not changed.</p>';
  if(nativeProfiles&&$('lo80-minutes')&&$('lo80-save')){
   content+='<label class="ca-form-label" for="caProfileType">Activity type</label><select id="caProfileType" class="ca-input">'+Array.from(nativeProfiles.options).map(o=>'<option value="'+htmlEscape(o.value)+'">'+htmlEscape(o.textContent)+'</option>').join('')+'</select>';
   content+='<label class="ca-form-label" for="caProfileMinutes">Expected active minutes</label><input id="caProfileMinutes" type="number" min="5" max="1440" step="1" inputmode="numeric" class="ca-input" placeholder="Minutes, 5–1440"><p id="caProfileStatus" class="ca-timer-status" role="status"></p><button type="button" class="ca-sheet-secondary" data-ca-profile-save>Save profile</button>';
  }else content+='<p class="ca-feature-footnote">Duration profiles are unavailable.</p>';
  content+='</details>';
  content+='<details class="ca-more-settings"><summary>Reminder appearance</summary><p class="ca-feature-footnote">This is an example, not a scheduled reminder.</p><button type="button" class="ca-sheet-secondary" data-ca-timer-preview>Preview reminder</button></details>';
  const sessions=window.lifeosReadOnlyWorkspace?.()?.sessions||[],guardApi=window.LifeOSDurationGuardV78;
  const overdue=sessions.map(session=>({session,report:guardApi?.inspect?.(session,Date.now())})).filter(item=>item.report?.configured&&item.report.overdue);
  if(overdue.length){content+='<details class="ca-more-settings"><summary>Timers to review ('+overdue.length+')</summary>';for(const item of overdue)content+='<button type="button" class="ca-sheet-secondary" data-ca-sheet="activity" data-ca-id="'+htmlEscape(item.session.id)+'">'+htmlEscape(item.session.name)+' · review ›</button>';content+='</details>'}
  openDialog('Timer settings','Duration limits and reminders',content);dialog.dataset.caContext='timer-settings';syncTimerForm();syncProfileForm();return;
 }
 if(type==='distraction'){
  const all=window.lifeosReadOnlyWorkspace?.()?.sessions||[],byId=new Map(all.map(s=>[String(s.id),s]));
  const isDistraction=s=>window.lifeosActivityClassification?.(s)?.group==='Distraction';
  const active=all.filter(s=>['running','paused'].includes(s.status)&&isDistraction(s));
  const records=readHistory().filter(x=>isDistraction(byId.get(String(x.id)))&&matchesPeriod(x,state.reviewPeriod));
  const unique=new Set(records.filter(x=>x.id).map(x=>x.id));
  const sessions=unique.size||records.length,total=records.reduce((n,x)=>n+(x.rawDurationMs??durationMs(x.duration)),0);
  let content='<div class="ca-focus-hero"><div class="ca-focus-icon">△</div><h3>Understand your distractions</h3><p>Review confirmed interruptions without treating unlogged time as distraction.</p></div>';
  content+='<div class="ca-distraction-stats"><div><b>'+sessions+'</b><span>Finished sessions</span></div><div><b>'+htmlEscape(durationLabel(total))+'</b><span>Recorded time</span></div></div>';
  content+='<h3 class="ca-distraction-title">Active distractions</h3>';
  if(active.length){content+='<div class="ca-distraction-list">';for(const s of active)content+='<button type="button" class="ca-distraction-row" data-ca-sheet="activity" data-ca-id="'+htmlEscape(s.id)+'"><span><b>'+htmlEscape(s.name)+'</b><small>'+htmlEscape(s.status==='paused'?'Paused':'Running')+'</small></span><strong>Review ›</strong></button>';content+='</div>'}
  else content+='<div class="ca-empty">No active distraction timers.</div>';
  if(records.length){
   content+='<h3 class="ca-distraction-title">Recent interruptions</h3><div class="ca-distraction-list">';
   for(const x of records.slice(0,6)){
    content+='<button type="button" class="ca-distraction-row" data-ca-sheet="record" data-ca-id="'+htmlEscape(x.id)+'" data-ca-day-key="'+htmlEscape(x.dateKey)+'"><span><b>'+htmlEscape(x.name)+'</b><small>'+htmlEscape(x.day)+'</small></span><strong>'+htmlEscape(x.duration)+' ›</strong></button>';
   }
   content+='</div>';
   if(records.length>6)content+='<button type="button" class="ca-sheet-secondary" data-ca-distraction-history>View all '+records.length+' recorded intervals in History</button>';
  }else{
   content+='<div class="ca-empty">No finished distraction sessions found in the selected Review period.</div>';
  }
  content+='<p id="caDistractionStartStatus" class="ca-inline-error" role="status"></p><button type="button" class="ca-sheet-primary" data-ca-distraction-start>'+(active.length?'Start another distraction':'Start distraction')+'</button>';
  content+='<p class="ca-feature-footnote">Recorded time includes overlaps.</p>';
  const scope={today:'Today',week:'This week',month:'This month',all:'All saved history'}[state.reviewPeriod]||'Selected period';
  openDialog('Distraction Review',scope+' · recorded interruptions',content);dialog.dataset.caContext='distraction-review';return;
 }

}
function trackStartFailure(){
 if(window.lifeosTrackingCheckpointUnverified)return 'The save could not be verified. Saving and sync are paused; export a recovery backup before trying again.';
 if(window.lifeosRecoveryBlocked)return 'Saved copies need recovery review. No activity was started.';
 return 'Activity was not started. Existing records were retained; check storage and try again.';
}
function trackTimerFailure(){
 return ($('lifeosTimerActionFeedback')?.textContent||'The timer change was not saved. Review recovery before retrying.').replace(/^[✓⚠]\s*/,'');
}
function handleClick(event){
 const tab=event.target.closest('[data-ca-tab]');if(tab){chooseTab(tab.dataset.caTab);return}
 const quick=event.target.closest('[data-ca-quick-start]');if(quick){const source=Array.from(document.querySelectorAll('#quick button[data-name]')).find(b=>b.dataset.name===quick.dataset.caQuickStart),status=$('caLiveStartStatus');if(source){delete source.dataset.lifeosStartResult;source.click();if(source.dataset.lifeosStartResult!=='saved'&&status)status.textContent=trackStartFailure();setTimeout(refresh,60)}else if(status)status.textContent='Starting this activity is unavailable.';return}
 const monthPage=event.target.closest('button[data-ca-history-page]');
 if(monthPage&&!monthPage.disabled){const direction=Number(monthPage.dataset.caHistoryPage);if(direction===-1||direction===1){state.historyPage=Math.max(0,state.historyPage+direction);renderHistory();const next=$('caHistory')?.querySelector('button[data-ca-history-page="'+direction+'"]:not(:disabled)')||$('caHistory')?.querySelector('button[data-ca-history-page]:not(:disabled)');next?.focus({preventScroll:true})}return}
 const customToggle=event.target.closest('[data-ca-history-custom-toggle]');
 if(customToggle){const panel=$('caHistoryCustom');if(panel){panel.hidden=!panel.hidden;customToggle.setAttribute('aria-expanded',String(!panel.hidden))}return}
 if(event.target.closest('[data-ca-history-apply]')){
  const from=$('caHistoryFrom')?.value||'',to=$('caHistoryTo')?.value||'',today=localKey(new Date());
  const error=$('caHistoryRangeError');
  if(!historyDate(from)||!historyDate(to)||from>to||to>today){if(error)error.textContent='Choose valid dates in order, ending no later than today.';return}
  state.historyFrom=state.historyDraftFrom=from;state.historyTo=state.historyDraftTo=to;
  state.historyAnchor=to;state.historyMonth=to.slice(0,7);state.historyPeriod='custom';state.historyPage=0;state.historyCategory='';state.historyActivity='';state.historyTag='';renderHistory();return;
 }
 const period=event.target.closest('button[data-ca-period]');if(period){
  const previous=state.historyPeriod,next=period.dataset.caPeriod;
  if(previous==='month'&&next!=='month')state.historyAnchor=state.historyMonth+'-01';
  if(next==='month'&&previous!=='month')state.historyMonth=state.historyAnchor.slice(0,7);
  const custom=$('caHistoryCustom');if(custom)custom.hidden=true;
  state.historyPeriod=next;state.historyPage=0;state.historyCategory='';state.historyActivity='';state.historyTag='';renderHistory();return
 }
 const move=event.target.closest('[data-ca-history-move]');
 if(move&&!move.disabled){
  const direction=Number(move.dataset.caHistoryMove),range=historyWindow(state.historyPeriod);
  const date=new Date(range.start);
  if(state.historyPeriod==='today')date.setDate(date.getDate()+direction);
  else if(state.historyPeriod==='week')date.setDate(date.getDate()+direction*7);
  else if(state.historyPeriod==='month')date.setMonth(date.getMonth()+direction);
  else if(state.historyPeriod==='year')date.setFullYear(date.getFullYear()+direction);
  if(date<=range.today){state.historyAnchor=localKey(date);state.historyMonth=localMonthKey(date);renderHistory()}
  return;
 }
 const monthMove=event.target.closest('[data-ca-month-move]');
 if(monthMove&&!monthMove.disabled){
  const parts=state.historyMonth.split('-').map(Number);
  const date=new Date(parts[0],parts[1]-1+Number(monthMove.dataset.caMonthMove),1,12);
  const next=localMonthKey(date);
  if(next<=localMonthKey(new Date())){state.historyMonth=next;renderHistory()}
  return
 }
 const grouping=event.target.closest('button[data-ca-review-group]');
 if(grouping){state.reviewGrouping=grouping.dataset.caReviewGroup;renderReview();return}
 const drill=event.target.closest('button[data-ca-review-drill]');
 if(drill){
  state.historyPeriod=state.reviewPeriod;state.historyPage=0;state.historyAnchor=localKey(new Date());state.historyMonth=localMonthKey(new Date());
  state.historyCategory=state.reviewGrouping==='category'?drill.dataset.caReviewDrill:'';
  state.historyActivity=state.reviewGrouping==='activity'?drill.dataset.caReviewDrill:'';
  state.historyTag='';state.historyOrder='newest';state.query='';chooseTab('history');return;
 }
 const review=event.target.closest('[data-ca-review-period]');if(review){state.reviewPeriod=review.dataset.caReviewPeriod;renderReview();return}
 const act=event.target.closest('[data-ca-act]');if(act){
  if(act.dataset.caAct==='break'){sheet('break',act.dataset.caId);return}
  if(act.dataset.caAct==='finish'){
   const result=finishActivity(act.dataset.caId);
   if(!result.ok){act.textContent='Save needs review';const status=$('caTimerActionStatus');if(status)status.textContent=trackTimerFailure();if(window.lifeosTrackingCheckpointUnverified||window.lifeosRecoveryBlocked)act.disabled=true;return}
   renderLive();return;
  }
  if(!originalAction(act.dataset.caId,act.dataset.caAct)){const status=$('caTimerActionStatus');if(status)status.textContent=trackTimerFailure()}setTimeout(refresh,60);return;
 }
 const open=event.target.closest('[data-ca-sheet]');if(open)sheet(open.dataset.caSheet,open.dataset.caId,open.dataset.caDayKey);
}
async function handleDialogClick(event){
 const repair=event.target.closest('[data-ca-plan-time-save]');
 if(repair){
  if(repair.disabled||!selectedPlanRepair)return;
  const selected=selectedPlanRepair,version=dialogVersion,draft=planRepairDraft(),start=$('caPlanRepairStart')?.value,end=$('caPlanRepairEnd')?.value,status=$('caPlanRepairStatus');
  if(typeof window.lifeosTodayRepairPlanTime!=='function'){if(status)status.textContent='Plan correction is unavailable. No records changed.';return}
  repair.disabled=true;let result;try{result=await window.lifeosTodayRepairPlanTime(selected.id,selected.expected,start,end,()=>!dialog.hidden&&dialogVersion===version&&selectedPlanRepair===selected&&planRepairDraft()===draft&&document.body.dataset.lifeosView==='dashboard'&&$('apTab2')?.getAttribute('aria-selected')==='true')}catch(_){result={ok:false,uncertain:true,message:'The correction could not be verified. Preserve a recovery backup.'}}
  if(dialog.hidden||dialogVersion!==version||selectedPlanRepair!==selected)return;
  if(status)status.textContent=result?.message||'Plan correction is unavailable. No records changed.';
  if(result?.ok){planRepairDraftBaseline=planRepairDraft();selectedPlanRepair=null;for(const input of [$('caPlanRepairStart'),$('caPlanRepairEnd')])if(input)input.disabled=true;return}
  if(!result?.uncertain)repair.disabled=false;return;
 }
 const todayTab=event.target.closest('[data-ca-today-tab]');
 if(todayTab){selectTodayDetailTab(todayTab.dataset.caTodayTab);return}
 const todayItem=event.target.closest('[data-ca-today-kind]');
 if(todayItem){const {caTodayKind,caTodayId,caTodayAt}=todayItem.dataset;requestTodayTransition(()=>window.lifeosTrackOpenTodayItem(caTodayKind,caTodayId,Number(caTodayAt)));return}
 const todayDate=event.target.closest('[data-ca-today-date]');
 if(todayDate){
  const key=todayDate.dataset.caTodayDate,parts=/^(\d{4})-(\d{2})-(\d{2})$/.exec(key||''),day=parts&&new Date(Number(parts[1]),Number(parts[2])-1,Number(parts[3])),today=new Date();today.setHours(0,0,0,0);
  if(todayDate.disabled||!day||localKey(day)!==key||day.getTime()>today.getTime())return;
  requestTodayTransition(()=>{const tab=$('apTab1'),input=document.querySelector('#apPage1 [data-ap-timeline-date]'),todayNav=document.querySelector('#lifeosNavigation [data-view="dashboard"]');if(!tab||!input||!todayNav){let message=$('caTransitionError');if(!message){message=e('p','ca-inline-error');message.id='caTransitionError';message.setAttribute('role','alert');dialogBody.append(message)}message.textContent='Timeline is unavailable. Your entry is still here.';return}closeDialog();if(document.body.dataset.lifeosView!=='dashboard')todayNav.click();tab.click();const current=document.querySelector('#apPage1 [data-ap-timeline-date]');if(current){current.value=key;current.dispatchEvent(new Event('change',{bubbles:true}))}});return;
 }
 const category=event.target.closest('[data-ca-category-save]');
 if(category){
  const detail={id:category.dataset.caCategorySave,fields:{category:$('caTodayCategory')?.value},expected:category.dataset.caCategoryRevision};
  window.dispatchEvent(new CustomEvent('lifeos-v252-save-review',{detail}));
  $('caCategoryMessage').textContent=detail.result?.message||'Category could not be saved.';
  if(detail.result?.ok){
   const saved=window.lifeosReadOnlyWorkspace?.().sessions?.find(x=>String(x.id)===String(detail.id));
   const value=saved&&window.lifeosActivityClassification?.(saved)?.group;
   if(saved){category.dataset.caCategoryRevision=JSON.stringify(saved);const move=dialogBody.querySelector('[data-ca-today-move]');if(move){if(movableTodayRecord(saved))move.dataset.caMoveRevision=JSON.stringify(saved);else move.remove()}}
   if($('caTodayCategory'))$('caTodayCategory').dataset.caSavedCategory=$('caTodayCategory').value;
   if(value){const icon=dialogBody.querySelector('.ca-today-identity-icon');if(icon)icon.innerHTML=categoryGlyph(value)}
  }
  return;
 }
 const historyCategory=event.target.closest('button[data-ca-history-category-save]');
 if(historyCategory){
  const detail={id:historyCategory.dataset.caHistoryCategorySave,fields:{category:$('caHistoryCategory')?.value},expected:historyCategory.dataset.caCategoryRevision};
  window.dispatchEvent(new CustomEvent('lifeos-v252-save-review',{detail}));
  const message=$('caHistoryCategoryMessage');if(message){message.textContent=detail.result?.message||'Category could not be saved.';message.classList.toggle('ca-history-category-error',!detail.result?.ok)}
  if(detail.result?.ok){
   const value=$('caHistoryCategory')?.value||'Other / review',saved=window.lifeosReadOnlyWorkspace?.().sessions?.find(x=>String(x.id)===String(detail.id));
   if(saved){historyCategory.dataset.caCategoryRevision=JSON.stringify(saved);dialog._caRecordRevision=JSON.stringify(saved);const tagSave=dialogBody.querySelector('[data-ca-history-tags-save]');if(tagSave)tagSave.dataset.caTagsRevision=JSON.stringify(saved)}
   if($('caHistoryCategory'))$('caHistoryCategory').dataset.caSavedCategory=value;historyCategory.disabled=true;
   const categoryText=dialogBody.querySelector('[data-ca-record-category]'),hero=dialogBody.querySelector('[data-ca-record-hero-category]'),icon=dialogBody.querySelector('.ca-record-icon');
   if(categoryText)categoryText.textContent=value;if(hero)hero.textContent=value;if(icon)icon.innerHTML=categoryGlyph(value);
   if(value==='Distraction'&&!$('caDistractionCategory')&&message)message.textContent+=' Reopen activity details to classify the distraction.';
   if(value!=='Distraction')$('caDistractionCategory')?.closest('details')?.setAttribute('hidden','');
   const history=$('caHistory');if(history)delete history.dataset.caSignature;renderHistory();renderReview();
  }
  return;
 }
 const historyTags=event.target.closest('button[data-ca-history-tags-save]');
 if(historyTags){
  const input=$('caHistoryTags'),message=$('caHistoryTagsMessage');
  if(!input||historyTags.disabled)return;
  const detail={id:historyTags.dataset.caHistoryTagsSave,fields:{historyTagsV1:input.value},expected:historyTags.dataset.caTagsRevision};
  window.dispatchEvent(new CustomEvent('lifeos-v252-save-review',{detail}));
  if(message){message.textContent=detail.result?.message||'Tags could not be saved.';message.classList.toggle('ca-history-category-error',!detail.result?.ok)}
  if(detail.result?.ok){
   const matches=(window.lifeosReadOnlyWorkspace?.()?.sessions||[]).filter(item=>item&&String(item.id)===String(detail.id)),saved=matches.length===1?matches[0]:null;
   if(saved){
    const revision=JSON.stringify(saved);historyTags.dataset.caTagsRevision=revision;dialog._caRecordRevision=revision;
    const categorySave=dialogBody.querySelector('[data-ca-history-category-save]');if(categorySave)categorySave.dataset.caCategoryRevision=revision;
    const tags=historyTagValues(saved);if(tags){input.value=tags.join(', ');input.dataset.caSavedTags=input.value}
   }
   historyTags.disabled=true;const history=$('caHistory');if(history)delete history.dataset.caSignature;renderHistory();renderReview();
  }else if(window.lifeosTrackingCheckpointUnverified||window.lifeosRecoveryBlocked){
   input.disabled=true;historyTags.disabled=true;if(message)message.textContent='The save could not be verified. Preserve your recovery backup before trying again.';
  }
  return;
 }
 const todayNav=event.target.closest('[data-ca-today-nav]');
 if(todayNav){const view=todayNav.dataset.caTodayNav;requestTodayTransition(()=>{closeDialog();document.querySelector('#lifeosNavigation [data-view="'+view+'"]')?.click()});return}
 const confirmPlan=event.target.closest('[data-ca-today-plan-confirm]');
 if(confirmPlan){
  if(confirmPlan.disabled)return;
  const id=confirmPlan.dataset.caTodayPlanConfirm,expected=confirmPlan.dataset.caPlanRevision,at=Number(confirmPlan.dataset.caPlanAt),checked=confirmPlan.dataset.caPlanConfirm==='true',version=dialogVersion,message=$('caTodayPlanMessage');
  if(typeof window.lifeosTodayConfirmCommitment!=='function'){if(message)message.textContent='Commitment confirmation is unavailable. No records changed.';return}
  confirmPlan.disabled=true;if(message)message.textContent='Confirmation opened. No records have changed.';
  try{
   const result=await window.lifeosTodayConfirmCommitment(id,expected,checked,()=>version===dialogVersion&&!dialog.hidden&&confirmPlan.isConnected);
   if(version!==dialogVersion||dialog.hidden||!confirmPlan.isConnected)return;
   if(result?.ok){window.lifeosTrackOpenTodayItem('plan',id,at);const status=$('caTodayPlanMessage');if(status)status.textContent=result.message;return}
   if(message)message.textContent=result?.message||'Confirmation could not be saved. No records changed.';
   if(result?.uncertain&&!$('caPlanRecoveryExport')){
    const recovery=document.createElement('button');recovery.type='button';recovery.id='caPlanRecoveryExport';recovery.className='ca-sheet-secondary';recovery.textContent='Export recovery bundle';
    recovery.addEventListener('click',async()=>{recovery.disabled=true;try{if(message)message.textContent=typeof window.lifeosRequestRecoveryExport==='function'?await window.lifeosRequestRecoveryExport():'Recovery export is unavailable here. Keep the existing app data and use Settings recovery tools.'}catch(_){if(message)message.textContent='Recovery export could not be confirmed. Keep the existing app data.'}finally{if(recovery.isConnected)recovery.disabled=false}});
    confirmPlan.before(recovery);recovery.focus({preventScroll:true});return;
   }
   if(!result?.uncertain&&!result?.stale){confirmPlan.disabled=false;confirmPlan.focus({preventScroll:true})}
  }catch(_){if(message?.isConnected)message.textContent='Confirmation could not be verified. Review the plan and recovery status.'}
  return;
 }
 const routineShow=event.target.closest('[data-ca-routine-show]');
 const routineBackup=event.target.closest('[data-ca-routine-backup]');
 if(routineBackup){const status=$('caRoutineIdentityStatus');routineBackup.disabled=true;if(status)status.textContent='Requesting recovery export. Verify that the file is saved.';try{const message=typeof window.lifeosRequestRecoveryExport==='function'?await window.lifeosRequestRecoveryExport():'Recovery export is unavailable here. Keep the existing app data and use Settings recovery tools.';if(status?.isConnected)status.textContent=message}catch(_){if(status?.isConnected)status.textContent='Recovery export could not be confirmed. Keep the existing app data.'}finally{if(routineBackup.isConnected)routineBackup.disabled=false}return}
 const routineRepair=event.target.closest('[data-ca-routine-repair]');
 if(routineRepair){
  if(routineRepair.disabled)return;const id=routineRepair.dataset.caRoutineRepair,expected=$('caRoutinePreferences')?.dataset.caRoutineSnapshot;
  const repair=async()=>{
   const status=$('caRoutineIdentityStatus');if(typeof window.lifeosReviewDuplicateRoutineIds!=='function'){if(status)status.textContent='Routine identity review is unavailable. No records were changed.';return}
   const version=dialogVersion,isCurrent=()=>version===dialogVersion&&!dialog.hidden&&dialog.dataset.caContext==='details'&&document.body.dataset.lifeosView==='dashboard'&&$('caRoutinePreferences')?.dataset.caRoutineSnapshot===expected;
   routineRepair.disabled=true;let result;try{result=await window.lifeosReviewDuplicateRoutineIds(id,expected,isCurrent)}catch(_){result={ok:false,uncertain:true,message:'The change could not be verified. Preserve a recovery backup before trying again.'}}
   if(!$('caRoutineForm')||dialog.hidden)return;
   if(result?.cancelled){if(routineRepair.isConnected){routineRepair.disabled=false;routineRepair.focus({preventScroll:true})}return}
   if(status)status.textContent=result?.message||'Routine identity review is unavailable. No records were changed.';
   if(result?.uncertain){disableTodayRoutineActions();if(status)status.focus({preventScroll:true});return}
   renderTodayRoutinePreferences();renderTodayRoutineSuggestions();if(status){status.focus({preventScroll:true});status.scrollIntoView({block:'nearest',behavior:'instant'})}
  };
  const hadDraft=todayDraftDirty();requestTodayTransition(()=>{if(hadDraft)resetTodayRoutineEditor();void repair()});return;
 }
 if(routineShow){routineShowAll=!routineShowAll;renderTodayRoutinePreferences();dialogBody.querySelector('[data-ca-routine-show]')?.focus({preventScroll:true});return}
 const routineCancel=event.target.closest('[data-ca-routine-cancel]');
 if(routineCancel){requestTodayTransition(()=>{resetTodayRoutineEditor();$('caRoutineStatus').textContent='Edit cancelled. No preference was changed.'});return}
 const routineEdit=event.target.closest('[data-ca-routine-edit]');
 if(routineEdit){
  if(routineEdit.disabled)return;const id=routineEdit.dataset.caRoutineEdit,expected=routineEdit.dataset.caRoutineRevision;
  requestTodayTransition(()=>beginTodayRoutineEdit(id,expected));return;
 }
 const routineRemove=event.target.closest('[data-ca-routine-remove]');
 if(routineRemove){
  if(routineRemove.disabled)return;const id=routineRemove.dataset.caRoutineRemove,expected=routineRemove.dataset.caRoutineRevision;
  const remove=async()=>{
   if(typeof window.lifeosRemoveIdealRoutinePreference!=='function'){$('caRoutineStatus').textContent='Routine removal is unavailable. No records were changed.';return}
   routineRemove.disabled=true;let result;try{result=await window.lifeosRemoveIdealRoutinePreference(id,expected)}catch(_){result={ok:false,uncertain:true,message:'The removal could not be verified. Preserve a recovery backup before trying again.'}}
   if(!$('caRoutineForm')||dialog.hidden)return;
   $('caRoutineStatus').textContent=result?.message||'Routine removal is unavailable. No records were changed.';
   if(result?.uncertain){disableTodayRoutineActions();return}
   if(result?.ok){if(routineEditing?.id===id)resetTodayRoutineEditor();renderTodayRoutinePreferences();renderTodayRoutineSuggestions()}
   else{renderTodayRoutinePreferences();const next=[...dialogBody.querySelectorAll('[data-ca-routine-remove]')].find(button=>button.dataset.caRoutineRemove===id);if(next&&!next.disabled)next.focus({preventScroll:true})}
  };
  if(routineEditing?.id===id)requestTodayTransition(()=>{void remove()});else void remove();return;
 }
 const routineTools=event.target.closest('[data-ca-routine-tools]');
 if(routineTools){if(typeof window.lifeosTodayOpenRoutineTools!=='function'){if($('caRoutineStatus'))$('caRoutineStatus').textContent='Planning tools are unavailable. Your entry has not changed.';return}requestTodayTransition(()=>{closeDialog();window.lifeosTodayOpenRoutineTools()});return}
 const todayMove=event.target.closest('[data-ca-today-move]');
 if(todayMove){const id=todayMove.dataset.caTodayMove,revision=todayMove.dataset.caMoveRevision;requestTodayTransition(()=>openTodayMove(id,revision));return}
 const saveMove=event.target.closest('[data-ca-move-save]');
 if(saveMove){
  if(saveMove.disabled||!selectedMove)return;const choice=moveStart(),end=choice+selectedMove.duration,status=$('caMovePreview'),version=dialogVersion,draft=moveDraft(),moving=selectedMove;let evidence;
  try{if(!Number.isSafeInteger(choice)||!Number.isSafeInteger(end)||choice===moving.start||choice<946684800000||end>Date.now())throw Error('Choose a different valid past time.');evidence=moveEvidence(choice,end)}catch(error){if(status)status.textContent=String(error?.message||error);return}
  if(typeof window.lifeosConfirmTodayMove!=='function'){if(status)status.textContent='Move confirmation is unavailable. No changes were made.';return}
  const from=moveDateTime(moving.start)+' – '+moveDateTime(moving.end),to=moveDateTime(choice)+' – '+moveDateTime(end),overlap=evidence.overlaps.length?'Known overlaps: '+evidence.overlaps.map(x=>x.name+' ('+exactDuration(x.ms)+')').join(', ')+'.':'No overlapping recorded activities were found.';
  saveMove.disabled=true;let preventRetry=false;
  try{
   const approved=await window.lifeosConfirmTodayMove(moving.name,from,to,overlap);
   if(version!==dialogVersion||dialog.hidden||selectedMove!==moving)return;
   if(!approved){if(status)status.textContent='Cancelled. No activity was changed.';return}
   if(draft!==moveDraft()||moveStart()!==choice)throw Error('The selected time changed. Review it again before moving.');
   const fresh=moveEvidence(choice,end);if(fresh.signature!==evidence.signature)throw Error('Overlapping activities changed. Review the new details before moving.');
   const detail={id:moving.id,expected:moving.expected,fields:{},correction:{startAt:choice,endAt:end,reason:'User confirmed move from Today'}};window.dispatchEvent(new CustomEvent('lifeos-v252-save-review',{detail}));
   if(!detail.result?.ok){const current=window.lifeosReadOnlyWorkspace?.().sessions?.find(x=>String(x.id)===moving.id);if(JSON.stringify(current)!==moving.expected){preventRetry=true;if(status)status.textContent='The result could not be verified. Open Track History and preserve your backup before trying again.';return}throw Error(detail.result?.message||'The activity could not be saved. No changes were made.')}
   openDialog('Activity moved','The corrected time was saved.','<p class="ca-editor-footnote">'+htmlEscape(moving.name)+' · '+htmlEscape(to)+' · '+htmlEscape(exactDuration(moving.duration))+'</p><button type="button" class="ca-sheet-primary" data-ca-today-record="'+htmlEscape(moving.id)+'" data-ca-today-status="finished" data-ca-today-day="'+htmlEscape(localKey(new Date(choice)))+'">Open in History</button><button type="button" class="ca-sheet-secondary" data-ca-close>Close</button>');dialog.dataset.caContext='details';syncTodayModalNavigation();
  }catch(error){if(status?.isConnected)status.textContent=String(error?.message||error)}
  finally{if(saveMove.isConnected){const next=moveStart(),nextEnd=next+moving.duration;saveMove.disabled=preventRetry||!Number.isSafeInteger(next)||!Number.isSafeInteger(nextEnd)||next===moving.start||next<946684800000||nextEnd>Date.now();if(!saveMove.disabled)saveMove.focus({preventScroll:true})}}
  return;
 }
 const todayEdit=event.target.closest('[data-ca-today-edit],[data-ca-today-edit-footer]');
 if(todayEdit){
  const id=todayEdit.dataset.caTodayEdit||todayEdit.dataset.caTodayEditFooter;
  requestTodayTransition(()=>{closeDialog();document.querySelector('#lifeosNavigation [data-view="tracking"]')?.click();chooseTab('history');renderHistory();
   const opened=withFullHistorySource(()=>originalHistory(id,'edit'));
   if(opened){const originalModal=$('editModal');if(originalModal)originalModal.hidden=true;sheet('editRecord',id)}
   else openDialog('Edit unavailable','No saved records were changed.','<p class="ca-editor-footnote">This activity could not be opened for editing. Review it in Track History.</p><button type="button" class="ca-sheet-secondary" data-ca-close>Close</button>');
  });return;
 }
 const todayRecord=event.target.closest('[data-ca-today-record]');
 if(todayRecord){
  const id=todayRecord.dataset.caTodayRecord,status=todayRecord.dataset.caTodayStatus,dayKey=todayRecord.dataset.caTodayDay;
  requestTodayTransition(()=>{closeDialog();document.querySelector('#lifeosNavigation [data-view="tracking"]')?.click();
   if(status==='finished'){chooseTab('history');renderHistory();withFullHistorySource(()=>sheet('record',id,dayKey))}
   else{chooseTab('live');sheet('activity',id)}});
  return;
 }
 const gapMode=event.target.closest('[data-ca-gap-mode]');
 if(gapMode){const mode=gapMode.dataset.caGapMode;if(mode==='track')requestTodayTransition(()=>{closeDialog();document.querySelector('#lifeosNavigation [data-view="tracking"]')?.click();chooseTab('live');sheet('start')});else if(['manual','plan'].includes(mode))selectGapMode(mode);return}
 const gapPlan=event.target.closest('[data-ca-gap-plan]');
 if(gapPlan){
  const message=$('caGapPlanMessage'),records=gapPlanRecords();if(!records){if(message)message.textContent='Plans are unavailable. Your entry has not changed.';return}
  const matches=records.filter(plan=>plan?.id!=null&&String(plan.id)===gapPlan.dataset.caGapPlan),plan=matches[0];
  if(matches.length!==1||JSON.stringify(plan)!==gapPlan.dataset.caGapPlanRevision||!window.lifeosTodayAPlusGapValid?.(selectedGap,selectedGap.a,selectedGap.b)){if(message)message.textContent='This commitment or interval changed. Return to Manual log and review it again.';return}
  const name=$('caPastName');if(!name||name.value.trim()){if(message)message.textContent='The activity name already has a draft. Return to Manual log and clear it before using a plan.';return}
  name.value=String(plan.name).trim();name.dispatchEvent(new Event('input',{bubbles:true}));selectGapMode('manual');name.focus({preventScroll:true});name.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});return;
 }
 const gapButton=event.target.closest('[data-ca-gap]');
 if(gapButton){const [a,b]=gapButton.dataset.caGap.split(':').map(Number);if(!window.lifeosTrackOpenGap({a,b}))dialogBody.insertAdjacentHTML('beforeend','<p class="ca-inline-error">This interval changed. Select a remaining gap again.</p>');return}
 const close=event.target.closest('[data-ca-close]');if(close){closeTodaySheetSafely();return}
 const sheetBack=event.target.closest('[data-ca-sheet]');
 if(sheetBack){sheet(sheetBack.dataset.caSheet,sheetBack.dataset.caId,sheetBack.dataset.caDayKey);return}
 if(event.target.closest('[data-ca-distraction-history]')){
  state.historyPeriod=state.reviewPeriod;state.historyPage=0;state.historyAnchor=localKey(new Date());state.historyMonth=localMonthKey(new Date());state.historyCategory='Distraction';state.historyActivity='';state.historyTag='';state.historyOrder='newest';state.query='';closeDialog();chooseTab('history');return;
 }
 const quick=event.target.closest('[data-ca-quick]');
 if(quick){const original=dialog._choices?.[Number(quick.dataset.caQuick)],status=$('caQuickStartStatus');if(original){delete original.dataset.lifeosStartResult;original.click();if(original.dataset.lifeosStartResult==='saved'){closeDialog();setTimeout(refresh,100)}else{if(status)status.textContent=trackStartFailure();if(window.lifeosTrackingCheckpointUnverified||window.lifeosRecoveryBlocked)dialogBody.querySelectorAll('[data-ca-quick]').forEach(button=>{button.disabled=true})}}else if(status)status.textContent='Starting this activity is unavailable.';return}
 if(event.target.closest('[data-ca-custom-start]')){
  const text=$('caCustomName')?.value.trim(),status=$('caStartStatus');
  if(!text){if(status)status.textContent='Enter an activity name.';return}
  const input=$('customName'),button=$('startCustom');
  if(input&&button){delete button.dataset.lifeosStartResult;input.value=text;input.dispatchEvent(new Event('input',{bubbles:true}));button.click();if(button.dataset.lifeosStartResult==='saved'){closeDialog();setTimeout(refresh,100)}else{if(status)status.textContent=trackStartFailure();if(window.lifeosTrackingCheckpointUnverified||window.lifeosRecoveryBlocked)event.target.closest('[data-ca-custom-start]').disabled=true}}else if(status)status.textContent='Starting this activity is unavailable.';
  return;
 }
 if(event.target.closest('[data-ca-recover-open]')){
  const id=dialog.dataset.caActivityId,expected=dialog._caActivityRevision;
  if(!openTimerRecovery(id,expected)){const status=$('caActivityChangedStatus');if(status)status.textContent='Recovery is unavailable. No activity changed.'}return;
 }
 if(event.target.closest('[data-ca-recovery-review]')){reviewTimerRecovery();return}
 if(event.target.closest('[data-ca-recovery-confirm]')){confirmTimerRecovery();return}
 if(event.target.closest('[data-ca-recovery-cancel]')){const recovery=dialog._caRecovery,origin=previousFocus;if(recovery&&!recovery.done&&activeSessions().some(row=>String(row.id)===recovery.id)){sheet('activity',recovery.id);previousFocus=origin}else closeDialog();return}
 const act=event.target.closest('[data-ca-act]');
 if(act){
  if(act.dataset.caAct==='switch'){
   const id=act.dataset.caId,expected=dialog._caActivityRevision;
   const current=()=>{try{const rows=(window.lifeosReadOnlyWorkspace?.()?.sessions||[]).filter(s=>s&&String(s.id)===String(id));return rows.length===1?JSON.stringify(rows[0]):null}catch(_){return null}};
   const showError=message=>{let status=dialogBody.querySelector('#caSwitchStatus');if(!status){status=e('p','ca-inline-error');status.id='caSwitchStatus';status.setAttribute('role','alert');dialogBody.append(status)}status.textContent=message};
   if(!expected||current()!==expected||window.lifeosActivityIdentityIssue?.(id)){showError('This activity changed or needs review. Reopen it before switching.');return}
   if(!originalAction(id,'switch')){showError('Switching is unavailable. No activity changed.');return}
   const form=$('lifeosInlineSwitch'),input=form?.querySelector('input'),submit=form?.querySelector('button[type="submit"]'),cancel=form?.querySelector('button[type="button"]'),save=form?.onsubmit;
   if(!form||!input||!submit||!cancel||typeof save!=='function'){form?.remove();showError('Switching is unavailable. No activity changed.');return}
   form.style.cssText='';form.className='ca-switch-form';input.removeAttribute('style');input.className='ca-input';input.id='caSwitchName';
   submit.className='ca-sheet-primary';submit.id='caSwitchSubmit';cancel.className='ca-sheet-secondary';cancel.dataset.caSwitchCancel='';
   const description=e('p','ca-switch-explanation');description.textContent='Finishes “'+String(JSON.parse(expected).name||'this activity')+'” and starts the named activity. Other timers continue unchanged.';
   const label=e('label','ca-form-label');label.htmlFor=input.id;label.textContent='Activity to switch to';
   const status=e('p','ca-inline-error');status.id='caSwitchStatus';status.setAttribute('role','alert');status.setAttribute('aria-live','polite');
   form.prepend(description,label);form.insertBefore(status,submit);
   form.onsubmit=function(evt){
    if(current()!==expected||window.lifeosActivityIdentityIssue?.(id)){evt.preventDefault();status.textContent='This activity changed. Reopen it before switching.';return}
    try{save.call(form,evt)}catch(_){evt.preventDefault();status.textContent='Switch was not confirmed. Keep your existing records and review recovery.';return}
    if(!form.isConnected){closeDialog();setTimeout(refresh,100)}
    else{status.textContent=($('lifeosTimerActionFeedback')?.textContent||'Switch was not saved. Existing activities were retained.').replace(/^[✓⚠]\s*/,'');if(window.lifeosTrackingCheckpointUnverified||window.lifeosRecoveryBlocked)submit.disabled=true}
   };
   cancel.onclick=()=>{const origin=previousFocus;if(activeSessions().some(row=>String(row.id)===String(id))){sheet('activity',id);previousFocus=origin}else closeDialog()};
   dialogVersion++;dialog.dataset.caContext='track-switch';$('caDialogTitle').textContent='Switch activity';$('caDialogSubtitle').textContent='Choose the next activity.';dialogBody.replaceChildren(form);input.focus();return;
  }
  if(act.dataset.caAct==='finish'){
   const result=finishActivity(act.dataset.caId);
   if(!result.ok){act.textContent='Save needs review';const status=$('caActivityChangedStatus');if(status)status.textContent=trackTimerFailure();if(window.lifeosTrackingCheckpointUnverified||window.lifeosRecoveryBlocked)act.disabled=true;return}
   if(result.pending){
    act.textContent='Confirm finish';
    let note=dialogBody.querySelector('.ca-finish-confirmation');if(!note){note=e('p','ca-editor-footnote ca-finish-confirmation');note.setAttribute('role','status');act.before(note)}
    note.textContent='Tap Confirm finish within 15 seconds to save this activity.';
    setTimeout(()=>{if(act.isConnected&&!pendingFinish(act.dataset.caId)){act.textContent='Finish activity';note.textContent='Confirmation expired; tap Finish activity again.'}},15100);
   }else{closeDialog();setTimeout(refresh,100)}
   return;
  }
  const ok=originalAction(act.dataset.caId,act.dataset.caAct);if(ok){closeDialog();setTimeout(refresh,100)}else{const status=$('caActivityChangedStatus');if(status)status.textContent=trackTimerFailure()}return;
 }
 const edit=event.target.closest('[data-ca-history-act]');
 if(edit){const ok=originalHistory(edit.dataset.caId,edit.dataset.caHistoryAct);if(ok)closeDialog();return}
 const manualPrecision=event.target.closest('[data-ca-manual-precision]');
 if(manualPrecision){
  const inputs=[$('caPastStart'),$('caPastEnd')],precise=manualPrecision.getAttribute('aria-pressed')==='true',status=$('caPastPrecisionStatus');
  if(precise&&inputs.some(input=>input?.value&&!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::00(?:\.000)?)?$/.test(input.value))){if(status)status.textContent='Change both times to whole minutes before switching.';return}
  inputs.forEach(input=>{if(input)input.step=precise?'60':'0.001'});manualPrecision.setAttribute('aria-pressed',String(!precise));manualPrecision.textContent=precise?'Use precise times':'Use minute times';if(status)status.textContent='';updateManualPastDuration();return;
 }
 const logAgain=event.target.closest('[data-ca-log-again]');
 if(logAgain){
  const status=$('caLogAgainStatus'),id=logAgain.dataset.caLogAgain;let matches=[];
  try{const rows=window.lifeosReadOnlyWorkspace?.()?.sessions;if(Array.isArray(rows))matches=rows.filter(row=>row&&sameTodayId(row.id,id))}catch(_){}
  if(window.lifeosRecoveryBlocked||window.lifeosTrackingCheckpointUnverified){if(status)status.textContent='Saving needs recovery review. No activity was added.';return}
  if(matches.length!==1||!dialog._caRecordRevision||JSON.stringify(matches[0])!==dialog._caRecordRevision||window.lifeosActivityIdentityIssue?.(id)){
   if(status)status.textContent='This activity changed or needs review. Reopen it before logging again.';return;
  }
  const source=matches[0];let category='';try{const fact=window.lifeosActivityClassification?.(source);if(fact?.reason==='explicit'&&activityCategories().includes(fact.group))category=fact.group}catch(_){}
  const returnFocus=previousFocus;sheet('past');previousFocus=returnFocus;
  $('caPastName').value=String(source.name||'');$('caPastCategory').value=category;
  $('caDialogSubtitle').textContent='Choose new past times. The original activity stays unchanged.';return;
 }
 const deleteRecord=event.target.closest('[data-ca-delete-record]');
 if(deleteRecord){
  const rec=readHistory().find(x=>x.id===deleteRecord.dataset.caDeleteRecord);
  if(!rec)return;
  const prompt='<div class="ca-record-hero"><div class="ca-record-icon">!</div><div><h3>Delete this activity?</h3><p>'+htmlEscape(rec.name)+' · '+htmlEscape(rec.day)+'</p></div></div>'
   +'<div class="ca-editor-footnote">Deleting this saved record affects its history and analytics. You will be asked to confirm before any deletion.</div>'
   +'<p id="caDeleteError" class="ca-inline-error" role="status"></p>'
   +'<button class="ca-sheet-secondary ca-record-delete" data-ca-confirm-delete="'+htmlEscape(rec.id)+'">Continue to deletion confirmation</button>'
   +'<button class="ca-sheet-primary" data-ca-sheet="record" data-ca-id="'+htmlEscape(rec.id)+'" data-ca-day-key="'+htmlEscape(rec.dateKey||'')+'">Keep activity</button>';
  openDialog('Delete Activity','Review before making permanent changes',prompt);return;
 }
 const confirmedDelete=event.target.closest('[data-ca-confirm-delete]');
 if(confirmedDelete){
  if(confirmedDelete.disabled)return;
  const detail={id:confirmedDelete.dataset.caConfirmDelete,options:{zIndex:2147483004},promise:null},message=$('caDeleteError');
  confirmedDelete.disabled=true;
  try{
   window.dispatchEvent(new CustomEvent('lifeos-v270-delete-reviewed-activity',{detail}));
   if(!detail.promise){if(message)message.textContent='Delete confirmation is unavailable. No record changed.';return}
   const result=await detail.promise;
   if(result?.ok){closeDialog();setTimeout(()=>{state.lastHistory=0;state.lastReview=0;refresh()},100)}
   else if(message?.isConnected)message.textContent=result?.message||'Deletion was not completed. The activity was preserved.';
  }catch(error){if(message?.isConnected)message.textContent='Deletion could not be confirmed: '+String(error?.message||error)}
  finally{if(confirmedDelete.isConnected){confirmedDelete.disabled=false;confirmedDelete.focus()}}
  return;
 }
 const editRecord=event.target.closest('button[data-ca-edit-record]');
 if(editRecord){
  const id=editRecord.dataset.caEditRecord;
  if(withFullHistorySource(()=>originalHistory(id,'edit'))){
   const originalModal=$('editModal');
   if(originalModal)originalModal.hidden=true;
   sheet('editRecord',id);
  }
  return;
 }
 if(event.target.closest('[data-ca-save-edit]')){
  const name=$('caEditName')?.value.trim()||'';
  const start=$('caEditStart')?.value||'';
  const end=$('caEditEnd')?.value||'';
  const endLocked=$('caEditEnd')?.disabled;
  const alert=$('caEditError');
  if(!name||name.length>80||!start||(!endLocked&&!end)){
   if(alert)alert.textContent='Enter a name and valid start/end times.';return;
  }
  for(const [source,target] of [['caEditName','editName'],['caEditStart','editStart'],['caEditNote','editNote'],['caEditEnd','editEnd']]){
   if($(source)&&$(target))$(target).value=$(source).value;
  }
  if(typeof window.lifeosSaveEditedActivity!=='function'){if(alert)alert.textContent='The activity editor is unavailable. No changes were saved.';return}
  const button=event.target.closest('[data-ca-save-edit]');if(button.disabled)return;button.disabled=true;
  try{
   const result=await window.lifeosSaveEditedActivity({startOccurrence:editOccurrenceChoice('caEditStart'),endOccurrence:editOccurrenceChoice('caEditEnd')});
   if(result?.ok){if(button.isConnected)closeDialog();setTimeout(()=>{state.lastHistory=0;renderHistory();renderReview()},120)}
   else if(alert?.isConnected)alert.textContent=result?.message||'Changes were not saved. Your original activity is preserved.';
  }catch(error){if(alert?.isConnected)alert.textContent='Unable to confirm the edit: '+String(error?.message||error)}
  finally{if(button.isConnected)button.disabled=false}
  return;
 }
 const saveDistraction=event.target.closest('button[data-ca-save-distraction]');
 if(saveDistraction){
  if(saveDistraction.disabled)return;
  const id=saveDistraction.dataset.caSaveDistraction,category=$('caDistractionCategory')?.value||'',trigger=$('caDistractionTrigger')?.value.trim()||'',message=$('caDistractionMessage'),source=timerSession(id);
  const categoryForm=dialogBody.querySelector('[data-ca-history-category-save]'),categoryFormCurrent=!!source&&categoryForm?.dataset.caCategoryRevision===JSON.stringify(source);
  const show=(text,error)=>{if(message){message.textContent=text;message.classList.toggle('ca-history-category-error',error)}};
  if(distractionFingerprint(source)!==saveDistraction.dataset.caFingerprint){saveDistraction.dataset.caConflict='true';updateDistractionSave();show('This activity changed. Reopen it before saving.',true);return}
  const detail={id,category,trigger,result:{ok:false,message:'Distraction details were not saved.'}};
  try{
   saveDistraction.disabled=true;window.dispatchEvent(new CustomEvent('lifeos-v74-classify-distraction',{detail}));
   show(detail.result?.message||'Distraction details were not saved.',!detail.result?.ok);
   if(detail.result?.ok){const updated=timerSession(id);saveDistraction.dataset.caSavedCategory=category;saveDistraction.dataset.caSavedTrigger=trigger;saveDistraction.dataset.caFingerprint=distractionFingerprint(updated);if(categoryFormCurrent&&updated)categoryForm.dataset.caCategoryRevision=JSON.stringify(updated);state.lastHistory=0;state.lastReview=0}
  }catch(error){show('Could not save distraction details: '+String(error?.message||error),true)}
  finally{if(saveDistraction.isConnected)updateDistractionSave()}
  return;
 }
 if(event.target.closest('[data-ca-distraction-start]')){
  const message=$('caDistractionStartStatus'),quick=[...document.querySelectorAll('#quick button[data-name]')].find(button=>button.dataset.name==='Distraction');
  if(!quick){if(message)message.textContent='Starting a distraction is unavailable.';return}
  const before=new Set((window.lifeosReadOnlyWorkspace?.()?.sessions||[]).map(s=>String(s.id)));quick.click();
  const created=(window.lifeosReadOnlyWorkspace?.()?.sessions||[]).some(s=>!before.has(String(s.id))&&s.name==='Distraction'&&s.status==='running');
  if(window.lifeosTrackingCheckpointUnverified){if(message)message.textContent='The save could not be verified. Export a recovery bundle before trying again.';return}
  if(!created){if(message)message.textContent='The distraction was not saved. Existing timers were retained.';return}
  closeDialog();setTimeout(refresh,100);return;
 }
 const viewPast=event.target.closest('[data-ca-view-past]');
 if(viewPast){
  const dayKey=viewPast.dataset.caViewPast;
  const date=new Date(dayKey+'T12:00:00');
  state.historyPeriod='month';state.historyPage=0;state.historyMonth=localMonthKey(date);
  closeDialog();
  if(document.body.dataset.lifeosView!=='tracking')document.querySelector('#lifeosNavigation [data-view="tracking"]')?.click();
  const history=$('caHistory');if(history)delete history.dataset.caSignature;
  chooseTab('history');
  const day=Array.from($('caHistory')?.querySelectorAll('details.ca-day')||[]).find(x=>x.dataset.caDay===dayKey);
  if(day){for(let p=day;p;p=p.parentElement?.closest('details'))p.open=true;day.scrollIntoView({block:'center',behavior:'smooth'})}
  return;
 }
 if(event.target.closest('[data-ca-past-again]')){sheet('past');return}
 const manualModeButton=event.target.closest('[data-ca-manual-mode]');
 if(manualModeButton&&dialog.dataset.caContext==='track-past'){
  const next=manualModeButton.dataset.caManualMode;if(!['single','multiple'].includes(next)||next===manualMode||manualBatchPending)return;
  const change=()=>{if(next==='single'&&manualBatch.length){manualBatch=[];clearManualBatchFields()}manualMode=next;if($('caPastError'))$('caPastError').textContent='';renderManualBatch()};
  if(next==='single'&&manualBatch.length)requestTodayTransition(change);else change();return;
 }
 const manualRemove=event.target.closest('[data-ca-manual-remove]');
 if(manualRemove&&manualMode==='multiple'&&!manualBatchPending){const index=Number(manualRemove.dataset.caManualRemove);if(Number.isInteger(index)&&index>=0&&index<manualBatch.length)manualBatch.splice(index,1);if($('caPastError'))$('caPastError').textContent='';renderManualBatch();return}
 if(event.target.closest('[data-ca-manual-add]')&&dialog.dataset.caContext==='track-past'&&manualMode==='multiple'){
  if(manualBatchPending)return;const error=$('caPastError'),name=$('caPastName')?.value.trim()||'',notes=$('caPastNotes')?.value||'',category=$('caPastCategory')?.value||'';
  refreshGapOccurrence($('caPastStart'));refreshGapOccurrence($('caPastEnd'));
  const startAt=gapInputTime('caPastStart'),endAt=gapInputTime('caPastEnd');
  if(missingGapOccurrence()){error.textContent='This local time occurs twice. Choose its first or second occurrence.';return}
  if(($('caPastStart')?.value&&$('caPastEnd')?.value)&&(!Number.isFinite(startAt)||!Number.isFinite(endAt))){error.textContent='Choose valid local times; some times do not exist when clocks change.';return}
  if(!name||name.length>80||!Number.isSafeInteger(startAt)||!Number.isSafeInteger(endAt)||startAt>=endAt||endAt>Date.now()){error.textContent='Enter an activity name and valid past start/end times. The end must not be in the future.';return}
  if(notes.length>10000){error.textContent='Notes must be 10,000 characters or fewer.';return}
  if(category&&!activityCategories().includes(category)){error.textContent='Choose a valid activity category.';return}
  if(manualBatch.length>=20){error.textContent='Review and save up to 20 activities at a time.';return}
  let existing;try{existing=window.lifeosReadOnlyWorkspace?.()?.sessions}catch(_){}
  if(!Array.isArray(existing)){error.textContent='Activity history is unavailable. No activity was added.';return}
  if([...manualBatch,...existing].some(item=>item&&item.name===name&&item.startAt===startAt&&item.endAt===endAt)){error.textContent='An activity with the same name and times is already saved or in this list. Review History first.';return}
  manualBatch.push({name,startAt,endAt,category,notes});clearManualBatchFields();renderManualBatch();return;
 }
 const manualReview=event.target.closest('[data-ca-manual-review]');
 if(manualReview&&dialog.dataset.caContext==='track-past'&&manualMode==='multiple'){
  if(manualReview.disabled||manualBatchPending)return;const error=$('caPastError');
  if(gapDraft()!==manualBatchBaseline){error.textContent='Add the current activity to the list or clear its fields before review.';return}
  if(typeof window.lifeosSaveManualBatch!=='function'){error.textContent='The LifeOS save system is unavailable. Drafts remain here.';return}
  const version=dialogVersion,signature=JSON.stringify(manualBatch),draft=gapDraft(),items=JSON.parse(signature);
  manualBatchPending=true;error.textContent='';renderManualBatch();
  let result;try{result=await window.lifeosSaveManualBatch(items,()=>!dialog.hidden&&dialog.dataset.caContext==='track-past'&&manualMode==='multiple'&&dialogVersion===version&&JSON.stringify(manualBatch)===signature&&gapDraft()===draft)}catch(_){try{if(typeof window.lifeosManualBatchNeedsReview==='function')window.lifeosManualBatchNeedsReview();else window.lifeosTrackingCheckpointUnverified=true}catch(_){window.lifeosTrackingCheckpointUnverified=true}result={ok:false,uncertain:true,message:'The save could not be verified. Saving and sync are paused. Export a recovery bundle and review the records before retrying.'}}
  if(dialogVersion!==version||dialog.hidden)return;
  manualBatchPending=false;
  if(!result?.ok){error.textContent=result?.message||'The save could not be confirmed. Review your records before trying again.';renderManualBatch();if(result?.uncertain||window.lifeosTrackingCheckpointUnverified){manualReview.disabled=true;manualBatchRecovery(manualReview)}return}
  manualBatch=[];manualBatchBaseline=null;try{invalidateHistoryReview()}catch(ex){console.warn('Activities saved; optional History refresh failed',ex)}
  dialogBody.innerHTML='<div class="ca-past-success"><span aria-hidden="true">✓</span><strong>'+result.count+' activities saved</strong><p>Your reviewed activities were saved together.</p></div>'
   +'<button type="button" class="ca-sheet-primary" data-ca-view-past="'+htmlEscape(localKey(new Date(result.firstStart)))+'">View in History</button>'
   +'<button type="button" class="ca-sheet-secondary" data-ca-past-again>Log another activity</button><button type="button" class="ca-sheet-secondary" data-ca-close>Close</button>';
  return;
 }
 const savePastButton=event.target.closest('[data-ca-save-past]');
 if(savePastButton){
  if(savePastButton.disabled)return;
  const error=$('caPastError');
  const original=$('pastForm'),name=$('caPastName')?.value.trim()||'';
  const startString=$('caPastStart')?.value||'',endString=$('caPastEnd')?.value||'';
  if(!selectedGap){refreshGapOccurrence($('caPastStart'));refreshGapOccurrence($('caPastEnd'))}
  const start=gapInputTime('caPastStart'),end=gapInputTime('caPastEnd');
  if(missingGapOccurrence()){
   if(error)error.textContent='This local time occurs twice. Choose its first or second occurrence.';return;
  }
  if(startString&&endString&&(!Number.isFinite(start)||!Number.isFinite(end))){
   if(error)error.textContent='Choose valid local times; some times do not exist when clocks change.';return;
  }
  if(!name||name.length>80||!Number.isFinite(start)||!Number.isFinite(end)||start>=end||end>Date.now()){
   if(error)error.textContent='Enter an activity name and valid past start/end times. The end must not be in the future.';
   return;
  }
  if(selectedGap&&!window.lifeosTodayAPlusGapValid?.(selectedGap,start,end)){
   if(error)error.textContent='The unlogged interval changed or your times are outside it. Close this form and select a remaining gap.';
   return;
  }
  const category=$('caPastCategory')?.value||'';
  if(category&&!activityCategories().includes(category)){if(error)error.textContent='Choose a valid activity category.';return}
  if(!original||typeof window.lifeosReadOnlyWorkspace!=='function'){
   if(error)error.textContent='The original LifeOS save system is unavailable. No record was added.';
   return;
  }
  try{
   const prior=window.lifeosReadOnlyWorkspace();
   const oldIds=new Set((prior.sessions||[]).map(x=>String(x.id)));
   for(const [id,value] of [['pastName',name],['pastStart',selectedGap?localInput(start):startString],['pastEnd',selectedGap?localInput(end):endString],['pastNotes',$('caPastNotes')?.value||'']]){
    const input=$(id);
    if(!input)throw Error('Missing save field: '+id);
    input.value=value;input.dispatchEvent(new Event('input',{bubbles:true}));
   }
   if(!original.checkValidity()){
    if(error)error.textContent='Some activity fields are invalid. Please review the dates and name.';
    return;
   }
   // The native submit handler persists the session and rolls back on failure.
   // Dispatching a validated submit event avoids focus errors in the hidden original form.
   const gapGuard=selectedGap?{...selectedGap,startAt:start,endAt:end,category}:null;
   const manualGuard=selectedGap?null:{startAt:start,endAt:end,category,error:''};
   original.lifeosGapGuard=gapGuard;
   original.lifeosManualTimes=manualGuard;
   try{original.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}))}finally{delete original.lifeosGapGuard;delete original.lifeosManualTimes}
   if(window.lifeosTrackingCheckpointUnverified){
    if(error)error.textContent='The activity save could not be verified. Saving and sync are paused. Export a recovery bundle and review the saved records before trying again.';
    savePastButton.disabled=true;
    if(!$('caPastRecoveryExport')){
     const recovery=document.createElement('button'),status=document.createElement('p');recovery.type='button';recovery.id='caPastRecoveryExport';recovery.className='ca-sheet-secondary';recovery.textContent='Export recovery bundle';status.id='caPastRecoveryStatus';status.className='ca-editor-footnote';status.setAttribute('role','status');
     recovery.addEventListener('click',async()=>{recovery.disabled=true;status.textContent='Requesting recovery export. Verify that the file is saved.';try{status.textContent=typeof window.lifeosRequestRecoveryExport==='function'?await window.lifeosRequestRecoveryExport():'Recovery export is unavailable here. Keep the existing app data and use Settings recovery tools.'}catch(_){status.textContent='Recovery export could not be confirmed. Keep the existing app data.'}finally{if(recovery.isConnected)recovery.disabled=false}});
     savePastButton.before(recovery,status);recovery.focus({preventScroll:true});
    }
    return;
   }
   const after=window.lifeosReadOnlyWorkspace();
   const newRecord=(after.sessions||[]).find(x=>!oldIds.has(String(x.id))&&x.source==='manual-past-entry'&&x.name===name&&x.startAt===start&&x.endAt===end);
   if(!newRecord){
    if(error)error.textContent=gapGuard?.error||manualGuard?.error||'The activity could not be confirmed as saved. Your entries remain here for correction or retry.';
    return;
   }
   invalidateHistoryReview();
   const dateKey=localKey(new Date(start));
   const remainingDay=selectedGap?window.lifeosTodayAPlusSnapshot(Date.now(),selectedGap.a):null;
   const remaining=remainingDay?remainingDay.gaps.map(g=>({a:Math.max(g.a,selectedGap.a),b:Math.min(g.b,selectedGap.b)})).filter(g=>g.b>g.a):[];
   const gapDuration=value=>value>0&&value<60000?exactDuration(value):durationLabel(value);
   const remainingLabel=g=>{const seconds=g.b-g.a<60000,showOffset=gapClockChangeDay(remainingDay);return gapClock(g.a,seconds,showOffset)+'–'+gapClock(g.b,seconds,showOffset)+(seconds?' · '+gapDuration(g.b-g.a):'')};
   dialogBody.innerHTML='<div class="ca-past-success"><span aria-hidden="true">✓</span><strong>Activity saved</strong><p>'+htmlEscape(name)+' · '+htmlEscape(gapDuration(end-start))+'</p></div>'
     +'<button type="button" class="ca-sheet-primary" data-ca-view-past="'+htmlEscape(dateKey)+'">View in History</button>'
     +(!selectedGap?'<button type="button" class="ca-sheet-secondary" data-ca-past-again>Log another activity</button>':'')
     +(remaining.length?'<p class="ca-editor-footnote">Remaining unlogged in the selected interval: '+htmlEscape(gapDuration(remaining.reduce((n,g)=>n+g.b-g.a,0)))+'</p>'+remaining.map(g=>'<button type="button" class="ca-sheet-secondary" data-ca-gap="'+g.a+':'+g.b+'">Log remaining '+htmlEscape(remainingLabel(g))+'</button>').join(''):'')
     +'<button type="button" class="ca-sheet-secondary" data-ca-close>Close</button>';
  }catch(ex){
   if(error)error.textContent='Unable to confirm this activity was saved. '+String(ex?.message||ex);
  }
  return;
 }
 if(event.target.closest('[data-ca-focus-notifications]')){
  const native=$('lo207-notify-permission');
  if(native){native.click();return}
  const msg=$('caFocusError');
  if(msg)msg.textContent='Notification permission controls are unavailable on this device.';
  return;
 }
 const focusPreset=event.target.closest('[data-ca-focus-preset]');
 if(focusPreset){const select=$('caFocusActivity'),preset=focusPreset.dataset.caFocusPreset;if(select&&['study','deep','gym'].includes(preset)){select.value='__focus_'+preset+'__';select.dispatchEvent(new Event('change',{bubbles:true}))}return}
 if(event.target.closest('[data-ca-focus-notification-settings]')){
  const native=$('lo224-native-notifications');
  if(native&&window.LifeOSNative&&typeof window.LifeOSNative.postMessage==='function'){
   native.click();
  }else{
   const info=document.createElement('p');
   info.className='ca-focus-settings-help';
   info.textContent='Open Android Settings → Apps → LifeOS Beta → Notifications to review notification permissions. Browser notification permissions are managed in your browser settings.';
   const panel=dialogBody.querySelector('.ca-focus-device-panel');
   if(panel&&!panel.querySelector('.ca-focus-settings-help'))panel.append(info);
  }
  return;
 }
 if(event.target.closest('[data-ca-focus-start]')){
  const selected=$('caFocusActivity'),label=selected?.value==='__focus_custom__'?$('caFocusCustomName')?.value.trim():selected?.selectedOptions?.[0]?.textContent?.trim();
  const duration=$('caFocusDuration')?.value,minutes=Number(duration==='custom'?$('caFocusCustomMinutes')?.value:duration||45);
  const nativeLabel=$('lo207-focus-label'),nativeMinutes=$('lo207-focus-minutes'),nativeCycles=$('lo207-focus-cycles'),nativeAuto=$('lo207-focus-auto-break'),nativeBreak=$('lo207-focus-break-minutes'),nativeStart=$('lo207-start-focus');
  const err=$('caFocusError');
  if(!nativeLabel||!nativeMinutes||!nativeCycles||!nativeAuto||!nativeBreak||!nativeStart){
   if(err)err.textContent='The LifeOS focus engine is unavailable. No session was started.';
   return;
  }
  if(!label||label.length>80){if(err)err.textContent='Enter an activity name (1–80 characters).';return}
  if(!Number.isSafeInteger(minutes)||minutes<1||minutes>240){
   if(err)err.textContent='Choose a valid focus duration (1–240 minutes).';
   return;
  }
  const cycles=Number($('caFocusCycles')?.value),autoBreak=!!$('caFocusAutoBreak')?.checked,breakMinutes=Number($('caFocusBreakDuration')?.value);
  if(!Number.isSafeInteger(cycles)||cycles<1||cycles>8||autoBreak&&cycles>1&&(!Number.isSafeInteger(breakMinutes)||breakMinutes<1||breakMinutes>60)){if(err)err.textContent='Choose 1–8 cycles and a break of 1–60 minutes.';return}
  nativeLabel.value=label;nativeMinutes.value=String(minutes);nativeCycles.value=String(cycles);nativeAuto.checked=autoBreak;nativeBreak.value=String(breakMinutes);
  nativeLabel.dispatchEvent(new Event('input',{bubbles:true}));
  nativeMinutes.dispatchEvent(new Event('input',{bubbles:true}));
  dialog.dataset.caFocusStarting='1';
  const button=event.target.closest('button');
  if(button){button.textContent='Starting focus…';button.disabled=true}
  nativeStart.click();
  return;
 }
 if(event.target.closest('button[data-ca-focus-edit]')){showRealFocusEdit();return}
 if(event.target.closest('[data-ca-focus-edit-cancel]')){showRealFocus();return}
 if(event.target.closest('[data-ca-focus-edit-save]')){
  const error=$('caFocusEditError'),api=window.LifeOSFocusActionsV1,minutes=Number($('caFocusEditMinutes')?.value),label=$('caFocusEditName')?.value||'';
  if(error)error.textContent='';
  if(!api?.edit){if(error)error.textContent='Focus editing is unavailable. No changes were saved.';return}
  let result;try{result=api.edit({expectedRaw:dialog._caFocusEditRevision,label,minutes})}
  catch(_){window.lifeosFocusSaveUnverified=true;if(error)error.textContent='The Focus save could not be verified. Review the saved session before retrying.';const button=dialogBody.querySelector('[data-ca-focus-edit-save]');if(button)button.disabled=true;return}
  if(!result.ok){if(error&&!error.textContent)error.textContent=result.message||'Could not save Focus.';return}
  showRealFocus();return;
 }
 const focusControl=event.target.closest('[data-ca-focus-control]');
 if(focusControl){
  const action=focusControl.dataset.caFocusControl,before=readRealFocusState(),api=window.LifeOSFocusActionsV1;
  const run={pause:api?.pauseIfUnchanged,break:api?.breakIfUnchanged,end:api?.stopIfUnchanged}[action];
  if(typeof run!=='function'){focusActionProblem('Focus controls are unavailable. Review the current session.');return}
  const revision=readFocusRevision();if(!revision.ok||revision.raw!==dialog._caFocusRevision){focusActionProblem('Focus changed. Close and reopen it before using its controls.',true);return}
  dialog._caFocusSaveFailed=false;
  let success;try{success=run(revision.raw)}catch(_){window.lifeosFocusSaveUnverified=true;focusActionProblem('The Focus save could not be verified. Review the saved session before retrying.',true);return}
  if(!success){
   if(window.lifeosFocusSaveUnverified){focusActionProblem('The Focus save could not be verified. Review the saved session before retrying.',true);return}
   const current=readFocusRevision();
   if(!current.ok||current.raw!==dialog._caFocusRevision)focusActionProblem('Focus changed. Close and reopen it before using its controls.',true);
   else if(!dialog._caFocusSaveFailed)focusActionProblem('Could not save this Focus change. Review the current session.');
   return;
  }
  const after=readRealFocusState(),expected=action==='pause'?(before?.mode==='running'?'paused':'running'):action==='break'?(before?.mode==='break'?'running':'break'):null;
  if((action==='end'&&after)||(action!=='end'&&after?.mode!==expected)){
   focusActionProblem('Could not save this Focus change. Review the current session.');return;
  }
  if(action==='end'){closeDialog();return}
  const updated=readFocusRevision();
  if(!updated.ok||updated.raw!==dialog._caFocusRevision){focusActionProblem('Focus changed. Close and reopen it before using its controls.',true);return}
  // The engine has already confirmed the saved mode above. Reflect it before
  // returning so controls and status do not briefly describe the prior state.
  updateRealFocusScreen();
  return;
 }
 if(event.target.closest('[data-ca-stop-alarm]')){
  const current=readRunningAlarm(),error=$('caSnoozedAlarmError'),revision=readFocusRevision(),stop=window.LifeOSFocusActionsV1?.stopIfUnchanged;
  if(!current||JSON.stringify(current)!==dialog.dataset.caAlarmSnapshot||!revision.ok||revision.raw!==dialog._caAlarmRevision){if(error)error.textContent='The alarm changed. Close and review it again.';return}
  if(!stop){if(error)error.textContent='Alarm controls are unavailable. Review the alarm again.';return}
  if(!stop(dialog._caAlarmRevision)){
   const after=readFocusRevision();
   if(error)error.textContent=window.lifeosFocusSaveUnverified?'The alarm save could not be verified. Review the current session.':after.ok&&after.raw===dialog._caAlarmRevision?'Could not end the alarm. It remains active.':'The alarm changed. Close and review the current session.';
   return;
  }
  const after=readFocusRevision();
  if(!after.ok||after.raw!==null){if(error)error.textContent='Review the current session before continuing.';return}
  closeDialog();return;
 }
 const limit=event.target.closest('[data-ca-limit]');
 if(limit){
  const input=$('caExpectedMinutes');if(input){input.value=limit.dataset.caLimit;input.dispatchEvent(new Event('input',{bubbles:true}))}
  return;
 }
 const timerSave=event.target.closest('[data-ca-timer-save]');
 if(timerSave){
  if(timerSave.disabled)return;
  const id=$('caLimitActivity')?.value||'',minutes=Number($('caExpectedMinutes')?.value),mode=$('caLimitAction')?.value||'',status=$('caTimerStatus'),session=timerSession(id),api=window.LifeOSDurationGuardV78;
  const fail=message=>{if(status?.isConnected){status.textContent=message;status.classList.add('ca-timer-error')}};
  if(!api?.configure||!session){fail('The running timer is unavailable. No changes were saved.');return}
  const check=api.configure(session,minutes,mode,Date.now());if(!check.ok){fail(check.reason||'Choose a valid duration.');return}
  const fingerprint=timerFingerprint(session);timerSave.disabled=true;
  try{
   if(mode==='auto'){
    if(typeof window.lifeosConfirmDurationAuto!=='function'){fail('Confirmation is unavailable. No changes were saved.');return}
    if(!await window.lifeosConfirmDurationAuto(session.name,minutes)){fail('No changes were saved.');return}
    if(timerFingerprint(timerSession(id))!==fingerprint){fail('The timer changed while confirmation was open. Review it before saving.');return}
   }
   const detail={type:'configure',id,minutes,mode,result:{ok:false,message:'Duration was not saved.'}};
   window.dispatchEvent(new CustomEvent('lifeos-v78-duration-action',{detail}));
   if(status?.isConnected){status.textContent=detail.result?.message||'Duration was not saved.';status.classList.toggle('ca-timer-error',!detail.result?.ok)}
   if(detail.result?.ok&&timerSave.isConnected){timerSave.dataset.caSavedId=id;timerSave.dataset.caSavedMinutes=String(minutes);timerSave.dataset.caSavedMode=mode}
  }catch(error){fail('Could not save duration: '+String(error?.message||error))}
  finally{if(timerSave.isConnected)updateTimerSave()}
  return;
 }
 if(event.target.closest('[data-ca-profile-save]')){
  const type=$('caProfileType')?.value||'',raw=$('caProfileMinutes')?.value||'',minutes=Number(raw),status=$('caProfileStatus'),nativeType=$('lo80-type'),nativeMinutes=$('lo80-minutes'),nativeSave=$('lo80-save'),nativeStatus=$('lo80-message');
  const show=(message,error)=>{if(status){status.textContent=message;status.classList.toggle('ca-timer-error',error)}};
  if(!nativeType||!nativeMinutes||!nativeSave||!window.LifeOSDurationProfilesV80){show('Duration profiles are unavailable.',true);return}
  if(!raw||!Number.isSafeInteger(minutes)||minutes<5||minutes>1440){show('Choose a whole number of minutes between 5 and 1440.',true);return}
  let before;try{before=window.LifeOSDurationProfilesV80.savedProfiles(window.localStorage)[type]}catch{show('Profile storage is unavailable. Your activities were not changed.',true);return}
  if(before?.minutes===minutes){show('This profile is already saved.',false);return}
  nativeType.value=type;nativeType.dispatchEvent(new Event('change',{bubbles:true}));nativeMinutes.value=String(minutes);nativeSave.click();
  let saved;try{saved=window.LifeOSDurationProfilesV80.savedProfiles(window.localStorage)[type]}catch{}
  show(saved?.minutes===minutes?(nativeStatus?.textContent||'Profile saved.'):('Profile could not be saved or verified. Your activities were not changed.'),saved?.minutes!==minutes);
  return;
 }
 if(event.target.closest('[data-ca-timer-preview]')){
  const minutes=Math.max(5,Math.min(1440,Number($('caExpectedMinutes')?.value||60)));
  const timer=$('caLimitActivity')?.selectedOptions?.[0]?.textContent||'Activity';
  const content='<div class="ca-focus-hero"><div class="ca-focus-icon">◷</div><h3>Duration reached</h3><p>'+htmlEscape(timer)+' · '+minutes+' min target</p></div>'
   +'<div class="ca-timer-reminder"><strong>Time to check in</strong><p>Would you like to finish, extend, or review this activity?</p></div>'
   +'<div class="ca-preview-actions"><button class="ca-sheet-secondary" data-ca-preview-back="timer">‹ &nbsp; Settings</button><button class="ca-sheet-primary" data-ca-close>Close preview</button></div>';
  openDialog('Timer check-in','Reminder appearance · example only',content);return;
 }
 const back=event.target.closest('[data-ca-preview-back]');
 if(back){sheet(back.dataset.caPreviewBack);return;}
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',build,{once:true});else build();
window.addEventListener('load',build,{once:true});
})();
