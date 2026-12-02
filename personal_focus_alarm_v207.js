/* LifeOS V221 focus + personal alarms. Local-only; no tracked activity writes.
 * Wall-clock pause/break accounting, explicit audible/vibration test, visible
 * acknowledgement and snooze, repeat while open only. */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else if(root)root.LifeOSFocusV207=api;})(typeof globalThis!=='undefined'?globalThis:this,function(root){
'use strict';
const KEY='lifeos.personal.focus.v207',MIN=60000;
const remaining=(end,at)=>Math.max(0,Number(end)-Number(at));
const format=ms=>{const t=Math.floor(Math.max(0,Number(ms)||0)/1000);return String(Math.floor(t/3600)).padStart(2,'0')+':'+String(Math.floor(t/60)%60).padStart(2,'0')+':'+String(t%60).padStart(2,'0')};
const normalizeState=s=>s&&Number.isFinite(Number(s.end))&&Number(s.end)>0?{...s,mode:['running','paused','break','ringing'].includes(s.mode)?s.mode:'running',kind:s.kind==='alarm'?'alarm':'focus',label:String(s.label||'Focus').slice(0,80),remainingMs:Math.max(0,Number(s.remainingMs)||0),breakMs:Math.max(0,Number(s.breakMs)||0),pauseMs:Math.max(0,Number(s.pauseMs)||0),plannedMs:Math.max(0,Number(s.plannedMs)||0),startedAt:Number.isFinite(Number(s.startedAt))?Number(s.startedAt):Number(s.modeAt)||Number(s.end)}:null;
function init(){
 const parent=document.getElementById('trackQuickPanel');if(!parent||document.getElementById('lo207-focus'))return;
 const alerts=root.LifeOSAlertEngineV221;
 const details=document.createElement('details');details.id='lo207-focus';details.className='lo207-focus';
 details.innerHTML='<summary>Focus mode & alarms · Sound + vibration</summary>'+
 '<p class="sub">Focus sessions are independent of tracked activities. Sound and vibration need browser permission/support and may stop when your phone locks or the browser sleeps. Android system-wide Do Not Disturb is not controlled.</p>'+
 '<label class="sub" for="lo207-focus-label">Focus activity</label><input class="field" id="lo207-focus-label" maxlength="80" value="Studying">'+
 '<label class="sub" for="lo207-focus-minutes">Focus duration (minutes)</label><input class="field" id="lo207-focus-minutes" type="number" min="1" max="240" value="45">'+
 '<label class="sub" for="lo207-focus-cycles">Focus cycles</label><input class="field" id="lo207-focus-cycles" type="number" min="1" max="8" value="1">'+
 '<label><input type="checkbox" id="lo207-focus-auto-break"> Automatically time breaks between cycles</label><label class="sub" for="lo207-focus-break-minutes">Automatic break (minutes)</label><input class="field" id="lo207-focus-break-minutes" type="number" min="1" max="60" value="10">'+
 '<div class="row"><button class="btn primary" id="lo207-start-focus" type="button">Start focus</button><button class="btn outline" id="lo207-notify-permission" type="button">Allow notifications</button></div>'+
 '<label class="sub" for="lo207-alarm-time">Alarm clock time</label><div class="row"><input class="field" id="lo207-alarm-time" type="time"><button class="btn outline" id="lo207-set-alarm" type="button">Set alarm</button></div>'+
 '<div class="row" id="lo224-native-settings" hidden><button class="btn outline" type="button" id="lo224-native-alarms">Android alarm settings</button><button class="btn outline" type="button" id="lo224-native-notifications">Android notification settings</button><button class="btn outline" type="button" id="lo227-native-test">Test Android alarm sound & vibration</button><button class="btn outline" type="button" id="lo229-battery-settings">Android battery settings</button><button class="btn outline" type="button" id="lo230-diagnostics">Check Android notification health</button></div>'+
 '<div class="lo221-settings"><h4>Alert sound & vibration</h4>'+
 '<label><input type="checkbox" id="lo221-sound"> Play alarm sound</label>'+
 '<label><input type="checkbox" id="lo221-vibrate"> Vibrate on supported Android devices</label>'+
 '<label for="lo221-volume">Sound volume <output id="lo221-volume-label">75%</output></label><input type="range" min="0" max="100" step="5" id="lo221-volume">'+
 '<label for="lo221-repeat">Repeat while the app stays open</label><select class="field" id="lo221-repeat"><option value="10">Every 10 seconds</option><option value="20">Every 20 seconds</option><option value="30">Every 30 seconds</option><option value="60">Every 60 seconds</option></select>'+
 '<div class="row"><button class="btn outline" type="button" id="lo221-test">Test sound & vibration</button><button class="btn outline" type="button" id="lo221-stop-test">Stop alert</button></div>'+
 '<p class="sub" id="lo221-capabilities"></p></div>'+
 '<div id="lo221-live-controls" hidden><div class="row"><button class="btn outline" id="lo221-pause" type="button">Pause</button><button class="btn outline" id="lo221-break" type="button">Break</button><button class="btn outline" id="lo221-end" type="button">End</button><button class="btn primary" id="lo221-open" type="button">Open focus view</button></div><p id="lo221-session-stats" class="sub"></p></div>'+
 '<p id="lo207-focus-status" class="sub" role="status" aria-live="polite"></p>';
 parent.append(details);
 const style=document.createElement('style');
 style.textContent='#lo207-focus .lo221-settings{margin:12px 0;padding:12px;border:1px solid #3d7082;border-radius:13px;background:#142638}#lo207-focus .lo221-settings label{display:block;margin:8px 0;color:#e9f6fa}#lo207-focus input[type=range]{width:100%}#lo207-focus .row{display:flex;flex-wrap:wrap;gap:8px}#lo207-focus button{min-height:42px}#lo207-focus-layer[hidden],#lo221-alert-layer[hidden],#lo221-live-controls[hidden],#lo224-native-settings[hidden]{display:none!important}#lo207-focus-layer button,#lo221-alert-layer button{min-height:45px}#lo207-focus-layer .row,#lo221-alert-layer .row{display:flex;flex-wrap:wrap;justify-content:center;gap:8px}#lo207-focus-layer h2,#lo221-alert-layer h2{color:#f7fcff}';
 document.head.append(style);
 const layer=document.createElement('aside');layer.id='lo207-focus-layer';layer.hidden=true;layer.setAttribute('aria-label','LifeOS Focus Mode');
 layer.style.cssText='position:fixed;inset:0;background:#081626;color:#e9faf7;z-index:2147483000;display:none;align-items:center;justify-content:center;padding:20px';
 layer.innerHTML='<div style="width:min(100%,480px);border:1px solid #4e7e7a;border-radius:22px;padding:24px;background:#12253a;text-align:center"><p>FOCUS MODE · LifeOS</p><h2 id="lo207-focus-title"></h2><div id="lo207-focus-clock" role="timer" style="font-size:clamp(44px,11vw,70px);font-variant-numeric:tabular-nums;font-weight:750;margin:16px 0"></div><p id="lo221-focus-state">Focus running</p><p id="lo221-focus-detail" class="sub"></p><div class="row"><button type="button" class="btn primary" id="lo221-layer-pause">Pause</button><button type="button" class="btn outline" id="lo221-layer-break">Break</button><button type="button" class="btn outline" id="lo207-hide-focus">Minimize</button><button type="button" class="btn danger" id="lo207-cancel-focus">End focus</button></div><p class="sub">Your tracked activities keep their own timers. Focus pause/break time is separate.</p></div>';
 document.body.append(layer);
 const alarmPanel=document.createElement('aside');alarmPanel.id='lo221-alert-layer';alarmPanel.hidden=true;alarmPanel.setAttribute('role','alertdialog');alarmPanel.setAttribute('aria-modal','true');alarmPanel.setAttribute('aria-label','LifeOS alarm reached');alarmPanel.style.cssText='position:fixed;inset:0;background:#0a1422ed;color:#fff;z-index:2147483001;display:none;align-items:center;justify-content:center;padding:18px';
 alarmPanel.innerHTML='<div style="width:min(100%,460px);background:#20314a;border:2px solid #f0be74;border-radius:20px;text-align:center;padding:24px"><h2>⏰ Alarm reached</h2><p id="lo221-alert-label"></p><p class="sub">Sound and vibration repeat while this page remains active. Phone silent mode and background restrictions may prevent alerts.</p><p id="lo221-alert-error" role="alert"></p><div class="row"><button id="lo221-next-cycle" class="btn primary" type="button" hidden>Start next cycle</button><button id="lo221-dismiss" class="btn primary" type="button">Dismiss alarm</button><button id="lo221-snooze" class="btn outline" type="button">Snooze 5 minutes</button><button id="lo221-review-current" class="btn outline" type="button" hidden>Review current session</button></div></div>';
 document.body.append(alarmPanel);
 const $=id=>document.getElementById(id),status=$('lo207-focus-status');
 const actionFeedback=message=>{
  let p=document.getElementById('lo270-focus-feedback');
  if(!p){
   p=document.createElement('p');p.id='lo270-focus-feedback';
   p.setAttribute('role','status');p.setAttribute('aria-live','polite');
   p.style.cssText='padding:11px 13px;margin:9px 0;border:1px solid #597f92;border-radius:10px;background:#233a4b;color:#f2fbff;font-size:13px;line-height:1.5';
   details.append(p);
  }
  p.textContent=message;
  status.textContent=message;
 };
 function snapshot(){
  try{
   const raw=root.localStorage.getItem(KEY);if(raw===null)return {ok:true,raw,value:null};
   const value=normalizeState(JSON.parse(raw));
   if(!value)return {ok:false,message:'Saved Focus state needs review. No change was made.'};
   return {ok:true,raw,value};
  }catch(_){return {ok:false,message:'Saved Focus state could not be read. No change was made.'}}
 }
 const load=()=>{const state=snapshot();return state.ok?state.value:null};
 function reportFocusProblem(message,uncertain=false){
  actionFeedback(message);
  if(!alarmPanel.hidden)$('lo221-alert-error').textContent=message;
  root.dispatchEvent(new CustomEvent('lifeos-v221-focus-save-error',{detail:{message,uncertain}}));
 }
 function inspectCycle(s){
  if(!Object.prototype.hasOwnProperty.call(s||{},'cyclePlanV1'))return {ok:true,plan:null};
  const p=s.cyclePlanV1;
  if(!p||typeof p!=='object'||Array.isArray(p)||!Number.isInteger(p.total)||p.total<2||p.total>8||!Number.isInteger(p.index)||p.index<1||p.index>p.total||typeof p.autoBreak!=='boolean'||!Number.isSafeInteger(p.breakMs)||p.breakMs<0||p.autoBreak&&(p.breakMs<MIN||p.breakMs>60*MIN)||!Number.isSafeInteger(s.plannedMs)||s.plannedMs<MIN||s.plannedMs>240*MIN||!Number.isSafeInteger(s.end)||!Number.isSafeInteger(s.modeAt))return {ok:false};
  if(Object.prototype.hasOwnProperty.call(s,'autoBreakUntil')&&(!p.autoBreak||p.index>=p.total||s.mode!=='break'||!Number.isSafeInteger(s.autoBreakUntil)||s.autoBreakUntil-s.modeAt!==p.breakMs))return {ok:false};
  return {ok:true,plan:p};
 }
 const native=root.LifeOSNative;
 if(native&&typeof native.postMessage==='function'){
  $('lo224-native-settings').hidden=false;
  $('lo227-native-test').onclick=()=>{try{
   native.postMessage(JSON.stringify({kind:'alarm-test'}));
   status.textContent='Native test requested. If silent, check Android notification channel settings, phone volume and Do Not Disturb.';
  }catch(_){status.textContent='Native alarm test unavailable.'}};
  for(const [id,target] of [['lo224-native-alarms','alarms'],['lo224-native-notifications','notifications'],['lo229-battery-settings','battery'],['lo230-diagnostics','diagnostics']]){
   $(id).onclick=()=>{try{native.postMessage(JSON.stringify({kind:'settings-request',target}))}
    catch(_){status.textContent='Unable to open Android settings.'}};
  }
 }
 root.dispatchEvent(new Event('lifeos-v207-focus-ready'));
 function save(s,expectedRaw){
  if(root.lifeosFocusSaveUnverified){reportFocusProblem('The Focus save could not be verified. Review the saved session before retrying.',true);return false}
  let before;try{before=root.localStorage.getItem(KEY)}catch(_){reportFocusProblem('Could not read saved Focus state. No change was made.');return false}
  if(before!==expectedRaw){reportFocusProblem('Focus changed while the action was open. Review the current session before retrying.');return false}
  const desired=s?JSON.stringify(s):null;
  try{
   if(!s)root.localStorage.removeItem(KEY);else root.localStorage.setItem(KEY,desired);
   if(root.localStorage.getItem(KEY)!==desired)throw Error('Focus state read-back mismatch');
   root.dispatchEvent(new CustomEvent('lifeos-v221-focus-changed',{detail:{before:expectedRaw,after:desired}}));return true;
  }catch(_){
   let after;try{after=root.localStorage.getItem(KEY)}catch(_){after=undefined}
   if(after===undefined||after!==expectedRaw){root.lifeosFocusSaveUnverified=true;reportFocusProblem('The Focus save could not be verified. The saved session may have changed; review it before retrying.',true)}
   else reportFocusProblem('Could not save Focus. This change was not saved; the previous session remains unchanged.');
   return false;
  }
 }
 let current=load(),lastAlertAt=0,alertOpen=false,alarmRevision=null,audioCheck='';
 const config=alerts?.load?.()||{sound:true,vibration:true,volume:75,repeatSeconds:20};
 $('lo221-sound').checked=config.sound;$('lo221-vibrate').checked=config.vibration;$('lo221-volume').value=config.volume;$('lo221-repeat').value=config.repeatSeconds;
 function setConfig(){
  const cfg={sound:$('lo221-sound').checked,vibration:$('lo221-vibrate').checked,volume:Number($('lo221-volume').value),repeatSeconds:Number($('lo221-repeat').value)};
  $('lo221-volume-label').textContent=cfg.volume+'%';
  const saved=alerts?.save?.(cfg);if(saved&&!saved.ok)status.textContent='Alert settings were not saved.';
  capability();
 }
 function capability(){
  const c=alerts?.capabilities?.()||{};
  $('lo221-capabilities').textContent='Sound: '+(c.audioReady?'ready':c.audioSupported?'tap Test to unlock':'unsupported')+' · Vibration: '+(c.vibrationSupported?'supported by browser':'unavailable')+' · Notifications: '+(c.notificationPermission||'unsupported')+'. Browser and Android may suppress sound in the background.';
 }
 for(const id of ['lo221-sound','lo221-vibrate','lo221-volume','lo221-repeat'])$(id).addEventListener('change',setConfig);
 $('lo221-volume').addEventListener('input',()=>$('lo221-volume-label').textContent=$('lo221-volume').value+'%');
 function alertSignal(){
  const r=alerts?.play?.(alerts?.load?.());
  audioCheck=r?.sound?'Sound played inside this tab.':r?.primed?'Sound unavailable; check phone volume.':'Sound not unlocked — tap Test sound & vibration while this page is open.';
  if(r?.vibration)audioCheck+=' Vibration requested.';
  else if(alerts?.load?.()?.vibration)audioCheck+=' Vibration may be unsupported or blocked.';
 }
 async function primeSound(){
  const result=await alerts?.unlock?.();
  capability();return result;
 }
 $('lo221-test').onclick=async()=>{const r=await primeSound();alertSignal();status.textContent='Test: '+(r?.reason||'Sound unavailable')+' '+audioCheck};
 $('lo221-stop-test').onclick=()=>{alerts?.vibrate?.(0);status.textContent='Test finished. Browser tone ends automatically.'};
 async function notification(label){
  try{
   if(root.Notification?.permission!=='granted'||!root.navigator?.serviceWorker)return;
   const reg=await root.navigator.serviceWorker.register('./lifeos_notifications_sw.js');
   const opts={body:'Your scheduled focus or alarm time has arrived. Open LifeOS to dismiss or snooze.',tag:'lifeos-v221-alarm',requireInteraction:true,silent:false,data:{url:'/?timer=review'}};
   if(alerts?.load?.()?.vibration)opts.vibrate=[220,100,220,100,380];
   await reg.showNotification('LifeOS alarm · '+String(label).slice(0,65),opts);
  }catch(_){}
 }
 function startRinging(saved){
  if(!saved?.ok||!saved.value)return;
  const next={...saved.value,mode:'ringing',remainingMs:0};
  if(saved.value.mode!=='ringing'&&!save(next,saved.raw))return;
  current=next;alertOpen=true;lastAlertAt=0;
  // Bind the alert to the alarm we actually observed or saved. A different
  // session may be written after read-back and must never become this alert's
  // revision merely because it was the next value read from storage.
  alarmRevision=saved.value.mode==='ringing'?saved.raw:JSON.stringify(next);
  alarmPanel.hidden=false;alarmPanel.style.display='flex';$('lo221-alert-label').textContent=current.label;
  $('lo221-alert-error').textContent='';$('lo221-review-current').hidden=true;const cycle=inspectCycle(current);$('lo221-next-cycle').hidden=!(cycle.ok&&cycle.plan&&cycle.plan.index<cycle.plan.total&&current.kind==='focus');$('lo221-snooze').textContent=cycle.plan?'Snooze as alarm (5 minutes)':'Snooze 5 minutes';
  layer.hidden=true;layer.style.display='none';status.textContent=current.label+' · Alarm reached. Dismiss or snooze.';
  if(document.visibilityState!=='hidden'){alertSignal();lastAlertAt=Date.now()}
  notification(current.label);
 }
 // Native alarm snooze may occur while WebView is suspended. Reconcile on return.
 // Only a previously expired/ringing alarm may be extended, never an unrelated new session.
 function applyNativeSnooze(untilMs){
  const until=Number(untilMs),now=Date.now(),saved=snapshot();if(!saved.ok){reportFocusProblem(saved.message);return false}const c=saved.value;
  if(!c||!Number.isFinite(until)||until<=now||until>now+5*MIN+10000)return false;
  if(c.mode!=='ringing'&&!(c.mode==='running'&&c.end<=now))return false;
  const next={...c,kind:'alarm',mode:'running',end:until,remainingMs:until-now,modeAt:now};
  if(!save(next,saved.raw))return false;current=next;
  alertOpen=false;alarmPanel.hidden=true;alarmPanel.style.display='none';
  alerts?.vibrate?.(0);update();return true;
 }
 root.LifeOSNativeFocusSync={applyNativeSnooze};
 function advanceAutomaticCycle(saved,time){
  const c=saved.value,check=inspectCycle(c),plan=check.plan;if(!check.ok){status.textContent='Focus cycle settings need review. No change was made.';return true}
  if(!plan?.autoBreak||c.kind!=='focus')return false;
  let next=null;
  if(c.mode==='running'&&time>=c.end&&plan.index<plan.total){
   const until=c.end+plan.breakMs;if(!Number.isSafeInteger(until)){status.textContent='Focus break time needs review. No change was made.';return true}
   next={...c,mode:'break',modeAt:c.end,remainingMs:c.plannedMs,autoBreakUntil:until};
  }else if(c.mode==='break'&&Number.isFinite(c.autoBreakUntil)&&time>=c.autoBreakUntil){
   const started=c.autoBreakUntil,end=started+c.plannedMs;if(!Number.isSafeInteger(end)){status.textContent='Focus cycle time needs review. No change was made.';return true}
   next={...c,mode:'running',modeAt:started,end,remainingMs:c.plannedMs,breakMs:c.breakMs+Math.max(0,started-c.modeAt),cyclePlanV1:{...plan,index:plan.index+1}};delete next.autoBreakUntil;
  }
  if(!next)return false;
  if(save(next,saved.raw)){current=next;update()}
  return true;
 }
 function update(){
  const saved=snapshot();if(!saved.ok){status.textContent=saved.message;return}current=saved.value;
  const c=current;
  if(!c){
   $('lo221-live-controls').hidden=true;
   layer.hidden=true;layer.style.display='none';
   alarmPanel.hidden=true;alarmPanel.style.display='none';alertOpen=false;return;
  }
  $('lo221-live-controls').hidden=false;
  if(root.lifeosFocusSaveUnverified){status.textContent='Focus save could not be verified. Review the saved session before retrying.';return}
  if(c.kind==='focus'&&advanceAutomaticCycle(saved,Date.now()))return;
  if(c.mode==='ringing'){
   if(!alertOpen){startRinging(saved);return}
   if(!document.hidden&&Date.now()-lastAlertAt>=(alerts?.load?.()?.repeatSeconds||20)*1000){alertSignal();lastAlertAt=Date.now()}
   return;
  }
  if(c.mode==='running'&&Date.now()>=c.end){startRinging(saved);return}
  const inAutoBreak=c.mode==='break'&&Number.isFinite(c.autoBreakUntil),left=c.mode==='running'?remaining(c.end,Date.now()):inAutoBreak?remaining(c.autoBreakUntil,Date.now()):c.remainingMs;
  $('lo207-focus-title').textContent=c.label;
  $('lo207-focus-clock').textContent=format(left);
  $('lo221-focus-state').textContent=c.mode==='paused'?'Paused':c.mode==='break'?'Break':'Focus running';
  const pauseMs=c.pauseMs+(c.mode==='paused'&&Number.isFinite(c.modeAt)?Math.max(0,Date.now()-c.modeAt):0);
  const breakMs=c.breakMs+(c.mode==='break'&&Number.isFinite(c.modeAt)?Math.max(0,Date.now()-c.modeAt):0);
  const focusedMs=c.kind==='focus'?(inAutoBreak?c.plannedMs:Math.max(0,(c.plannedMs||0)-left)):0;
  $('lo221-focus-detail').textContent=(c.kind==='focus'?'Focused '+format(focusedMs)+' · ':'')+'Break '+format(breakMs)+' · Paused '+format(pauseMs)+' · Time left '+format(left);
  $('lo221-session-stats').textContent=c.label+' · '+format(left)+' left'+(c.kind==='focus'?' · Focused '+format(focusedMs):'')+' · Paused '+format(pauseMs)+' · Break '+format(breakMs)+' · '+(c.mode==='break'?'Break in progress':c.mode==='paused'?'Paused':'Running');
  $('lo221-layer-pause').textContent=c.mode==='paused'?'Resume':c.mode==='break'?'Resume focus':'Pause';
  $('lo221-layer-break').textContent=c.mode==='break'?'Resume focus':'Break';
  $('lo221-pause').textContent=$('lo221-layer-pause').textContent;
  $('lo221-break').textContent=$('lo221-layer-break').textContent;
  status.textContent=c.label+' · '+format(left)+' remaining ('+c.mode+').';
 }
 function changeMode(next,expectedRaw){
  const saved=snapshot();if(!saved.ok){reportFocusProblem(saved.message);return false}
  if(expectedRaw!==undefined&&saved.raw!==expectedRaw){reportFocusProblem('Focus changed. Review the current session before retrying.');return false}
  current=saved.value;if(!current||current.kind!=='focus'||current.mode==='ringing')return false;
  const t=Date.now(),previous=current.mode;
  if(previous==='running')current.remainingMs=remaining(current.end,t);
  if(previous==='break'&&Number.isFinite(current.modeAt))current.breakMs+=Math.max(0,t-current.modeAt);
  if(previous==='paused'&&Number.isFinite(current.modeAt))current.pauseMs=(current.pauseMs||0)+Math.max(0,t-current.modeAt);
  if(previous==='break'&&next==='running'&&Number.isFinite(current.autoBreakUntil)){
   const check=inspectCycle(current);if(!check.ok||!check.plan||check.plan.index>=check.plan.total){reportFocusProblem('Focus cycle settings need review. No change was made.');return false}
   current.cyclePlanV1={...check.plan,index:check.plan.index+1};current.remainingMs=current.plannedMs;delete current.autoBreakUntil;
  }
  if(next==='running'){current.end=t+current.remainingMs;current.modeAt=t}
  else{current.modeAt=t;current.mode=next}
  if(next==='running')current.mode='running';
  if(save(current,saved.raw)){
   update();
   actionFeedback(next==='paused'?'Focus paused.':next==='break'?'Break started.':'Focus resumed.');
   return true;
  }else{current=load();return false}
 }
 function pauseOrResume(expectedRaw){
  const saved=snapshot();if(!saved.ok){reportFocusProblem(saved.message);return false}const s=saved.value;
  if(expectedRaw!==undefined&&saved.raw!==expectedRaw){reportFocusProblem('Focus changed. Review the current session before retrying.');return false}
  if(!s||s.kind!=='focus'){actionFeedback('No active focus session to pause or resume.');return false}
  if(s.mode==='ringing'){actionFeedback('Dismiss the finished focus alarm first.');return false}
  return changeMode(s.mode==='running'?'paused':'running',saved.raw)
 }
 function breakOrResume(expectedRaw){
  const saved=snapshot();if(!saved.ok){reportFocusProblem(saved.message);return false}const s=saved.value;
  if(expectedRaw!==undefined&&saved.raw!==expectedRaw){reportFocusProblem('Focus changed. Review the current session before retrying.');return false}
  if(!s||s.kind!=='focus'){actionFeedback('No active focus session to start a break.');return false}
  if(s.mode==='ringing'){actionFeedback('Dismiss the completed focus alarm first.');return false}
  return changeMode(s.mode==='break'?'running':'break',saved.raw)
 }
 function stop(expectedRaw){
  const saved=snapshot();if(!saved.ok){reportFocusProblem(saved.message);return false}const previous=saved.value;
  if(!previous){actionFeedback('No focus session is active.');if(!alarmPanel.hidden){$('lo221-alert-error').textContent='This alarm is no longer active.';$('lo221-review-current').hidden=false}return false}
  if(expectedRaw!==undefined&&saved.raw!==expectedRaw){reportFocusProblem('The alarm changed. Review the current session before dismissing it.');if(!alarmPanel.hidden)$('lo221-review-current').hidden=false;return false}
  if(!save(null,saved.raw)){current=previous;return false}
  current=null;alerts?.vibrate?.(0);update();actionFeedback('Focus/alarm ended. Your tracked activity has not been changed.');
  return true;
 }
 function editFocus({expectedRaw,label,minutes}={}){
  const fail=message=>({ok:false,message});
  if(root.lifeosFocusSaveUnverified)return fail('The Focus save could not be verified. Review the saved session before retrying.');
  const saved=snapshot();if(!saved.ok)return fail(saved.message);
  if(typeof expectedRaw!=='string'||saved.raw!==expectedRaw)return fail('Focus changed. Close and reopen it before editing.');
  const s=saved.value,check=inspectCycle(s),name=typeof label==='string'?label.trim():'';
  if(!s||s.kind!=='focus'||s.mode==='ringing'||!check.ok)return fail('This Focus session needs review before editing.');
  if(!name||name.length>80)return fail('Enter an activity name of up to 80 characters.');
  if(!Number.isSafeInteger(minutes)||minutes<1||minutes>240)return fail('Choose a whole number from 1 to 240 minutes.');
  const now=Date.now(),autoBreak=s.mode==='break'&&Number.isFinite(s.autoBreakUntil),left=s.mode==='running'?remaining(s.end,now):s.remainingMs;
  if(!Number.isSafeInteger(s.plannedMs)||s.plannedMs<MIN||s.plannedMs>240*MIN||!Number.isFinite(left)||left<0||left>s.plannedMs)return fail('This Focus duration needs review before editing.');
  const elapsed=autoBreak?0:s.plannedMs-left,target=minutes*MIN;
  if(target<=elapsed)return fail('Choose a duration longer than the Focus time already elapsed.');
  const next={...s,label:name,plannedMs:target,remainingMs:target-elapsed};
  if(s.mode==='running')next.end=now+next.remainingMs;
  if(!save(next,saved.raw))return fail(root.lifeosFocusSaveUnverified?'The Focus save could not be verified. Review the saved session before retrying.':'Could not save Focus. Review the current session.');
  current=next;update();return {ok:true};
 }
 root.LifeOSFocusActionsV1={edit:editFocus,pauseIfUnchanged:expectedRaw=>typeof expectedRaw==='string'&&pauseOrResume(expectedRaw),breakIfUnchanged:expectedRaw=>typeof expectedRaw==='string'&&breakOrResume(expectedRaw),stopIfUnchanged:expectedRaw=>typeof expectedRaw==='string'&&stop(expectedRaw)};
 async function start(kind){
  const label=$('lo207-focus-label').value.trim()||'Focus';
  let minutes,alarmTime,cyclePlan;
  if(kind==='focus'){
   minutes=Number($('lo207-focus-minutes').value);
   if(!Number.isSafeInteger(minutes)||minutes<1||minutes>240){reportFocusProblem('Choose a focus duration from 1 to 240 minutes.');return}
   const total=Number($('lo207-focus-cycles').value),autoBreak=$('lo207-focus-auto-break').checked,breakMinutes=Number($('lo207-focus-break-minutes').value);
   if(!Number.isSafeInteger(total)||total<1||total>8||autoBreak&&total>1&&(!Number.isSafeInteger(breakMinutes)||breakMinutes<1||breakMinutes>60)){reportFocusProblem('Choose 1–8 cycles and an automatic break of 1–60 minutes.');return}
   if(total>1)cyclePlan={total,index:1,autoBreak,breakMs:autoBreak?breakMinutes*MIN:0};
  }else{
   alarmTime=$('lo207-alarm-time').value;
   if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(alarmTime)){reportFocusProblem('Choose a valid alarm time.');return}
  }
  const saved=snapshot();if(!saved.ok){reportFocusProblem(saved.message);return}
  if(root.lifeosFocusSaveUnverified){reportFocusProblem('The Focus save could not be verified. Review the saved session before retrying.',true);return}
  if(saved.value){
   const existing=saved.value,question='Replace your current '+existing.kind+' ('+existing.label+') with a new '+kind+'?';
   let allowed=false;
   if(typeof root.LifeOSConfirmFocusReplacement==='function')allowed=await root.LifeOSConfirmFocusReplacement(question);
   else{
    allowed=await new Promise(resolve=>{
     const shade=document.createElement('div');shade.style.cssText='position:fixed;inset:0;z-index:2147483005;background:#000b;display:flex;align-items:center;justify-content:center;padding:18px';
     const box=document.createElement('section');box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.style.cssText='width:min(100%,460px);padding:20px;border-radius:17px;background:#162a40;color:#fff;border:1px solid #6595a3';
     const message=document.createElement('p');message.textContent=question;message.style.marginBottom='18px';
     const no=document.createElement('button');no.type='button';no.className='btn outline';no.textContent='Keep current focus';
     const yes=document.createElement('button');yes.type='button';yes.className='btn primary';yes.textContent='Replace focus';
     const finish=value=>{shade.remove();resolve(value)};no.onclick=()=>finish(false);yes.onclick=()=>finish(true);
     box.append(message,no,yes);shade.append(box);document.body.append(shade);no.focus();
    });
   }
   if(!allowed){reportFocusProblem('Current focus kept unchanged.');return}
  }
  let r;try{r=await primeSound()}catch(_){r=null}
  const t=Date.now();let end;
  if(kind==='focus')end=t+minutes*MIN;
  else{const [h,m]=alarmTime.split(':').map(Number),date=new Date(t);date.setHours(h,m,0,0);if(date.getTime()<=t)date.setDate(date.getDate()+1);end=date.getTime()}
  const next={label,kind,end,mode:'running',remainingMs:end-t,plannedMs:kind==='focus'?end-t:0,modeAt:t,startedAt:t,breakMs:0,pauseMs:0,...(cyclePlan?{cyclePlanV1:cyclePlan}:{})};
  if(!save(next,saved.raw))return;current=next;
  alarmPanel.hidden=true;alarmPanel.style.display='none';alertOpen=false;
  if(kind==='focus'){layer.hidden=false;layer.style.display='flex'}
  else{layer.hidden=true;layer.style.display='none'}
  update();status.textContent=label+' started. '+(r?.ok?'Sound unlocked while the browser stays active.':'Sound may be unavailable until you tap Test sound & vibration.');
 }
 $('lo207-start-focus').onclick=()=>start('focus');
 $('lo207-set-alarm').onclick=()=>start('alarm');
 $('lo221-pause').onclick=()=>pauseOrResume();$('lo221-layer-pause').onclick=()=>pauseOrResume();
 $('lo221-break').onclick=()=>breakOrResume();$('lo221-layer-break').onclick=()=>breakOrResume();
 $('lo221-end').onclick=()=>stop();$('lo207-cancel-focus').onclick=()=>stop();
 $('lo221-open').onclick=()=>{if(current?.kind==='focus'){layer.hidden=false;layer.style.display='flex'}};
 $('lo207-hide-focus').onclick=()=>{layer.hidden=true;layer.style.display='none'};
 $('lo221-dismiss').onclick=()=>{if(typeof alarmRevision!=='string'){reportFocusProblem('The alarm could not be verified. Review it before dismissing.');return}stop(alarmRevision)};
 $('lo221-next-cycle').onclick=()=>{
  const saved=snapshot();if(!saved.ok){reportFocusProblem(saved.message);return}const c=saved.value,check=inspectCycle(c),plan=check.plan;
  if(saved.raw!==alarmRevision||!c||c.kind!=='focus'||c.mode!=='ringing'||!check.ok||!plan||plan.index>=plan.total){reportFocusProblem('The Focus session changed. Review it before starting the next cycle.');$('lo221-review-current').hidden=false;return}
  const t=Date.now(),next={...c,mode:'running',modeAt:t,end:t+c.plannedMs,remainingMs:c.plannedMs,cyclePlanV1:{...plan,index:plan.index+1}};
  if(!save(next,saved.raw))return;current=next;alertOpen=false;alarmPanel.hidden=true;alarmPanel.style.display='none';alerts?.vibrate?.(0);update();
 };
 $('lo221-snooze').onclick=()=>{const saved=snapshot();if(!saved.ok){reportFocusProblem(saved.message);return}const c=saved.value;if(!c||saved.raw!==alarmRevision){reportFocusProblem('The alarm changed. Review it before snoozing.');$('lo221-review-current').hidden=false;return}const next={...c,kind:'alarm',mode:'running',end:Date.now()+5*MIN,remainingMs:5*MIN,modeAt:Date.now()};if(!save(next,saved.raw))return;current=next;alertOpen=false;alarmPanel.hidden=true;alarmPanel.style.display='none';alerts?.vibrate?.(0);update();status.textContent='Alarm snoozed for 5 minutes.'};
 $('lo221-review-current').onclick=()=>{alertOpen=false;alarmRevision=null;alarmPanel.hidden=true;alarmPanel.style.display='none';alerts?.vibrate?.(0);update()};
 $('lo207-notify-permission').onclick=async()=>{
  if(!root.Notification){status.textContent='Notifications unsupported.';return}
  try{const result=await root.Notification.requestPermission();status.textContent=result==='granted'?'Notifications allowed. Android controls actual delivery and alert sound.':'Notifications were not granted.'}
  catch(e){status.textContent='Unable to request notification permission: '+String(e.message||e)}
 };
 root.addEventListener('focus',update);
 root.addEventListener('pageshow',update);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)update()});
 setInterval(update,1000);capability();setConfig();update();
}
if(root?.document){if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init()}
return Object.freeze({remaining,format,normalizeState});
});
