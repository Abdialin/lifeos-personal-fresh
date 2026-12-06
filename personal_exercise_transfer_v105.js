/* LifeOS V105 — reviewed exercise-progress transfer.
 * Imported details must match an existing logged workout by ID AND date.
 * Never creates workouts, tracked minutes, exercises or inferred completion.
 * No automatic cloud sync; transfers are manual, explicit and per-record approved. */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.LifeOSExerciseTransferV105=api;})(typeof globalThis!=='undefined'?globalThis:this,function(root){
'use strict';
const FORMAT='lifeos.exercise-progress.v105',VERSION=1,MAX=500,FILE_MAX=150000,RECOVERY_DATA_MAX=2*1024*1024,RECOVERY_FILE_MAX=32*1024*1024;
const KEY='lifeos.personal.exercise-progress.v100';
function eligible(workouts){
 const map=new Map(),rows=Array.isArray(workouts)?workouts:[],counts=new Map();
 for(const w of rows)if(w?.id!=null)counts.set(String(w.id),(counts.get(String(w.id))||0)+1);
 for(const w of rows){
  if(!w||!((typeof w.id==='string'&&w.id.trim()&&w.id===w.id.trim())||(typeof w.id==='number'&&Number.isFinite(w.id)&&w.id!==0))||counts.get(String(w.id))!==1||typeof w.date!=='string'||w.seedBatch||w.assumed||w.isExample||w.developmentExample||['assumed-demo','development-starter','development-seed','imported-example'].includes(w.source))continue;
  map.set(String(w.id),w.date);
 }
 return map;
}
function validateEntry(row,progress=root.LifeOSExerciseProgressV100){
 if(!row||typeof row!=='object'||Array.isArray(row)||Object.keys(row).some(k=>!['id','workoutId','exercise','date','sets','reps','load'].includes(k)))return null;
 if(typeof row.id!=='string'||!row.id.trim()||row.id!==row.id.trim()||row.id.length>100)return null;
 const valid=progress?.valid?.(row);return valid?{id:row.id,...valid}:null;
}
function inspect(raw,workouts,existing=[],progress=root.LifeOSExerciseProgressV100){
 if(typeof raw!=='string'||raw.length>RECOVERY_FILE_MAX)return {ok:false,reason:'Recovery file is too large.'};
 let doc;try{doc=JSON.parse(raw)}catch{return {ok:false,reason:'Unreadable JSON.'}}
 if(doc?.format==='lifeos-recovery-compressed-v1')try{doc=root.LifeOSCompressedCheckpointV1.unpackBundle(doc,root.pako)}catch{return {ok:false,reason:'Compressed recovery JSON could not be verified.'}}
 let source='transfer';
 if(doc?.format==='lifeos-recovery-v1'){
  const saved=doc?.localPreferencesRaw?.exerciseProgress;
  if(typeof saved!=='string'||saved.length>RECOVERY_DATA_MAX)return {ok:false,reason:'This recovery file does not contain readable exercise details.'};
  let entries;try{entries=JSON.parse(saved)}catch{return {ok:false,reason:'Exercise details in this recovery file need review.'}}
  doc={format:FORMAT,version:VERSION,scope:'exercise-progress-only',entries};source='recovery';
 }else if(raw.length>FILE_MAX)return {ok:false,reason:'Transfer file is too large.'};
 if(!doc||doc.format!==FORMAT||doc.version!==VERSION||!Array.isArray(doc.entries)||doc.entries.length>MAX||!['exercise-progress-only'].includes(doc.scope))return {ok:false,reason:'Unsupported exercise progress transfer.'};
 const linked=eligible(workouts),ids=new Set(existing.map(x=>x.id)),incoming=new Set(),eligibleRows=[],unmatched=[],duplicates=[],invalid=[];
 for(const [index,row] of doc.entries.entries()){
  const validated=validateEntry(row,progress);
  // Recovery must not silently normalize older stored fields. Unsupported
  // shapes stay in the original file for a separate, reviewed recovery.
  const exact=validated&&Object.keys(row).length===Object.keys(validated).length&&Object.keys(validated).every(key=>Object.prototype.hasOwnProperty.call(row,key)&&Object.is(row[key],validated[key]));
  if(!validated||(source==='recovery'&&!exact)){invalid.push(index+1);continue}
  if(ids.has(validated.id)||incoming.has(validated.id)){duplicates.push(index+1);continue}
  incoming.add(validated.id);
  const localDate=linked.get(validated.workoutId);
  if(!localDate||localDate!==validated.date){unmatched.push({line:index+1,workoutId:validated.workoutId,date:validated.date,reason:localDate?'Workout date differs':'Workout ID not present'});continue}
  eligibleRows.push(validated);
 }
 return {ok:true,source,entries:eligibleRows,unmatched,duplicates,invalid,total:doc.entries.length,
  note:'Only explicitly selected exercise details can be restored; imported workouts are never created.'};
}
function exportData(records,now=new Date().toISOString()){
 const entries=(Array.isArray(records)?records:[]).map(row=>validateEntry(row)).filter(Boolean).slice(0,MAX);
 return {format:FORMAT,version:VERSION,scope:'exercise-progress-only',exportedAt:now,entries};
}
function applySelected(store,review,selected,workouts,progress=root.LifeOSExerciseProgressV100){
 if(root.lifeosRecoveryBlocked||root.lifeosTrackingCheckpointUnverified)return {ok:false,reason:'Saved records need recovery review. No exercise details were changed.'};
 if(!review?.ok||!Array.isArray(selected)||!selected.length||new Set(selected).size!==selected.length)return {ok:false,reason:'Choose valid unique exercise details.'};
 const chosen=review.entries.filter(x=>selected.includes(x.id));
 if(chosen.length!==selected.length)return {ok:false,reason:'One or more selected records are no longer eligible.'};
 if(root.lifeosExerciseProgressSaveUnverified)return {ok:false,uncertain:true,reason:'The previous exercise-detail save could not be verified. Preserve a recovery backup and review the saved records.'};
 let state;try{state=progress?.inspect?.(store)}catch(_){}if(!state?.ok)return {ok:false,reason:state?.reason||'Existing exercise details need review. No records were changed.'};
 if(Object.prototype.hasOwnProperty.call(review,'existingRaw')&&review.existingRaw!==state.raw)return {ok:false,reason:'Existing exercise details changed. Review the transfer again.'};
 const existing=state.records;
 const links=eligible(workouts),ids=new Set(existing.map(x=>x.id));
 if(existing.length+chosen.length>MAX||chosen.some(x=>ids.has(x.id)||links.get(x.workoutId)!==x.date||!validateEntry(x,progress)))return {ok:false,reason:'Some workout links or existing entries changed. Review again.'};
 let candidate,prior;try{candidate=JSON.stringify([...existing,...chosen]);prior=store.getItem(KEY)}catch(_){return {ok:false,reason:'Existing exercise details cannot be read. No records were changed.'}}
 if(prior!==state.raw||!progress.inspect({getItem:()=>candidate}).ok)return {ok:false,reason:'Existing exercise details changed or need review. No records were changed.'};
 try{store.setItem(KEY,candidate)}catch(_){let after;try{after=store.getItem(KEY)}catch(_){after=undefined}if(after===prior)return {ok:false,reason:'Transfer was not saved. Existing details were retained.'};root.lifeosExerciseProgressSaveUnverified=true;return {ok:false,uncertain:true,reason:'Transfer could not be verified. Preserve a recovery backup and review the saved records.'}}
 let after;try{after=store.getItem(KEY)}catch(_){after=undefined}if(after!==candidate){root.lifeosExerciseProgressSaveUnverified=true;return {ok:false,uncertain:true,reason:'Transfer could not be verified. Preserve a recovery backup and review the saved records.'}}
 return {ok:true,imported:chosen.length};
}
function mount(){
 const host=document.getElementById('lo100-progress');if(!host||document.getElementById('lo105-transfer'))return;
 const panel=document.createElement('details');panel.id='lo105-transfer';
 panel.innerHTML='<summary>Recover or move exercise details</summary><p class="sub">Select an exercise-details file or workspace recovery file. Matching uses the existing workout ID and date. Missing, changed or unsupported details are excluded for review. No workouts or tracked time will be imported.</p><button type="button" class="btn outline" id="lo105-export">Export exercise details</button><label for="lo105-file">Select exercise details or recovery JSON</label><input type="file" class="field" id="lo105-file" accept=".json,application/json"><div id="lo105-review" hidden></div><p class="sub" id="lo105-message" role="status"></p>';
 (document.getElementById('recoveryTools')||host).append(panel);
 const style=document.createElement('style');style.textContent=`
  #lo105-transfer{margin:10px 0;padding:12px;border:1px solid #789793;border-radius:12px}
  #lo105-transfer>summary{font-weight:700;cursor:pointer}
  #lo105-transfer label[for="lo105-file"]{display:block;margin:10px 0 5px}
  #lo105-transfer #lo105-file{box-sizing:border-box;width:100%;max-width:100%}
  #lo105-transfer button{min-height:44px}
  #lo105-transfer .lo105-choice{display:flex;align-items:center;gap:8px;min-height:44px;line-height:1.35}
  #lo105-transfer .lo105-choice input{width:20px;height:20px;flex:none}
 `;document.head.append(style);
 const $=id=>panel.querySelector('#'+id),status=$('lo105-message'),reviewPanel=$('lo105-review'),store=root.localStorage,progress=root.LifeOSExerciseProgressV100;
 const workouts=()=>root.lifeosReadOnlyWorkspace?.()?.workouts||[];
 let proposal=null,fileSequence=0;
 $('lo105-export').onclick=()=>{
  const state=progress?.inspect?.(store);if(!state?.ok)return status.textContent=state?.reason||'Saved exercise details need review.';
  if(state.records.some(row=>!validateEntry(row,progress)))return status.textContent='Some saved details cannot be represented by this transfer. Use a recovery backup to preserve the original bytes.';
  const data=exportData(state.records);
  if(!data.entries.length){status.textContent='No confirmed exercise details to export.';return}
  if(!root.confirm('Export '+data.entries.length+' self-reported exercise details? The file may contain sensitive fitness information.'))return;
  const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'})),a=document.createElement('a');
  a.href=url;a.download='lifeos-exercise-progress-v105.json';document.body.append(a);a.click();a.remove();root.setTimeout(()=>URL.revokeObjectURL(url),5000);
  status.textContent='Exercise progress file prepared. Keep it private. No data was uploaded.';
 };
 $('lo105-file').onchange=async e=>{
  const sequence=++fileSequence;proposal=null;reviewPanel.replaceChildren();reviewPanel.hidden=true;
  const file=e.target.files?.[0];if(!file)return;
  if(file.size>RECOVERY_FILE_MAX)return status.textContent='File exceeds the 32 MiB recovery limit.';
  let text;try{text=await file.text()}catch{if(sequence===fileSequence)status.textContent='File cannot be read.';return}
  if(sequence!==fileSequence)return;
  const state=progress?.inspect?.(store);if(!state?.ok)return status.textContent=state?.reason||'Saved exercise details need review.';
  proposal=inspect(text,workouts(),state.records,progress);if(proposal.ok)proposal.existingRaw=state.raw;
  if(!proposal.ok)return status.textContent=proposal.reason;
  const intro=document.createElement('p');intro.textContent=proposal.total+' supplied · '+proposal.entries.length+' eligible · '+proposal.unmatched.length+' without matching workouts · '+proposal.duplicates.length+' duplicates · '+proposal.invalid.length+' invalid. Nothing has been saved.';reviewPanel.append(intro);
  for(const row of proposal.entries){
   const label=document.createElement('label');label.className='lo105-choice';
   const check=document.createElement('input');check.type='checkbox';check.value=row.id;
   label.append(check,document.createTextNode(' '+row.date+' · '+row.exercise+' · '+row.sets+' × '+row.reps+(row.load==null?'':' @ '+row.load+' kg')));reviewPanel.append(label);
  }
  const apply=document.createElement('button');apply.type='button';apply.className='btn primary';apply.textContent='Import selected matched details';reviewPanel.append(apply);
  apply.onclick=()=>{
   const ids=[...reviewPanel.querySelectorAll('input:checked')].map(x=>x.value);
   if(!ids.length)return status.textContent='Select matched records to import.';
   if(!root.confirm('Add '+ids.length+' selected exercise details linked to existing logged workouts on this device?'))return;
   const result=applySelected(store,proposal,ids,workouts(),progress);
   status.textContent=result.ok?result.imported+' exercise details saved locally. Reload to refresh the exercise history.':result.reason;
   if(result.ok){proposal=null;reviewPanel.hidden=true;reviewPanel.replaceChildren();$('lo105-file').value=''}
  };
  reviewPanel.hidden=false;status.textContent=proposal.source==='recovery'?'Review matched details from the recovery file; select only those you intend to restore.':'Review matched details; select only those you intend to transfer.';
 };
}
if(typeof document!=='undefined'){if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount()}
return {FORMAT,VERSION,MAX,KEY,eligible,validateEntry,inspect,exportData,applySelected};
});
