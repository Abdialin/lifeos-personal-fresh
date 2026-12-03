/* Self-reported exercise rows saved atomically inside a workout record. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.LifeOSWorkoutExercisesV1=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const LIMIT=30;
function clean(row){
 if(!row||typeof row!=='object'||Array.isArray(row)||typeof row.name!=='string')return null;
 const name=row.name.trim();if(!name||name.length>65)return null;
 if(row.sets==null||row.sets===''||row.reps==null||row.reps==='')return null;
 const sets=Number(row.sets),reps=Number(row.reps),load=row.load==null||row.load===''?null:Number(row.load);
 if(!Number.isInteger(sets)||sets<1||sets>20||!Number.isInteger(reps)||reps<1||reps>100||load!==null&&(!Number.isFinite(load)||load<0||load>1000))return null;
 return {name,sets,reps,load};
}
// Do not treat malformed or future data as an empty list: callers must keep it
// untouched until reviewed. Unknown fields on valid entries remain available.
function inspect(record){
 if(!record||typeof record!=='object'||Array.isArray(record))return {ok:false};
 if(!Object.prototype.hasOwnProperty.call(record,'exerciseEntriesV1'))return {ok:true,entries:[]};const rows=record.exerciseEntriesV1;
 if(!Array.isArray(rows)||rows.length>LIMIT||rows.some(row=>!clean(row)))return {ok:false};
 return {ok:true,entries:rows};
}
// The editor only stages details. Its caller commits them together with the
// parent workout and decides when a successful save may clear the draft.
function editor(doc,initial=[]){
 const section=doc.createElement('section');section.className='mlwe-editor';section.setAttribute('aria-label','Workout exercises');
 const head=doc.createElement('div');head.className='mlwe-head';const title=doc.createElement('strong');title.textContent='Exercises';const add=doc.createElement('button');add.type='button';add.textContent='+ Add exercise';head.append(title,add);
 const list=doc.createElement('div');list.className='mlwe-list';const note=doc.createElement('p');note.className='mlwe-note';note.textContent='Optional self-reported details. A plan is only a draft until you save the workout.';section.append(head,list,note);
 function addRow(original=null){
  if(list.children.length>=LIMIT){note.textContent='A workout can contain up to '+LIMIT+' exercises.';return false}
  const row=doc.createElement('details');row.className='mlwe-row';row.open=!original;row._lifeosOriginal=original;
  const summary=doc.createElement('summary'),label=doc.createElement('span'),mark=doc.createElement('span'),fields=doc.createElement('div');label.className='mlwe-row-summary';mark.textContent='Edit';mark.setAttribute('aria-hidden','true');summary.append(label,mark);fields.className='mlwe-fields';row.append(summary,fields);
  function input(field,label,type,value){const wrap=doc.createElement('label');wrap.textContent=label;const node=doc.createElement('input');node.type=type;node.dataset.mlweField=field;node.value=value==null?'':String(value);if(type==='number'){node.inputMode='decimal';node.step=field==='load'?'any':'1';node.min=field==='load'?'0':'1';node.max=field==='sets'?'20':field==='reps'?'100':'1000'}else node.maxLength=65;wrap.append(node);fields.append(wrap);return node}
  input('name','Exercise','text',original?.name);input('sets','Sets','number',original?.sets);input('reps','Reps','number',original?.reps);input('load','kg (optional)','number',original?.load);
  row._lifeosInitial=Object.fromEntries([...row.querySelectorAll('[data-mlwe-field]')].map(node=>[node.dataset.mlweField,node.value]));
  const actions=doc.createElement('div');actions.className='mlwe-row-actions';const remove=doc.createElement('button');remove.type='button';remove.textContent='Remove';remove.setAttribute('aria-label','Remove exercise');remove.addEventListener('click',()=>{row.remove();update()});const done=doc.createElement('button');done.type='button';done.textContent='Done';done.addEventListener('click',()=>{row.open=false;update()});actions.append(remove,done);fields.append(actions);row.addEventListener('input',update);list.append(row);update();return true;
 }
 function update(){const n=list.children.length;title.textContent='Exercises ('+n+')';add.disabled=n>=LIMIT;note.textContent='Optional self-reported details. A plan is only a draft until you save the workout.';for(const row of list.children){const nodes=Object.fromEntries([...row.querySelectorAll('[data-mlwe-field]')].map(node=>[node.dataset.mlweField,node.value])),item=clean(nodes);row.querySelector('.mlwe-row-summary').textContent=item?item.name+' · '+item.sets+' × '+item.reps+(item.load===null?'':' · '+item.load+' kg'):(nodes.name?.trim()||'New exercise')+' · needs details'}}
 function read(){const entries=[];for(const row of list.children){const nodes=Object.fromEntries([...row.querySelectorAll('[data-mlwe-field]')].map(node=>[node.dataset.mlweField,node.value])),item=clean(nodes);if(!item)return {ok:false,reason:'Review each exercise name, sets, reps and optional load. Your draft was kept.'};const result={...((row._lifeosOriginal&&typeof row._lifeosOriginal==='object')?row._lifeosOriginal:{})};for(const key of ['name','sets','reps','load'])if(!row._lifeosOriginal||nodes[key]!==row._lifeosInitial[key])result[key]=item[key];entries.push(result)}return {ok:true,entries}}
 function replace(rows){if(!Array.isArray(rows)||rows.length>LIMIT||rows.some(row=>!clean(row)))return false;list.replaceChildren();for(const row of rows)addRow(row);update();return true}
 function clear(){list.replaceChildren();update()}
 add.addEventListener('click',()=>{for(const row of list.children){const values=Object.fromEntries([...row.querySelectorAll('[data-mlwe-field]')].map(node=>[node.dataset.mlweField,node.value]));if(clean(values))row.open=false}if(addRow())list.lastElementChild?.querySelector('input')?.focus()});
 if(!replace(initial))return null;
 const snapshot=()=>JSON.stringify([...list.children].map(row=>({original:row._lifeosOriginal,inputs:[...row.querySelectorAll('[data-mlwe-field]')].map(node=>({value:node.value,badInput:!!node.validity?.badInput}))})));
 const controller=Object.freeze({node:section,read,replace,clear,snapshot});section._lifeosWorkoutExercises=controller;return controller;
}
function controller(node){const result=node?._lifeosWorkoutExercises;return result?.node===node?result:null}
// Source choices only prepare an unsaved workout. They never create a record
// or a timer, and recheck both the source and the user's draft before copying.
function sources(doc,form,exerciseEditor){
 const root=doc.defaultView;if(!root||!form||!exerciseEditor?.node)return null;
 const name=form.querySelector('#mlwWorkoutName'),type=form.querySelector('#fitnessType');if(!name||!type)return null;
 const section=doc.createElement('section');section.className='mlws-sources';section.setAttribute('aria-label','Workout source');
 section.innerHTML='<nav class="mlws-tabs" aria-label="Workout source"><button type="button" data-source="new" aria-pressed="true">New</button><button type="button" data-source="plan" aria-pressed="false">From plan</button><button type="button" data-source="repeat" aria-pressed="false">Repeat</button></nav><div class="mlws-picker" hidden><label for="mlws-choice">Choose a source</label><select id="mlws-choice"></select><button type="button" class="mlws-use">Use source</button></div><div class="mlws-confirm" hidden><p>Replace the current workout name, activity and exercise draft? Other fields and saved records stay unchanged.</p><button type="button" data-mlws-confirm>Replace draft</button><button type="button" data-mlws-cancel>Keep draft</button></div><p class="mlws-status" role="status" aria-live="polite"></p>';
 const tabs=section.querySelectorAll('[data-source]'),picker=section.querySelector('.mlws-picker'),label=picker.querySelector('label'),select=picker.querySelector('select'),use=picker.querySelector('.mlws-use'),confirm=section.querySelector('.mlws-confirm'),status=section.querySelector('.mlws-status');let mode='new',shown=null,pending=null;
 const raw=key=>{try{return root.localStorage.getItem(key)}catch(_){throw Error('Saved data is unavailable. Your draft was kept.')}};
 const day=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')};
 const example=row=>!!(row?.seedBatch||row?.assumed||row?.isExample||row?.developmentExample)||['development-starter','development-seed','assumed-demo','imported-example'].includes(row?.source);
 function read(kind){
  if(root.lifeosRecoveryBlocked||root.lifeosTrackingCheckpointUnverified)return {ok:false,reason:'Saved data needs recovery review. Your draft was kept.'};
  try{
   if(kind==='plan'){
    const state=root.LifeOSExercisePlansV95?.inspect?.(root.localStorage);if(!state?.ok)return {ok:false,reason:state?.reason||'Saved plans need review. Your draft was kept.'};
    const list=state.plans.map(plan=>({id:plan.id,label:plan.name+' · '+plan.exercises.length+' exercises',name:plan.name,type:plan.type,entries:plan.exercises.map(row=>clean({name:row.name,sets:row.sets,reps:row.reps,load:row.load}))}));
    return {ok:true,stamp:JSON.stringify([state.raw,list]),list};
   }
   if(root.lifeosExerciseProgressSaveUnverified)return {ok:false,reason:'Exercise details need recovery review. Your draft was kept.'};
   const workspace=root.lifeosReadOnlyWorkspace?.(),mirrorRaw=raw('lifeos-live-v1'),mirror=mirrorRaw===null?null:JSON.parse(mirrorRaw),progress=root.LifeOSExerciseProgressV100?.inspect?.(root.localStorage);
   if(!Array.isArray(workspace?.workouts)||!Array.isArray(mirror?.workouts)||JSON.stringify(workspace.workouts)!==JSON.stringify(mirror.workouts)||!progress?.ok)return {ok:false,reason:'Workout or exercise details changed or need review. Your draft was kept.'};
   const counts=new Map();for(const row of workspace.workouts)if(row?.id!=null)counts.set(String(row.id),(counts.get(String(row.id))||0)+1);
   let review=false;const list=[];for(const row of workspace.workouts){
    const id=row?.id,valid=typeof id==='string'?!!id.trim()&&id===id.trim():typeof id==='number'&&Number.isFinite(id)&&id!==0;
    if(!valid||counts.get(String(id))!==1||!root.LifeOSPersonalActivities?.validDate?.(row?.date)||row.date>day()||typeof row.type!=='string'||![...type.options].some(option=>option.value===row.type)){review=true;continue}
    const title=row.workoutNameV1;if(title!=null&&(typeof title!=='string'||title.trim().length>100)){review=true;continue}
    const state=inspect(row),legacy=progress.records.filter(entry=>String(entry.workoutId)===String(id));if(!state.ok||legacy.some(entry=>entry.date!==row.date)){review=true;continue}
    const entries=state.entries.map(clean).concat(legacy.map(entry=>clean({name:entry.exercise,sets:entry.sets,reps:entry.reps,load:entry.load})));if(entries.length>LIMIT||entries.some(entry=>!entry)){review=true;continue}
    list.push({id:String(id),label:row.date+' · '+(title?.trim()||row.type)+(example(row)?' · example':''),name:title?.trim()||'',type:row.type,entries});
   }
   list.reverse();return {ok:true,stamp:JSON.stringify([mirrorRaw,progress.raw,list]),list,review};
  }catch(_){return {ok:false,reason:'Saved data needs review. Your draft was kept.'}}
 }
 const draft=()=>JSON.stringify([name.value,type.value,exerciseEditor.snapshot()]);
 function clearPending(){pending=null;confirm.hidden=true}
 function display(kind){
  const previous=mode;mode=kind;clearPending();status.textContent='';for(const button of tabs)button.setAttribute('aria-pressed',String(button.dataset.source===kind));picker.hidden=kind==='new';if(kind==='new'){if(previous!=='new'&&(name.value.trim()||exerciseEditor.node.querySelector('.mlwe-row')))status.textContent='Your current workout draft was kept.';return}
  shown=read(kind);select.replaceChildren(new root.Option(kind==='plan'?'Select a saved plan':'Select a saved workout',''));
  label.textContent=kind==='plan'?'Saved plan':'Previous workout';use.textContent=kind==='plan'?'Use plan':'Copy workout';
  if(!shown.ok){select.disabled=true;use.disabled=true;status.textContent=shown.reason;return}
  for(const item of shown.list)select.add(new root.Option(item.label,item.id));select.disabled=!shown.list.length;use.disabled=!shown.list.length;
  if(!shown.list.length)status.textContent=shown.review?'Saved workouts need review before repeating.':'No saved '+(kind==='plan'?'plans':'workouts')+' available yet.';
  else if(shown.review)status.textContent='Some saved workouts need review and are not listed.';
 }
 function refreshChanged(message){const selected=select.value;display(mode);if([...select.options].some(option=>option.value===selected))select.value=selected;status.textContent=message}
 function apply(proposal){
  const latest=read(proposal.mode),item=latest.ok&&latest.list.find(row=>row.id===proposal.id);
  if(mode!==proposal.mode||!latest.ok||latest.stamp!==proposal.stamp||!item||draft()!==proposal.draft){refreshChanged('The source or workout draft changed. Your draft was kept; review the current source.');return}
  if(![...type.options].some(option=>option.value===item.type)||item.entries.some(row=>!clean(row))||!exerciseEditor.replace(item.entries)){clearPending();status.textContent='The source needs review. Your draft was kept.';return}
  name.value=item.name;type.value=item.type;name.dispatchEvent(new root.Event('input',{bubbles:true}));type.dispatchEvent(new root.Event('change',{bubbles:true}));clearPending();status.textContent='Copied to your draft. Review the details and save only after the workout.';
 }
 for(const button of tabs)button.addEventListener('click',()=>display(button.dataset.source));select.addEventListener('change',()=>{clearPending();status.textContent=''});
 use.addEventListener('click',()=>{
  if(!select.value){status.textContent=mode==='plan'?'Choose a saved plan.':'Choose a saved workout.';return}
  const latest=read(mode),item=latest.ok&&latest.list.find(row=>row.id===select.value);if(!latest.ok||!shown?.ok||latest.stamp!==shown.stamp||!item){refreshChanged('The source changed or needs review. Your draft was kept; review the updated list.');return}
  const proposal={mode,id:item.id,stamp:latest.stamp,draft:draft()},hasDraft=!!name.value.trim()||exerciseEditor.node.querySelectorAll('.mlwe-row').length>0||type.selectedIndex>0;
  if(hasDraft){pending=proposal;confirm.hidden=false;status.textContent=''}else apply(proposal);
 });
 section.querySelector('[data-mlws-confirm]').addEventListener('click',()=>{if(pending)apply(pending)});section.querySelector('[data-mlws-cancel]').addEventListener('click',()=>{clearPending();status.textContent='Your workout draft was kept.'});
 return section;
}
return Object.freeze({LIMIT,clean,inspect,editor,controller,sources});
});
