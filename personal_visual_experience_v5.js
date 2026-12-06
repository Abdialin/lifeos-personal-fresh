/* LifeOS Personal V5: presentation preferences only. Never writes activity or schedule data. */
(function(){
'use strict';
const KEY='lifeos.personal.theme.v5';
// Fixed navigation or the visual viewport must not obscure a focused control.
// Dialogs manage their own scrolling and stacking order.
function keepFocusedControlVisible(){
 const target=document.activeElement,nav=document.getElementById('lifeosNavigation');
 if(!target||!nav||target===document.body||!target.isConnected||typeof target.scrollIntoView!=='function'||nav.contains(target)||target.closest?.('dialog,[role="dialog"],[aria-modal="true"],#v136PlanFormDetails,#gv161-legacy'))return;
 const style=getComputedStyle(nav),bar=nav.getBoundingClientRect(),rect=target.getBoundingClientRect(),viewport=window.visualViewport;
 if(rect.width<=0||rect.height<=0)return;
 const bottom=viewport?viewport.offsetTop+viewport.height:window.innerHeight;
 const navVisible=style.display!=='none'&&style.visibility!=='hidden'&&bar.width>0&&bar.height>0;
 const overlay=navVisible&&(style.position==='fixed'||style.position==='sticky')&&bar.top>=bottom/2&&bar.top<bottom&&bar.bottom>0&&rect.right>bar.left&&rect.left<bar.right;
 const limit=Math.min(bottom,overlay?bar.top:bottom);
 if(rect.bottom>limit-8)target.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
}
function scheduleFocusedControlCheck(){
 const target=document.activeElement,positions=[];for(let node=target?.parentElement;node;node=node.parentElement)positions.push([node,node.scrollTop,node.scrollLeft]);
 const x=window.scrollX,y=window.scrollY;
 requestAnimationFrame(()=>{if(document.activeElement!==target||window.scrollX!==x||window.scrollY!==y||positions.some(([node,top,left])=>node.scrollTop!==top||node.scrollLeft!==left))return;keepFocusedControlVisible()});
}
document.addEventListener('focusin',scheduleFocusedControlCheck);
window.visualViewport?.addEventListener('resize',()=>{const target=document.activeElement;if(target?.matches?.('input,textarea,select,[contenteditable="true"]'))scheduleFocusedControlCheck()});
function storedTheme(){try{return localStorage.getItem(KEY)==='light'?'light':'dark'}catch(_){return 'dark'}}
function saveTheme(value){try{localStorage.setItem(KEY,value)}catch(_){}}
function init(){
 const root=document.documentElement,top=document.querySelector('.top'),status=document.getElementById('status');
 if(!top||top.querySelector('.lifeos-theme-toggle'))return;
 let current=storedTheme();
 const actions=document.createElement('div');actions.className='lifeos-header-actions';
 const toggle=document.createElement('button');toggle.type='button';toggle.className='lifeos-theme-toggle';
 function apply(value){current=value;root.dataset.lifeosTheme=value;
  toggle.textContent=value==='dark'?'☀ Light mode':'☾ Dark mode';
  toggle.setAttribute('aria-label',value==='dark'?'Switch to light mode':'Switch to dark mode');
  toggle.setAttribute('aria-pressed',String(value==='light'));
  toggle.title='Change colour theme; your activity and plans are unaffected';
 }
 if(status)actions.appendChild(status);
 actions.appendChild(toggle);top.appendChild(actions);
 toggle.addEventListener('click',()=>{const next=current==='dark'?'light':'dark';saveTheme(next);apply(next)});
 apply(current);
}

/* V6 presentation enhancement. Layout and disclosure state only; no workspace writes. */
function enhanceViews(){
 const nav=document.getElementById('lifeosNavigation'),heading=document.getElementById('lifeosViewTitle');
 if(!nav||!heading||document.getElementById('lifeosViewIntro'))return;
 const descriptions={
  dashboard:'Your priorities, activity and progress — all in one calm overview.',
  tracking:'Start an activity, manage your timers, or review previous sessions.',
  schedule:'Compare your reality with your plans, then review suggested changes.',
  goals:'Focus on the next action and follow your progress over time.',
  analytics:'Understand your time with clear, evidence-based visual summaries.',
  life:'Explore routines, wellbeing and personal development in one place.'
 };
 const subtitle=document.createElement('p');subtitle.id='lifeosViewIntro';subtitle.className='lo-view-intro';
 heading.insertAdjacentElement('afterend',subtitle);
 function refresh(){
  const view=document.body.dataset.lifeosView||'dashboard';
  subtitle.textContent=descriptions[view]||descriptions.dashboard;
 }
 nav.addEventListener('click',()=>window.setTimeout(refresh,0));
 window.addEventListener('hashchange',()=>window.setTimeout(refresh,0));
 refresh();
 const labelChanges={
  trackingRecoveryPanel:'Timer recovery',activityHierarchyPanel:'Linked activities',
  calendarHandoffPanel:'Calendar transfer review',calendarChangePanel:'Calendar change approvals',
  personalCompletionPanel:'Planning review tools',weeklyDashboardPanel:'Weekly data quality',
  qualityPanel:'Daily data quality',intelligencePanel:'Pattern confidence',
  personalActivityPanel:'Personal routines & recovery'
 };
 for(const [id,label] of Object.entries(labelChanges)){
  const panel=document.getElementById(id);const title=panel?.querySelector('h2');
  if(title)title.textContent=label;
 }
 const optional={
  trackingRecoveryPanel:'Timer recovery options',
  activityHierarchyPanel:'Activity relationships',
  calendarHandoffPanel:'Calendar transfer controls',
  calendarChangePanel:'Calendar approval details',
  personalCompletionPanel:'Additional planning tools',
  sessionToolsPanel:'Backup and restore controls',
  connectedDatabasePanel:'External database information',
  cloudSyncPanel:'Private cloud synchronization',
  calendarReviewPanel:'Optional calendar import',
  trackPastPanel:'Manual activity entry'
 };
 for(const [id,caption] of Object.entries(optional)){
  const panel=document.getElementById(id),title=panel?.querySelector(':scope > h2');
  if(!title||panel.querySelector('.lo-advanced-toggle'))continue;
  const key='lifeos.personal.disclosure.'+id;
  let expanded=false;
  try{expanded=sessionStorage.getItem(key)==='open'}catch(_){}
  const button=document.createElement('button');button.type='button';
  button.className='lo-advanced-toggle';button.setAttribute('aria-expanded',String(expanded));
  button.setAttribute('aria-label',caption);
  function apply(value){
   expanded=value;panel.classList.toggle('lo-advanced-collapsed',!value);
   button.setAttribute('aria-expanded',String(value));
   button.textContent=value?'− Hide details':'+ Show details';
   try{sessionStorage.setItem(key,value?'open':'closed')}catch(_){}
  }
  title.insertAdjacentElement('afterend',button);
  button.addEventListener('click',()=>apply(!expanded));
  apply(expanded);
 }

 /* V8: Goals and My Life retain their records but expose editor forms only on demand. */
 const formDefinitions=[
  ['todoForm','Add task','To-do list'],
  ['goalForm','Add goal','Weekly goals'],
  ['fitnessForm','Log workout','Fitness Studio'],
  ['mealForm','Log meal','Nutrition'],
  ['personalLogForm','Log routine','Personal routines']
 ];
 for(const [id,action,label] of formDefinitions){
  const form=document.getElementById(id),panel=form?.closest('section.panel');
  if(!form||!panel||panel.querySelector('[data-lo-form-toggle]'))continue;
  const title=panel.querySelector('h2');
  if(!title)continue;
  const bar=document.createElement('div');bar.className='lo-editor-bar';
  bar.innerHTML='<span class="lo-editor-label">'+label+'</span>';
  const toggle=document.createElement('button');toggle.type='button';
  toggle.className='lo-editor-toggle';toggle.dataset.loFormToggle=id;
  toggle.setAttribute('aria-controls',id);
  toggle.setAttribute('aria-expanded','false');
  function apply(open,focus=false){
   form.hidden=!open;
   // V190 places these existing forms in a disclosure. Keep the two
   // controls in sync so an opened form is actually visible.
   const folded=form.closest('details.lo192-editor');
   if(folded&&folded.open!==open)folded.open=open;
   toggle.setAttribute('aria-expanded',String(open));
   toggle.textContent=open?'− Close editor':'+ '+action;
   panel.classList.toggle('lo-editor-open',open);
   if(open&&focus)form.querySelector('input:not([type="hidden"]),select,textarea')?.focus();
  }
  bar.append(toggle);title.insertAdjacentElement('afterend',bar);
  title.classList.add('lo-editor-heading');
  toggle.addEventListener('click',()=>apply(form.hidden,true));
  if(id==='todoForm'){
   const fields=()=>JSON.stringify([...form.querySelectorAll('input,select,textarea')].map(input=>[input.value,input.checked]));
   form.addEventListener('submit',()=>{const savedFields=fields();window.setTimeout(()=>{if(form.dataset.todoSaveState==='saved'&&fields()===savedFields)apply(false)},180)});
  }else if(['fitnessForm','mealForm','personalLogForm'].includes(id)){
   // These synchronous handlers mark success only after persistence and
   // refresh. Never hide a failed save, a warning, or a newly edited draft.
   let attempt=0;
   const fields=()=>JSON.stringify([...form.querySelectorAll('input,select,textarea')].map(input=>[input.value,input.checked]));
   form.addEventListener('submit',()=>{const current=++attempt,savedFields=fields();window.setTimeout(()=>{if(current===attempt&&form.dataset.lifeosSaveOutcome==='saved'&&fields()===savedFields)apply(false)},180)});
  }else form.addEventListener('submit',()=>window.setTimeout(()=>apply(false),180));
  apply(false);
 }
 /* My Life: three clear workspaces, one visible editor area at a time. */
 const lifeSections=[
  ['personalLogForm','routines','Routines'],
  ['fitnessForm','fitness','Fitness'],
  ['mealForm','nutrition','Nutrition']
 ].map(([formId,key,label])=>({panel:document.getElementById(formId)?.closest('section.panel'),key,label}));
 if(lifeSections.every(x=>x.panel)&&!document.getElementById('loLifeSectionTabs')){
  const group=document.createElement('nav');group.id='loLifeSectionTabs';
  group.className='lo-life-tabs';group.setAttribute('aria-label','My Life sections');
  const area=lifeSections[0].panel.parentElement;
  area.insertBefore(group,lifeSections[0].panel);
  let selected='routines';
  const activate=(key,fromUser=false)=>{
   selected=key;
   document.body.dataset.loLifeSection=key;
   for(const item of lifeSections){
    const show=item.key===key;
    item.panel.classList.toggle('lo-life-inactive',!show);
    const button=group.querySelector('[data-lo-life-section="'+item.key+'"]');
    if(button)button.setAttribute('aria-pressed',String(show));
   }
   const routineDashboard=document.getElementById('loLifeVisual');
   if(routineDashboard)routineDashboard.hidden=key!=='routines'||document.body.dataset.lifeosView!=='life';
   if(fromUser){
    const target=lifeSections.find(item=>item.key===key)?.panel;
    // After hiding nonselected material, align the selected section directly below its tabs.
    requestAnimationFrame(()=>{if(target&&document.body.dataset.lifeosView==='life')target.scrollIntoView({block:'start',behavior:'smooth'})});
   }
  };
  for(const {key,label} of lifeSections){
   const button=document.createElement('button');button.type='button';
   button.dataset.loLifeSection=key;button.textContent=label;
   button.addEventListener('click',()=>activate(key,true));
   group.appendChild(button);
  }
  activate(selected);
 }
 const planToggle=document.getElementById('v7TogglePlanForm');
 const planForm=document.getElementById('scheduleForm');
 if(planToggle&&planForm){
  function togglePlanForm(open,focus=false){
   planForm.hidden=!open;
   planToggle.setAttribute('aria-expanded',String(open));
   planToggle.textContent=open?'− Close editor':'+ Add plan';
   if(open&&focus)document.getElementById('scheduleName')?.focus();
  }
  planToggle.addEventListener('click',()=>togglePlanForm(planForm.hidden,true));
  // Keep failed or unverified drafts open. A later edit also takes precedence
  // over the delayed close from an earlier successful submission.
  const planFields=()=>JSON.stringify([...planForm.querySelectorAll('input,select,textarea')].map(input=>[input.value,input.checked]));
  planForm.addEventListener('submit',()=>{const savedFields=planFields();window.setTimeout(()=>{if(planForm.dataset.planSaveState==='saved'&&planFields()===savedFields)togglePlanForm(false)},200)});
  togglePlanForm(false);
 }
}
/* V11: read-only storage health visibility. Never repairs, replaces or writes activity data. */
function initStorageHealth(){
 const active=document.getElementById('trackActivePanel');
 if(!active||document.getElementById('loStorageHealth'))return;
 const indicator=document.createElement('div');indicator.id='loStorageHealth';
 indicator.className='lo-storage-health';indicator.setAttribute('role','status');
 indicator.setAttribute('aria-live','off');
 indicator.innerHTML='<strong>Storage status</strong><span class="lo-storage-health-state">Checking this device…</span><small>Local data stays on this device unless private cloud sync is connected.</small>';
 active.insertAdjacentElement('afterend',indicator);
 const status=indicator.querySelector('.lo-storage-health-state');
 const detail=indicator.querySelector('small');
 function inspect(){
  if(!['tracking','settings'].includes(document.body.dataset.lifeosView))return;
  try{
   const raw=localStorage.getItem('lifeos-v4-stage21-atomic');
   const journalRaw=localStorage.getItem('lifeos-v4-stage11-outbox');
   const syncRaw=localStorage.getItem('lifeos-v4-sync-meta');
   const legacy=localStorage.getItem('lifeos-live-v1');
   const encoded=raw===null?null:JSON.parse(raw);
   const record=[2,3].includes(encoded?.format)?{format:1,...window.LifeOSCompactRecovery.unpack(encoded)}:encoded;
   const valid=record&&record.format===1&&record.workspace?.version===1&&Array.isArray(record.workspace.sessions)&&Array.isArray(record.journal)&&record.meta&&typeof record.meta==='object'&&!Array.isArray(record.meta);
   if(raw!==null&&!valid)throw new Error('Recovery record needs review');
   if(raw===null&&legacy!==null){
    const saved=JSON.parse(legacy);
    if(!saved||saved.version!==1||!Array.isArray(saved.sessions))throw new Error('Legacy workspace needs review');
   }
   const queue=valid?record.journal:(journalRaw===null?[]:JSON.parse(journalRaw));
   if(!Array.isArray(queue))throw new Error('Offline journal needs review');
   const meta=valid?record.meta:(syncRaw?JSON.parse(syncRaw):{});
   const pending=queue.length;
   const hasLocal=!!valid||!!legacy;
   const revision=Number.isInteger(meta?.revision)?meta.revision:null;
   const hasSyncMessage=(document.getElementById('syncStatus')?.textContent||'');
   const connected=/^Synced to server|^Loaded from server/.test(hasSyncMessage)&&pending===0;
   indicator.dataset.health='ok';
   status.textContent=!hasLocal?'No stored sessions yet':connected?'Synced server copy available':pending?'Saved on device · '+pending+' change'+(pending===1?'':'s')+' not confirmed on server':'Saved on device';
   detail.textContent=hasLocal?(revision===null?'Browser storage confirmed · cloud sync not verified':'Server revision '+revision+' last acknowledged · current data kept locally'):'Activity history will be stored here when you start tracking.';
  }catch(_){
   indicator.dataset.health='warning';
   status.textContent='Storage needs attention';
   detail.textContent='The saved record could not be inspected. Do not clear browser data. Review recovery options in Track.';
  }
 }
 function placeInSettings(){
  const hub=document.getElementById('lo14SettingsHub');
  if(hub&&!hub.contains(indicator)){
   const heading=hub.querySelector('.lo14-hub-heading');
   if(heading)heading.after(indicator);else hub.prepend(indicator);
  }
  inspect();
 }
 window.addEventListener('lifeos-v14-settings-ready',placeInSettings);
 placeInSettings();
 document.getElementById('lifeosNavigation')?.addEventListener('click',()=>setTimeout(inspect,80));
 window.addEventListener('hashchange',()=>setTimeout(inspect,80));
 window.addEventListener('lifeos-v77-tracking-changed',inspect);
 window.addEventListener('focus',inspect);
 window.addEventListener('storage',inspect);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)inspect()});
 setInterval(()=>{if(!document.hidden)inspect()},15000);
 setTimeout(inspect,70);
}
/* V12: verify the live server storage without downloading or altering a workspace. */
function initServerStorageProbe(){
 const panel=document.getElementById('cloudSyncPanel'),token=document.getElementById('syncToken');
 if(!panel||!token||document.getElementById('loVerifyStorage'))return;
 const button=document.createElement('button');button.type='button';button.className='btn outline';
 button.id='loVerifyStorage';button.textContent='Check server storage (read-only)';
 const feedback=document.createElement('p');feedback.id='loServerStorageResult';
 feedback.className='note';feedback.setAttribute('role','status');feedback.textContent='Checks the configured backend and revision. No activities are retrieved or changed.';
 const status=document.getElementById('syncStatus');
 if(status){status.insertAdjacentElement('afterend',feedback);feedback.insertAdjacentElement('beforebegin',button)}
 else{panel.append(button,feedback)}
 button.addEventListener('click',async()=>{
  if(!token.value.trim()){feedback.textContent='Enter your private sync token first. No request sent.';return}
  button.disabled=true;feedback.textContent='Checking server storage without reading activities…';
  try{
   const res=await fetch('/api/storage/status',{headers:{'X-LifeOS-Token':token.value.trim()},cache:'no-store'});
   const body=await res.json();
   if(!res.ok)throw new Error(res.status===401?'Token rejected':body.error||'Storage probe failed');
   if(body.read_only!==true||body.storage_readable!==true)throw new Error('Storage status did not confirm a readable backend');
   feedback.textContent='Server database: '+(body.backend==='postgresql'?'PostgreSQL':body.backend==='sqlite'?'SQLite':'Unknown')+' · revision '+body.revision+(body.has_state?' · saved workspace present':' · no server workspace yet')+'. Read-only verification; multi-device sync not yet confirmed.';
  }catch(e){feedback.textContent='Server storage not verified: '+e.message+'. Your local activity records were not changed.'}
  finally{button.disabled=false}
 });
}
/* V13: temporary database expiry warning and one-tap local recovery export.
   Only UI state is changed. This never alters the user's activity or cloud state. */
