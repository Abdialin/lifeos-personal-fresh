(function(){
 'use strict';
 // This branch must never seed data or disable imports on another origin.
 // The localhost flag is used solely by explicitly configured isolated tests.
 const allowed=[
  'https://lifeos-synthetic-testing-preview.onrender.com',
  'https://lifeos-personal-v1-synthetic-candidate.onrender.com',
  'https://lifeos-personal-v1-synthetic-verified.onrender.com'
 ].includes(location.origin)||
  ((location.hostname==='127.0.0.1'||location.hostname==='localhost')&&globalThis.__LIFEOS_SYNTHETIC_TEST__===true);
 if(!allowed)return;
 // This script is used only by the dedicated synthetic Preview branch.
 // Do not write to an origin with any existing LifeOS storage.
 try{
  if(Array.from({length:localStorage.length},(_,i)=>localStorage.key(i)).some(k=>/^lifeos[-_]/i.test(k||'')))return;
  const now=Date.now(),day=new Date(now);day.setHours(0,0,0,0);const start=+day,elapsed=now-start;
  if(elapsed<600000)return;
  const at=f=>Math.round(start+elapsed*f),stamp=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
  const sample=(id,name,category,a,b)=>({id,name,status:'finished',createdAt:at(a),startAt:at(a),endAt:at(b),segments:[{start:at(a),end:at(b)}],precision:'measured',source:'development-seed',notes:'Synthetic Preview test record',activityDetailsV252:{category}});
  const sessions=[sample('cloud-demo-sleep','Sleep','Sleep',.02,.34),sample('cloud-demo-work','Work project','Work & business',.38,.58),sample('cloud-demo-study','University study','University',.53,.70),sample('cloud-demo-prayer','Prayer','Prayer',.72,.74),sample('cloud-demo-food','Lunch','Nutrition',.76,.79)];
  sessions.push({id:'cloud-demo-live',name:'Reading',status:'running',createdAt:at(.88),startAt:at(.88),endAt:null,segments:[{start:at(.88),end:null}],precision:'measured',source:'development-seed',notes:'Synthetic Preview test record'});
  const plan=(id,name,a,b,extra={})=>({id,name,startAt:a,endAt:b,createdAt:start,status:'planned',sessionId:null,reminder:false,notes:'Synthetic Preview test record',...extra});
  const schedule=[plan('cloud-demo-prior','Team meeting',at(.60),at(.68)),plan('cloud-demo-routine','Morning routine',at(.10),at(.12),{idealProposalId:'cloud-demo-approved'}),plan('cloud-demo-next','Gym session',now+30*60000,now+90*60000)];
  const tomorrow=new Date(day);tomorrow.setDate(tomorrow.getDate()+1);const yesterday=new Date(day);yesterday.setDate(yesterday.getDate()-1);
  const todos=[{id:'cloud-demo-task-1',name:'Prepare assignment',due:stamp(day),priority:'high',done:false},{id:'cloud-demo-task-2',name:'Review priorities',due:stamp(day),priority:'normal',done:true},{id:'cloud-demo-task-3',name:'Review lecture notes',due:stamp(tomorrow),priority:'normal',done:false},{id:'cloud-demo-task-4',name:'Check sample report',due:stamp(yesterday),priority:'high',done:false}];
  const goals=[{id:'cloud-demo-goal',name:'Study eight hours',category:'sessions',match:'study',target:8,unit:'hours'}];
  localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions,events:[],schedule,todos,goals}));
  localStorage.setItem('lifeos-synthetic-render-marker','synthetic-only-v1');
 }catch(_){/* The app's ordinary recovery behavior remains authoritative. */}
})();

// This separate demo never imports backups or photos. Existing applications
// and their recovery workflows are unchanged on the verification branch.
(function(){
 'use strict';
 // This branch must never seed data or disable imports on another origin.
 // The localhost flag is used solely by explicitly configured isolated tests.
 const allowed=[
  'https://lifeos-synthetic-testing-preview.onrender.com',
  'https://lifeos-personal-v1-synthetic-candidate.onrender.com',
  'https://lifeos-personal-v1-synthetic-verified.onrender.com'
 ].includes(location.origin)||
  ((location.hostname==='127.0.0.1'||location.hostname==='localhost')&&globalThis.__LIFEOS_SYNTHETIC_TEST__===true);
 if(!allowed)return;
 const disableImports=()=>{for(const input of document.querySelectorAll('input[type="file"]')){input.disabled=true;input.title='File imports are disabled in the synthetic-only demo.'}};
 document.addEventListener('DOMContentLoaded',()=>{disableImports();new MutationObserver(disableImports).observe(document.body,{childList:true,subtree:true})},{once:true});
})();

// Keep the isolated demo warning explicit while leaving room for mobile content.
// This affects only pages that already contain the synthetic-only banner.
(function(){
 'use strict';
 const allowed=[
  'https://lifeos-synthetic-testing-preview.onrender.com',
  'https://lifeos-personal-v1-synthetic-candidate.onrender.com',
  'https://lifeos-personal-v1-synthetic-verified.onrender.com'
 ].includes(location.origin)||
  ((location.hostname==='127.0.0.1'||location.hostname==='localhost')&&globalThis.__LIFEOS_SYNTHETIC_TEST__===true);
 if(!allowed)return;
 const compact=()=>{
  const banner=document.getElementById('lifeos-synthetic-banner');if(!banner)return;
  banner.hidden=false;
  const full='Synthetic test data only. This separate Preview may reset. File imports are disabled.';
  banner.textContent='Synthetic test data only · May reset · No imports';
  banner.setAttribute('aria-label',full);banner.title=full;
  Object.assign(banner.style,{font:'600 11px/1.1 system-ui, sans-serif',padding:'0 4px',whiteSpace:'nowrap',marginBottom:'-7px'});
 };
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',compact,{once:true});else compact();
})();
