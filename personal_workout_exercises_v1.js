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
return Object.freeze({LIMIT,clean,inspect,editor,controller});
});