function initContinuityReminder(){
 const storage=document.getElementById('loStorageHealth');
 if(!storage||document.getElementById('loContinuityReminder'))return;
 const notice=document.createElement('aside');
 notice.id='loContinuityReminder';notice.className='lo-continuity-reminder';
 notice.setAttribute('aria-label','Long-term data storage reminder');
 const message=document.createElement('div');message.className='lo-continuity-copy';
 const heading=document.createElement('strong');heading.textContent='Protect your activity history';
 const description=document.createElement('p');
 description.textContent='The current free staging PostgreSQL database is scheduled to expire 8 December 2026 (last verified 12 November). Keep an offline backup and review a permanent database plan before that date.';
 message.append(heading,description);
 const backup=document.createElement('button');backup.type='button';
 backup.id='loQuickRecoveryBackup';backup.className='btn outline';
 backup.textContent='↓ Export recovery backup';
 const feedback=document.createElement('small');
 feedback.id='loContinuityFeedback';feedback.setAttribute('role','status');
 feedback.textContent='Backup contains private activity data; store it securely.';
 backup.addEventListener('click',()=>{
  const exportButton=document.getElementById('exportRecovery');
  if(!exportButton){feedback.textContent='Recovery tools unavailable. Use Track → Cloud sync → Recovery tools.';return;}
  try{
   exportButton.click();
   feedback.textContent='Recovery export requested. Check your browser downloads before relying on it.';
  }catch(_){feedback.textContent='Download could not be started. Your existing data is unchanged.';}
 });
 notice.append(message,backup,feedback);
 storage.insertAdjacentElement('afterend',notice);
}
function start(){init();enhanceViews();initStorageHealth();initServerStorageProbe();initContinuityReminder();}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
