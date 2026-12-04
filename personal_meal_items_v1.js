/* Meal-item evidence: retain saved fields and never infer missing nutrients. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.LifeOSMealItemsV1=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const metrics={calories:10000,proteinGrams:1000,carbsGrams:1000,fatGrams:1000};
const keys=['name','portion',...Object.keys(metrics)];
const clone=value=>JSON.parse(JSON.stringify(value));
function number(value){if(value===null||value===undefined||value==='')return null;if(typeof value!=='number'&&(typeof value!=='string'||!value.trim()))return NaN;const n=Number(value);return Number.isFinite(n)&&n>=0?n:NaN}
function valid(item){if(!item||typeof item!=='object'||Array.isArray(item)||typeof item.name!=='string'||!item.name.trim()||item.name.trim().length>100)return false;if(item.portion!=null&&(typeof item.portion!=='string'||item.portion.length>100))return false;return Object.entries(metrics).every(([key,max])=>{const n=number(item[key]);return !Number.isNaN(n)&&(n===null||n<=max)})}
function inspect(record){
 if(!record||typeof record!=='object'||Array.isArray(record))return {ok:false};if(!Object.prototype.hasOwnProperty.call(record,'mealItemsV1'))return {ok:true,items:[]};
 const rows=record.mealItemsV1;if(!Array.isArray(rows)||rows.length>50||!rows.every(valid))return {ok:false};try{return {ok:true,items:clone(rows)}}catch(_){return {ok:false}}
}
function fields(item){return Object.fromEntries(keys.map(key=>[key,item?.[key]==null?'':String(item[key])]))}
function materialize(values,original=null,initial=null){
 if(!values||typeof values!=='object'||keys.some(key=>typeof values[key]!=='string'))return {ok:false,reason:'Review the meal item fields.'};
 const name=values.name.trim();if(!name||name.length>100||values.portion.length>100)return {ok:false,reason:'Enter an item name and a portion of 100 characters or less.'};
 let result;try{result=original?clone(original):{}}catch(_){return {ok:false,reason:'This item needs review.'}}
 for(const key of keys){if(original&&initial&&values[key]===initial[key])continue;const value=values[key];if(key==='name')result.name=name;else if(key==='portion')result.portion=value.trim()||null;else{const n=number(value);if(Number.isNaN(n)||n!==null&&n>metrics[key])return {ok:false,reason:'Enter valid, non-negative nutrient values.'};result[key]=n}}
 if(!valid(result))return {ok:false,reason:'This item needs review.'};return {ok:true,item:result};
}
function summary(items){
 if(!Array.isArray(items)||!items.every(valid))return {ok:false};const totals={};for(const key of Object.keys(metrics)){let value=0,known=0;for(const item of items){const n=number(item[key]);if(n!==null){value+=n;known++}}if(!Number.isFinite(value))return {ok:false};totals[key]={value:known?value:null,known,count:items.length,complete:items.length>0&&known===items.length}}return {ok:true,totals};
}
return Object.freeze({inspect,fields,materialize,summary});
});
