(function(){'use strict';
const $=id=>document.getElementById(id),esc=x=>String(x??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const key=d=>{const x=new Date(d);return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0')};
const num=v=>v==null||v===''?null:Number.isFinite(Number(v))?Number(v):null;
const fmt=(v,u='')=>v==null?'Not logged':(Math.round(v*10)/10)+u;
const read=()=>{try{return window.lifeosReadOnlyWorkspace?.()}catch{return null}};
const stat=(label,value)=>'<div class="lo9-stat"><small>'+esc(label)+'</small><strong>'+esc(value)+'</strong></div>';
const bar=(v,max)=>'<div class="lo9-bar"><i style="width:'+Math.max(0,Math.min(100,max?v/max*100:0)).toFixed(1)+'%"></i></div>';
function week(fn){
 return Array.from({length:7},(_,i)=>{const d=new Date();d.setDate(d.getDate()-6+i);return {day:key(d),label:d.toLocaleDateString(undefined,{weekday:'short'}),value:fn(key(d))}});
}
function trend(rows){const max=Math.max(1,...rows.map(x=>x.value));return '<div class="lo9-week">'+rows.map(x=>'<div><b>'+x.value+'</b><span class="lo9-column"><i style="height:'+Math.round(x.value/max*100)+'%"></i></span><small>'+esc(x.label)+'</small></div>').join('')+'</div>'}
function history(id,label){const el=$(id);if(!el||el.closest('.lo9-log-details'))return;const d=document.createElement('details');d.className='lo9-log-details';d.innerHTML='<summary>'+esc(label)+'</summary>';el.before(d);d.append(el)}
// Fitness summaries use the same completed-session evidence as Goals. Unknown
// identity, date or linked records are withheld rather than silently guessed.
function fitnessEvidence(w,at=Date.now(),period='rolling'){
 const api=window.LifeOSGoalEvidenceV175,validDay=window.LifeOSPersonalActivities?.validDate;
 if(!w||!Array.isArray(w.workouts)||!Array.isArray(w.sessions)||typeof api?.measure!=='function'||typeof api?.sample!=='function'||typeof validDay!=='function'||!Number.isFinite(at))return {available:false,reason:'Fitness evidence is unavailable.'};
 const usable=id=>typeof id==='string'?!!id.trim()&&id.trim()===id:typeof id==='number'&&Number.isFinite(id)&&id!==0;
 const counts=new Map();for(const row of w.workouts){if(!row||typeof row!=='object'||Array.isArray(row))return {available:false,reason:'A workout needs review.'};if(usable(row.id)){const id=String(row.id);counts.set(id,(counts.get(id)||0)+1)}else if(!api.sample(row))return {available:false,reason:'A workout identifier needs review.'}}
 const sessionCounts=new Map();for(const row of w.sessions){if(!row||typeof row!=='object'||Array.isArray(row))return {available:false,reason:'Activity evidence needs review.'};if(usable(row.id)){const id=String(row.id);sessionCounts.set(id,(sessionCounts.get(id)||0)+1)}else if(!api.sample(row))return {available:false,reason:'An activity identifier needs review.'}}
 for(const row of w.sessions)if(!api.sample(row)&&sessionCounts.get(String(row.id))!==1)return {available:false,reason:'An activity identifier is shared.'};
 const linked=new Set();for(const row of w.workouts){
  if(api.sample(row))continue;if(counts.get(String(row.id))!==1||!validDay(row.date))return {available:false,reason:'A workout identifier or date needs review.'};
  if(row.sessionId!==null&&row.sessionId!==undefined&&row.sessionId!==''){
   if(!usable(row.sessionId)||sessionCounts.get(String(row.sessionId))!==1||linked.has(String(row.sessionId)))return {available:false,reason:'A linked workout needs review.'};
   const session=w.sessions.find(x=>usable(x.id)&&String(x.id)===String(row.sessionId));if(!session||api.sample(session)||session.status!=='finished'||!Number.isFinite(Number(session.endAt))||!Array.isArray(session.segments)||!session.segments.length||session.segments.some(part=>!part||!Number.isFinite(Number(part.start))||!Number.isFinite(Number(part.end))||Number(part.end)<Number(part.start)))return {available:false,reason:'A linked workout timer needs review.'};linked.add(String(row.sessionId));
  }
 }
 if(!['rolling','week'].includes(period))return {available:false,reason:'Fitness period needs review.'};
 const todayEnd=new Date(at);todayEnd.setHours(0,0,0,0);todayEnd.setDate(todayEnd.getDate()+1);const start=new Date(todayEnd);if(period==='week'){start.setDate(start.getDate()-1);start.setDate(start.getDate()-(start.getDay()+6)%7)}else start.setDate(start.getDate()-7);const end=new Date(start);end.setDate(end.getDate()+7);const today=key(at),from=key(start);
 let sessions,duration;try{sessions=api.measure({category:'fitness',unit:'sessions'},w,start.getTime(),end.getTime());duration=api.measure({category:'fitness',unit:'minutes'},w,start.getTime(),end.getTime())}catch(_){return {available:false,reason:'Fitness evidence is unavailable.'}}
 if(!sessions||sessions.unavailable||!Number.isFinite(sessions.value))return {available:false,reason:sessions?.src||'Fitness evidence needs review.'};
 const rows=[];for(let i=0;i<7;i++){const a=new Date(start);a.setDate(a.getDate()+i);const b=new Date(a);b.setDate(b.getDate()+1);const future=key(a)>today;if(future){rows.push({day:key(a),label:a.toLocaleDateString(undefined,{weekday:'short'}),value:null,future:true});continue}let count;try{count=api.measure({category:'fitness',unit:'sessions'},w,a.getTime(),b.getTime())}catch(_){}if(!count||count.unavailable||!Number.isFinite(count.value))return {available:false,reason:'Daily fitness evidence needs review.'};rows.push({day:key(a),label:a.toLocaleDateString(undefined,{weekday:'short'}),value:count.value,future:false})}
 const records=w.workouts.filter(row=>!api.sample(row)&&row.date>=from&&row.date<=today);
 return {available:true,sessions:sessions.value,duration:duration&&!duration.unavailable&&duration.records>0&&Number.isFinite(duration.rawMinutes)?duration.rawMinutes:null,durationCount:duration?.records||0,durationNeedsReview:!duration||!!duration.unavailable||!Number.isFinite(duration.rawMinutes),unknownDuration:duration?.unknownDuration||0,workouts:records.length,rows};
}
function fitnessGoal(w,at=Date.now()){
 const api=window.LifeOSGoalEvidenceV175,progress=window.LifeOSPersonalProgress;if(!Array.isArray(w?.goals)||typeof api?.goalIdentityState!=='function'||typeof api?.measurePeriod!=='function'||typeof progress?.goalPeriodState!=='function')return {kind:'review'};
 try{if(!api.goalIdentityState(w).ok)return {kind:'review'};const fitnessGoals=w.goals.filter(g=>g&&!api.sample(g)&&String(g.category||'').toLowerCase()==='fitness');if(fitnessGoals.some(g=>api.goalState(g)==='unknown'||api.goalState(g)==='active'&&!progress.goalPeriodState(g)?.ok))return {kind:'review'};const candidates=fitnessGoals.filter(g=>g.unit==='sessions'&&progress.goalPeriodState(g)?.period==='weekly'&&api.goalState(g)==='active');if(!candidates.length)return {kind:'none'};if(candidates.length!==1)return {kind:'multiple'};const goal=candidates[0],range=progress.localGoalPeriodForGoal(goal,at,0);if(!range)return {kind:'review'};const evidence=api.measurePeriod(goal,w,range.start,range.end),pace=progress.goalPace(goal,evidence,at);if(evidence.unavailable||!Number.isFinite(evidence.value)||!Number.isFinite(evidence.target)||evidence.target<=0||!['reached','on_pace','below_pace','no_evidence'].includes(pace.code))return {kind:'review'};return {kind:'goal',name:String(goal.name||'Fitness goal'),value:evidence.value,target:evidence.target,percent:Math.round(evidence.value/evidence.target*100)}}catch(_){return {kind:'review'}}
}
window.LifeOSFitnessEvidenceV1=Object.freeze({fitnessEvidence,fitnessGoal});
function fitness(w){
 const result=fitnessEvidence(w),x=$('lifeosFitnessDashboard');
 if(x&&!result.available)x.innerHTML='<h3>Fitness overview</h3><p class="lo9-muted">'+esc(result.reason)+' Original records remain unchanged; review the workout history.</p>';
 if(x&&result.available){
  const duration=result.duration===null?(result.durationNeedsReview?'Needs review':'Not recorded'):fmt(result.duration,' min');
  const stats=stat('Completed activity records · 7 days',result.sessions)+stat('Recorded duration',duration)+stat('Workout details saved',result.workouts);
  x.innerHTML='<h3>Fitness overview</h3><div class="lo9-grid">'+stats+'</div><h4>Completed activity evidence by day</h4>'+trend(result.rows)+
  '<p class="lo9-muted">Completed Track timers and workout records use the same evidence as Goals. Linked records count once. Recorded duration can include concurrent sessions'+(result.unknownDuration?'; '+result.unknownDuration+' workout duration(s) are unknown':'')+'. Unlogged activity is unknown.</p>';
 }
 history('fitnessList','Workout history · expand to view or delete');
}
function nutrition(w){
 if(window.lifeosNutritionV25UI){window.lifeosNutritionV25UI.render(w);history('mealList','Meal history · expand to view or delete');return}
 const entries=w.meals||[],today=entries.filter(x=>x.date===key(new Date())),known=(k)=>today.filter(x=>num(x[k])!==null),sum=(a,k)=>a.reduce((n,x)=>n+num(x[k]),0);
 const calories=known('calories'),protein=known('proteinGrams'),carbs=known('carbsGrams'),fat=known('fatGrams');
 const stats=stat('Meals logged today',today.length)+stat('Calories',calories.length?fmt(sum(calories,'calories'),' kcal'):'Unknown')+stat('Protein',protein.length?fmt(sum(protein,'proteinGrams'),' g'):'Unknown');
 const macros=stat('Carbs',carbs.length?fmt(sum(carbs,'carbsGrams'),' g'):'Unknown')+stat('Fat',fat.length?fmt(sum(fat,'fatGrams'),' g'):'Unknown')+stat('Calorie data',calories.length+' / '+today.length+' meals');
 const x=$('lifeosNutritionDashboard');if(x)x.innerHTML='<h3>Nutrition overview</h3><div class="lo9-grid">'+stats+macros+'</div><h4>Meals recorded during the last 7 days</h4>'+trend(week(day=>entries.filter(x=>x.date===day).length))+'<p class="lo9-muted">These are manually entered values; missing values are unknown, not zero. No calorie target or health conclusion is assumed.</p>';
 history('mealList','Meal history · expand to view or delete');
}
function pattern(w){
 const p=$('intelligencePanel');if(!p)return;let x=$('lo9PatternOverview');if(!x){x=document.createElement('section');x.id='lo9PatternOverview';x.className='lo-health-dashboard';p.insertBefore(x,p.querySelector('#analyzePatterns'))}
 const cut=Date.now()-28*86400000,all=(w.sessions||[]).filter(s=>s.status==='finished'&&s.endAt>=cut);
 const generated=all.filter(s=>s.seedBatch||s.source==='development-starter'),measured=all.filter(s=>s.precision==='measured'&&!s.seedBatch&&s.source!=='development-starter');
 const days=new Set(all.map(s=>key(s.endAt))).size,pct=all.length?Math.round(measured.length/all.length*100):0;
 x.innerHTML='<h3>Prediction evidence</h3><div class="lo9-grid">'+stat('Days with records',days+' / 28')+stat('Measured sessions',measured.length)+stat('Generated examples',generated.length)+'</div>'+bar(pct,100)+'<p class="lo9-muted">'+pct+'% measured non-generated sessions (record count). This is not a validated prediction-confidence score. Recommendations must be reviewed before approval.</p>';
 if(!p.querySelector('#lo9PatternDetails')){const d=document.createElement('details');d.id='lo9PatternDetails';d.className='lo9-log-details';d.innerHTML='<summary>Detailed evidence and analysis</summary>';const b=$('analyzePatterns'),r=$('patternResults');if(b)d.append(b);if(r)d.append(r);p.append(d)}
}
function refresh(){const w=read();if(!w)return;try{fitness(w);nutrition(w);pattern(w)}catch(e){console.warn('Optional health dashboard unavailable',e)}}
function init(){refresh();window.addEventListener('lifeos-health-record-changed',refresh);window.addEventListener('lifeos-v77-tracking-changed',refresh);document.addEventListener('submit',e=>{if(e.target.matches('#fitnessForm,#mealForm,#bodyMetricsForm'))setTimeout(refresh,150)});document.addEventListener('click',e=>{if(e.target.closest('[data-delete]'))setTimeout(refresh,150)});$('lifeosNavigation')?.addEventListener('click',()=>setTimeout(refresh,80));document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});setInterval(()=>{if(!document.hidden)refresh()},30000)}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();