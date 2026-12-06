/* LifeOS V265 — storage-quota rescue entrypoint.
 * Offers read-only diagnostics and existing backup-first recovery. No automatic
 * deletion, journal reduction, server adoption, or activity mutation. */
(function(root){
 'use strict';
 const doc=root.document;if(!doc)return;
 const $=id=>doc.getElementById(id);
 function make(tag,text,cls){const n=doc.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n}
 function mounted(){
  const track=$('trackActivePanel'),active=$('caLive'),existing=$('lo265-storage-rescue');
  // The legacy Track panel is hidden by Concept A. Keep the existing warning
  // outside caLive itself so that timer redraws cannot discard it.
  if(existing){if(active&&existing.parentElement!==active.parentElement)active.before(existing);return}
  if(!active&&!track)return;
  const panel=make('aside',null,'lo265-storage-rescue');panel.id='lo265-storage-rescue';
  panel.style.cssText='border:1px solid #b88463;border-radius:13px;padding:14px;margin:12px 0;display:none';
  const style=doc.createElement('style');style.textContent=`
   #lo265-storage-rescue{background:#263342;color:#f4e8db}
   #lo265-storage-rescue .lo265-check{color:#f4e8db!important;border-color:#94a9bb!important}
   html[data-lifeos-theme="light"] #lo265-storage-rescue{background:#fff8ef;color:#403225;border-color:#bb895f!important}
   html[data-lifeos-theme="light"] #lo265-storage-rescue .lo265-check{background:#fff!important;color:#213b4d!important;border-color:#708b98!important}
  `;doc.head.append(style);
  panel.setAttribute('role','region');panel.setAttribute('aria-label','Storage recovery');
  const title=make('strong','LifeOS storage needs attention');panel.append(title);
  const info=make('p','','');info.id='lo265-rescue-explanation';info.setAttribute('role','status');
  info.style.cssText='font-size:13px;line-height:1.5;margin:8px 0';panel.append(info);
  const state=make('p','','');state.id='lo265-rescue-status';state.setAttribute('role','status');
  state.style.cssText='font-size:12px;white-space:pre-wrap;overflow-wrap:anywhere';panel.append(state);
  const buttons=make('div',null,'');buttons.style.cssText='display:flex;gap:8px;flex-wrap:wrap';
  const open=make('button','Open backup & repair','btn primary');open.type='button';open.style.minHeight='46px';
  open.onclick=()=>{
   const sync=$('cloudSyncPanel'),recovery=$('recoveryTools');
   if(!sync||!recovery){state.textContent='Recovery controls unavailable in this app version. Do not clear app storage.';return}
   // Use the existing Settings disclosure, which may initialize after navigation.
   root.location.hash='settings';let attempts=0;
   const reveal=()=>{
    if(doc.body?.dataset.lifeosView==='settings'){
     const toggle=sync.querySelector('.lo-advanced-toggle');
     if(toggle?.getAttribute('aria-expanded')==='false')toggle.click();
     for(let parent=recovery;parent;parent=parent.parentElement)if(parent.tagName==='DETAILS')parent.open=true;
     const exportButton=$('exportRecovery');
     if(exportButton?.getClientRects().length){
      exportButton.scrollIntoView({behavior:'smooth',block:'center'});exportButton.focus({preventScroll:true});
      state.textContent='Export the recovery bundle and verify the downloaded file before choosing any repair.';return;
     }
    }
    if(attempts++<40)root.setTimeout?.(reveal,50);
    else state.textContent='Recovery controls could not be opened. Do not clear app storage; open Settings and review recovery.';
   };
   root.setTimeout?.(reveal,0);
  };
  buttons.append(open);
  const check=make('button','Check storage usage','btn outline lo265-check');check.type='button';check.style.minHeight='46px';
  check.onclick=()=>{
   let total=0,atomic=0,queue=0,mirror=0;
   try{for(let i=0;i<root.localStorage.length;i++){
    const key=root.localStorage.key(i),value=root.localStorage.getItem(key)||'';
    const units=(key.length+value.length)*2;total+=units;
    if(key==='lifeos-v4-stage21-atomic')atomic=units;
    else if(key==='lifeos-live-v1')mirror=units;
    else if(/outbox|journal/i.test(key))queue+=units;
   }
    const f=n=>(n/1048576).toFixed(2)+' MiB';
    state.textContent='Approximate local storage: '+f(total)+'; recovery checkpoint: '+f(atomic)+'; activity mirror: '+f(mirror)+'; journal-related keys: '+f(queue)+'. These are estimates; no records were changed.';
   }catch(e){state.textContent='Storage usage could not be read. Existing data was not changed.'}
  };
  buttons.append(check);panel.append(buttons);
  if(active)active.before(panel);else{const head=track.querySelector('.head');if(head)head.after(panel);else track.prepend(panel)}
  let usageHigh=false,lastUsage=0,fullDetected=false;
  const detect=()=>{const source=($('lifeosTimerActionFeedback')?.textContent||'')+' '+($('syncStatus')?.textContent||'')+' '+($('status')?.textContent||'');
   if(/Browser storage capacity exceeded|QuotaExceededError|storage (quota|capacity).*exceed/i.test(source))fullDetected=true;
   const full=fullDetected;
   if(Date.now()-lastUsage>30000){
    lastUsage=Date.now();
    try{let units=0;for(let i=0;i<root.localStorage.length;i++){const key=root.localStorage.key(i);units+=((key||'').length+(root.localStorage.getItem(key)||'').length)*2}usageHigh=units>=3.5*1048576}catch(_){}
   }
   const display=full||usageHigh?'block':'none',condition=full?'full':usageHigh?'high':'normal';
   const explanation=full
    ?'The browser reported that local storage is full. A recent save may not have been confirmed. Export and verify a recovery file before repair; do not clear app storage.'
    :'Device storage use is high. This is an estimate, not proof that storage is full. Export and verify a recovery file before capacity is reached.';
   if(panel.style.display!==display)panel.style.display=display;
   if(panel.dataset.storageCondition!==condition)panel.dataset.storageCondition=condition;
   if(info.textContent!==explanation)info.textContent=explanation;
  };
  root.addEventListener('lifeos-v77-tracking-changed',detect);
  doc.addEventListener('click',e=>{
    if(!e.target?.closest?.('#sessions button[data-act],#lo256-live-today button'))return;
    root.setTimeout?.(detect,100);
  },true);
  root.setInterval?.(detect,1500);detect();
 }
 if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',mounted,{once:true});else mounted();
 root.setTimeout?.(mounted,1200);
})(typeof window!=='undefined'?window:globalThis);
