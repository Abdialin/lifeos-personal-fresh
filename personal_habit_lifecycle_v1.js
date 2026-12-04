/* Local-day habit pause history. No activity, plan or confirmation is changed. */
(function(root){'use strict';
 function dayKey(at){const d=new Date(at);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
 function validDay(value){
  const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(typeof value==='string'?value:'');if(!m)return false;
  const d=new Date(Number(m[1]),Number(m[2])-1,Number(m[3]),12);
  return d.getFullYear()===Number(m[1])&&d.getMonth()===Number(m[2])-1&&d.getDate()===Number(m[3]);
 }
 function state(def,day){
  if(!def||typeof def!=='object'||!validDay(day))return {ok:false,reason:'Habit pause history needs review.'};
  const events=def.habitPauseEventsV1;
  if(events===undefined)return {ok:true,paused:false};
  if(!Array.isArray(events))return {ok:false,reason:'Habit pause history needs review.'};
  let previousDay='',previousAt=-Infinity,wasPaused=false,paused=false;
  for(const event of events){
   if(!event||typeof event!=='object'||!validDay(event.day)||typeof event.at!=='number'||!Number.isFinite(event.at)||event.at<0||event.at<previousAt||event.day<previousDay||!['pause','resume'].includes(event.action)||(event.action==='pause')===wasPaused)return {ok:false,reason:'Habit pause history needs review.'};
   wasPaused=event.action==='pause';previousDay=event.day;previousAt=event.at;
   if(event.day<=day)paused=wasPaused;
  }
  return {ok:true,paused};
 }
 function transition(def,action,at){
  if(typeof at!=='number'||!Number.isFinite(at)||at<0||!['pause','resume'].includes(action))return {ok:false,reason:'The pause change could not be verified.'};
  const day=dayKey(at),current=state(def,day),events=def?.habitPauseEventsV1===undefined?[]:def.habitPauseEventsV1;
  if(!current.ok)return current;
  const last=events.at(-1);
  if(last&&(last.day>day||last.at>at))return {ok:false,reason:'The device date or pause history needs review.'};
  if((action==='pause')===current.paused)return {ok:false,reason:'This habit changed. Review its current status.'};
  return {ok:true,next:{...def,habitPauseEventsV1:events.concat({action,day,at})}};
 }
 function stateAt(def,at){
  if(typeof at!=='number'||!Number.isFinite(at)||at<0)return {ok:false,reason:'Habit pause history needs review.'};
  const valid=state(def,dayKey(at));if(!valid.ok)return valid;
  let paused=false;for(const event of def.habitPauseEventsV1||[]){if(event.at<=at)paused=event.action==='pause'}
  return {ok:true,paused};
 }
 const api=Object.freeze({state,stateAt,transition,dayKey,validDay});
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(root)root.LifeOSHabitLifecycleV1=api;
})(typeof window!=='undefined'?window:null);
