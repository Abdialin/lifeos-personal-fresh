/* LifeOS V137 — actionable plan details and timer attention.
 * Uses existing transactional LifeOS events and original schedule actions.
 * No direct storage writes, deletes, synthetic sessions, or automatic finishes. */
(()=>{'use strict';
const $=id=>document.getElementById(id);
const esc=t=>String(t??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const read=()=>{try{return window.lifeosReadOnlyWorkspace?.()||{}}catch{return {}}};
const fmt=t=>{
 if(!Number.isFinite(+t))return 'Unknown';
 const d=new Date(+t),day=new Date(d.getFullYear(),d.getMonth(),d.getDate()),next=new Date(d.getFullYear(),d.getMonth(),d.getDate()+1);
 const label=d.toLocaleString(undefined,{weekday:'short',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});
 if(+next- +day===86400000)return label;
 const offset=-d.getTimezoneOffset(),pad=n=>String(Math.abs(n)).padStart(2,'0');
 return label+' · UTC'+(offset<0?'-':'+')+pad(Math.trunc(offset/60))+':'+pad(offset%60);
};
const local=t=>{const d=new Date(+t);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const mins=t=>{const n=Math.round((+t||0)/60000);return n>=60?Math.floor(n/60)+'h '+String(n%60).padStart(2,'0')+'m':n+'m'};
let activeId=null,activeKind=null,activeRevision=null,closeFocus=null,dismissedTimer='',lastCheck=0,editState=null,editBusy=false;
function modal(){
 if($('v137ActivityModal'))return;
 const node=document.createElement('section');node.id='v137ActivityModal';node.hidden=true;node.setAttribute('role','dialog');node.setAttribute('aria-modal','true');node.setAttribute('aria-labelledby','v137ActivityTitle');
 node.innerHTML='<div class="v137-backdrop" data-v137-close></div><div class="v137-modal-sheet"><div class="v137-modal-bar"></div><div class="v137-modal-heading"><div><span id="v137ActivityEyebrow">ACTIVITY DETAILS</span><h2 id="v137ActivityTitle"></h2></div><button class="v137-close" type="button" data-v137-close aria-label="Close activity details">✕</button></div><div id="v137ActivityBody"></div><p class="v137-status" id="v137ActionStatus" role="status"></p><div id="v137ActivityActions"></div></div>';
 document.body.append(node);
 node.addEventListener('click',event=>{
  if(event.target.closest('[data-v137-close]')){closeRequested();return}
  const action=event.target.closest('[data-v137-action]')?.dataset.v137Action;
  if(!action)return;
  if(action==='start')startPlan();
  if(action==='skip')skipPlan();
  if(action==='track')goTrack();
  if(action==='schedule')alternatePlan();
  if(action==='details')showOriginal();
  if(action==='edit')editPlan();
  if(action==='edit-review')reviewPlanEdit();
  if(action==='edit-back')backFromEdit();
 });
 node.addEventListener('keydown',event=>{if(!editState||event.key!=='Tab')return;const nodes=[...node.querySelectorAll('button,input,textarea,select')].filter(x=>!x.disabled&&x.getClientRects().length);if(!nodes.length)return;const first=nodes[0],last=nodes[nodes.length-1],active=document.activeElement;if(!nodes.includes(active)){event.preventDefault();(event.shiftKey?last:first).focus()}else if(event.shiftKey&&active===first){event.preventDefault();last.focus()}else if(!event.shiftKey&&active===last){event.preventDefault();first.focus()}});
}
// A list entry cannot identify one record if an identifier is missing or
// shared, including a collision with a record outside the visible date.
function lookup(kind,id){
 if(!['plan','record'].includes(kind)||id==null||!String(id).trim())return null;
 const w=read(),rows=kind==='plan'?w.schedule:w.sessions;if(!Array.isArray(rows))return null;
 const matches=rows.filter(item=>item&&item.id!=null&&String(item.id)===String(id));
 if(matches.length!==1)return null;
 const raw=matches[0].id,usable=typeof raw==='string'?!!raw.trim():typeof raw==='number'&&Number.isFinite(raw)&&raw!==0;
 return usable?matches[0]:null;
}
function current(kind){const item=activeKind===kind?lookup(kind,activeId):null;return item&&activeRevision!==null&&JSON.stringify(item)===activeRevision?item:null}
function plan(){return current('plan')}
function record(){return current('record')}
function openModal(){const node=$('v137ActivityModal');node.hidden=false;document.body.classList.add('v137-modal-open');const nav=$('lifeosNavigation');if(nav){nav.style.setProperty('display','none','important');nav.setAttribute('inert','');nav.setAttribute('aria-hidden','true')}node.querySelector('[data-v137-close]:not(.v137-backdrop)')?.focus({preventScroll:true})}
function changed(kind='plan'){status('This '+kind+' changed or its identifier is missing or shared. Close and reopen it before acting.')}
function show(kind,id,trigger){
 activeId=id;activeKind=kind;activeRevision=null;closeFocus=trigger||document.activeElement;editState=null;editBusy=false;
 const item=lookup(kind,id);
 if(!item){$('v137ActivityTitle').textContent='Activity needs review';$('v137ActivityEyebrow').textContent='ACTIVITY DETAILS';$('v137ActivityBody').innerHTML='<p class="v137-muted v137-identity-warning">This activity’s identifier is missing or shared. Review your records before opening or changing it.</p>';$('v137ActivityModal').setAttribute('aria-describedby','v137ActivityBody');$('v137ActivityActions').replaceChildren();$('v137ActionStatus').textContent='';openModal();return}
 $('v137ActivityModal').removeAttribute('aria-describedby');
 activeRevision=JSON.stringify(item);
 const start=+item.startAt,end=item.endAt==null?NaN:+item.endAt;
 const status=kind==='plan'?(item.status?String(item.status).charAt(0).toUpperCase()+String(item.status).slice(1):'Saved'):(item.status==='finished'?'Finished':item.status==='running'?'Running':item.status==='paused'?'Paused':'Recorded');
 $('v137ActivityTitle').textContent=item.name||'Activity';
 $('v137ActivityEyebrow').textContent=kind==='plan'?'SCHEDULED ACTIVITY':'TRACKED ACTIVITY';
 const length=kind==='record'?mins(elapsed(item,Date.now())):Number.isFinite(end)&&Number.isFinite(start)&&end>=start?mins(end-start):'Unknown';
 const source=kind==='plan'?'Planned time is not proof that the activity happened.':'This session is a recorded activity. Verify its duration if it appears unusually long.';
 $('v137ActivityBody').innerHTML='<div class="v137-datetime"><span>Starts<strong>'+esc(fmt(start))+'</strong></span><span>Ends<strong>'+esc(Number.isFinite(end)?fmt(end):item.status==='running'?'Running':'Not finished')+'</strong></span></div>'+
 '<div class="v137-detail-line"><span>Category</span><strong>'+esc(window.lifeosActivityClassification?.(item)?.group||'Other / review')+'</strong></div>'+
 '<div class="v137-detail-line"><span>Duration</span><strong>'+esc(length)+'</strong></div>'+
 '<div class="v137-detail-line"><span>Status</span><strong>'+esc(status)+'</strong></div>'+
 (item.notes?'<div class="v137-note">'+esc(item.notes)+'</div>':'')+
 '<p class="v137-muted">'+source+'</p>';
 const startable=kind==='plan'&&item.status==='planned'&&!item.sessionId;
 let editCheck={ok:false,message:'Plan editing is unavailable.'};if(kind==='plan'&&item.status==='planned')try{editCheck=window.lifeosCalendarPlanEditReview?.(String(item.id),activeRevision)||editCheck}catch(_){}
 $('v137ActivityActions').innerHTML=(startable?'<button class="v137-primary" type="button" data-v137-action="start">▶ Start tracking</button><div class="v137-actions-secondary"><button type="button" data-v137-action="schedule">Plan alternative</button><button type="button" data-v137-action="skip">Skip plan</button></div>':
 kind==='record'?'<button class="v137-primary" type="button" data-v137-action="track">Review in Track →</button>':
 '<button class="v137-primary" type="button" data-v137-action="details">View original plan →</button>')+
 (kind==='plan'&&item.status==='planned'?'<button class="v137-link" type="button" data-v137-action="edit" '+(editCheck.ok?'':'disabled title="'+esc(editCheck.message)+'"')+'>Edit plan</button>':'')+
 (kind==='plan'?'<button class="v137-link" type="button" data-v137-action="details">View full plan details</button>':'');
 if(kind==='plan'&&item.status==='planned'&&!editCheck.ok)$('v137ActivityBody').insertAdjacentHTML('beforeend','<p class="v137-muted">Editing is unavailable for this plan. Review its original details or recovery backup.</p>');
 $('v137ActionStatus').textContent='';
 openModal();
}
function hide(){const node=$('v137ActivityModal');if(node)node.hidden=true;document.body.classList.remove('v137-modal-open');const nav=$('lifeosNavigation');if(nav){nav.style.removeProperty('display');nav.removeAttribute('inert');nav.removeAttribute('aria-hidden')}activeId=null;activeKind=null;activeRevision=null;editState=null;editBusy=false;if(closeFocus?.isConnected)closeFocus.focus({preventScroll:true})}
const editDirty=()=>!!editState&&Object.entries(editState.initial).some(([key,value])=>editState.fields[key]?.value!==value);
async function mayDiscardEdit(){if(!editDirty())return true;try{return typeof window.lifeosConfirmDiscardTodayDraft==='function'&&await window.lifeosConfirmDiscardTodayDraft()}catch(_){return false}}
async function closeRequested(){if(editBusy)return;editBusy=true;try{if(await mayDiscardEdit())hide()}finally{editBusy=false}}
async function backFromEdit(){if(editBusy)return;editBusy=true;try{if(!await mayDiscardEdit())return;const id=activeId,trigger=closeFocus;show('plan',id,trigger)}finally{editBusy=false}}
const localMinute=t=>{const d=new Date(+t),pad=n=>String(n).padStart(2,'0');return String(d.getFullYear()).padStart(4,'0')+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())+'T'+pad(d.getHours())+':'+pad(d.getMinutes())};
function editPlan(){
 const p=plan();if(!p){changed();return}let check;try{check=window.lifeosCalendarPlanEditReview?.(String(p.id),activeRevision)}catch(_){}
 if(!check?.ok){status(check?.message||'Plan editing is unavailable. No records changed.');return}
 $('v137ActivityEyebrow').textContent='PLAN · EDIT';$('v137ActivityTitle').textContent='Edit planned activity';
 $('v137ActivityBody').innerHTML='<form id="v137PlanEdit" class="v137-plan-edit" novalidate><label>Activity name<input name="name" maxlength="80" required></label><label>Starts<input name="start" type="datetime-local" step="60" required></label><div data-v137-occurrence="start" hidden><label>Start time occurrence<select name="startOccurrence"></select></label></div><label>Ends<input name="end" type="datetime-local" step="60" required></label><div data-v137-occurrence="end" hidden><label>End time occurrence<select name="endOccurrence"></select></label></div><label>Notes <small>optional</small><textarea name="notes" maxlength="1000" rows="2"></textarea></label><p class="v137-muted">Unchanged times keep their original precision. Changed times use local minutes; choose an occurrence when clocks repeat.</p>'+(p.seriesId?'<p class="v137-muted">Changes apply to this occurrence only.</p>':'')+'</form>';
 $('v137ActivityActions').innerHTML='<button class="v137-primary" type="button" data-v137-action="edit-review">Review changes</button><button class="v137-link" type="button" data-v137-action="edit-back">Back to details</button>';
 const form=$('v137PlanEdit'),fields=form.elements,initial={name:p.name,start:localMinute(p.startAt),end:localMinute(p.endAt),notes:typeof p.notes==='string'?p.notes:''};
 for(const [key,value] of Object.entries(initial))fields[key].value=value;
 const refreshOccurrence=key=>{const input=fields[key],select=fields[key+'Occurrence'],wrap=form.querySelector('[data-v137-occurrence="'+key+'"]');let choices=[];try{choices=window.lifeosCalendarPlanTimeChoices?.(input.value)||[]}catch(_){}const previous=select.dataset.localValue===input.value?select.value:'';select.replaceChildren();select.dataset.localValue=input.value;if(!Array.isArray(choices)||choices.length<2){select.disabled=true;wrap.hidden=true;return}select.add(new Option('Choose an occurrence',''));choices.forEach(item=>select.add(new Option(item.label,String(item.at))));select.disabled=false;wrap.hidden=false;if(previous&&choices.some(item=>String(item.at)===previous))select.value=previous;else if(input.value===initial[key]){const original=key==='start'?p.startAt:p.endAt,match=choices.find(item=>new Date(item.at).getTimezoneOffset()===new Date(original).getTimezoneOffset());if(match)select.value=String(match.at)}};
 for(const key of ['start','end']){refreshOccurrence(key);fields[key].addEventListener('input',()=>refreshOccurrence(key));fields[key].addEventListener('change',()=>refreshOccurrence(key));initial[key+'Occurrence']=fields[key+'Occurrence'].value}
 editState={form,fields,initial,id:String(p.id),revision:activeRevision};for(const event of ['input','change'])form.addEventListener(event,()=>{if(!editBusy)status('')});form.addEventListener('submit',event=>{event.preventDefault();reviewPlanEdit()});status('');fields.name.focus({preventScroll:true});
}
async function reviewPlanEdit(){
 if(editBusy||!editState)return;const edit=editState,button=$('v137ActivityActions')?.querySelector('[data-v137-action="edit-review"]'),values=Object.fromEntries(Object.keys(edit.initial).map(key=>[key,edit.fields[key].value]));
 const request={name:values.name,notes:values.notes,startText:values.start,endText:values.end,startChoice:values.startOccurrence,endChoice:values.endOccurrence,nameChanged:values.name!==edit.initial.name,notesChanged:values.notes!==edit.initial.notes,startChanged:values.start!==edit.initial.start||values.startOccurrence!==edit.initial.startOccurrence,endChanged:values.end!==edit.initial.end||values.endOccurrence!==edit.initial.endOccurrence};
 const isCurrent=()=>editState===edit&&!$('v137ActivityModal').hidden&&edit.form.isConnected&&activeId===edit.id&&activeRevision===edit.revision&&Object.keys(values).every(key=>edit.fields[key].value===values[key]);
 if(typeof window.lifeosCalendarEditPlan!=='function'){status('Plan editing is unavailable. No records changed.');return}
 editBusy=true;if(button)button.disabled=true;status('Review the confirmation before saving.');let result;
 try{result=await window.lifeosCalendarEditPlan(edit.id,edit.revision,request,isCurrent)}catch(_){try{result=window.lifeosCalendarPlanEditNeedsReview?.()}catch(_){}result=result||{ok:false,uncertain:true,message:'The save could not be verified. Preserve a recovery backup.'}}
 editBusy=false;if(editState!==edit||!edit.form.isConnected)return;
 if(result?.ok){const trigger=closeFocus;show('plan',edit.id,trigger);status(result.message);return}
 status(result?.message||'Plan changes were not saved.');
 if(result?.uncertain){edit.form.querySelectorAll('input,textarea,select,button').forEach(n=>n.disabled=true);if(button)button.disabled=true;const recovery=document.createElement('button');recovery.type='button';recovery.className='v137-link';recovery.textContent='Export recovery bundle';recovery.onclick=async()=>{recovery.disabled=true;try{status(typeof window.lifeosRequestRecoveryExport==='function'?await window.lifeosRequestRecoveryExport():'Recovery export is unavailable. Keep the existing app data.')}catch(_){status('Recovery export could not be confirmed. Keep the existing app data.')}finally{if(recovery.isConnected)recovery.disabled=false}};$('v137ActivityActions').append(recovery);return}
 if(button)button.disabled=false;
}
function refreshPlan(){
 const p=plan();if(!p)return;
 const picker=$('scheduleDay');if(picker){picker.value=local(p.startAt);picker.dispatchEvent(new Event('change',{bubbles:true}))}
}
function status(s){const n=$('v137ActionStatus');if(n)n.textContent=s}
function startPlan(){
 const p=plan();if(!p){changed();return}if(p.status!=='planned'||p.sessionId){status('This plan can no longer be started.');return}
 const detail={type:'start',id:String(p.id),expected:activeRevision,result:{ok:false}};
 window.dispatchEvent(new CustomEvent('lifeos-v76-activation',{detail}));
 if(detail.result?.ok){hide();document.querySelector('#lifeosNavigation button[data-view="tracking"]')?.click()}
 else status(detail.result?.message||'Unable to start the timer. The existing plan was preserved.');
}
async function skipPlan(){
 const p=plan();if(!p){changed();return}if(p.status!=='planned'||p.sessionId){status('This plan cannot be skipped from its current state.');return}
 const button=$('v137ActivityActions')?.querySelector('[data-v137-action="skip"]');if(button?.disabled)return;
 if(typeof window.lifeosPlanSkip!=='function'){status('Skip is unavailable. No change was made.');return}
 if(button)button.disabled=true;status('Confirmation opened. No change has been made.');
 try{const result=await window.lifeosPlanSkip(String(p.id),JSON.stringify(p));if(result?.ok){const trigger=closeFocus;show('plan',String(p.id),trigger);status(result.message);document.dispatchEvent(new Event('lifeos-v137-plan-updated'))}else{status(result?.message||'Skip was not saved.');if(button?.isConnected&&!result?.committed&&!result?.stale){button.disabled=false;button.focus({preventScroll:true})}}}
 catch(error){status('Skip could not be confirmed: '+String(error?.message||error));if(button?.isConnected){button.disabled=false;button.focus({preventScroll:true})}}
}
function showOriginal(){
 const p=plan();if(!p){changed();return}
 refreshPlan();
 hide();
 const list=$('scheduleList');
 let n=list;while(n){if(n.tagName==='DETAILS')n.open=true;n=n.parentElement}
 const box=$('v136Old-calendar')?.closest('details');if(box)box.open=true;
 list?.scrollIntoView({behavior:'smooth',block:'start'});
}
function alternatePlan(){
 const p=plan();if(!p){changed();return}
 const chosen={name:p.name,startAt:p.startAt,endAt:p.endAt};
 hide();
 const link=$('v136Workspace [data-v136-action="new"]');link?.click();
 const dateTime=t=>{const d=new Date(+t),pad=n=>String(n).padStart(2,'0');return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())+'T'+pad(d.getHours())+':'+pad(d.getMinutes())};
 const name=$('scheduleName'),start=$('scheduleStart'),end=$('scheduleEnd');
 if(name)name.value=chosen.name||'';if(start)start.value=dateTime(chosen.startAt);if(end)end.value=dateTime(chosen.endAt);
 // No silent rescheduling. The old plan remains until explicitly reviewed.
 const note=$('v137AlternativeNote')||document.createElement('p');note.id='v137AlternativeNote';note.className='v137-explainer';
 note.textContent='This creates a separate proposed plan. Your original activity remains unchanged. To reschedule the original, review it in the detailed calendar controls.';
 $('scheduleForm')?.prepend(note);name?.focus({preventScroll:true});
}
function goTrack(){if(!record()){changed('activity');return}hide();document.querySelector('#lifeosNavigation button[data-view="tracking"]')?.click()}
function elapsed(s,now){
 if(Array.isArray(s.segments)&&s.segments.length)return s.segments.reduce((total,r)=>{
  const a=+r.start,end=r.end==null?(s.status==='running'?now:a):+r.end;
  return total+Math.max(0,end-a)},0);
 return Number.isFinite(+s.startAt)?Math.max(0,(s.status==='running'?now:+s.endAt)-(+s.startAt)):0;
}
function timerAttention(){
 const parent=$('v136TodayOverview');if(!parent)return;
 const sessions=(read().sessions||[]).filter(s=>['running','paused'].includes(s.status));
 const now=Date.now();
 const issue=sessions.filter(s=>{
  const m=elapsed(s,now)/60000,n=String(s.name||'');
  return s.status==='running'&&((/distraction/i.test(n)&&m>90)||(/prayer|fajr|dhuhr|asr|maghrib|isha/i.test(n)&&m>90)||m>12*60)
 }).sort((a,b)=>elapsed(b,now)-elapsed(a,now))[0];
 const old=$('v137TimerNotice');
 if(!issue||String(issue.id)===dismissedTimer){old?.remove();return}
 if(!old){const n=document.createElement('aside');n.id='v137TimerNotice';n.className='v137-timer-notice';parent.append(n)}
 const notice=$('v137TimerNotice');notice.innerHTML='<span class="v137-notice-icon">!</span><div><strong>Is this timer still running?</strong><small>'+esc(issue.name||'Activity')+' · '+mins(elapsed(issue,now))+' elapsed. Check whether it should continue.</small></div><div class="v137-notice-actions"><button type="button" data-v137-timer="review">Review timer</button><button type="button" data-v137-timer="dismiss">Later</button></div>';
 notice.onclick=e=>{const a=e.target.closest('[data-v137-timer]')?.dataset.v137Timer;if(a==='dismiss'){dismissedTimer=String(issue.id);notice.remove()}if(a==='review')goTrack()};
}
function init(){
 const host=$('v136Workspace');if(!host||$('v137ActivityModal'))return;
 modal();
 host.addEventListener('click',event=>{
  const btn=event.target.closest('[data-v137-activity]');if(!btn)return;
  const kind=btn.dataset.v137Activity,id=btn.dataset.v137Id;if(['plan','record'].includes(kind))show(kind,id,btn);
 });
 document.addEventListener('keydown',e=>{if(e.key!=='Escape'||$('v137ActivityModal')?.hidden)return;const other=[...document.querySelectorAll('[role="dialog"][aria-modal="true"]')].some(node=>node.id!=='v137ActivityModal'&&node.getClientRects().length);if(!other){e.preventDefault();closeRequested()}});
 document.addEventListener('lifeos-v137-plan-updated',()=>{try{$('v136Workspace [data-v136-action="today"]')?.click()}catch{}});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)timerAttention()});
 window.addEventListener('lifeos-v77-tracking-changed',timerAttention);
 window.addEventListener('lifeos-v76-activation-changed',timerAttention);
 window.setInterval(()=>{if(document.hidden)return;timerAttention()},30000);
 timerAttention();
}
function boot(){if($('v136Workspace'))init();else setTimeout(boot,100)}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(boot,100),{once:true});else setTimeout(boot,100);
})();
