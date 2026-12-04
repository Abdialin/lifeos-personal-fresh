/* LifeOS V25: interactive nutrition, goals and hydration. Existing records remain authoritative. */
(()=>{'use strict';
const $=id=>document.getElementById(id);
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const n=x=>x===null||x===undefined||x===''?null:(typeof x==='number'||typeof x==='string'&&x.trim())&&Number.isFinite(Number(x))&&Number(x)>=0?Number(x):null;
const example=row=>!!(row?.seedBatch||row?.assumed||row?.isExample||row?.developmentExample)||row?.notes==='Synthetic Preview test record'||['development-starter','development-seed','assumed-demo','imported-example'].includes(row?.source);
const dateKey=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const today=()=>dateKey(new Date());
const pretty=d=>new Date(d+'T12:00:00').toLocaleDateString(undefined,{weekday:'long',day:'numeric',month:'short'});
const api=()=>window.lifeosNutritionV25;
const state={day:null,initialized:false};
const hasDraft=root=>!!root?.querySelector('form[data-lo25-dirty="1"]');
const failure=fallback=>window.lifeosTrackingCheckpointUnverified?'The save could not be verified. It may already be saved. Saving and sync are paused; export a recovery backup.':(window.lifeosNutritionLastError||fallback);
function draftWarning(root){const status=root?.querySelector('#lo25DraftStatus');if(status){status.hidden=false;status.textContent='Save or cancel the open draft before changing days.'}}
const settingsDefault={calories:null,protein:null,carbs:null,fat:null,meals:null,waterMl:null,reminder:false,servingMl:300,intervalHours:3,from:'08:00',until:'21:00'};
const cleanSetting=s=>({...settingsDefault,...(s||{})});
const goalState=(settings,key)=>window.LifeOSNutritionEvidenceV1?.targetModel?.(settings)?.fields?.[key]||{kind:'review'};
const count=rows=>rows.length;
function block(label,value){return '<div class="lo25-stat"><small>'+esc(label)+'</small><strong>'+esc(value)+'</strong></div>'}
function donut(meal){
 const p=n(meal.proteinGrams),c=n(meal.carbsGrams),f=n(meal.fatGrams);
 if(p===null||c===null||f===null||p<0||c<0||f<0)return '<div class="lo25-donut unknown" aria-label="Incomplete macro information">?</div>';
 const a=p*4,b=c*4,d=f*9,total=a+b+d;
 if(!total)return '<div class="lo25-donut unknown" aria-label="Zero recorded macros">0</div>';
 const p1=Math.round(a/total*100),p2=Math.round((a+b)/total*100);
 return '<div class="lo25-donut" role="img" aria-label="Approximate energy from protein '+p1+' percent, carbohydrates '+(p2-p1)+' percent, fat '+(100-p2)+' percent" style="background:conic-gradient(#69c7b5 0% '+p1+'%,#6589d9 '+p1+'% '+p2+'%,#e8ad6d '+p2+'% 100%)"><span>Macros</span></div>'
}
function mealCard(m){
 const fields=[['Calories',n(m.calories),'kcal'],['Protein',n(m.proteinGrams),'g'],['Carbs',n(m.carbsGrams),'g'],['Fat',n(m.fatGrams),'g'],['Fiber',n(m.fiberGrams),'g']];
 return '<article class="lo25-meal">'+donut(m)+'<div class="lo25-meal-body"><div><strong>'+esc(m.name||'Meal')+'</strong><small> · '+esc(m.mealCategory||'Meal')+(m.mealTime?' · '+esc(m.mealTime):'')+'</small>'+(example(m)?'<span class="lo25-demo">Assumed example</span>':'')+'</div><div class="lo25-tags">'+fields.map(([label,v,u])=>'<span>'+esc(label)+': <b>'+esc(v===null?'Unknown':(Math.round(v*10)/10)+' '+u)+'</b></span>').join('')+'</div>'+(m.description?'<p>'+esc(m.description)+'</p>':'')+'</div></article>'
}
function progress(name,item,target,unit){
 const suffix=item?.kind==='partial'?' · incomplete entries':'',actual=item?.kind==='review'?'Needs review':item?.kind==='recorded'||item?.kind==='partial'?Math.round(item.value*10)/10+' '+unit:'Not recorded';
 const targetLabel=target?.kind==='recorded'?target.value+' '+unit:target?.kind==='example'?'Example target · review':target?.kind==='review'?'Target needs review':'Set a goal to compare';
 const pct=item?.kind==='recorded'&&target?.kind==='recorded'?Math.max(0,Math.min(100,item.value/target.value*100)):0;
 const coverage=item?.count?item.known+'/'+item.count+' entries with values'+suffix:suffix;
 return '<div class="lo25-goal"><div><strong>'+esc(name)+'</strong><span>'+esc(actual)+' / '+esc(targetLabel)+'</span></div><div class="lo25-meter"><i style="width:'+pct.toFixed(1)+'%"></i></div>'+(coverage?'<small>'+esc(coverage)+'</small>':'')+'</div>';
}
function dayProgress(evidence,goals){
 if(!evidence?.available)return '<p class="lo25-muted">Nutrition records need review. Existing records remain unchanged.</p>';
 const meals=evidence.meals,metrics=evidence.metrics,mealCount=meals.length?{kind:'recorded',value:meals.length,known:meals.length,count:meals.length}:{kind:'unknown'},spec=[['Recorded meals',mealCount,'meals','meals'],['Calories',metrics.calories,'calories','kcal'],['Protein',metrics.protein,'protein','g'],['Carbs',metrics.carbs,'carbs','g'],['Fat',metrics.fat,'fat','g'],['Water',evidence.hydration,'waterMl','ml']];
 return '<div class="lo25-goals">'+spec.map(([label,item,key,unit])=>progress(label,item,goalState(goals,key),unit)).join('')+'</div>';
}
function daysOfWeek(){const d=new Date();d.setHours(12,0,0,0);return Array.from({length:7},(_,i)=>{const a=new Date(d);a.setDate(a.getDate()-6+i);return {day:dateKey(a),short:a.toLocaleDateString(undefined,{weekday:'short'})}})}
function waterCards(water){
 return water.slice().sort((a,b)=>String(b.time).localeCompare(String(a.time))).map(w=>'<div class="lo25-water-entry"><span>'+esc(w.time||'Time not recorded')+' · <strong>'+esc(n(w.ml)===null||n(w.ml)<=0?'Amount needs review':w.ml+' ml')+'</strong>'+(example(w)?' · Assumed example':'')+'</span><button class="btn outline tiny" data-lo25-remove="'+esc(w.id)+'">Delete</button></div>').join('')||'<p class="lo25-muted">No water recorded for this day.</p>';
}
function show(){
 const root=$('lifeosNutritionDashboard'),model=api()?.get();if(!root||!model)return;
 if(hasDraft(root)||root.contains(document.activeElement)&&document.activeElement.matches('input,select')&&document.activeElement.closest('form'))return;
 const meals=Array.isArray(model.meals)?model.meals.filter(row=>row&&typeof row==='object'&&!Array.isArray(row)):[],waterEntries=Array.isArray(model.waterIntake)?model.waterIntake.filter(row=>row&&typeof row==='object'&&!Array.isArray(row)):[],goals=cleanSetting(model.nutritionSettings),apiEvidence=window.LifeOSNutritionEvidenceV1,blocked=!!(window.lifeosRecoveryBlocked||window.lifeosTrackingCheckpointUnverified);
 const day=state.day||today(),selected=meals.filter(m=>m.date===day),water=waterEntries.filter(w=>w.date===day),daily=daysOfWeek();
 const evidence=date=>!blocked&&date<=today()?apiEvidence?.overview?.(model,new Date(date+'T12:00:00').getTime()):null,waterEvidence=date=>!blocked&&date<=today()?apiEvidence?.waterOverview?.(model,new Date(date+'T12:00:00').getTime()):null;
 const chosen=evidence(day),todayEvidence=evidence(today()),chosenWater=waterEvidence(day),todayWater=waterEvidence(today()),weekly=!blocked?apiEvidence?.trends?.(model,7):null,weekRows=weekly?.mealsAvailable?weekly.current:null,max=Math.max(1,...(weekRows||[]).map(d=>d.meals));
 const goalWasOpen=$('lo25GoalDetails')?.open ?? false,reminderWasOpen=$('lo25RemindersForm')?.closest('details')?.open ?? false,waterTarget=goalState(goals,'waterMl');
 const display=(item,unit)=>!item||item.kind==='review'?'Needs review':item.kind==='unknown'?'Not recorded':Math.round(item.value*10)/10+' '+unit+(item.kind==='partial'?' · partial':'');
 const bars=daily.map(d=>{const row=weekRows?.find(item=>item.date===d.day),amount=row?.meals;return '<button type="button" class="lo25-day '+(day===d.day?'selected':'')+'" data-lo25-day="'+d.day+'" aria-pressed="'+(day===d.day?'true':'false')+'" aria-label="'+esc(pretty(d.day)+': '+(amount===undefined?'records need review':amount+' meals recorded'))+'"><b>'+esc(amount===undefined?'—':amount)+'</b><span class="lo25-bar"><i style="height:'+(amount===undefined?0:Math.round(100*amount/max))+'%"></i></span><small>'+esc(d.short)+'</small></button>'}).join('');
 const knownToday=todayEvidence?.available?todayEvidence.metrics.calories.known:null;
 root.innerHTML='<h3>Nutrition overview</h3><div class="lo25-today-grid">'+block('Meals today',todayEvidence?.available?count(todayEvidence.meals):'Needs review')+block('Calories today',display(todayEvidence?.metrics?.calories,'kcal'))+block('Water today',display(todayWater?.hydration,'ml'))+block('Calorie coverage',knownToday===null?'Needs review':knownToday+' / '+count(todayEvidence.meals))+'</div>'+
 '<h4>Tap a day to explore meals</h4><div class="lo25-week" role="group" aria-label="Select a nutrition day">'+bars+'</div>'+
 '<section class="lo25-day-panel" aria-label="Selected day meals"><div class="lo25-day-header"><div><h4>'+esc(pretty(day))+'</h4><small>'+selected.length+' meal entries · '+water.length+' water entries (examples labeled)</small></div><label class="lo25-date-label">Choose date<input type="date" id="lo25Date" value="'+day+'"></label></div>'+
 (selected.length?selected.slice().sort((a,b)=>(a.mealTime||'').localeCompare(b.mealTime||'')).map(mealCard).join(''):'<p class="lo25-muted">No meals on this day. Select a chart bar or choose another date.</p>')+
 '<details class="lo25-panel" id="lo25GoalDetails" '+(goalWasOpen?'open':'')+'><summary>Goals vs. recorded nutrition</summary>'+(goals.exampleComparisonPreset?'<p class="lo25-muted"><strong>Example comparison targets</strong> · Filled only where no goal existed. Illustrative, not personalized recommendations. Edit or clear the values below.</p>':'')+dayProgress(chosen,goals)+'<p class="lo25-muted">The goals are yours to set. Incomplete meal values remain unknown rather than being treated as zero. Macro rings use approximate energy proportions, not clinical estimates.</p><form id="lo25GoalsForm" class="lo25-grid-fields">'+[
 ['calories','Calories (kcal/day)'],['protein','Protein (g/day)'],['carbs','Carbs (g/day)'],['fat','Fat (g/day)'],['meals','Meals (per day)'],['waterMl','Water (ml/day)']
 ].map(([key,label])=>'<label>'+esc(label)+'<input name="'+key+'" type="number" min="0" max="10000" step="1" placeholder="Not set" value="'+esc(goals[key]??'')+'"></label>').join('')+'<button class="btn primary" type="submit">Save my goals</button><button class="btn outline" type="button" data-lo25-cancel>Cancel changes</button></form></details>'+
 '<section class="lo25-panel"><h4>Water intake · '+esc(pretty(day))+'</h4><div class="lo25-water-summary"><b>'+esc(display(chosenWater?.hydration,'ml'))+'</b><small>'+esc(waterTarget.kind==='recorded'?'Your goal: '+waterTarget.value+' ml':waterTarget.kind==='example'?'Saved comparison goal (may include examples): '+waterTarget.value+' ml':waterTarget.kind==='review'?'Water goal needs review':'No water goal set')+'</small></div>'+
 '<div class="lo25-water-days">'+daily.map(d=>{const entry=waterEvidence(d.day)?.hydration,total=entry&&(entry.kind==='recorded'||entry.kind==='partial')?(entry.value/1000).toFixed(2)+' L'+(entry.kind==='partial'?' · partial':''):entry?.kind==='unknown'?'—':'Review';return '<button type="button" data-lo25-day="'+d.day+'" class="'+(day===d.day?'selected':'')+'"><small>'+esc(d.short)+'</small><strong>'+esc(total)+'</strong></button>'}).join('')+'</div>'+'<div class="lo25-quick"><button type="button" class="btn outline" data-lo25-water="200">+ 200 ml</button><button type="button" class="btn outline" data-lo25-water="300">+ 300 ml</button><button type="button" class="btn outline" data-lo25-water="500">+ 500 ml</button></div>'+
 '<form id="lo25WaterForm" class="lo25-water-form"><label>Custom amount (ml)<input type="number" name="ml" required min="1" max="3000" placeholder="e.g. 250"></label><button class="btn primary" type="submit">Log water</button><button class="btn outline" type="button" data-lo25-cancel>Cancel changes</button></form>'+waterCards(water)+
 '<details class="lo25-reminders" '+(reminderWasOpen?'open':'')+'><summary>Water reminder settings · optional</summary><form id="lo25RemindersForm" class="lo25-grid-fields"><label class="lo25-checkbox"><input type="checkbox" name="reminder" '+(goals.reminder?'checked':'')+'> Enable reminders</label>'+
 '<label>Amount per reminder (ml)<input type="number" name="servingMl" min="50" max="1000" required value="'+esc(goals.servingMl)+'"></label>'+
 '<label>Every (hours)<input type="number" name="intervalHours" min="1" max="12" required value="'+esc(goals.intervalHours)+'"></label>'+
 '<label>Start at<input type="time" name="from" required value="'+esc(goals.from)+'"></label><label>Stop at<input type="time" name="until" required value="'+esc(goals.until)+'"></label>'+
 '<button type="submit" class="btn primary">Save reminder schedule</button><button type="button" class="btn outline" data-lo25-cancel>Cancel changes</button><button type="button" class="btn outline" id="lo25Notify">Allow browser notifications</button></form><p class="lo25-muted">Reminders work while LifeOS is open. Browser notifications require your permission and may not appear when the browser is closed. Goals and reminders are not medical hydration recommendations.</p></details><div id="lo25ReminderNotice" role="status"></div></section></section>';
 const revision=JSON.stringify(model.nutritionSettings||{});for(const form of root.querySelectorAll('#lo25GoalsForm,#lo25RemindersForm'))form.dataset.lo25Revision=revision;const goalForm=root.querySelector('#lo25GoalsForm');if(goalForm)goalForm.dataset.lo25Initial=JSON.stringify(Object.fromEntries(['calories','protein','carbs','fat','meals','waterMl'].map(key=>[key,goalForm.elements.namedItem(key)?.value??''])));const draftStatus=document.createElement('p');draftStatus.id='lo25DraftStatus';draftStatus.className='lo25-muted';draftStatus.setAttribute('role','status');draftStatus.hidden=true;root.prepend(draftStatus);
 checkReminder();
}
function settingsSave(form,keys){let initial;try{initial=JSON.parse(form.dataset.lo25Initial||'')}catch(_){alert('Targets need review. Your draft was kept.');return}const changes={};for(const key of keys){const input=form.elements.namedItem(key),value=input?.value??'';if(input?.validity?.badInput){alert('Please enter valid non-negative goals.');return}if(value===initial[key])continue;const n=value===''?null:Number(value);if(n!==null&&(!Number.isFinite(n)||n<0||n>10000||key==='meals'&&!Number.isInteger(n))){alert('Please enter valid non-negative goals.');return}changes[key]=n}
 if(!api().saveTargets(changes,form.dataset.lo25Revision)){alert(failure('Goals were not saved.'));return}delete form.dataset.lo25Dirty;form.dataset.lo25Revision=JSON.stringify(api().get().nutritionSettings||{});show();
}
function saveReminder(form){
 const current=cleanSetting(api().get().nutritionSettings),v=k=>form.elements.namedItem(k)?.value;
 const next={...current,reminder:form.elements.namedItem('reminder').checked,servingMl:Number(v('servingMl')),intervalHours:Number(v('intervalHours')),from:v('from'),until:v('until')};
 if(!Number.isFinite(next.servingMl)||next.servingMl<50||next.servingMl>1000||!Number.isInteger(next.intervalHours)||next.intervalHours<1||next.intervalHours>12||!/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(next.from)||!/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(next.until)||next.until<=next.from){alert('Check the reminder amount, interval and start/stop times.');return}
 if(!api().saveSettings(next,form.dataset.lo25Revision)){alert(failure('Reminder settings were not saved.'));return}delete form.dataset.lo25Dirty;form.dataset.lo25Revision=JSON.stringify(api().get().nutritionSettings||{});show();
}
function logWater(ml,form=null){const date=state.day||today();if(!api().saveWater({date,ml,time:date===today()?new Date().toLocaleTimeString('sv-SE',{hour:'2-digit',minute:'2-digit'}):''})){alert(failure('Water was not saved.'));return}if(form)delete form.dataset.lo25Dirty;show()}
function checkReminder(){
 const notice=$('lo25ReminderNotice'),prefs=cleanSetting(api()?.get().nutritionSettings);if(!notice||!prefs.reminder||document.hidden)return;
 const timePattern=/^(?:[01]\d|2[0-3]):[0-5]\d$/,serving=Number(prefs.servingMl),interval=Number(prefs.intervalHours);
 if(typeof prefs.from!=='string'||typeof prefs.until!=='string'||!timePattern.test(prefs.from)||!timePattern.test(prefs.until)||!Number.isFinite(serving)||serving<50||serving>1000||!Number.isFinite(interval)||interval<1||interval>12){notice.textContent='Water reminder settings need review. Saved settings remain unchanged.';return}
 const now=new Date(),minute=now.getHours()*60+now.getMinutes(),from=prefs.from.split(':').map(Number),until=prefs.until.split(':').map(Number);
 const first=from[0]*60+from[1],last=until[0]*60+until[1],step=interval*60;
 if(minute<first||minute>last)return;
 const slot=first+Math.floor((minute-first)/step)*step;if(minute-slot>15)return;
 // Skip a prompt when already on or ahead of the user's own planned drinking schedule.
 // This is a scheduling convenience, not a physiological hydration calculation.
 let evidence=null;try{if(!window.lifeosRecoveryBlocked&&!window.lifeosTrackingCheckpointUnverified)evidence=window.LifeOSNutritionEvidenceV1?.waterOverview?.(api()?.get())}catch(_){}
 if(!evidence?.available||evidence.hydration?.kind==='review'){notice.textContent='Water records need review; reminder status is unavailable.';return}
 const loggedToday=evidence.hydration?.kind==='recorded'?evidence.hydration.value:null;
 const plannedBySlot=(Math.floor((slot-first)/step)+1)*serving;
 if(loggedToday!==null&&Number.isFinite(plannedBySlot)&&plannedBySlot>0&&loggedToday>=plannedBySlot){
  notice.innerHTML='<p class="lo25-muted">Water log is on or ahead of your chosen reminder schedule ('+esc(loggedToday)+' ml today). The next reminder is skipped.</p>';
  return;
 }
 const id=today()+'-'+slot,storageKey='lo25-reminded-'+id;
 try{if(sessionStorage.getItem(storageKey))return;sessionStorage.setItem(storageKey,'1')}catch{}
 notice.innerHTML='<p class="lo25-water-reminder">Water reminder: '+esc(prefs.servingMl)+' ml planned for this interval. <button type="button" class="btn outline tiny" data-lo25-water="'+esc(prefs.servingMl)+'">Log '+esc(prefs.servingMl)+' ml</button></p>';
 if('Notification' in window&&Notification.permission==='granted'){try{new Notification('LifeOS · Water reminder',{body:'Time for your planned '+prefs.servingMl+' ml of water.'})}catch{}}
}
function bind(){
 const root=$('lifeosNutritionDashboard');if(!root||state.initialized)return;state.initialized=true;
 root.addEventListener('click',e=>{
  const cancel=e.target.closest('[data-lo25-cancel]');if(cancel){const form=cancel.closest('form');if(!form)return;if(form.dataset.lo25Dirty==='1'&&!confirm('Discard the unsaved changes in this form? Saved records will remain.'))return;form.reset();delete form.dataset.lo25Dirty;show();return}
  const b=e.target.closest('[data-lo25-day]');if(b){if(hasDraft(root)&&b.dataset.lo25Day!==(state.day||today())){draftWarning(root);return}state.day=b.dataset.lo25Day;show();return}
  const w=e.target.closest('[data-lo25-water]');if(w){logWater(Number(w.dataset.lo25Water));return}
  const del=e.target.closest('[data-lo25-remove]');if(del){const matches=(api()?.get()?.waterIntake||[]).filter(row=>row?.id!=null&&String(row.id)===del.dataset.lo25Remove);if(matches.length!==1){alert('This water entry needs review. No record was removed.');return}const expected=JSON.stringify(matches[0]),view=document.body.dataset.lifeosView,section=document.body.dataset.loLifeSection;if(!confirm('Delete this water entry?'))return;if(document.body.dataset.lifeosView!==view||document.body.dataset.loLifeSection!==section){alert('The view changed. No record was removed.');return}if(api().removeWater(del.dataset.lo25Remove,expected))show();else alert(failure('Could not delete water entry.'));return}
  if(e.target.closest('#lo25Notify')){if(!('Notification' in window)){alert('Notifications are not supported in this browser. In-app reminders still work while LifeOS is open.');return}Notification.requestPermission().then(p=>alert(p==='granted'?'Notifications allowed while LifeOS is open.':'Notifications not enabled. In-app reminders remain available.'))}
 });
 const trackDraft=e=>{const form=e.target.closest('form');if(form&&['lo25GoalsForm','lo25RemindersForm','lo25WaterForm'].includes(form.id))form.dataset.lo25Dirty='1'};root.addEventListener('input',trackDraft);
 root.addEventListener('change',e=>{trackDraft(e);if(e.target.id==='lo25Date'&&/^\d{4}-\d{2}-\d{2}$/.test(e.target.value)){if(hasDraft(root)&&e.target.value!==(state.day||today())){e.target.value=state.day||today();draftWarning(root);return}state.day=e.target.value;show()}});
 root.addEventListener('submit',e=>{
  if(e.target.id==='lo25GoalsForm'){e.preventDefault();settingsSave(e.target,['calories','protein','carbs','fat','meals','waterMl'])}
  if(e.target.id==='lo25RemindersForm'){e.preventDefault();saveReminder(e.target)}
  if(e.target.id==='lo25WaterForm'){e.preventDefault();logWater(Number(e.target.elements.namedItem('ml').value),e.target)}
 });
 show();
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)show()});
 setInterval(()=>{if(!document.hidden)checkReminder()},60000);
}
window.lifeosNutritionV25UI={render:()=>{if(!state.initialized)bind();else show()}};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bind,{once:true});else bind();
})();
