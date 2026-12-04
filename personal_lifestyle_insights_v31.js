/* LifeOS V31 — read-only Fitness + Nutrition comparison in Insights. */
(()=>{'use strict';
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const number=v=>v===null||v===undefined||v===''?null:(typeof v==='number'||typeof v==='string'&&v.trim())&&Number.isFinite(Number(v))&&Number(v)>=0?Number(v):null;
const key=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const dayLabel=s=>new Date(s+'T12:00:00').toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'});
const workspace=()=>{try{return window.lifeosReadOnlyWorkspace?.()||null}catch{return null}};
let range=7,chosen=null,installed=false;
function getDays(w){
 const api=window.LifeOSNutritionEvidenceV1,report=api?.trends?.(w,range);if(!report?.available||!report.mealsAvailable||!report.waterAvailable)return null;
 const start=report.current[0].date,end=report.current.at(-1).date,workouts=api.observations?.(w.workouts,start,end);if(!workouts?.available)return null;
 return report.current.map(row=>{const m=row.metrics,workoutRows=workouts.rows.filter(x=>x.date===row.date),meals=report.mealRecords.filter(x=>x.date===row.date),water=report.waterRecords.filter(x=>x.date===row.date),duration=workoutRows.filter(x=>number(x.minutes)!==null),value=item=>item.kind==='recorded'||item.kind==='partial'?item.value:null;
  return {date:row.date,workouts:workoutRows,meals,water,calorieTotal:value(m.calories),proteinTotal:value(m.protein),waterTotal:value(m.water),calorieKind:m.calories.kind,proteinKind:m.protein.kind,waterKind:m.water.kind,durationTotal:duration.length?duration.reduce((sum,x)=>sum+number(x.minutes),0):null,durationKnown:duration.length,calorieKnown:m.calories.known||0,proteinKnown:m.protein.known||0,waterKnown:m.water.known||0};});
}
function fmt(v,unit){return v===null?'Unknown':Math.round(v*10)/10+' '+unit}
function metric(label,value,subtitle=''){return '<div class="lo31-metric"><small>'+esc(label)+'</small><strong>'+esc(value)+'</strong>'+(subtitle?'<span>'+esc(subtitle)+'</span>':'')+'</div>'}
function source(m){return Boolean(m.seedBatch||m.source==='assumed-demo')?' · Assumed example':''}
function selectedDetail(d,w){
 const settings=Object.prototype.hasOwnProperty.call(w,'nutritionSettings')?w.nutritionSettings:{},targetModel=window.LifeOSNutritionEvidenceV1?.targetModel?.(settings),targetState=targetModel?.available?targetModel.fields.calories:{kind:'review'},goal=targetState.kind==='recorded'?targetState.value:null;
 const validCal=d.calorieKind==='recorded'&&d.calorieKnown===d.meals.length&&d.meals.length>0;
 const targetLabel=targetState?.kind==='example'?'saved '+goal+' kcal comparison target (may include examples)':'your '+goal+' kcal target';
 const comparison=goal!==null&&goal>0&&validCal?' · '+Math.round(d.calorieTotal/goal*100)+'% of '+targetLabel:goal!==null&&goal>0?' · Goal comparison unavailable until all meals have calorie data':targetState?.kind==='example'?' · Example target needs review (may include examples)':targetState?.kind==='review'?' · Calorie target needs review':'';
 const workoutNames=d.workouts.map(x=>'<li>'+esc(x.type||'Workout')+(number(x.minutes)===null?'':' · '+esc(x.minutes)+' min')+esc(source(x))+'</li>').join('');
 const mealNames=d.meals.map(x=>'<li>'+esc(x.name||'Meal')+(number(x.calories)===null?' · calories unknown':' · '+esc(x.calories)+' kcal')+esc(source(x))+'</li>').join('');
 return '<div class="lo31-detail"><h4>'+esc(dayLabel(d.date))+'</h4><div class="lo31-metrics">'+
 metric('Workouts',d.workouts.length,d.durationKnown+'/'+d.workouts.length+' with duration')+
 metric('Workout time',fmt(d.durationTotal,'min'))+
 metric('Meals',d.meals.length,d.calorieKnown+'/'+d.meals.length+' with calories')+
 metric('Recorded calories',d.calorieKind==='review'?'Needs review':fmt(d.calorieTotal,'kcal'),comparison)+
 metric('Protein',d.proteinKind==='review'?'Needs review':fmt(d.proteinTotal,'g'),d.proteinKnown+'/'+d.meals.length+' meals with values')+
 metric('Water',d.waterKind==='review'?'Needs review':fmt(d.waterTotal===null?null:d.waterTotal/1000,'L'),d.water.length?d.waterKnown+'/'+d.water.length+' entries with amounts':'No water logged')+'</div>'+
 '<div class="lo31-lists"><div><strong>Fitness entries</strong>'+(workoutNames?'<ul>'+workoutNames+'</ul>':'<p>No recorded workout.</p>')+'</div><div><strong>Meals</strong>'+(mealNames?'<ul>'+mealNames+'</ul>':'<p>No meals recorded.</p>')+'</div></div></div>';
}
function render(){
 const host=$('lo31Lifestyle'),w=workspace();if(!host)return;if(!w||window.lifeosRecoveryBlocked||window.lifeosTrackingCheckpointUnverified){host.innerHTML='<div class="lo31-heading"><h3>Fitness + Nutrition</h3><p>Records need review. Existing data remains unchanged.</p></div>';return}
 const days=getDays(w);if(!days){host.innerHTML='<div class="lo31-heading"><h3>Fitness + Nutrition</h3><p>Records need review. Existing data remains unchanged.</p></div>';return}if(!chosen||!days.some(d=>d.date===chosen))chosen=days[days.length-1].date;
 const current=days.find(d=>d.date===chosen);
 const workoutDays=days.filter(d=>d.workouts.length>0).length;
 const mealDays=days.filter(d=>d.meals.length>0).length;
 const both=days.filter(d=>d.workouts.length>0&&d.meals.length>0).length;
 const known=days.filter(d=>d.meals.length&&d.calorieKind==='recorded'&&d.calorieKnown===d.meals.length).length;
 const buttons=days.map(d=>'<button type="button" class="lo31-day'+(d.date===chosen?' selected':'')+'" data-lo31-day="'+d.date+'" aria-pressed="'+(d.date===chosen)+'" title="'+esc(dayLabel(d.date)+': '+d.workouts.length+' workouts, '+d.meals.length+' meals')+'"><span class="lo31-columns"><i style="height:'+Math.min(100,d.workouts.length*45)+'%" title="Workout records"></i><b style="height:'+Math.min(100,d.meals.length*25)+'%" title="Meal records"></b></span><small>'+esc(d.date.slice(5))+'</small></button>').join('');
 host.innerHTML='<div class="lo31-heading"><div><h3>Fitness + Nutrition · recorded evidence</h3><p>Compare your saved workout and food records on matching dates. No automatic calorie-burn estimates.</p></div><div class="lo31-range"><button data-lo31-range="7" aria-pressed="'+(range===7)+'">7 days</button><button data-lo31-range="28" aria-pressed="'+(range===28)+'">28 days</button></div></div>'+
 '<div class="lo31-kpis">'+metric('Days with workouts',workoutDays+'/'+range)+metric('Days with meals',mealDays+'/'+range)+metric('Days with both',both+'/'+range)+metric('Days with values for logged meals',known+'/'+range)+'</div>'+
 '<div class="lo31-legend"><span><i></i>Workout records</span><span><b></b>Meal records</span></div><div class="lo31-chart" role="group" aria-label="Recorded workouts and meals per day">'+buttons+'</div>'+
 selectedDetail(current,w)+
 '<p class="lo31-note">Counts represent separately saved entries. Workouts do not automatically imply calories burned; missing logs are unknown, and marked examples are excluded. This comparison is descriptive rather than a nutritional or fitness recommendation.</p>';
}
function init(){
 const parent=$('analyticsPanel');if(!parent||installed)return;installed=true;
 const element=document.createElement('section');element.id='lo31Lifestyle';element.className='lo31-lifestyle';element.setAttribute('aria-label','Fitness and Nutrition combined insights');parent.append(element);
 element.addEventListener('click',e=>{
  const btn=e.target.closest('button');if(!btn)return;
  if(btn.dataset.lo31Range){range=Number(btn.dataset.lo31Range)===28?28:7;chosen=null;render()}
  else if(btn.dataset.lo31Day){chosen=btn.dataset.lo31Day;render()}
 });
 render();
 document.addEventListener('click',e=>{if(e.target.closest('#lifeosNavigation'))setTimeout(render,80)});
 document.addEventListener('submit',e=>{if(e.target.matches('#fitnessForm,#mealForm,#lo25WaterForm'))setTimeout(render,180)});
 window.addEventListener('lifeos-health-record-changed',render);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)render()});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
