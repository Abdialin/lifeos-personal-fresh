/* LifeOS Personal V10: complete workout/meal history + body goal and measurements.
   Read-only rendering; mutations use the existing app's save functions and offline journal. */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;','\'':'&#39;'}[ch]));
let selectedMonth=null;
// Display cache only: saved workout and meal records remain the source of truth.
const historyViews=new WeakMap();
function localDate(s){if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s))return null;const date=new Date(s+'T12:00:00Z');return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===s?s:null}
function human(s,weekday=false){
 if(!localDate(s))return 'Unknown date';
 return new Date(s+'T12:00:00').toLocaleDateString(undefined,weekday?{weekday:'long',month:'short',day:'numeric'}:{month:'short',day:'numeric'});
}
function isoWeek(s){
 const d=new Date(s+'T12:00:00');d.setDate(d.getDate()+3-(d.getDay()+6)%7);
 const year=d.getFullYear(),anchor=new Date(year,0,4,12);
 return {year,number:1+Math.round(((d-anchor)/86400000-3+(anchor.getDay()+6)%7)/7)};
}
function duration(v){const n=Number(v);return Number.isFinite(n)&&n>=0?Math.round(n)+' min':'Duration unknown'}
function workoutName(item){const name=item?.workoutNameV1;return typeof name==='string'&&name.trim()&&name.trim().length<=100?name.trim():(item?.type||'Workout')}
function workoutNameNeedsReview(item){const name=item?.workoutNameV1;return name!=null&&name!==''&&(typeof name!=='string'||!name.trim()||name.trim().length>100)}
function mealTime(item){const value=item?.mealTime;if(value==null||value==='')return null;return typeof value==='string'&&/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,3})?)?$/.test(value)?'At '+value.slice(0,5):'Meal time needs review'}
function workoutTime(item){const value=item?.workoutTimeV1;if(value==null||value==='')return null;return typeof value==='string'&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)?'At '+value:'Workout time needs review'}
function isExample(item){return !!(item?.seedBatch||item?.assumed||item?.isExample||item?.developmentExample)||item?.notes==='Synthetic Preview test record'||['development-starter','development-seed','assumed-demo','imported-example'].includes(item?.source)||/development starter|sample data|\(sample\)/i.test((item?.details||'')+' '+(item?.name||''))}
function history(rows,id,kind){
 const root=$(id);if(!root)return;
 let state=historyViews.get(root),openWeeks=null;
 if(state){
  if(state.hadWeeks)openWeeks=new Set([...root.querySelectorAll(':scope > details.lo10-week[data-lo10-week-key][open]')].map(node=>node.dataset.lo10WeekKey));
 }else{
  state={days:new Map()};historyViews.set(root,state);
  // A closed week has no entry DOM until the user opens it. Preserve all
  // records and existing edit/delete handlers; only the presentation is lazy.
  root.addEventListener('toggle',event=>{
   const week=event.target;
   if(!week?.matches?.('details.lo10-week[data-lo10-week-key]')||!root.contains(week))return;
   const current=historyViews.get(root),markup=current?.days.get(week.dataset.lo10WeekKey);
   if(typeof markup!=='string')return;
   if(week.open){if(!week.querySelector(':scope > details.lo10-day'))week.insertAdjacentHTML('beforeend',markup)}
   else week.querySelectorAll(':scope > details.lo10-day').forEach(day=>day.remove());
  },true);
 }
 state.days=new Map();
 const safeRows=Array.isArray(rows)?rows:[],unresolved=safeRows.filter(x=>!x||typeof x!=='object'||Array.isArray(x)||!localDate(x.date)),buckets=new Map(),ordered=safeRows.filter(x=>x&&typeof x==='object'&&!Array.isArray(x)&&localDate(x.date)).slice().sort((a,b)=>b.date.localeCompare(a.date)||(Number(b.createdAt)||0)-(Number(a.createdAt)||0));
 for(const entry of ordered){
  const d=isoWeek(entry.date),key=d.year+'-'+String(d.number).padStart(2,'0');
  if(!buckets.has(key))buckets.set(key,{week:d,days:new Map()});
  const bucket=buckets.get(key);
  if(!bucket.days.has(entry.date))bucket.days.set(entry.date,[]);
  bucket.days.get(entry.date).push(entry);
 }
 state.hadWeeks=buckets.size>0;
 const content=[...buckets].map(([key,week],index)=>{
  const count=[...week.days.values()].reduce((n,x)=>n+x.length,0);
  const days=[...week.days].map(([date,entries],j)=>{
   const detail=entries.map(item=>{
    const workout=kind==='workout',sample=isExample(item);
    const title=workout?workoutName(item):(item.name||'Meal');
    const info=workout?[
     workoutNameNeedsReview(item)?'Workout name needs review':typeof item.workoutNameV1==='string'&&item.workoutNameV1.trim()?item.type||null:null,
     workoutTime(item),
     item.minutes!=null?duration(item.minutes):null,
     item.sessionId?'Linked timer':null,
     item.intensity||null,
     item.distanceKm!=null?item.distanceKm+' km':null,
     item.sets!=null?item.sets+' sets':null,
     item.reps!=null?item.reps+' reps':null,
     item.loadKg!=null?item.loadKg+' kg load':null,
     item.rounds!=null?item.rounds+' rounds':null,
     item.effort!=null?'Effort '+item.effort+'/10':null
    ]:[item.mealCategory||null,mealTime(item),item.calories!=null?item.calories+' kcal':'Calories unknown',item.proteinGrams!=null?item.proteinGrams+' g protein':null];
    const notes=workout?(item.details||''):(item.description||'');
    let exerciseDetails='';if(workout&&Object.prototype.hasOwnProperty.call(item,'exerciseEntriesV1')){const state=window.LifeOSWorkoutExercisesV1?.inspect?.(item);if(!state?.ok)exerciseDetails='<div class="lo10-note">Exercise details need review. Saved data was retained.</div>';else if(state.entries.length)exerciseDetails='<details class="lo10-exercises"><summary>'+state.entries.length+' '+(state.entries.length===1?'exercise':'exercises')+'</summary>'+state.entries.map(row=>{const value=window.LifeOSWorkoutExercisesV1.clean(row);return '<div>'+esc(value.name)+' · '+esc(value.sets)+' × '+esc(value.reps)+(value.load===null?'':' · '+esc(value.load)+' kg')+'</div>'}).join('')+'</details>'}
    let mealDetails='';if(!workout&&Object.prototype.hasOwnProperty.call(item,'mealItemsV1')){const state=window.LifeOSMealItemsV1?.inspect?.(item);if(!state?.ok)mealDetails='<div class="lo10-note">Food items need review. Saved data was retained.</div>';else if(state.items.length)mealDetails='<details class="lo10-exercises"><summary>'+state.items.length+' '+(state.items.length===1?'food item':'food items')+'</summary>'+state.items.map(row=>'<div>'+esc(row.name)+(row.portion?' · '+esc(row.portion):'')+(row.calories==null?' · Calories unknown':' · '+esc(row.calories)+' kcal')+'</div>').join('')+'</details>'}
    return '<article class="lo10-entry"><div class="lo10-entry-content"><strong>'+esc(title)+'</strong><div class="lo10-entry-meta">'+esc(info.filter(Boolean).join(' · '))+'</div>'+(notes?'<div class="lo10-note">'+esc(notes)+'</div>':'')+exerciseDetails+mealDetails+(sample?'<span class="lo10-sample">Development example</span>':'')+'</div><div class="lo10-entry-actions">'+(workout?'<button type="button" class="btn outline tiny lo10-edit" data-edit-workout="'+esc(item.id)+'" aria-label="Edit '+esc(title)+'">Edit</button>':'<button type="button" class="btn outline tiny lo10-edit" data-edit-meal="'+esc(item.id)+'" aria-label="Edit '+esc(title)+'">Edit</button>')+'<button type="button" class="btn outline tiny lo10-delete" data-delete="'+esc(item.id)+'" aria-label="Delete '+esc(title)+'">Delete</button></div></article>';
   }).join('');
   return '<details class="lo10-day" '+(index===0&&j===0?'open':'')+'><summary><span>'+esc(human(date,true))+'</span><small>'+entries.length+' '+(entries.length===1?'entry':'entries')+'</small></summary>'+detail+'</details>';
  }).join('');
  state.days.set(key,days);
  const opened=openWeeks?openWeeks.has(key):index===0;
  return '<details class="lo10-week" data-lo10-week-key="'+esc(key)+'" '+(opened?'open':'')+'><summary><strong>Week '+week.week.number+' · '+week.week.year+'</strong><small>'+count+' '+(kind==='workout'?'workouts':'meals')+' · '+week.days.size+' days</small></summary>'+(opened?days:'')+'</details>';
 }).join('');
 const review=unresolved.length?'<details class="lo10-week" open><summary><strong>Date needs review</strong><small>'+unresolved.length+' '+(unresolved.length===1?'record':'records')+'</small></summary>'+unresolved.map(item=>{
  if(!item||typeof item!=='object'||Array.isArray(item))return '<article class="lo10-entry"><div class="lo10-entry-content"><strong>Unreadable record</strong><div class="lo10-entry-meta">Original data is retained for recovery review.</div></div></article>';
  const title=kind==='workout'?workoutName(item):(item.name||'Meal'),date=typeof item.date==='string'&&item.date?item.date:'Not recorded',notes=kind==='workout'?item.details:item.description,id=item.id,usable=typeof id==='string'?!!id.trim():typeof id==='number'&&Number.isFinite(id)&&id!==0;
  const sample=isExample(item);
  return '<article class="lo10-entry"><div class="lo10-entry-content"><strong>'+esc(title)+'</strong><div class="lo10-entry-meta">Date needs review: '+esc(date)+'</div>'+(notes?'<div class="lo10-note">'+esc(notes)+'</div>':'')+(sample?'<span class="lo10-sample">Development example</span>':'')+'</div>'+(usable?'<div class="lo10-entry-actions">'+(kind==='workout'?'<button type="button" class="btn outline tiny lo10-edit" data-edit-workout="'+esc(id)+'" aria-label="Edit '+esc(title)+'">Edit</button>':'<button type="button" class="btn outline tiny lo10-edit" data-edit-meal="'+esc(id)+'" aria-label="Edit '+esc(title)+'">Edit</button>')+'<button type="button" class="btn outline tiny lo10-delete" data-delete="'+esc(id)+'" aria-label="Delete '+esc(title)+'">Delete</button></div>':'')+'</article>';
 }).join('')+'</details>':'';
 root.innerHTML=safeRows.length?'<div class="lo10-history-header"><strong>'+safeRows.length+' saved '+(kind==='workout'?'workouts':'meals')+'</strong><span>Grouped by week and day</span></div>'+review+content:'<div class="empty">No '+(kind==='workout'?'workouts':'meals')+' logged yet.</div>';
}
function number(v){return v===null||v===undefined||v===''?null:Number.isFinite(Number(v))?Number(v):null}
function format(v,suffix=''){return v===null?'Not recorded':(Math.round(v*10)/10).toFixed(1)+suffix}
function dateDays(a,b){if(!localDate(a)||!localDate(b))return null;return Math.round((Date.parse(b+'T12:00:00Z')-Date.parse(a+'T12:00:00Z'))/86400000)}
function svgTrend(rows){
 const data=rows.filter(x=>number(x.weightKg)!==null);
 if(!data.length)return '<p class="lo10-muted">Add a weight measurement to see a trend.</p>';
 const width=600,height=210,left=42,right=16,top=20,bottom=33;
 const values=data.map(x=>number(x.weightKg)),lo=Math.min(...values),hi=Math.max(...values);
 const lower=lo-(lo===hi?1:Math.max(.5,(hi-lo)*.17)),upper=hi+(lo===hi?1:Math.max(.5,(hi-lo)*.17));
 const xx=i=>left+(data.length===1?(width-left-right)/2:i*(width-left-right)/(data.length-1));
 const yy=v=>top+(upper-v)/(upper-lower)*(height-top-bottom);
 const p=data.map((x,i)=>xx(i).toFixed(1)+','+yy(number(x.weightKg)).toFixed(1)).join(' ');
 const h='<svg role="img" aria-label="Weight measurements over time, '+data.length+' entries, ranging from '+format(lo,' kg')+' to '+format(hi,' kg')+'" viewBox="0 0 '+width+' '+height+'" class="lo10-chart"><title>Recorded body-weight trend</title>'+
 [0,.5,1].map(fr=>{const y=top+(height-top-bottom)*fr,weight=upper-fr*(upper-lower);return '<line x1="'+left+'" x2="'+(width-right)+'" y1="'+y+'" y2="'+y+'" class="lo10-grid"/><text x="'+(left-7)+'" y="'+(y+4)+'" text-anchor="end" class="lo10-axis">'+esc(weight.toFixed(1))+'</text>'}).join('')+
 (data.length>1?'<polyline points="'+p+'" class="lo10-line"/>':'')+
 data.map((x,i)=>'<circle cx="'+xx(i)+'" cy="'+yy(number(x.weightKg))+'" r="4.5" class="lo10-dot"><title>'+esc(human(x.date))+' · '+esc(format(number(x.weightKg),' kg'))+'</title></circle>').join('')+
 '<text x="'+left+'" y="'+(height-8)+'" class="lo10-axis">'+esc(human(data[0].date))+'</text>'+
 '<text x="'+(width-right)+'" y="'+(height-8)+'" text-anchor="end" class="lo10-axis">'+esc(human(data[data.length-1].date))+'</text></svg>';
 return h;
}
function goalBox(goal,all){
 if(!goal)return '<div class="lo10-goal-empty">No weight goal set. You can create one with your own starting weight, target and deadline.</div>';
 const start=number(goal.startWeightKg),target=number(goal.targetWeightKg);
 const latest=all.filter(x=>number(x.weightKg)!==null&&x.date>=goal.startDate).at(-1),current=latest?number(latest.weightKg):null;
 const needed=target-start,change=current===null?null:current-start;
 const pct=current===null?null:Math.max(0,Math.min(100,100*change/needed));
 const daysTotal=dateDays(goal.startDate,goal.targetDate),daysLeft=dateDays(new Date().toLocaleDateString('sv-SE'),goal.targetDate);
 const remaining=current===null?null:Math.abs(target-current);
 return '<div class="lo10-goal"><div class="lo10-goal-line"><span><b>'+esc(format(start,' kg'))+'</b><small>Starting</small></span><span aria-hidden="true">→</span><span><b>'+esc(format(target,' kg'))+'</b><small>Target</small></span></div>'+
 '<div class="lo10-goal-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+(pct===null?0:Math.round(pct))+'" aria-label="Weight goal progress"><i style="width:'+(pct===null?0:pct).toFixed(1)+'%"></i></div>'+
 '<div class="lo10-goal-stats"><div><b>'+(pct===null?'Unknown':Math.round(pct)+'%')+'</b><small>Progress</small></div><div><b>'+esc(remaining===null?'No update':format(remaining,' kg'))+'</b><small>Distance to target</small></div><div><b>'+esc(daysLeft===null?'—':daysLeft>=0?daysLeft+' days':Math.abs(daysLeft)+' days past')+'</b><small>Until deadline</small></div></div>'+
 '<p class="lo10-muted">Goal period: '+esc(human(goal.startDate))+' – '+esc(human(goal.targetDate))+' ('+daysTotal+' days). '+(latest?'Latest progress reading: '+esc(human(latest.date)):'Add a new weight measurement to calculate progress.')+' This chart describes recorded measurements, not a recommended rate of change.</p></div>';
}
function renderGoalConnection(goal,rows){
 const goals=$('goalList');if(!goals)return;
 let card=$('loBodyGoalInGoals');
 if(!card){card=document.createElement('section');card.id='loBodyGoalInGoals';card.className='lo10-goal-connection';goals.before(card)}
 if(!goal){card.hidden=true;card.replaceChildren();return}
 card.hidden=false;
 const current=rows.filter(x=>number(x.weightKg)!==null&&x.date>=goal.startDate).slice().sort((a,b)=>a.date.localeCompare(b.date)).at(-1);
 const pct=current?Math.max(0,Math.min(100,100*(number(current.weightKg)-goal.startWeightKg)/(goal.targetWeightKg-goal.startWeightKg))):null;
 card.innerHTML='<div class="lo10-history-header"><strong>Body-weight goal</strong><span>Linked to Fitness progress</span></div><p class="lo10-muted">From '+esc(format(number(goal.startWeightKg),' kg'))+' to '+esc(format(number(goal.targetWeightKg),' kg'))+' by '+esc(human(goal.targetDate))+'. Current progress: '+(pct===null?'awaiting a measurement':Math.round(pct)+'%')+'.</p>'+
 '<div class="lo10-goal-track"><i style="width:'+(pct===null?0:pct).toFixed(1)+'%"></i></div><p class="lo10-muted">This is a personal measurement goal; workout sessions are counted separately, not as weight loss.</p>';
}
function renderBody(rows,goal){
 const root=$('loBodyProgress');if(!root)return;
 // The existing history remains available for inspection. Trends and progress
 // must not turn examples, future entries or ambiguous records into evidence.
 let evidence=null;try{if(!window.lifeosRecoveryBlocked&&!window.lifeosTrackingCheckpointUnverified)evidence=window.LifeOSMyLifeHubV1?.bodyModel?.({bodyMetrics:rows})}catch(_){}
 if(!evidence?.available||Object.values(evidence.fields||{}).some(item=>item.kind==='review')){
  renderGoalConnection(null,[]);root.innerHTML='<div class="lo10-body-header"><h3>Body measurements &amp; progress</h3></div><p class="lo10-muted">Measurements need review before a trend can be shown. Saved entries remain unchanged in measurement history.</p>';return;
 }
 const ordered=evidence.records.slice().sort((a,b)=>a.date.localeCompare(b.date)||(a.createdAt||0)-(b.createdAt||0));
 const validDate=value=>typeof window.LifeOSPersonalActivities?.validDate==='function'&&window.LifeOSPersonalActivities.validDate(value);
 const goalValid=goal==null||typeof goal==='object'&&!Array.isArray(goal)&&validDate(goal.startDate)&&validDate(goal.targetDate)&&goal.targetDate>goal.startDate&&number(goal.startWeightKg)!==null&&number(goal.targetWeightKg)!==null&&number(goal.startWeightKg)>0&&number(goal.targetWeightKg)>0&&number(goal.startWeightKg)!==number(goal.targetWeightKg);
 renderGoalConnection(goalValid?goal:null,ordered);
 const months=[...new Set(ordered.map(x=>x.date.slice(0,7)))].sort().reverse();
 if(!selectedMonth||!months.includes(selectedMonth))selectedMonth=months[0]||new Date().toLocaleDateString('sv-SE').slice(0,7);
 const monthly=ordered.filter(x=>x.date.startsWith(selectedMonth));
 const options=months.length?months.map(m=>'<option value="'+esc(m)+'" '+(m===selectedMonth?'selected':'')+'>'+esc(new Date(m+'-01T12:00:00').toLocaleDateString(undefined,{month:'long',year:'numeric'}))+'</option>').join(''):'<option value="'+esc(selectedMonth)+'">'+esc(selectedMonth)+'</option>';
 const rowsHTML=monthly.slice().reverse().map(x=>'<tr><td>'+esc(human(x.date))+'</td><td>'+esc(format(number(x.weightKg)))+'</td><td>'+esc(format(number(x.bodyFatPct)))+'</td><td>'+esc(format(number(x.waistCm)))+'</td></tr>').join('');
 const weighted=ordered.filter(x=>number(x.weightKg)!==null),latest=weighted.at(-1);
 root.innerHTML='<div class="lo10-body-header"><div><h3>Body measurements & progress</h3><p class="lo10-muted">'+ordered.length+' recorded measurements · optional and private</p></div><span class="lo10-body-last">'+(latest?'Latest: '+esc(format(number(latest.weightKg),' kg')):'No weight recorded')+'</span></div>'+
 (goalValid?goalBox(goal,ordered):'<div class="lo10-goal-empty">Weight goal needs review. The saved goal remains unchanged.</div>')+
 '<label class="sub" for="loBodyMonth">View month</label><select id="loBodyMonth" class="field">'+options+'</select>'+
 '<div class="lo10-chart-wrap"><h4>Weight trend · '+esc(selectedMonth)+'</h4>'+svgTrend(monthly)+'</div>'+
 '<details class="lo189-body-records"><summary>View measurement table · '+monthly.length+' records</summary><div class="lo10-table-wrap"><table class="lo10-table"><caption>All '+monthly.length+' measurements in selected month</caption><thead><tr><th>Date</th><th>Weight (kg)</th><th>Body fat (%)</th><th>Waist (cm)</th></tr></thead><tbody>'+(rowsHTML||'<tr><td colspan="4">No measurements for this month.</td></tr>')+'</tbody></table></div></details>';
 const picker=$('loBodyMonth');if(picker)picker.addEventListener('change',()=>{selectedMonth=picker.value;renderBody(rows,goal)});
 const gd=$('loGoalStartDate'),gw=$('loGoalStartWeight'),td=$('loGoalTargetWeight'),ed=$('loGoalEndDate');
 if(gd&&goal&&!gd.value){gd.value=goal.startDate;gw.value=goal.startWeightKg;td.value=goal.targetWeightKg;ed.value=goal.targetDate}
}
function render(workouts,meals){history(workouts,'fitnessList','workout');history(meals,'mealList','meal');const snap=window.lifeosReadOnlyWorkspace?.();renderBody(snap?.bodyMetrics||[],snap?.bodyGoal||null)}
window.lifeosHealthHistoryV10={render,renderBody,renderHistory:history};
function init(){const snap=window.lifeosReadOnlyWorkspace?.();if(snap)render(snap.workouts||[],snap.meals||[])}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
