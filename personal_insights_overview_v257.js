/* LifeOS V257: concise cross-category Insights overview.
 * Read-only: canonical tracked sessions, explicit goal evidence and plan links.
 * No inferred goal completion or unlogged-time classification. */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.LifeOSInsightsV257=api;})(typeof globalThis!=='undefined'?globalThis:this,function(root){
'use strict';
const DAY=86400000, MIN=60000;
const sample=x=>!!(x?.seedBatch||x?.assumed||x?.isExample||x?.developmentExample)||x?.notes==='Synthetic Preview test record'||['development-starter','development-seed','assumed-demo','imported-example'].includes(x?.source);
const money=x=>Math.round(x*10)/10;
const fmt=ms=>{if(ms>0&&ms<MIN)return ms<1000?'<1s':Math.round(ms/1000)===60?'1m':Math.round(ms/1000)+'s';const m=Math.round(Math.max(0,ms)/MIN);return m<60?m+'m':Math.floor(m/60)+'h'+(m%60?' '+String(m%60).padStart(2,'0')+'m':'')};
function rangeSummary(workspace,days=7,at=Date.now(),engine=root.LifeOSActivityAnalyticsV253){
 if(![7,14,30].includes(days))throw Error('Select 7, 14 or 30 days.');
 const source=root.LifeOSActivityIntelligenceV251?.catalog,unavailable={available:false,days,all:[],totalMs:null,top:[],categories:null};
 if(!Array.isArray(source)||!source.length||typeof engine?.calculate!=='function'||typeof root.lifeosActivityClassification!=='function')return unavailable;
 const catalog=source.some(item=>item.id==='other')?source:[...source,{id:'other',title:'Other / review'}];
 const out=[];
 try{for(const c of catalog){const result=engine.calculate(workspace,c.id,days,at);if(!result||!Number.isFinite(result.sessions)||result.sessions<0||!Number.isFinite(result.trackedMs)||result.trackedMs<0)return unavailable;if(result.sessions)out.push({id:c.id,title:c.title,count:result.sessions,ms:result.trackedMs,activeDays:result.activeDays,detailsCoverage:result.detailsCoverage})}}catch(_){return unavailable}
 out.sort((a,b)=>b.ms-a.ms);
 const totalMs=out.reduce((sum,v)=>sum+v.ms,0);
 return {available:true,days,all:out,totalMs,top:out.slice(0,5),categories:out.length};
}
function goalsSummary(workspace,engine=root.LifeOSGoalEvidenceV175){
 const rows=engine?.rows?.(workspace);
 let identities;try{identities=engine?.goalIdentityState?.(workspace)}catch(_){}if(!Array.isArray(rows)||!identities?.ok)return {available:false,rows:[],reason:'Goal identities or evidence need review. Saved records are unchanged.'};
 const output=[];
 for(const r of rows){
  const g=r?.g||{};if(engine.sample?.(g))continue;const state=engine.goalState?.(g)??'unknown';
  if(state==='unknown')return {available:false,rows:[],reason:'Some goal statuses need review. Saved records are unchanged.'};
  if(state!=='active')continue;
  const title=String(g.name||'Goal');
  const target=Number(r?.t),actual=Number(r?.cur?.value);
  if(!Number.isFinite(target)||target<=0)continue;
  const assessment=engine.assessGoal?.(r);if(assessment?.code==='not_started')continue;if(!assessment||!['reached','on_pace','below_pace','no_evidence'].includes(assessment.code)||!Number.isFinite(actual)||actual<0)return {available:false,rows:[],reason:'Some goal rules or evidence need review. Saved records are unchanged.'};
  output.push({title,target,actual,ratio:Math.max(0,actual/target),unit:String(engine?.unit?.(r.g)||'').slice(0,40),period:engine?.periodWord?.(r.g)||({daily:'day',weekly:'week',monthly:'month'})[r.g.goalPeriodV1||'weekly']||'period',records:Number(r.cur?.records)||0,excluded:Number(r.cur?.excluded)||0});
 }
 return {available:true,rows:output};
}
function planSummary(workspace,days=7,at=Date.now(),analytics=root.LifeOSUnifiedAnalytics){
 const from=at-days*DAY,to=at+days*DAY;
 const allPlans=Array.isArray(workspace?.schedule)?workspace.schedule:[];
 const stamp=value=>{if(!(typeof value==='number'||typeof value==='string'&&value.trim()))return null;const n=Number(value);return Number.isFinite(n)&&Number.isFinite(new Date(n).getTime())?n:null};
 let planTimesUnavailable=false;try{
  if(workspace?.schedule!==undefined&&!Array.isArray(workspace.schedule))throw Error('Schedule unavailable');
  const active=allPlans.filter(p=>p&&typeof p==='object'&&!Array.isArray(p)&&!['cancelled','skipped','deleted'].includes(String(p.status||'').trim().toLowerCase()));
  const isRoutine=p=>typeof p.idealProposalId==='string'&&!!p.idealProposalId.trim();
  const locallyUnplaced=active.filter(p=>{const start=stamp(p.startAt),end=stamp(p.endAt);return start===null||end===null||end<=start});
  const unplaced=typeof analytics?.unplacedPlans==='function'?analytics.unplacedPlans(workspace):locallyUnplaced;
  const routines=typeof analytics?.unplacedRoutinePlans==='function'?analytics.unplacedRoutinePlans(workspace):active.filter(isRoutine);
  if(!Array.isArray(unplaced)||!Array.isArray(routines))throw Error('Plan time validation unavailable');
  planTimesUnavailable=locallyUnplaced.length>0||unplaced.length>0||routines.length>0;
 }catch(_){planTimesUnavailable=true}
 const plans=allPlans.filter(p=>{if(!p||sample(p)||['cancelled','skipped','deleted'].includes(String(p.status||'').trim().toLowerCase()))return false;const start=stamp(p.startAt),end=stamp(p.endAt);return start!==null&&end!==null&&end>start&&start>=from&&start<=to});
 const past=plans.filter(p=>Number(p.startAt)<=at);
 const ids=new Map();for(const p of allPlans)if(p?.id!=null&&String(p.id).trim()){const id=String(p.id);ids.set(id,(ids.get(id)||0)+1)}
 const uniquePlan=p=>{const id=p?.id,usable=typeof id==='string'?!!id.trim():typeof id==='number'&&Number.isFinite(id)&&id!==0;return usable&&ids.get(String(id))===1};
 let index=null,confirmationUnavailable=planTimesUnavailable;try{index=analytics?.planLinkIndex?.(workspace)||null}catch(_){/* Fail closed below for referenced links. */}
 const confirmed=past.filter(p=>{
  if(!uniquePlan(p)){confirmationUnavailable=true;return false}
  const audit=Array.isArray(p.planOutcomeAuditV1)?p.planOutcomeAuditV1:[],last=audit.at(-1),reopened=last?.action==='commitment-reopen'&&p.status==='planned';
  const missingOutcome=(typeof analytics?.routineConfirmationState!=='function'&&last?.action==='routine-confirm')||(typeof analytics?.commitmentConfirmationState!=='function'&&!reopened&&audit.some(entry=>entry?.action==='commitment-confirm'));
  let routine=null,manual=null,link=null;
  try{routine=analytics?.routineConfirmationState?.(p,at);manual=analytics?.commitmentConfirmationState?.(p,at);link=index?.inspect(p)}catch(_){confirmationUnavailable=true;return false}
  const missingLink=!link&&p.sessionId!=null&&p.sessionId!=='',invalidLink=link&&!['none','activity-only','linked','ambiguous'].includes(link.status);
  if(missingOutcome||missingLink||invalidLink||(link?.status==='linked'&&!link.session))confirmationUnavailable=true;
  const session=link?.status==='linked'?link.session:null;
  const realSession=session&&!sample(session)&&!session.assumed&&!session.isExample&&!session.developmentExample&&session.status==='finished';
  const explicit=['completed','finished'].includes(p.status)&&routine!=='stale'&&manual!=='stale'&&!missingOutcome;
  return explicit||!!realSession;
 });
 const future=plans.filter(p=>Number(p.startAt)>at);
 const affected=new Set();
 for(let i=0;i<future.length;i++)for(let j=i+1;j<future.length;j++)if(Number(future[i].startAt)<Number(future[j].endAt)&&Number(future[j].startAt)<Number(future[i].endAt)){affected.add(String(future[i].id));affected.add(String(future[j].id))}
 return {past:planTimesUnavailable?null:past.length,confirmed:confirmationUnavailable?null:confirmed.length,unverified:confirmationUnavailable?null:past.length-confirmed.length,confirmationUnavailable,planTimesUnavailable,upcoming:planTimesUnavailable?null:future.length,conflicts:planTimesUnavailable?null:affected.size};
}
function recommendation(report,goals,plan){
 const result=[];
 if(report.available===false)result.push({tone:'warning',title:'Category insights unavailable',body:'Category totals could not be calculated. Your records are unchanged.'});
 if(plan.conflicts)result.push({tone:'warning',title:'Plan overlap needs review',body:plan.conflicts+' upcoming plans are involved in a time conflict. Review before changing any plans.'});
 if(plan.confirmationUnavailable)result.push({tone:'warning',title:'Plan confirmations unavailable',body:'Some saved plan times, identifiers, links or confirmations could not be verified. Your records are unchanged.'});
 else if(plan.unverified)result.push({tone:'neutral',title:'Confirm planned activities',body:plan.unverified+' past plans need confirmation. Their outcome is unknown; they are not assumed missed.'});
 const incomplete=report.all.filter(v=>v.count>=2&&v.detailsCoverage<50).sort((a,b)=>b.count-a.count)[0];
 if(incomplete)result.push({tone:'neutral',title:'Improve '+incomplete.title+' insights',body:'Only '+incomplete.detailsCoverage+'% of its recorded sessions have details. Review a session for richer analytics.',category:incomplete.id});
 const shortfall=goals.rows.filter(v=>v.ratio<1).sort((a,b)=>a.ratio-b.ratio)[0];
 if(shortfall)result.push({tone:'neutral',title:'Goal progress: '+shortfall.title,body:money(shortfall.actual)+' / '+money(shortfall.target)+' '+shortfall.unit+' recorded against your existing target.'});
 return result.slice(0,3);
}
function mount(){
 const doc=root.document,host=doc?.getElementById('analyticsPanel');
 if(!host||doc.getElementById('lo257-insights'))return;
 const panel=doc.createElement('section');panel.id='lo257-insights';panel.className='lo257-panel';
 const header=doc.createElement('div');header.className='lo257-title';
 const h=doc.createElement('h2');h.textContent='Your life, in perspective';const period=doc.createElement('select');period.className='field';period.setAttribute('aria-label','Insights time period');
 for(const n of [7,14,30]){const opt=doc.createElement('option');opt.value=n;opt.textContent=n+' days';period.append(opt)}period.value='7';
 header.append(h,period);panel.append(header);
 const note=doc.createElement('p');note.className='lo257-sub';note.textContent='Recorded activities, verified plans and your existing goals—kept separate.';panel.append(note);
 const stats=doc.createElement('div');stats.className='lo257-stats';panel.append(stats);
 const mix=doc.createElement('section');mix.className='lo257-section';mix.id='lo257-category-list';mix.append(document.createElement('h3'));mix.querySelector('h3').textContent='Where your tracked time went';panel.append(mix);
 const goal=doc.createElement('section');goal.className='lo257-section';goal.append(doc.createElement('h3'));goal.querySelector('h3').textContent='Goals · progress against targets';
 const goalNote=doc.createElement('p');goalNote.className='lo257-sub';goalNote.textContent='Each goal uses its existing configured measurement period, independently of the activity filter above.';goal.append(goalNote);panel.append(goal);
 const advice=doc.createElement('section');advice.className='lo257-section';advice.append(doc.createElement('h3'));advice.querySelector('h3').textContent='Worth reviewing';panel.append(advice);
 const foot=doc.createElement('p');foot.className='lo257-foot';foot.textContent='Finished category time may overlap; supported example markers are excluded from category and plan totals. Track History opens all time and may include examples. Unknown time is never classified as distraction. Goal comparisons use the existing goal-evidence rules.';panel.append(foot);
 const create=(tag,cls,content)=>{const el=doc.createElement(tag);el.className=cls;if(content!==undefined)el.textContent=content;return el};
 const openCategory=id=>{if(id==='other'){if(!root.lifeosTrackOpenCategoryHistory?.('Other / review')){const message=create('p','lo257-empty','Track History is unavailable. Your records are unchanged.');mix.append(message)}return}root.dispatchEvent(new CustomEvent('lifeos-v257-open-category',{detail:{id}}))};
 let allCategories=false;
 function statistic(label,value){const box=create('div','lo257-stat');box.append(create('strong','',value),create('span','',label));stats.append(box)}
 function paint(){
  const w=root.lifeosReadOnlyWorkspace?.();if(!w)return;
  const days=Number(period.value),data=rangeSummary(w,days),goals=goalsSummary(w),plans=planSummary(w,days);
  stats.replaceChildren();statistic('Finished category time',data.available?fmt(data.totalMs):'Unavailable');statistic('Active categories',data.available?String(data.categories):'Unavailable');statistic('Verified past plans',plans.confirmationUnavailable?'Unavailable':plans.confirmed+' / '+plans.past);
  [...mix.children].slice(1).forEach(e=>e.remove());[...goal.children].slice(2).forEach(e=>e.remove());[...advice.children].slice(1).forEach(e=>e.remove());
  if(!data.available)mix.append(create('p','lo257-empty','Category totals are unavailable. Your records are unchanged.'));
  else if(!data.top.length)mix.append(create('p','lo257-empty','No finished tracked sessions in this period.'));
  for(const row of (allCategories?data.all:data.top)){
   const b=create('button','lo257-mix-row');b.type='button';
   b.append(create('span','lo257-label',row.title));
   const rail=create('span','lo257-rail'),fill=create('span','lo257-fill');fill.style.width=(data.top[0].ms?Math.round(row.ms/data.top[0].ms*100):0)+'%';rail.append(fill);b.append(rail,create('strong','lo257-value',fmt(row.ms)));
   if(row.id==='other')b.setAttribute('aria-label','Review Other / review in Track History, '+fmt(row.ms));
   b.onclick=()=>openCategory(row.id);mix.append(b);
  }
  if(data.all.length>data.top.length){const button=create('button','lo257-inline-link',allCategories?'Show fewer categories':'Show '+(data.all.length-data.top.length)+' more categories');button.type='button';button.dataset.lo257Categories='';button.setAttribute('aria-controls',mix.id);button.setAttribute('aria-expanded',String(allCategories));button.onclick=()=>{allCategories=!allCategories;paint();mix.querySelector('[data-lo257-categories]')?.focus({preventScroll:true})};mix.append(button)}
  if(!goals.available)goal.append(create('p','lo257-empty',goals.reason));
  else if(!goals.rows.length)goal.append(create('p','lo257-empty','No measurable goals configured yet.'));
  for(const row of goals.rows.slice(0,5)){
   const item=create('div','lo257-goal');
   const top=create('div','lo257-goal-head');top.append(create('strong','',row.title),create('span','',money(row.actual)+' / '+money(row.target)+' '+row.unit+' / '+row.period));item.append(top);
   const rail=create('div','lo257-goal-rail'),fill=create('div','lo257-goal-fill');fill.style.width=Math.min(100,row.ratio*100)+'%';rail.append(fill);item.append(rail);
   const meta=create('small','',row.records+' qualifying records'+(row.excluded?' · '+row.excluded+' excluded examples':''));item.append(meta);goal.append(item);
  }
  const next=recommendation(data,goals,plans);
  if(!next.length)advice.append(create('p','lo257-empty','Nothing needs immediate review based on the available records.'));
  for(const item of next){
   const card=create('div','lo257-recommendation');card.append(create('strong','',item.title),create('p','',item.body));
   if(item.category){const button=create('button','lo257-inline-link','Review '+item.title.replace('Improve ','').replace(' insights',''));button.type='button';button.onclick=()=>openCategory(item.category);card.append(button)}
   advice.append(card);
  }
 }
 period.onchange=paint;root.addEventListener?.('lifeos-v77-tracking-changed',paint);root.addEventListener?.('lifeos-goal-changed',paint);
 doc.addEventListener('submit',e=>{if(e.target?.id==='goalForm')root.setTimeout?.(paint,80)});
 doc.addEventListener('click',e=>{if(e.target?.closest?.('#goalList [data-delete]'))root.setTimeout?.(paint,80)});
 root.addEventListener?.('lifeos-v65-plan-committed',paint);
 doc.addEventListener('visibilitychange',()=>{if(!doc.hidden)paint()});
 host.prepend(panel);
 if(!doc.getElementById('lo257-other-reports')){
  const extras=doc.createElement('details');extras.id='lo257-other-reports';extras.className='lo255-legacy-report';
  const summary=doc.createElement('summary');summary.textContent='Open detailed analytics and supporting reports';extras.append(summary);
  for(const child of [...host.children])if(child!==panel&&child!==extras)extras.append(child);
  host.append(extras);
 }
 paint();
}
if(root.document&&!root.document.getElementById('lo259-script')){
 const load=()=>{
  if(root.document.getElementById('lo259-script'))return;
  if(!root.document.getElementById('lo259-style')){
   const css=root.document.createElement('link');css.id='lo259-style';css.rel='stylesheet';css.href='/personal_goal_setup_v259.css?v=260';root.document.head.appendChild(css);
  }
  const js=root.document.createElement('script');js.id='lo259-script';js.src='/personal_goal_setup_v259.js?v=v1-goal-period-1';js.defer=true;root.document.head.appendChild(js);
 };
 if(root.document.readyState==='loading')root.document.addEventListener('DOMContentLoaded',load,{once:true});else load();
}
if(root.document){const start=()=>{mount();root.setTimeout?.(mount,900)};if(root.document.readyState==='loading')root.document.addEventListener('DOMContentLoaded',start,{once:true});else start()}
return {rangeSummary,goalsSummary,planSummary,recommendation,mount};
});
