/* LifeOS V253: cross-category, evidence-based activity analytics.
   Reads canonical tracking and confirmed detail records; does not edit sessions.
   Data completeness and source distinctions are intentional. */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.LifeOSActivityAnalyticsV253=api;})(typeof globalThis!=='undefined'?globalThis:this,function(root){
'use strict';
const DAY=86400000,MIN=60000;
const excluded=s=>!s||!!(s.seedBatch||s.assumed||s.isExample||s.developmentExample)||s.notes==='Synthetic Preview test record'||['development-starter','development-seed','assumed-demo','imported-example'].includes(s.source);
const finite=x=>typeof x==='number'&&Number.isFinite(x);
function category(s){
 const direct=(String(s?.activityDetailsV252?.category||'').trim()||String(s?.category||'').trim()).toLowerCase();
 const catalog=root.LifeOSActivityIntelligenceV251?.catalog||[];
 if(catalog.some(c=>c.id===direct))return direct;
 const labels={'prayer':'prayer','university':'study','study':'study','fitness':'fitness','nutrition':'nutrition','sleep':'sleep','quran & arabic':'quran','work & business':'work','business':'work','distraction':'distraction','other / review':'other','other':'other'};
 if(direct)return Object.prototype.hasOwnProperty.call(labels,direct)?labels[direct]:catalog.find(c=>c.title.toLowerCase()===direct)?.id||'other';
 const resolved=root.lifeosActivityClassification?.(s);
 if(resolved){
  const id=labels[String(resolved.group||'').toLowerCase()];
  if(id&&id!=='other')return id;
  // The shared classifier deliberately leaves unmatched or ambiguous names
  // for review. Do not reclassify them using a second vocabulary here.
  return 'other';
 }
 if(s?.activityType==='distraction')return 'distraction';
 return root.LifeOSActivityIntelligenceV251?.match?.(s?.name)?.id||'other';
}
function slices(s,from,to,at){
 const result=[];
 if(!Array.isArray(s?.segments))return result;
 for(const seg of s.segments){
  const start=Number(seg?.start),end=seg?.end==null&&s.status==='running'?at:Number(seg?.end);
  if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start)continue;
  const a=Math.max(start,from),b=Math.min(end,to,at);
  if(b>a)result.push([a,b]);
 }
 return result;
}
function unionMs(ranges){ranges.sort((a,b)=>a[0]-b[0]);let sum=0,left=null,right=null;for(const [a,b] of ranges){if(left===null){left=a;right=b}else if(a<=right)right=Math.max(right,b);else{sum+=right-left;left=a;right=b}}return sum+(left!==null?right-left:0)}
function percentage(values,predicate=x=>x===true){const known=values.filter(v=>v!==undefined&&v!==null&&v!=='');const yes=known.filter(predicate).length;return {known:known.length,yes,pct:known.length?Math.round(yes*100/known.length):null}}
function calculate(workspace,id,days=14,at=Date.now()){
 if(![7,14,30].includes(days))throw Error('Invalid date range.');
 const from=at-days*DAY;
 const sessions=(workspace?.sessions||[]).filter(s=>!excluded(s)&&category(s)===id&&s.status==='finished'&&finite(Number(s.startAt))&&Number(s.startAt)<=at&&Number(s.endAt||s.startAt)>=from);
 const daily=new Map(),ranges=[];let sumMs=0,prep=0,travel=0,documented=0;
 const details=[];
 for(const s of sessions){
  const pieces=slices(s,from,at,at);let ms=0;
  for(const pair of pieces){ranges.push(pair);ms+=pair[1]-pair[0]}
  sumMs+=ms;
  const day=new Date(s.startAt);day.setHours(0,0,0,0);
  const key=day.getTime(),entry=daily.get(key)||{start:key,ms:0,count:0};
  entry.ms+=ms;entry.count++;daily.set(key,entry);
  const d=s.activityDetailsV252||{};if(Object.keys(d).some(k=>k!=='updatedAt'))documented++;
  if(finite(d.preparationMinutes))prep+=d.preparationMinutes;
  if(finite(d.travelMinutes))travel+=d.travelMinutes;
  details.push({session:s,details:d,ms});
 }
 const trends=[];const base=new Date(at);base.setHours(0,0,0,0);
 for(let i=days-1;i>=0;i--){const d=new Date(base);d.setDate(d.getDate()-i);const e=daily.get(d.getTime());trends.push({date:d.toLocaleDateString(undefined,{month:'short',day:'numeric'}),ms:e?.ms||0,count:e?.count||0})}
 const metrics={},numeric=(key)=>details.map(x=>x.details[key]).filter(finite),numberSum=key=>numeric(key).reduce((a,b)=>a+b,0);
 const countKnown=key=>numeric(key).length;
 const bool=key=>percentage(details.map(x=>x.details[key]));
 const frequency=key=>{const map={};for(const x of details){const v=String(x.details[key]||'').trim();if(v)map[v]=(map[v]||0)+1}return Object.entries(map).sort((a,b)=>b[1]-a[1]).slice(0,5)};
 if(id==='prayer'){
   Object.assign(metrics,{onTime:bool('onTime'),congregation:bool('congregation'),mosque:bool('mosque'),firstRow:percentage(details.map(x=>['first','other'].includes(x.details.row)?x.details.row:null),x=>x==='first'),sunnahUnits:numberSum('sunnahUnits'),sunnahRecorded:countKnown('sunnahUnits'),prayers:frequency('prayerName')});
 }else if(id==='study'){
   Object.assign(metrics,{pages:numberSum('studyPages'),pagesRecorded:countKnown('studyPages'),subjects:frequency('studySubject'),focus:frequency('studyFocus')});
 }else if(id==='fitness'){
   Object.assign(metrics,{workoutTypes:frequency('workoutType'),setsRecorded:details.filter(x=>x.details.workoutSets).length,
    linkedWorkouts:(workspace?.workouts||[]).filter(w=>!excluded(w)&&Number(w.date?Date.parse(w.date):w.startAt)>=from&&Number(w.date?Date.parse(w.date):w.startAt)<=at).length});
 }else if(id==='nutrition'){Object.assign(metrics,{mealTypes:frequency('mealType'),notedMeals:details.filter(x=>x.details.mealNotes).length})}
 else if(id==='family'){Object.assign(metrics,{companions:frequency('familyWith')})}
 else if(id==='friends'){Object.assign(metrics,{activities:frequency('socialContext')})}
 else if(id==='distraction'){Object.assign(metrics,{causes:frequency('distractionCategory'),triggers:frequency('distractionTrigger')})}
 else if(id==='work'){Object.assign(metrics,{exceededSessions:details.filter(x=>finite(x.session.durationGuardV78?.targetMinutes)&&x.ms>x.session.durationGuardV78.targetMinutes*MIN).length,projects:frequency('workProject'),workQuality:frequency('workQuality'),breakMinutes:numberSum('workBreakMinutes')})}
 else if(id==='sleep'){Object.assign(metrics,{sleepQuality:frequency('sleepQuality'),interruptions:numberSum('sleepInterruptions')})}
 else if(id==='quran'){Object.assign(metrics,{quranPages:numberSum('quranPages'),quranPagesRecorded:countKnown('quranPages'),surahs:frequency('quranSurah'),revision:percentage(details.map(x=>x.details.quranRevision))})}
 else if(id==='reading'){Object.assign(metrics,{bookPages:numberSum('bookPages'),bookPagesRecorded:countKnown('bookPages'),books:frequency('bookTitle')})}
 else if(id==='chores'){Object.assign(metrics,{tasks:frequency('choresTask')})}
 else if(id==='errands'){Object.assign(metrics,{errands:frequency('errandsTask'),waitingMinutes:numberSum('waitingMinutes')})}
 else if(id==='travel'){Object.assign(metrics,{modes:frequency('travelMode'),purposes:frequency('travelPurpose')})}
 else if(id==='health'){Object.assign(metrics,{healthActivities:frequency('healthType')})}
 else if(id==='hobbies'){Object.assign(metrics,{hobbies:frequency('hobbyType'),projects:frequency('hobbyProgress')})}
 else if(id==='outdoors'){Object.assign(metrics,{distanceKm:numberSum('distanceKm'),places:frequency('outdoorPlace')})}
 else if(id==='volunteer'){Object.assign(metrics,{causes:frequency('volunteerCause')})}
 const activeDays=trends.filter(x=>x.count).length,uniqueMs=unionMs(ranges);
 return {id,days,sessions:sessions.length,finishedCount:sessions.length,activeDays,trackedMs:sumMs,uniqueMs,averagePerActiveDayMs:activeDays?sumMs/activeDays:0,averagePerCalendarDayMs:sumMs/days,
 averageSessionMs:sessions.length?sumMs/sessions.length:0,preparationMinutes:prep,travelMinutes:travel,detailsConfirmed:documented,detailsCoverage:sessions.length?Math.round(100*documented/sessions.length):null,trends,metrics};
}
const fmt=ms=>{const min=Math.round(ms/MIN);return Math.floor(min/60)+'h '+String(min%60).padStart(2,'0')+'m'};
function categoryGoals(workspace,id,engine=root.LifeOSGoalEvidenceV175,catalog=root.LifeOSActivityIntelligenceV251){
 const rows=engine?.rows?.(workspace);
 let identities;try{identities=engine?.goalIdentityState?.(workspace)}catch(_){}if(!Array.isArray(rows)||!identities?.ok)return {available:false,items:[]};
 const list=[];
 for(const row of rows){
  const g=row?.g||{};if(engine.sample?.(g))continue;const state=engine.goalState?.(g)??'unknown',rule=String(g.category||'').toLowerCase(),match=String(g.match||'').trim();
  if(state==='unknown')return {available:false,items:[]};
  if(state!=='active')continue;
  let relevant=false;
  if(rule==='fitness'&&id==='fitness')relevant=true;
  else if(rule==='meals'&&id==='nutrition')relevant=true;
  else if(match&&catalog?.match?.(match)?.id===id)relevant=true;
  else if(match&&catalog?.normalize?.(match)===id)relevant=true;
  else if(id==='study'&&/^stud(y|ying|ied)?$/i.test(match))relevant=true;
  if(!relevant)continue;
  const actual=Number(row?.cur?.value),target=Number(row?.t);
  if(!Number.isFinite(target)||target<=0)continue;
  const assessment=engine.assessGoal?.(row);if(assessment?.code==='not_started')continue;if(!assessment||!['reached','on_pace','below_pace','no_evidence'].includes(assessment.code)||!Number.isFinite(actual)||actual<0)return {available:false,items:[]};
  list.push({title:String(g.name||'Goal').slice(0,80),actual,target,ratio:Math.max(0,actual/target),unit:String(engine?.unit?.(g)||'').slice(0,30),period:engine?.periodWord?.(g)||({daily:'day',weekly:'week',monthly:'month'})[g.goalPeriodV1||'weekly']||'period',records:Number(row?.cur?.records)||0});
 }
 return {available:true,items:list};
}
function mount(){
 const doc=root.document;if(!doc||doc.getElementById('lo253-activity-analytics'))return;
 const routines=doc.getElementById('personalActivityPanel'),fitness=doc.getElementById('lifeosFitnessDashboard');
 const host=routines||fitness;if(!host)return;
 const box=doc.createElement('section');box.id='lo253-activity-analytics';box.className='panel';
 box.style.cssText='border:1px solid #477e96;background:#11273c;max-width:100%';
 const h=doc.createElement('h2');h.textContent='My Life · Activity intelligence';box.append(h);
 const desc=doc.createElement('p');desc.className='sub';desc.textContent='Explore each activity independently, then compare trends. Only confirmed tracking is counted. Unknown details remain unknown.';box.append(desc);
 const controls=doc.createElement('div');controls.className='row';
 const select=doc.createElement('select');select.id='lo253-category';select.className='field';select.style.cssText='flex:1;min-width:180px;max-width:420px';
 const catalog=root.LifeOSActivityIntelligenceV251?.catalog||[];
 for(const item of catalog){const option=doc.createElement('option');option.value=item.id;option.textContent=item.title;select.append(option)}
 const period=doc.createElement('select');period.className='field';period.style.cssText='width:115px';for(const n of [7,14,30]){const o=doc.createElement('option');o.value=n;o.textContent=n+' days';period.append(o)}period.value='14';controls.append(select,period);box.append(controls);
 const status=doc.createElement('p');status.className='sub';status.setAttribute('role','status');box.append(status);
 const overview=doc.createElement('div');overview.id='lo253-all-overview';overview.style.cssText='display:grid;gap:7px;margin:12px 0 18px';box.append(overview);
 const goalCard=doc.createElement('section');goalCard.id='lo258-category-goals';goalCard.className='lo258-goal-card';box.append(goalCard);
 const kpis=doc.createElement('div');kpis.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:9px';box.append(kpis);
 const chart=doc.createElement('div');chart.style.cssText='display:flex;align-items:end;gap:3px;height:135px;padding:12px 4px 2px;border-bottom:1px solid #6886a3;margin:14px 0';chart.setAttribute('role','img');box.append(chart);
 const details=doc.createElement('div');details.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(175px,1fr));gap:9px';box.append(details);
 const foot=doc.createElement('p');foot.className='sub';foot.textContent='Summed tracked time may include simultaneous activities. Unique time removes overlap within this category. Preparation and travel are separately reported and are not added to the activity total.';box.append(foot);
 function stat(parent,label,value,sub=''){
  const card=doc.createElement('div');card.style.cssText='padding:12px;background:#1c3651;border:1px solid #355978;border-radius:13px;min-width:0';
  const strong=doc.createElement('strong');strong.style.cssText='display:block;font-size:22px;font-variant-numeric:tabular-nums';strong.textContent=String(value);
  const title=doc.createElement('span');title.style.cssText='display:block;font-size:12px;color:#c3d9ea';title.textContent=label;card.append(strong,title);
  if(sub){const p=doc.createElement('small');p.textContent=sub;p.style.color='#93b2c9';card.append(p)}parent.append(card);
 }
 function render(){
  const data=root.lifeosReadOnlyWorkspace?.();if(!data){status.textContent='Activity records unavailable.';return}
  const report=calculate(data,select.value,Number(period.value));kpis.replaceChildren();details.replaceChildren();chart.replaceChildren();overview.replaceChildren();
  const totals=catalog.map(c=>({title:c.title,id:c.id,stats:calculate(data,c.id,Number(period.value))})).filter(x=>x.stats.sessions>0).sort((a,b)=>b.stats.trackedMs-a.stats.trackedMs).slice(0,6);
  const heading=doc.createElement('strong');heading.textContent='Your activity mix · top tracked categories';overview.append(heading);
  if(!totals.length){const p=doc.createElement('small');p.textContent='No completed sessions in this period.';overview.append(p)}
  for(const item of totals){
   const row=doc.createElement('button');row.type='button';row.style.cssText='display:grid;grid-template-columns:minmax(105px,1fr) 2fr auto;align-items:center;gap:8px;border:0;border-radius:8px;background:#193650;color:#eef8ff;text-align:left;padding:7px 9px;min-height:42px';
   const label=doc.createElement('span');label.textContent=item.title;label.style.cssText='font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap';row.append(label);
   const track=doc.createElement('span');track.style.cssText='height:10px;border-radius:7px;background:#314f6b;overflow:hidden';
   const bar=doc.createElement('span');bar.style.cssText='display:block;height:100%;width:'+Math.round(100*item.stats.trackedMs/totals[0].stats.trackedMs)+'%;background:#6accc6;border-radius:7px';track.append(bar);row.append(track);
   const value=doc.createElement('span');value.textContent=fmt(item.stats.trackedMs);value.style.fontSize='12px';row.append(value);
   row.onclick=()=>{select.value=item.id;render()};overview.append(row);
  }
  const categoryGoal=categoryGoals(data,select.value);
  goalCard.replaceChildren();
  const title=doc.createElement('div');title.className='lo258-goal-head';
  const name=doc.createElement('strong');name.textContent='Your '+(catalog.find(x=>x.id===select.value)?.title||'activity')+' goals';title.append(name);
  const openGoal=doc.createElement('button');openGoal.className='lo258-goal-link';openGoal.type='button';openGoal.textContent='Open Goals';
  openGoal.onclick=()=>doc.querySelector('#lifeosNavigation button[data-view="goals"]')?.click();
  title.append(openGoal);goalCard.append(title);
  if(!categoryGoal.available){
   const p=doc.createElement('p');p.className='sub';p.textContent='Detailed goal comparison is unavailable until existing goal evidence is ready.';goalCard.append(p);
  }else if(!categoryGoal.items.length){
   const p=doc.createElement('p');p.className='sub';p.textContent='No measurable goals linked to this category yet. Set a target in Goals to compare progress here.';goalCard.append(p);
  }else for(const item of categoryGoal.items.slice(0,4)){
   const row=doc.createElement('div');row.className='lo258-goal-row';
   const heading=doc.createElement('div');heading.className='lo258-goal-line';
   const label=doc.createElement('span');label.textContent=item.title;
   const value=doc.createElement('strong');value.textContent=(Math.round(item.actual*10)/10)+' / '+(Math.round(item.target*10)/10)+' '+item.unit+' / '+item.period;
   heading.append(label,value);row.append(heading);
   const track=doc.createElement('div');track.className='lo258-goal-rail';
   const bar=doc.createElement('div');bar.className='lo258-goal-fill';bar.style.width=Math.min(100,Math.round(item.ratio*100))+'%';track.append(bar);row.append(track);
   const note=doc.createElement('small');note.textContent=item.records+' qualifying records';row.append(note);goalCard.append(row);
  }
  status.textContent=report.sessions+' finished sessions · '+report.detailsConfirmed+' with saved activity details ('+(report.detailsCoverage??'—')+'% completeness).';
  stat(kpis,'Tracked time',fmt(report.trackedMs));
  stat(kpis,'Finished sessions',report.sessions);
  stat(kpis,'Average per session',fmt(report.averageSessionMs));
  stat(kpis,'Days active',report.activeDays+'/'+report.days);
  stat(kpis,'Average per calendar day',fmt(report.averagePerCalendarDayMs));
  stat(kpis,'Preparation / travel',report.preparationMinutes+' / '+report.travelMinutes+' min');
  const top=Math.max(MIN,...report.trends.map(x=>x.ms));
  let chartLabel=doc.getElementById('lo255-chart-label');
  if(!chartLabel){chartLabel=doc.createElement('p');chartLabel.id='lo255-chart-label';chartLabel.className='lo255-chart-label';chart.before(chartLabel)}
  chartLabel.textContent='Tracked time by day · '+report.days+' days';
  for(const [i,day] of report.trends.entries()){
   const item=doc.createElement('div');item.style.cssText='flex:1;min-width:0;height:'+Math.max(2,Math.round(day.ms/top*100))+'%;background:linear-gradient(#79d3ca,#4f8ce0);border-radius:5px 5px 0 0;position:relative';
   item.title=day.date+' · '+fmt(day.ms)+' · '+day.count+' sessions';item.setAttribute('aria-label',item.title);chart.append(item);
  }
  chart.setAttribute('aria-label','Daily tracked activity time over '+report.days+' days');
  let axis=doc.getElementById('lo255-chart-axis');if(!axis){axis=doc.createElement('div');axis.id='lo255-chart-axis';axis.className='lo255-chart-axis';chart.after(axis)}
  axis.replaceChildren();for(const day of [report.trends[0],report.trends[Math.floor((report.trends.length-1)/2)],report.trends[report.trends.length-1]]){const a=doc.createElement('span');a.textContent=day?.date||'';axis.append(a)}
  const m=report.metrics;
  const missing=[];
  const ratio=(key,label)=>{const x=m[key];if(!x)return;
   if(x.known>0)stat(details,label,x.pct+'%',x.yes+' of '+x.known+' confirmed answers');
   else missing.push(label);
  };
  for(const [key,label] of [['onTime','On time'],['congregation','In congregation'],['mosque','At mosque'],['firstRow','First row']])ratio(key,label);
  ratio('revision','Quran revision');
  if(report.sessions&&m.sunnahRecorded===0)missing.push('Sunnah units');
  if(report.sessions&&m.pagesRecorded===0)missing.push('Study pages / questions');
  if(report.sessions&&m.quranPagesRecorded===0)missing.push('Quran pages');
  if(report.sessions&&m.bookPagesRecorded===0)missing.push('Book pages');
  if(missing.length&&report.sessions){
   const prompt=doc.createElement('div');prompt.className='lo255-missing-data';
   const title=doc.createElement('strong');title.textContent='Add details to unlock insights';prompt.append(title);
   const p=doc.createElement('p');p.className='sub';p.textContent=missing.join(', ')+' cannot be calculated yet. Review a completed activity to record these details.';prompt.append(p);
   const b=doc.createElement('button');b.type='button';b.className='btn outline';b.textContent='Review an activity';
   b.onclick=()=>root.dispatchEvent(new CustomEvent('lifeos-v255-open-review',{detail:{category:select.value}}));
   prompt.append(b);details.append(prompt);
  }
  for(const [key,label] of [['sunnahUnits','Sunnah units'],['pages','Study pages/questions'],['linkedWorkouts','Workout entries'],['setsRecorded','Sessions with sets'],['notedMeals','Meals with details'],['exceededSessions','Exceeded duration sessions'],['quranPages','Quran pages'],['bookPages','Book pages'],['interruptions','Sleep interruptions'],['breakMinutes','Work break minutes'],['waitingMinutes','Waiting minutes'],['distanceKm','Distance (km)']])
   if(m[key]!==undefined&&!(key==='sunnahUnits'&&m.sunnahRecorded===0)&&!(key==='pages'&&m.pagesRecorded===0)&&!(key==='quranPages'&&m.quranPagesRecorded===0)&&!(key==='bookPages'&&m.bookPagesRecorded===0))stat(details,label,m[key],key==='sunnahUnits'?m.sunnahRecorded+' sessions with sunnah records':key==='pages'?m.pagesRecorded+' sessions with page records':'');
  for(const [key,label] of [['prayers','Prayer types'],['subjects','Study subjects'],['focus','Focus quality'],['workoutTypes','Workout types'],['mealTypes','Meal types'],['companions','Family members'],['activities','Social activities'],['causes','Distraction types'],['triggers','Distraction triggers'],['projects','Projects and progress'],['workQuality','Work quality'],['sleepQuality','Sleep quality'],['surahs','Surahs'],['books','Books'],['tasks','Household tasks'],['errands','Errands'],['modes','Travel modes'],['purposes','Travel purposes'],['healthActivities','Self-care'],['hobbies','Hobbies'],['places','Outdoor places']])
   if(m[key]?.length)stat(details,label,m[key].map(([name,n])=>name+' ('+n+')').join(' · '));
  if(!report.sessions){stat(details,'Data confidence','No finished sessions','Start and finish activities to build this dashboard.')}
 }
 root.addEventListener?.('lifeos-v257-open-category',e=>{
  const target=String(e.detail?.id||'');
  if(!catalog.some(x=>x.id===target))return;
  select.value=target;render();
  const navigate=doc.querySelector('#lifeosNavigation button[data-view="life"]');if(!navigate)return;navigate.click();
  // The My Life hub now opens first. Explicitly enter its preserved detailed
  // overview so the requested category is visible instead of behind the hub.
  root.LifeOSLifeNavigationV76?.choose?.('overview');
  root.setTimeout?.(()=>{if(doc.body.dataset.lifeosView==='life'&&doc.body.dataset.mlv1Pane==='legacy')box.scrollIntoView({behavior:'smooth',block:'start'})},110);
 });
 select.addEventListener('change',render);period.addEventListener('change',render);
 root.addEventListener?.('lifeos-v77-tracking-changed',render);
 doc.addEventListener('submit',e=>{if(e.target?.id==='goalForm')root.setTimeout?.(render,80)});
 doc.addEventListener('click',e=>{if(e.target?.closest?.('#goalList [data-delete]'))root.setTimeout?.(render,80)});
 doc.addEventListener('visibilitychange',()=>{if(!doc.hidden)render()});
 host.before(box);render();
}
if(root.document&&!root.document.getElementById('lo254-script')){
 const load=()=>{
  if(root.document.getElementById('lo254-script'))return;
  if(!root.document.getElementById('lo254-style')){
   const style=root.document.createElement('link');style.id='lo254-style';style.rel='stylesheet';style.href='/personal_ux_consolidation_v254.css?v=261';root.document.head.appendChild(style);
  }
  const script=root.document.createElement('script');script.id='lo254-script';script.src='/personal_ux_consolidation_v254.js?v=v1-goal-future-period-1';script.defer=true;root.document.head.appendChild(script);
 };
 if(root.document.readyState==='loading')root.document.addEventListener('DOMContentLoaded',load,{once:true});else load();
}
if(root.document){const init=()=>{mount();root.setTimeout?.(mount,1000)};if(root.document.readyState==='loading')root.document.addEventListener('DOMContentLoaded',init,{once:true});else init();}
return {category,slices,unionMs,percentage,calculate,categoryGoals,mount};
});
