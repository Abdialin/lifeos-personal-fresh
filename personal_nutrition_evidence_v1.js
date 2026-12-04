/* Read-only Nutrition evidence. Saved records and user choices remain authoritative. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.LifeOSNutritionEvidenceV1=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const dayKey=date=>[date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
const validDay=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(new Date(value+'T12:00:00Z').getTime())&&new Date(value+'T12:00:00Z').toISOString().slice(0,10)===value;
const example=row=>!!(row?.seedBatch||row?.assumed||row?.isExample||row?.developmentExample)||row?.notes==='Synthetic Preview test record'||['development-starter','development-seed','assumed-demo','imported-example'].includes(row?.source);
function number(value){if(value===null||value===undefined||value==='')return null;if(typeof value!=='number'&&(typeof value!=='string'||!value.trim()))return NaN;const result=Number(value);return Number.isFinite(result)&&result>=0?result:NaN}
function recordsRange(rows,start,end){
 if(!Array.isArray(rows))return {available:false};const ids=new Set(),result=[];
 for(const row of rows){
  if(!row||typeof row!=='object'||Array.isArray(row))return {available:false};const id=row.id,usable=typeof id==='string'?!!id.trim()&&id===id.trim():typeof id==='number'&&Number.isFinite(id)&&id!==0;
  if(usable){const key=String(id);if(ids.has(key))return {available:false};ids.add(key)}else if(!example(row))return {available:false};
  if(example(row))continue;if(!validDay(row.date))return {available:false};if(row.date>=start&&row.date<=end)result.push(row);
 }
 return {available:true,rows:result};
}
function records(rows,today){return recordsRange(rows,today,today)}
function metric(rows,key,positive=false){
 let total=0,known=0;for(const row of rows){const value=number(row[key]);if(Number.isNaN(value)||positive&&value!==null&&value<=0)return {kind:'review',known,count:rows.length};if(value===null)continue;total+=value;if(!Number.isFinite(total))return {kind:'review',known,count:rows.length};known++}
 return known?{kind:known===rows.length?'recorded':'partial',value:total,known,count:rows.length}:{kind:'unknown',known:0,count:rows.length};
}
function target(settings,key){
 const value=number(settings[key]);if(Number.isNaN(value)||value!==null&&(value>10000||key==='meals'&&!Number.isInteger(value)))return {kind:'review'};if(value===null||value===0)return {kind:'none'};
 if(settings.exampleComparisonPreset){const map=settings.userEditedTargetsV1;if(map!==undefined&&(!map||typeof map!=='object'||Array.isArray(map)))return {kind:'review'};const flag=map?.[key];if(flag!==undefined&&typeof flag!=='boolean')return {kind:'review'};return {kind:flag===true?'recorded':'example',value}}
 return {kind:'recorded',value};
}
function targetModel(settings){if(!settings||typeof settings!=='object'||Array.isArray(settings))return {available:false};const fields={};for(const key of ['calories','protein','carbs','fat','meals','waterMl','fiber','sugar','sodium'])fields[key]=target(settings,key);return {available:true,fields}}

// A malformed meal collection or target must not hide otherwise valid water
// records. Unknown targets are withheld independently of water-entry evidence.
function waterOverview(workspace,now=Date.now()){
 if(!workspace||typeof workspace!=='object'||!Number.isFinite(now))return {available:false};const date=new Date(now);if(!Number.isFinite(date.getTime()))return {available:false};
 const today=dayKey(date),water=records(workspace.waterIntake,today),settings=workspace.nutritionSettings===undefined?{}:workspace.nutritionSettings;if(!water.available)return {available:false};
 const validSettings=!!settings&&typeof settings==='object'&&!Array.isArray(settings);return {available:true,date:today,water:water.rows.slice(),hydration:metric(water.rows,'ml',true),targets:{waterMl:validSettings?target(settings,'waterMl'):{kind:'review'}}};
}
function overview(workspace,now=Date.now()){
 if(!workspace||typeof workspace!=='object'||!Number.isFinite(now))return {available:false};const date=new Date(now);if(!Number.isFinite(date.getTime()))return {available:false};
 const today=dayKey(date),meals=records(workspace.meals,today),water=records(workspace.waterIntake,today),settings=workspace.nutritionSettings===undefined?{}:workspace.nutritionSettings;
 if(!meals.available||!water.available||!settings||typeof settings!=='object'||Array.isArray(settings))return {available:false};
 const metrics={};for(const [name,key] of [['calories','calories'],['protein','proteinGrams'],['carbs','carbsGrams'],['fat','fatGrams']])metrics[name]=metric(meals.rows,key);
 const hydration=metric(water.rows,'ml',true);
 const targets={};for(const key of ['calories','protein','carbs','fat','meals','waterMl'])targets[key]=target(settings,key);
 return {available:true,date:today,meals:meals.rows.slice(),water:water.rows.slice(),metrics,hydration,targets};
}
// Calendar-day periods deliberately use local dates rather than fixed 24-hour
// milliseconds, so daylight-saving changes do not move records between days.
function trends(workspace,days=7,now=Date.now()){
 if(!workspace||typeof workspace!=='object'||![7,14,28,30].includes(days)||!Number.isFinite(now))return {available:false};
 const date=new Date(now);if(!Number.isFinite(date.getTime()))return {available:false};
 const dates=Array.from({length:days*2},(_,i)=>dayKey(new Date(date.getFullYear(),date.getMonth(),date.getDate()-(days*2-1-i),12)));
 const meals=recordsRange(workspace.meals,dates[0],dates.at(-1)),water=recordsRange(workspace.waterIntake,dates[0],dates.at(-1));
 const settings=workspace.nutritionSettings===undefined?{}:workspace.nutritionSettings,targets=targetModel(settings);
 const rows=dates.map(day=>{const m=meals.available?meals.rows.filter(row=>row.date===day):[],w=water.available?water.rows.filter(row=>row.date===day):[];return {date:day,meals:meals.available?m.length:null,waterEntries:water.available?w.length:null,metrics:{calories:meals.available?metric(m,'calories'):{kind:'review'},protein:meals.available?metric(m,'proteinGrams'):{kind:'review'},carbs:meals.available?metric(m,'carbsGrams'):{kind:'review'},fat:meals.available?metric(m,'fatGrams'):{kind:'review'},water:water.available?metric(w,'ml',true):{kind:'review'}}}});
 function summarize(entries,key){let value=0,recordedDays=0,partialDays=0,known=0,count=0;for(const entry of entries){const item=entry.metrics[key];if(item.kind==='review')return {kind:'review'};if(item.kind==='recorded'||item.kind==='partial'){value+=item.value;if(!Number.isFinite(value))return {kind:'review'};recordedDays++;if(item.kind==='partial')partialDays++;known+=item.known;count+=item.count}else count+=item.count||0}return recordedDays?{kind:partialDays||known<count?'partial':'recorded',value,recordedDays,days:entries.length,known,count,partialDays}:{kind:'unknown',recordedDays:0,days:entries.length,known:0,count}}
 const previous=rows.slice(0,days),current=rows.slice(days),summaries={};for(const key of ['calories','protein','carbs','fat','water'])summaries[key]={current:summarize(current,key),previous:summarize(previous,key)};
 return {available:meals.available||water.available,mealsAvailable:meals.available,waterAvailable:water.available,mealRecords:meals.available?meals.rows.slice():null,waterRecords:water.available?water.rows.slice():null,days,current,previous,summaries,targets:targets.available?targets.fields:null};
}
function observations(rows,start,end){return validDay(start)&&validDay(end)&&start<=end?recordsRange(rows,start,end):{available:false}}
return Object.freeze({overview,waterOverview,targetModel,trends,observations});
});
