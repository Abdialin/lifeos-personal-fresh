/* V234: user-requested, user-chosen Android JSON export via SAF.
   No automatic file writes and no network requests. */
(function(root){
'use strict';
const pending=new Map();
function id(){return 'b'+Date.now().toString(36)+Math.random().toString(36).slice(2,10)}
function ack(requestId,ok){
 const key=String(requestId||'');const entry=pending.get(key);if(!entry)return false;
 clearTimeout(entry.timer);pending.delete(key);
 if(ok===true)entry.resolve(true);
 else entry.reject(new Error('Android backup save failed or was cancelled. Restore remains disabled.'));
 return true;
}
function save(filename,contents){
 if(!root.LifeOSNative||typeof root.LifeOSNative.postMessage!=='function')
  return Promise.reject(new Error('Native file export is not available in this browser.'));
 const workspace=/^LifeOS_v234_(android_local_before_adoption|server_revision_[0-9]+)\.json$/.test(filename);
 const part=/^LifeOS_meal_photos_[0-9]{8}_part_([1-9][0-9]{0,3})_of_([1-9][0-9]{0,3})\.json$/.exec(filename);
 const photo=!!part&&+part[2]<=5000&&+part[1]<=+part[2];
 if(!workspace&&!photo)return Promise.reject(new Error('Invalid backup filename.'));
 if(photo&&root.LifeOSNativePhotoBackupV1!==true)return Promise.reject(new Error('Android photo backup is not available in this app version.'));
 if(typeof contents!=='string'||contents.length>(photo?12_000_000:10_000_000))
  return Promise.reject(new Error(photo?'Photo backup part exceeds the Android export limit.':'Backup exceeds the 10 MB Android export limit.'));
 if(photo&&(typeof TextEncoder==='undefined'||new TextEncoder().encode(contents).length>12_000_000))
  return Promise.reject(new Error('Photo backup part exceeds the Android export limit.'));
 const requestId=id();let message;
 try{message=JSON.stringify({kind:'backup-export',requestId,filename,contents})}catch(e){return Promise.reject(e)}
 if(photo&&message.length>12_500_000)return Promise.reject(new Error('Photo backup part exceeds the Android message limit.'));
 return new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>{pending.delete(requestId);reject(new Error('Android backup save timed out.'))},180000);
  pending.set(requestId,{timer,resolve,reject});
  try{root.LifeOSNative.postMessage(message)}
  catch(e){clearTimeout(timer);pending.delete(requestId);reject(e)}
 });
}
root.LifeOSV234BackupBridge={ack,save};
})(typeof window!=='undefined'?window:globalThis);
