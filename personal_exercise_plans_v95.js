/* LifeOS V95 — optional detailed exercise plan templates. No workout logging.
 * A saved plan is a reusable definition, never evidence that exercise occurred. */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.LifeOSExercisePlansV95=api;})(typeof globalThis!=='undefined'?globalThis:this,function(root){
'use strict';
const KEY='lifeos.personal.exercise-plans.v95',MAX=20;
function cleanExercise(x){
 const name=String(x?.name||'').trim();
 const sets=Number(x?.sets),reps=Number(x?.reps),load= x?.load===''||x?.load==null?null:Number(x.load);
 if(!name||name.length>65||!Number.isInteger(sets)||sets<1||sets>20||!Number.isInteger(reps)||reps<1||reps>100||load!==null&&(!Number.isFinite(load)||load<0||load>1000))return null;
 return {name,sets,reps,load};
}
function validate(plan){
 const name=String(plan?.name||'').trim(),type=String(plan?.type||'Gym');
 if(!name||name.length>70||!['Gym','Walking','Running','Boxing','Cycling','Swimming','Yoga','Team sports','Other'].includes(type))return {ok:false,reason:'Enter a supported plan name and type.'};
 if(!Array.isArray(plan.exercises)||plan.exercises.length<1||plan.exercises.length>30)return {ok:false,reason:'A plan needs 1–30 exercises.'};
 const exercises=plan.exercises.map(cleanExercise);if(exercises.some(x=>!x))return {ok:false,reason:'Review exercise names, sets, reps and optional load.'};
 return {ok:true,plan:{name,type,exercises}};
}
function read(store){try{const p=JSON.parse(store.getItem(KEY)||'[]');return Array.isArray(p)?p.slice(0,MAX).filter(x=>x&&typeof x.id==='string'&&validate(x).ok).map(x=>({id:x.id,...validate(x).plan})):[]}catch{return []}}
// Inspect the original bytes before any mutation. Unsupported records are
// retained for recovery review instead of being filtered out on the next save.
function inspect(store){
 let raw;try{raw=store.getItem(KEY)}catch(_){return {ok:false,reason:'Exercise plan storage is unavailable. No plans were changed.'}}
 if(raw===null)return {ok:true,raw:null,plans:[]};
 let plans;try{plans=JSON.parse(raw)}catch(_){return {ok:false,raw,reason:'Saved exercise plans need review. Original data was retained.'}}
 if(!Array.isArray(plans)||plans.length>MAX)return {ok:false,raw,reason:'Saved exercise plans need review. Original data was retained.'};
 const ids=new Set();for(const plan of plans){if(!plan||typeof plan!=='object'||Array.isArray(plan)||typeof plan.id!=='string'||!plan.id.trim()||plan.id!==plan.id.trim()||ids.has(plan.id)||typeof plan.type!=='string'||!validate(plan).ok)return {ok:false,raw,reason:'Saved exercise plan details or identifiers need review. Original data was retained.'};ids.add(plan.id)}
 return {ok:true,raw,plans};
}
function mount(){
 const f=document.getElementById('fitnessForm');if(!f||document.getElementById('lo95-plans'))return;
 const section=document.createElement('details');section.id='lo95-plans';section.innerHTML='<summary>Exercise plans · optional detail</summary><p class="sub">Build a reusable list of exercises, sets, repetitions and optional weight. Plans do not create completed workouts. Reuse a plan by copying its details into your workout form, then save an actual record only after training.</p><label class="sub">Plan name<input id="lo95-name" class="field" maxlength="70" placeholder="Full body A"></label><label class="sub">Activity type<select id="lo95-type" class="field"><option>Gym</option><option>Walking</option><option>Running</option><option>Boxing</option><option>Cycling</option><option>Swimming</option><option>Yoga</option><option>Team sports</option><option>Other</option></select></label><div id="lo95-inputs"></div><button type="button" class="btn outline" id="lo95-add">Add exercise</button><button type="button" class="btn primary" id="lo95-save">Save exercise plan</button><button type="button" class="btn outline" id="lo95-cancel-edit" hidden>Cancel editing</button><div id="lo95-library"></div><p id="lo95-message" role="status" class="sub"></p>';
 f.after(section);
 const style=document.createElement('style');style.textContent=`
 #lo95-plans{margin:14px 0;padding:14px;border:1px solid #536c8a;border-radius:12px;background:#17243b;color:#edf4ff}
 #lo95-plans .lo95-row{display:grid;grid-template-columns:minmax(110px,2fr) repeat(3,minmax(50px,1fr)) auto;gap:5px;margin:8px 0}
 #lo95-plans input{min-width:0;max-width:100%;border-radius:6px;padding:8px;background:#101e33;color:white;border:1px solid #567494}
 #lo95-plans button{margin:4px;min-height:40px}
 @media(max-width:520px){#lo95-plans .lo95-row{grid-template-columns:1fr 1fr}.lo95-row input:first-child{grid-column:1/-1}}
 `;document.head.append(style);
 const el=id=>section.querySelector('#'+id),inputs=el('lo95-inputs'),message=el('lo95-message'),library=el('lo95-library');
 let storage;try{storage=root.localStorage}catch(_){}
 let state=inspect(storage),plans=state.ok?state.plans:read(storage),unverified=false,editing=null,baselineDraft='';
 function field(type,placeholder,min,max,value){const x=document.createElement('input');x.type=type;x.placeholder=placeholder;if(min!=null)x.min=min;if(max!=null)x.max=max;if(value!=null)x.value=value;return x}
 function add(x){
  const row=document.createElement('div');row.className='lo95-row';row.lo95Original=x||null;
  const name=field('text','Exercise',null,65,x?.name||''),sets=field('number','Sets',1,20,x?.sets||3),reps=field('number','Reps',1,100,x?.reps||10),load=field('number','kg optional',0,1000,x?.load??'');
  name.maxLength=65;load.step='any';const remove=document.createElement('button');remove.type='button';remove.textContent='×';remove.title='Remove exercise';remove.setAttribute('aria-label','Remove exercise');remove.onclick=()=>row.remove();
  for(const [a,label] of [[name,'Exercise'],[sets,'Sets'],[reps,'Repetitions'],[load,'Load in kilograms']])a.setAttribute('aria-label',label);
  row.append(name,sets,reps,load,remove);inputs.append(row);
 }
 function collect(){return [...inputs.querySelectorAll('.lo95-row')].map(row=>{const a=row.querySelectorAll('input');return {name:a[0].value,sets:Number(a[1].value),reps:Number(a[2].value),load:a[3].value===''?null:Number(a[3].value)}})}
 function draft(){return JSON.stringify({name:el('lo95-name').value,type:el('lo95-type').value,rows:[...inputs.querySelectorAll('.lo95-row')].map(row=>[...row.querySelectorAll('input')].map(input=>input.value))})}
 function resetDraft(){editing=null;el('lo95-name').value='';el('lo95-type').selectedIndex=0;inputs.replaceChildren();add();el('lo95-save').textContent='Save exercise plan';el('lo95-cancel-edit').hidden=true;baselineDraft=draft()}
 function editPlan(plan){
  if(!unchanged())return;const before=draft(),previous=editing?.id||null;
  if(before!==baselineDraft&&!root.confirm('Replace the current unsaved exercise-plan draft? Saved plans and workouts will remain.'))return;
  if(!unchanged()||draft()!==before||(editing?.id||null)!==previous||!plans.includes(plan)){message.textContent='The plan or draft changed. Your draft was kept.';return}
  editing={id:plan.id,expected:JSON.stringify(plan)};el('lo95-name').value=plan.name;el('lo95-type').value=plan.type;inputs.replaceChildren();for(const exercise of plan.exercises)add(exercise);el('lo95-save').textContent='Save changes';el('lo95-cancel-edit').hidden=false;baselineDraft=draft();message.textContent='Editing the saved plan. Past workouts will not change.';el('lo95-name').focus({preventScroll:true});
 }
 function unchanged(){
  if(unverified){message.textContent='The previous plan save could not be verified. Preserve a recovery backup and review the saved plans.';return false}
  const current=inspect(storage);if(!state.ok||!current.ok){message.textContent=current.reason||state.reason||'Saved exercise plans need review. Original data was retained.';return false}
  if(current.raw!==state.raw){message.textContent='Exercise plans changed elsewhere. Your draft was kept; review the current saved plans.';return false}return true;
 }
 function persist(next){
  if(!unchanged())return false;let candidate;try{candidate=JSON.stringify(next)}catch(_){message.textContent='Plan could not be saved. Existing plans were retained.';return false}
  const check=inspect({getItem:()=>candidate});if(!check.ok){message.textContent='Plan identifier or details need review. Existing plans were retained.';return false}
  const before=state.raw;try{storage.setItem(KEY,candidate)}catch(_){let after;try{after=storage.getItem(KEY)}catch(_){after=undefined}if(after!==before){unverified=true;message.textContent='The plan save could not be verified. Preserve a recovery backup and review the saved plans.'}else message.textContent='Plan was not saved. Existing plans and your draft were retained.';return false}
  let stored;try{stored=storage.getItem(KEY)}catch(_){stored=undefined}if(stored!==candidate){unverified=true;message.textContent='The plan save could not be verified. Preserve a recovery backup and review the saved plans.';return false}
  plans=next;state={ok:true,raw:candidate,plans};return true;
 }
 function render(){
  library.replaceChildren();if(!state.ok)message.textContent=state.reason;if(!plans.length){library.textContent=state.ok?'No saved exercise plans yet.':'Saved exercise plans need review; original data was retained.';return}
  for(const p of plans){const wrapper=document.createElement('div'),name=document.createElement('strong');name.textContent=p.name+' · '+p.exercises.length+' exercises';wrapper.append(name);
   const apply=document.createElement('button');apply.type='button';apply.textContent='Fill workout notes';apply.onclick=()=>{
    const details=document.getElementById('fitnessDetail'),type=document.getElementById('fitnessType');
    if(!details)return message.textContent='Workout form unavailable.';if(!unchanged())return;
    const notes=p.exercises.map(x=>x.name+': '+x.sets+' × '+x.reps+(x.load==null?'':' @ '+x.load+' kg')).join('; '),beforeDetails=details.value,beforeType=type?.value;
    if((beforeDetails&&beforeDetails!==notes||type&&beforeType!==p.type)&&!root.confirm('Replace the current workout type and notes with this plan? Unsaved workout details will be replaced.'))return;
    if(!unchanged()||details.value!==beforeDetails||type&&type.value!==beforeType){message.textContent='The plan or workout draft changed. Your draft was kept.';return}
    if(type&&[...type.options].some(o=>o.value===p.type))type.value=p.type;
    details.value=notes;
    details.dispatchEvent(new Event('input',{bubbles:true}));message.textContent='Workout details filled, not recorded. Review before saving.';f.scrollIntoView({behavior:'smooth',block:'start'});
   };wrapper.append(apply);
   const edit=document.createElement('button');edit.type='button';edit.textContent='Edit plan';edit.dataset.lo95EditId=p.id;edit.onclick=()=>editPlan(p);wrapper.append(edit);const remove=document.createElement('button');remove.type='button';remove.textContent='Delete plan';remove.onclick=()=>{if(!unchanged())return;if(!root.confirm('Remove this exercise template? Past workouts will not change.'))return;const next=plans.filter(x=>x!==p);if(persist(next)){message.textContent=editing?.id===p.id?'Exercise plan deleted. Your edit draft was kept for review; past workouts were retained.':'Exercise plan deleted. Past workouts were retained.';render()}};wrapper.append(remove);library.append(wrapper)}
 }
 el('lo95-add').onclick=()=>{if(inputs.children.length<30)add();else message.textContent='Maximum 30 exercises per plan.'};
 el('lo95-cancel-edit').onclick=()=>{const before=draft();if(before!==baselineDraft&&!root.confirm('Discard the unsaved exercise-plan changes? Saved plans and workouts will remain.'))return;if(draft()!==before){message.textContent='The draft changed and was kept.';return}resetDraft();message.textContent='Editing cancelled. Saved plans were retained.'};
 el('lo95-save').onclick=()=>{
  const result=validate({name:el('lo95-name').value,type:el('lo95-type').value,exercises:collect()});
  if(!result.ok)return message.textContent=result.reason;
  if(!unchanged())return;
  if(editing){
   const found=plans.filter(plan=>plan.id===editing.id),original=found[0];if(found.length!==1||JSON.stringify(original)!==editing.expected){message.textContent='This plan changed or is missing. Your draft was kept for review.';return}
   const rows=[...inputs.querySelectorAll('.lo95-row')],exercises=result.plan.exercises.map((exercise,index)=>({...((rows[index]?.lo95Original&&typeof rows[index].lo95Original==='object')?rows[index].lo95Original:{}),...exercise}));
   const updated={...original,...result.plan,exercises};if(!persist(plans.map(plan=>plan===original?updated:plan)))return;
   editing={id:updated.id,expected:JSON.stringify(updated)};baselineDraft=draft();message.textContent='Exercise plan changes saved on this device. Past workouts were retained.';render();return;
  }
  if(plans.length>=MAX)return message.textContent='Maximum 20 plans.';
  const id=root.crypto?.randomUUID?.()||String(Date.now())+'-'+String(Math.random()).slice(2);
  if(!persist([...plans,{id,...result.plan}]))return;
  resetDraft();message.textContent='Exercise plan saved on this device. No workout was logged.';render();
 };
 add();baselineDraft=draft();render();
}
if(typeof document!=='undefined'){if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount()}
return {KEY,MAX,cleanExercise,validate,read,inspect};
});