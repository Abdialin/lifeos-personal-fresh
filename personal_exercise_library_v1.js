/* LifeOS exercise reference. Catalog entries are not workout records. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.LifeOSExerciseLibraryV1=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const KEY='lifeos.personal.exercise-favorites.v1';
const uncertainStores=new WeakSet();
const groups=[
 ['Chest',['Bench press','Incline bench press','Dumbbell press','Chest fly','Cable crossover','Push-up']],
 ['Back',['Pull-up','Lat pulldown','Bent-over row','Seated cable row','Single-arm dumbbell row','Deadlift']],
 ['Shoulders',['Overhead press','Dumbbell shoulder press','Lateral raise','Front raise','Rear delt fly','Face pull']],
 ['Arms',['Biceps curl','Hammer curl','Triceps extension','Triceps pushdown','Preacher curl','Close-grip push-up']],
 ['Legs',['Squat','Goblet squat','Lunge','Leg press','Romanian deadlift','Calf raise']],
 ['Core',['Plank','Side plank','Dead bug','Bird dog','Reverse crunch','Pallof press']]
];
const slug=value=>value.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const catalog=Object.freeze(groups.flatMap(([muscle,names])=>names.map(name=>Object.freeze({id:slug(muscle)+'-'+slug(name),name,muscle}))));
const muscles=Object.freeze(groups.map(([name])=>name));
// Unknown future favorite IDs are retained; corrupt or duplicate bytes block writes.
function inspect(store){let raw;try{raw=store.getItem(KEY)}catch(_){return {ok:false,reason:'Exercise favorites are unavailable. Saved data was retained.'}}if(raw===null)return {ok:true,raw:null,ids:[]};let ids;try{ids=JSON.parse(raw)}catch(_){return {ok:false,raw,reason:'Exercise favorites need review. Saved data was retained.'}}if(!Array.isArray(ids)||ids.length>1000||ids.some(id=>typeof id!=='string'||!id.trim()||id!==id.trim())||new Set(ids).size!==ids.length)return {ok:false,raw,reason:'Exercise favorites need review. Saved data was retained.'};return {ok:true,raw,ids}}
function uncertain(store){if(store&&(typeof store==='object'||typeof store==='function'))uncertainStores.add(store);return {ok:false,uncertain:true,reason:'The favorite save could not be verified. Preserve a recovery backup and review the saved data.'}}
// A reviewed replacement is one checked write. Do not discard identifiers a
// newer version understands, and never roll back an uncertain write blindly.
function replace(store,ids,expectedRaw){
 if(store&&(typeof store==='object'||typeof store==='function')&&uncertainStores.has(store))return uncertain(store);
 const before=inspect(store);if(!before.ok)return {ok:false,reason:before.reason};if(before.raw!==expectedRaw)return {ok:false,reason:'Favorites changed elsewhere. Review the current list before trying again.'};
 let next;try{next=JSON.stringify(ids)}catch(_){return {ok:false,reason:'Favorite details need review. No changes were saved.'}}const candidate=inspect({getItem:()=>next});if(!candidate.ok)return {ok:false,reason:'Favorite details need review. No changes were saved.'};
 const known=new Set(catalog.map(item=>item.id));if(before.ids.some(id=>!known.has(id)&&!candidate.ids.includes(id)))return {ok:false,reason:'Unknown favorite identifiers need review. Existing data was retained.'};
 try{store.setItem(KEY,next)}catch(_){let after;try{after=store.getItem(KEY)}catch(_){after=undefined}return after===before.raw?{ok:false,reason:'Favorites were not saved. Existing data was retained.'}:uncertain(store)}
 let after;try{after=store.getItem(KEY)}catch(_){after=undefined}if(after!==next)return uncertain(store);return {ok:true,raw:next,ids:candidate.ids};
}
function toggle(store,id,expectedRaw){
 if(store&&(typeof store==='object'||typeof store==='function')&&uncertainStores.has(store))return uncertain(store);const before=inspect(store);if(!before.ok)return {ok:false,reason:before.reason};if(before.raw!==expectedRaw)return {ok:false,reason:'Favorites changed elsewhere. Review the current list before trying again.'};if(!catalog.some(item=>item.id===id))return {ok:false,reason:'This exercise is unavailable.'};const ids=before.ids.includes(id)?before.ids.filter(value=>value!==id):before.ids.concat(id);return replace(store,ids,expectedRaw);
}
return Object.freeze({KEY,catalog,muscles,inspect,toggle,replace});
});
