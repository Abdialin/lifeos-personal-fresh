/* Read-only Insights Review evidence. Source records and schedules are never changed. */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.LifeOSInsightsReviewV1=api;})(typeof globalThis!=='undefined'?globalThis:this,function(root){
'use strict';
function build(workspace,{now=Date.now(),live=root.LifeOSInsightsLiveV1,engine=root.LifeOSUnifiedAnalytics,classify=root.lifeosActivityClassification,digest=root.LifeOSInsightsDigestV184}={}){
 const unavailable=reason=>({available:false,reason,distractions:[],patterns:null,predictions:null});
 if(!Number.isFinite(now)||!live?.localDay||!live?.report||!live?.live)return unavailable('Review evidence is unavailable.');
 try{
  const today=live.localDay(now),start=live.localDay(now,-6),end=Math.max(now,today+1),period=live.report(workspace,{start,end,now,engine,classify}),recent=live.live(workspace,{now,engine,classify});
  if(!period?.available||!recent?.available||!Array.isArray(recent.days))return unavailable(period?.reason||recent?.reason||'Activity evidence needs review.');
  const days=recent.days.filter(day=>day.recordCount>0).length,distractions=period.records.filter(record=>record.category==='Distraction').sort((a,b)=>(b.intervals[0]?.start||0)-(a.intervals[0]?.start||0));
  // Pattern engines compare two complete seven-day periods. Do not turn a
  // missing / duplicate identity or unsupported state into a confident trend.
  const longer=live.report(workspace,{start:live.localDay(now,-14),end,now,engine,classify});
  if(!longer?.available)return unavailable(longer?.reason||'Activity evidence needs review.');
  const patternIssue=longer.records.some(record=>!record.inspectable||!['finished','running','paused'].includes(record.status))?'Some activity identities or statuses need review before patterns can be calculated.':'';
  let patterns=null,predictions=null;
  if(!patternIssue&&typeof digest?.getRecommendations==='function'){
   const result=digest.getRecommendations(workspace,now);
   if(result&&['Limited','Moderate','High'].includes(result.confidence)&&Number.isInteger(result.sampleDays)&&result.sampleDays>=0&&result.sampleDays<=7&&Number.isInteger(result.previousDays)&&result.previousDays>=0&&result.previousDays<=7&&Array.isArray(result.evidence)){
    const valid=result.evidence.every(item=>item&&['baseline','trend','overlap','gap'].includes(item.kind)&&typeof item.title==='string'&&typeof item.detail==='string'&&typeof item.basis==='string'&&typeof item.suggestion==='string');
    if(valid)patterns={confidence:result.confidence,sampleDays:result.sampleDays,previousDays:result.previousDays,evidence:result.evidence.slice(0,3)};
   }
  }
  if(!patternIssue&&typeof digest?.getPersonalized==='function'){
   const result=digest.getPersonalized(workspace,now);
   if(result&&Array.isArray(result.suggestions)&&Array.isArray(result.predictions)){
    const valid=result.suggestions.every(item=>item&&typeof item.title==='string'&&typeof item.detail==='string'&&typeof item.why==='string'&&typeof item.action==='string');
    if(valid)predictions={suggestions:result.suggestions.slice(0,2),predictionCount:result.predictions.length};
   }
  }
  return {available:true,start,end,recordedMs:period.recordedMs,uniqueMs:period.uniqueMs,overlapMs:period.overlapMs,recordCount:period.recordCount,excludedExamples:period.excludedExamples,daysWithRecords:days,distractions,patterns,predictions,patternIssue};
 }catch(_){return unavailable('Review evidence needs review. Saved records are unchanged.')}
}
function mount({content,read,announce,duration,exit,openHistory,openLegacy}){
 const doc=root.document,H=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 let tab='insights',screen='main',limit=8,last='';
 const glyph=kind=>{const shapes={baseline:'<path d="M4 18 10 12l4 3 6-8M16 7h4v4"/>',trend:'<path d="M4 18 10 12l4 3 6-8M16 7h4v4"/>',overlap:'<circle cx="9" cy="12" r="6"/><circle cx="15" cy="12" r="6"/>',gap:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 2"/>',duration:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 2"/>',daytype:'<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 3v4m8-4v4M4 10h16"/>',distraction:'<path d="M12 3 2.5 20h19L12 3Zm0 6v5m0 3h.01"/>'};return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(shapes[kind]||shapes.baseline)+'</svg>'};
 const snapshot=()=>build(read(),{now:Date.now(),live:root.LifeOSInsightsLiveV1,engine:root.LifeOSUnifiedAnalytics,classify:root.lifeosActivityClassification,digest:root.LifeOSInsightsDigestV184});
 const header=(title,description,back)=>'<div class="ih-heading ih-day-heading ir-heading"><button type="button" data-ir-back="'+H(back)+'" aria-label="'+(back==='live'?'Back to Insights Live':'Back to Review')+'">‹</button><div><h2 class="ir-title" tabindex="-1">'+H(title)+'</h2><p>'+H(description)+'</p></div></div>';
 const tabs=()=>'<div class="ih-switch ir-tabs" role="group" aria-label="Review sections">'+[['insights','Insights'],['distractions','Distractions'],['next','Next steps']].map(([id,label])=>'<button type="button" data-ir-tab="'+id+'" aria-pressed="'+(tab===id)+'">'+label+'</button>').join('')+'</div>';
 const target=kind=>kind==='overlap'?'track':kind==='gap'?'today':kind==='trend'||kind==='daytype'?'history':kind==='duration'?'plan':'reliability';
 const actionLabel=kind=>({track:'Open Track History',today:'Open Today Review',history:'Open Insights History',plan:'Open Plan',reliability:'View data reliability'})[target(kind)];
 const finding=(item,index,kind='pattern')=>'<details class="ir-finding" data-ir-key="'+H(kind+':'+index)+'"><summary data-ir-focus="'+H(kind+':'+index)+'"><span class="ir-icon">'+glyph(item.kind)+'</span><span><strong>'+H(item.title)+'</strong><small>'+H(item.detail)+'</small></span><b aria-hidden="true">›</b></summary><div class="ir-finding-detail"><p><b>Evidence:</b> '+H(item.basis||item.why)+'</p><p><b>Suggested next step:</b> '+H(item.suggestion||item.action)+'</p><button type="button" data-ir-go="'+H(target(item.kind))+'">'+H(actionLabel(item.kind))+'</button></div></details>';
 function insights(data){
  const notes=data.patterns?data.patterns.evidence.map((item,i)=>finding(item,i)).join(''):'<p class="ir-empty">'+H(data.patternIssue||'Pattern analysis is unavailable or still loading. Your records are unchanged.')+'</p>';
  return '<section class="ir-card"><div class="ir-card-head"><h3>Recent insights</h3>'+(data.patterns?'<span>'+H(data.patterns.confidence)+' evidence</span>':'')+'</div>'+notes+'</section><button type="button" class="ir-link" data-ir-reliability><span class="ir-icon">'+glyph('baseline')+'</span><span><strong>Data & reliability</strong><small>How insights are calculated</small></span><b aria-hidden="true">›</b></button><button type="button" class="ir-secondary" data-ir-legacy>Open previous insights</button>';
 }
 function distractions(data){
  const rows=data.distractions.slice(0,limit).map(record=>{const at=record.intervals[0]?.start,status=record.status==='running'?'Running':record.status==='paused'?'Paused':record.status==='finished'?'Finished':'Status needs review',date=Number.isFinite(at)?new Date(at).toLocaleDateString(undefined,{day:'numeric',month:'short'}):'Date unavailable';return '<div class="ir-record"><span class="ir-icon">'+glyph('distraction')+'</span><span><strong>'+H(record.name)+'</strong><small>'+H(date)+' · '+H(status)+'</small></span><b>'+H(duration(record.recordedMs))+'</b>'+(record.inspectable&&Number.isFinite(at)?'<button type="button" data-ir-record="'+H(record.id)+'" data-ir-at="'+at+'" data-ir-name="'+H(record.name)+'" data-ir-status="'+H(record.status)+'" aria-label="Review '+H(record.name)+'">›</button>':'<small>Identity needs review</small>')+'</div>'}).join('');
  const total=data.distractions.reduce((sum,record)=>sum+record.recordedMs,0);
  return '<section class="ir-card"><div class="ir-card-head"><h3>Recorded distractions</h3><span>Last 7 local days</span></div><div class="ir-stats"><div><strong>'+data.distractions.length+'</strong><small>Activities</small></div><div><strong>'+H(duration(total))+'</strong><small>Recorded time</small></div></div><p class="ir-note">Only activities explicitly classified as distractions are included. Unlogged time is unknown.</p>'+(rows?'<div class="ir-records">'+rows+'</div>':'<p class="ir-empty">No qualifying distraction records in this period.</p>')+(data.distractions.length>limit?'<button type="button" class="ir-secondary" data-ir-more>Show more activities ('+(data.distractions.length-limit)+' remaining)</button>':'')+'</section><button type="button" class="ir-secondary" data-ir-go="distraction-history">Open distraction history</button>';
 }
 function next(data){
  if(!data.predictions)return '<section class="ir-card"><h3>Next steps</h3><p class="ir-empty">'+H(data.patternIssue||'Personalized pattern evidence is unavailable or still loading.')+'</p></section>';
  const rows=data.predictions.suggestions.map((item,i)=>finding(item,i,'suggestion')).join('');
  return '<section class="ir-card"><div class="ir-card-head"><h3>Next steps</h3><span>Suggestions only</span></div>'+(rows||'<p class="ir-empty">No suggestion is available from the current evidence.</p>')+'<p class="ir-note">Nothing is added to your schedule automatically.</p></section>';
 }
 function reliability(data){
  const pattern=data.patterns,confidence=pattern?pattern.confidence:'Unavailable',detail=pattern?pattern.sampleDays+' of 7 recent complete days and '+pattern.previousDays+' of 7 earlier complete days have recorded activity.':(data.patternIssue||'Pattern evidence is still loading or unavailable.');
  return header('Data & reliability','How your insights are calculated.','review')+'<section class="ir-card"><div class="ir-card-head"><h3>Current evidence</h3><span>'+H(confidence)+'</span></div><p class="ir-note">'+H(detail)+'</p><div class="ir-reliability"><strong>'+data.daysWithRecords+' / 7</strong><span>local dates with activity records, including today</span></div><p class="ir-note">This describes available records, not whether all activity was tracked.</p></section><details class="ir-detail" data-ir-key="calculation"><summary data-ir-focus="calculation">How insights are calculated</summary><p>Recorded duration sums active segments. Unique time merges overlapping intervals; overlap is the additional recorded duration. Local calendar boundaries and pauses are respected. Unlogged time remains unknown.</p></details><details class="ir-detail" data-ir-key="prediction"><summary data-ir-focus="prediction">When predictions become available</summary><p>Comparisons require at least four recorded days in each of two seven-day periods. Activity duration patterns require at least four eligible completed sessions with the same name. These are estimates, not guarantees.</p></details><details class="ir-detail" data-ir-key="privacy"><summary data-ir-focus="privacy">Your data & privacy</summary><p>Review local storage, synchronization and backups in Settings. A browser save or export request alone does not establish a verified backup.</p><button type="button" data-ir-settings>Open data settings</button></details>';
 }
 function render(){
  const data=snapshot(),signature=JSON.stringify([tab,screen,limit,data]);if(signature===last&&content.querySelector('.ir-root'))return;last=signature;
  const active=doc.activeElement,focus=content.contains(active)?[...active.attributes].find(attr=>attr.name.startsWith('data-ir-')):null,expanded=[...content.querySelectorAll('details[data-ir-key][open]')].map(node=>node.dataset.irKey);
  let body;if(!data.available)body=header('Review','Identify patterns and opportunities.','live')+'<section class="ir-card ir-empty" role="status">'+H(data.reason)+'</section>';
  else if(screen==='reliability')body=reliability(data);
  else body=header('Review','Identify patterns, distractions and improvement opportunities.','live')+tabs()+(tab==='insights'?insights(data):tab==='distractions'?distractions(data):next(data));
  content.innerHTML='<div class="ir-root">'+body+'</div>';
  for(const node of content.querySelectorAll('details[data-ir-key]'))if(expanded.includes(node.dataset.irKey))node.open=true;
  if(focus&&!active.isConnected){const replacement=[...content.querySelectorAll('['+focus.name+']')].find(node=>node.getAttribute(focus.name)===focus.value);replacement?.focus({preventScroll:true})}
 }
 const go=destination=>{
  if(destination==='reliability'){screen='reliability';render();root.scrollTo?.({top:0,behavior:'instant'});content.querySelector('.ir-title')?.focus({preventScroll:true});return}
  if(destination==='history'){openHistory?.();return}
  if(destination==='distraction-history'){if(!root.lifeosTrackOpenCategoryHistory?.('Distraction'))announce('Distraction history is unavailable.');return}
  const view=destination==='track'?'tracking':destination==='today'?'dashboard':destination==='plan'?'schedule':'';
  const nav=view&&doc.querySelector('#lifeosNavigation [data-view="'+view+'"]');if(!nav){announce('This destination is unavailable.');return}nav.click();
  if(destination==='track')doc.querySelector('#loTrackConceptA [data-ca-tab="history"]')?.click();
  if(destination==='today')doc.querySelector('#apTab3')?.click();
 };
 content.addEventListener('click',event=>{const button=event.target.closest('button');if(!button||!content.contains(button))return;
  if(button.dataset.irBack){if(button.dataset.irBack==='live')exit?.();else{screen='main';render();root.scrollTo?.({top:0,behavior:'instant'});content.querySelector('.ir-title')?.focus({preventScroll:true})}return}
  if(button.dataset.irTab){tab=button.dataset.irTab;limit=8;render();return}
  if(button.hasAttribute('data-ir-reliability')){go('reliability');return}
  if(button.hasAttribute('data-ir-legacy')){openLegacy?.();return}
  if(button.hasAttribute('data-ir-more')){limit+=8;render();(content.querySelector('[data-ir-more]')||content.querySelector('.ir-title'))?.focus({preventScroll:true});return}
  if(button.hasAttribute('data-ir-settings')){const control=doc.getElementById('lo14SettingsButton')||doc.querySelector('.lifeos-settings-action');if(control)control.click();else announce('Settings are unavailable.');return}
  if(button.dataset.irGo){go(button.dataset.irGo);return}
  if(button.dataset.irRecord){const data=snapshot(),matches=data.available?data.distractions.filter(item=>String(item.id)===button.dataset.irRecord&&item.inspectable&&item.name===button.dataset.irName&&item.status===button.dataset.irStatus&&item.intervals[0]?.start===Number(button.dataset.irAt)):[];if(matches.length!==1||!root.lifeosTrackOpenTodayItem?.('record',button.dataset.irRecord,Number(button.dataset.irAt)))announce('This activity changed or its details are unavailable.');return}
 });
 for(const name of ['lifeos-v65-plan-committed','lifeos-v137-plan-updated','lifeos-goal-changed','lifeos-v74-records-changed'])root.addEventListener?.(name,()=>{if(doc.body.dataset.lifeosView==='analytics'&&doc.body.dataset.ilv1Pane==='review')render()});
 root.setTimeout?.(()=>{if(doc.body.dataset.lifeosView==='analytics'&&doc.body.dataset.ilv1Pane==='review')render()},2200);
 return Object.freeze({render,reset(){tab='insights';screen='main';limit=8;last=''}});
}
return Object.freeze({build,mount});
});
