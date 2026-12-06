/* LifeOS Personal optional meal photography. All image bytes remain in device IndexedDB.
 * No upload, no nutrition inference, no changes to activity timers.
 */
(function(){'use strict';
const $=id=>document.getElementById(id),DB='lifeos-meal-photos-v1',STORE='photos';
let picked=null;
function database(){return new Promise((ok,fail)=>{if(!window.indexedDB){fail(Error('IndexedDB unavailable'));return}
 const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains(STORE))r.result.createObjectStore(STORE)};
 r.onsuccess=()=>ok(r.result);r.onerror=()=>fail(r.error||Error('Photo storage failed'))})}
// Read, review and write under the same IndexedDB write transaction. A second
// tab cannot commit a newer photo between the reviewed read and this save.
async function write(id,file,selection){
 if(!file||!file.type.startsWith('image/'))throw Error('Please choose an image file');
 if(file.size>8*1024*1024)throw Error('Photo too large: maximum 8 MB');
 const db=await database();try{return await new Promise((ok,fail)=>{
  const tx=db.transaction(STORE,'readwrite'),store=tx.objectStore(STORE),request=store.get(id);let result='pending',failure=null;
  request.onsuccess=()=>{try{
   if(!currentSelection(selection)){result='stale';tx.abort();return}
   if(request.result&&!window.confirm('Replace the photo saved for this activity on this device?')){result='cancelled';tx.abort();return}
   if(!currentSelection(selection)){result='stale';tx.abort();return}
   store.put(file,id);result='saved';
  }catch(e){failure=e;try{tx.abort()}catch(_){}}};
  tx.oncomplete=()=>{if(result==='saved'||result==='stale'||result==='cancelled')ok(result);else fail(failure||Error('Photo save could not be confirmed'))};
  tx.onerror=()=>{};tx.onabort=()=>{if(result==='stale'||result==='cancelled')ok(result);else fail(failure||tx.error||Error('Photo storage aborted'))};
 })}finally{db.close()}
}
async function read(id){const db=await database();try{return await new Promise((ok,fail)=>{const req=db.transaction(STORE,'readonly').objectStore(STORE).get(id);req.onsuccess=()=>ok(req.result||null);req.onerror=()=>fail(req.error)})}finally{db.close()}}
function eligible(s){
 if(/eating|meal|breakfast|lunch|dinner|snack|food/i.test(s.name))return true;
 // An explicit, uniquely identified meal link is evidence even if the
 // activity name itself is ambiguous. No category is inferred from the name.
 let meals;try{meals=window.lifeosReadOnlyWorkspace?.()?.meals}catch(_){return false}if(!Array.isArray(meals)||s?.id==null)return false;
 return meals.some(meal=>{const id=meal?.id,usable=typeof id==='string'?!!id.trim()&&id===id.trim():typeof id==='number'&&Number.isFinite(id)&&id!==0;return usable&&meal.sessionId!=null&&String(meal.sessionId)===String(s.id)&&meals.filter(row=>row?.id!=null&&String(row.id)===String(id)).length===1});
}
// A photo must be attached to one specific reviewed session, even when
// multiple sessions have the same name. Never replace an ambiguous identity.
function uniqueSession(id){const usable=typeof id==='string'?!!id.trim()&&id===id.trim():typeof id==='number'&&Number.isFinite(id)&&id!==0;if(!usable)return null;let rows;try{rows=window.lifeosReadOnlyWorkspace?.()?.sessions}catch(_){return null}if(!Array.isArray(rows))return null;const matches=rows.filter(row=>row?.id!=null&&String(row.id)===String(id));return matches.length===1&&eligible(matches[0])?matches[0]:null}
function currentSelection(selection){const session=selection&&uniqueSession(selection.id);return !!session&&JSON.stringify(session)===selection.snapshot&&(selection.context!=='details'||window.lifeosReviewedDetailsSessionId?.()===selection.id)}
function message(value){const box=$('loMealCameraStatus');if(box)box.textContent=value}
async function preview(id){
 const box=$('loMealPhotoPreview');if(!box)return;box.replaceChildren();
 try{const file=await read(id);if(!file){box.textContent='No meal photo saved yet.';return}
 const img=document.createElement('img');img.alt='Meal photograph saved locally';img.style.cssText='display:block;width:100%;max-height:220px;object-fit:contain;border-radius:12px';
 const url=URL.createObjectURL(file);img.src=url;img.onload=()=>URL.revokeObjectURL(url);box.append(img);
 const txt=document.createElement('p');txt.className='note';txt.textContent='Photo stored on this device only. Calories are not estimated automatically.';box.append(txt);
 }catch(e){box.textContent='Photo preview unavailable: '+e.message}
}
function trigger(id,context){const session=uniqueSession(id),selection=session?{id,snapshot:JSON.stringify(session),context}:null;if(!currentSelection(selection)){message('Activity changed or needs review. No photo was saved.');return}picked=selection;let input=$('loMealCameraInput');if(!input){
 input=document.createElement('input');input.id='loMealCameraInput';input.type='file';input.accept='image/*';input.setAttribute('capture','environment');input.hidden=true;document.body.append(input);
 input.addEventListener('change',async()=>{const file=input.files?.[0],target=picked;picked=null;input.value='';if(!target||!file)return;if(!currentSelection(target)){message('Activity changed or needs review. No photo was saved.');return}
  try{const result=await write(target.id,file,target);if(result==='cancelled'){message('Existing photo kept.');return}if(result==='stale'){message('Activity changed or needs review. No photo was saved.');return}message('Photo saved privately on this device. Add portions and calories manually if you wish.');if(currentSelection(target))await preview(target.id)}
  catch(e){message('Photo not saved: '+e.message)}
 });
 }input.click()}
function decorateDetails(){
 const modal=$('activityDetailsModal'),box=$('loDetailFields');if(!modal||!box||modal.hidden)return;
 const title=$('loDetailSummary')?.textContent||'',id=window.lifeosReviewedDetailsSessionId?.(),matching=uniqueSession(id);if(!matching&&!/eating|meal|breakfast|lunch|dinner|snack|food/i.test(title))return;
 if($('loMealCameraInDetails'))return;
 const row=document.createElement('div');row.id='loMealCameraInDetails';row.className='lo-meal-camera';row.innerHTML='<button type="button" class="btn outline" id="loMealCameraAction">Take / choose a meal photo</button><p class="note">Optional. Photo is stored locally and is not included in cloud sync or the workspace backup. Export device photos separately in Data & backup. No automatic calorie estimate is made.</p><div id="loMealPhotoPreview"></div><div role="status" id="loMealCameraStatus" class="sub"></div>';
 box.append(row);
 if(!matching||matching.status!=='finished'){row.querySelector('button').disabled=true;message('Activity identity needs review. No photo can be attached.');return}
 row.querySelector('button').addEventListener('click',()=>trigger(id,'details'));preview(id);
}
function decorateActive(){
 const data=window.lifeosReadOnlyWorkspace?.();if(!data)return;
 const active=(data.sessions||[]).filter(s=>s.status!=='finished'&&eligible(s));
 const root=$('sessions');if(!root)return;
 for(const s of active){
  if(!uniqueSession(s.id))continue;
  const clock=[...root.querySelectorAll('[data-timer]')].find(x=>x.dataset.timer===s.id);const parent=clock?.closest('.session');if(!parent||parent.querySelector('[data-lo-photo-id]'))continue;
  const button=document.createElement('button');button.type='button';button.className='btn outline lo-capture-while-eating';
  button.dataset.loPhotoId=s.id;button.textContent='Take meal photo';
  button.addEventListener('click',()=>trigger(s.id,'active'));parent.querySelector('.controls')?.append(button);
 }
}
function init(){
 const observer=new MutationObserver(()=>{decorateActive();decorateDetails()});
 for(const id of ['sessions','activityDetailsModal']){const el=$(id);if(el)observer.observe(el,{childList:true,subtree:true,attributes:id==='activityDetailsModal',attributeFilter:id==='activityDetailsModal'?['hidden']:undefined})}
 decorateActive();decorateDetails();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
/* Separate, opt-in browser backup for device-only meal photos. No cloud writes. */
(function(){'use strict';
const DB='lifeos-meal-photos-v1',STORE='photos',MAX_PHOTO=8*1024*1024,MAX_TOTAL=48*1000*1000,MAX_ARCHIVE=70*1000*1000,MAX_ROWS=5000;
function dbOpen(){return new Promise((resolve,reject)=>{if(!window.indexedDB){reject(Error('Photo storage is unavailable.'));return}const req=indexedDB.open(DB,1);req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains(STORE))req.result.createObjectStore(STORE)};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error||Error('Photo storage could not be opened.'));req.onblocked=()=>reject(Error('Photo storage is busy. Close other LifeOS tabs and retry.'))})}
function validKey(key){return typeof key==='string'?!!key.trim()&&key===key.trim():typeof key==='number'&&Number.isFinite(key)&&key!==0}
function validType(type){return typeof type==='string'&&type.length<=100&&/^image\/[a-z0-9.+-]+$/i.test(type)}
function hex(buffer){return Array.from(new Uint8Array(buffer),b=>b.toString(16).padStart(2,'0')).join('')}
async function hash(buffer){if(!window.crypto?.subtle)throw Error('Integrity checking is unavailable in this browser.');return hex(await window.crypto.subtle.digest('SHA-256',buffer))}
async function hashRecord(key,type,bytes){const prefix=new TextEncoder().encode(JSON.stringify([typeof key,key,type])+'\n'),content=new Uint8Array(prefix.length+bytes.length);content.set(prefix);content.set(bytes,prefix.length);return hash(content.buffer)}
async function hashManifest(rows){const data={format:'lifeos-device-meal-photos-v1',version:1,photos:rows.map(row=>[typeof row.key,row.key,row.type,row.sha256])};return hash(new TextEncoder().encode(JSON.stringify(data)).buffer)}

function encode(bytes){let text='';for(let i=0;i<bytes.length;i+=32768)text+=String.fromCharCode(...bytes.subarray(i,i+32768));return btoa(text)}
function decode(value){if(typeof value!=='string'||value.length>Math.ceil(MAX_PHOTO/3)*4||value.length%4!==0||!/^[A-Za-z0-9+/]*={0,2}$/.test(value))throw Error('A photo has invalid encoded data.');let raw;try{raw=atob(value)}catch(_){throw Error('A photo has invalid encoded data.')}if(btoa(raw)!==value)throw Error('A photo has invalid encoded data.');const bytes=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);return bytes}
// Read one cursor item at a time in a single readonly transaction. Stop before
// retaining an oversized collection; no backup file is requested on failure.
async function readAll(){const db=await dbOpen();try{return await new Promise((resolve,reject)=>{
 const tx=db.transaction(STORE,'readonly'),request=tx.objectStore(STORE).openCursor(),photos=[];let total=0,issue=null;
 request.onsuccess=()=>{const cursor=request.result;if(!cursor||issue)return;const key=cursor.key,value=cursor.value;
  if(photos.length>=MAX_ROWS){issue=Error('There are too many photos for one backup. Keep the originals on this device.');return}
  if(!validKey(key)||!(value instanceof Blob)||!validType(value.type)||value.size>MAX_PHOTO){issue=Error('A stored photo needs review. No photos were changed.');return}
  total+=value.size;if(total>MAX_TOTAL){issue=Error('Photos exceed the 48 MB browser archive limit. Keep the originals on this device.');issue.code='PHOTO_COLLECTION_TOO_LARGE';return}
  photos.push({key,value});cursor.continue();
 };
 tx.oncomplete=()=>issue?reject(issue):resolve(photos);tx.onerror=()=>reject(tx.error||Error('Photos could not be read.'));tx.onabort=()=>reject(tx.error||Error('Photo read was cancelled.'));
 })}finally{db.close()}}
async function makeArchive(selected){const photos=selected??await readAll();if(photos.length>MAX_ROWS)throw Error('There are too many photos for one browser archive. The originals remain on this device.');let total=0;for(const p of photos){if(!validKey(p.key)||!(p.value instanceof Blob)||!validType(p.value.type)||p.value.size>MAX_PHOTO)throw Error('A stored photo needs review. No photos were changed.');total+=p.value.size}if(total>MAX_TOTAL)throw Error('Photos exceed the 48 MB browser archive limit. Keep the originals on this device.');const rows=[];for(const p of photos){const bytes=new Uint8Array(await p.value.arrayBuffer());rows.push({key:p.key,type:p.value.type,sha256:await hashRecord(p.key,p.value.type,bytes),base64:encode(bytes)})}return {format:'lifeos-device-meal-photos-v1',version:1,photos:rows,manifestSha256:await hashManifest(rows)}}
// Multipart exports keep only metadata for the complete collection, then read
// one bounded part at a time. Every part is an independently reviewable archive.
async function nativeMetadata(){const db=await dbOpen();try{return await new Promise((resolve,reject)=>{
 const tx=db.transaction(STORE,'readonly'),request=tx.objectStore(STORE).openCursor(),metadata=[];let issue=null;
 request.onsuccess=()=>{const cursor=request.result;if(!cursor||issue)return;const key=cursor.key,value=cursor.value;
  if(metadata.length>=MAX_ROWS){issue=Error('There are too many photos for one backup. Keep the originals on this device.');return}
  if(!validKey(key)||(typeof key==='string'&&key.length>1024)||!(value instanceof Blob)||!validType(value.type)||value.size>MAX_PHOTO){issue=Error('A stored photo needs review. No photos were changed.');return}
  metadata.push({key,type:value.type,size:value.size});cursor.continue();
 };
 tx.oncomplete=()=>issue?reject(issue):resolve(metadata);tx.onerror=()=>reject(tx.error||Error('Photos could not be read.'));tx.onabort=()=>reject(tx.error||Error('Photo read was cancelled.'));
 })}finally{db.close()}}
function sameNativeMetadata(a,b){return a.length===b.length&&a.every((x,i)=>Object.is(x.key,b[i].key)&&x.type===b[i].type&&x.size===b[i].size)}
function nativeBatches(metadata){
 const batches=[];let batch=[],size=0,encoded=512;const encoder=new TextEncoder();
 for(const photo of metadata){const estimate=256+encoder.encode(JSON.stringify(JSON.stringify([photo.key,photo.type]))).length+4*Math.ceil(photo.size/3);
  if(batch.length&&(size+photo.size>6_000_000||encoded+estimate>11_500_000)){batches.push(batch);batch=[];size=0;encoded=512}
  batch.push(photo);size+=photo.size;encoded+=estimate;
 }if(batch.length||!batches.length)batches.push(batch);return batches;
}
async function nativeReadBatch(metadata){const db=await dbOpen();try{return await new Promise((resolve,reject)=>{
 const tx=db.transaction(STORE,'readonly'),os=tx.objectStore(STORE),requests=metadata.map(item=>os.get(item.key));
 tx.oncomplete=()=>{try{resolve(metadata.map((item,i)=>{const value=requests[i].result;if(!(value instanceof Blob)||value.type!==item.type||value.size!==item.size)throw Error('Photos changed during backup. Keep the originals and start again.');return{key:item.key,value}}))}catch(e){reject(e)}};
 tx.onerror=()=>reject(tx.error||Error('Photos could not be read.'));tx.onabort=()=>reject(tx.error||Error('Photo read was cancelled.'));
 })}finally{db.close()}}
async function verifyNativeParts(metadata,batches,fingerprints){
 if(!sameNativeMetadata(metadata,await nativeMetadata()))throw Error('Photos changed during backup. Keep the originals and start again.');
 let index=0;for(const batch of batches){for(const photo of await nativeReadBatch(batch)){
  const expected=fingerprints[index++],bytes=new Uint8Array(await photo.value.arrayBuffer());
  if(!expected||!Object.is(photo.key,expected.key)||photo.value.type!==expected.type||await hashRecord(photo.key,photo.value.type,bytes)!==expected.sha256)throw Error('Photos changed during backup. Keep the originals and start again.');
 }}
 if(index!==fingerprints.length||!sameNativeMetadata(metadata,await nativeMetadata()))throw Error('Photos changed during backup. Keep the originals and start again.');
}
async function reviewArchive(file){if(!file||file.size>MAX_ARCHIVE)throw Error('Choose a photo archive smaller than 70 MB.');let parsed;try{parsed=JSON.parse(await file.text())}catch(_){throw Error('This photo archive could not be read.')}if(!parsed||parsed.format!=='lifeos-device-meal-photos-v1'||parsed.version!==1||!Array.isArray(parsed.photos)||parsed.photos.length>MAX_ROWS||typeof parsed.manifestSha256!=='string'||!/^[a-f0-9]{64}$/.test(parsed.manifestSha256))throw Error('This is not a supported photo archive.');const seen=new Set(),rows=[];let total=0;for(const row of parsed.photos){if(!row||!validKey(row.key)||!validType(row.type)||typeof row.sha256!=='string'||!/^[a-f0-9]{64}$/.test(row.sha256))throw Error('A photo entry is invalid. No photos were changed.');const identity=typeof row.key+':'+String(row.key);if(seen.has(identity))throw Error('The archive has duplicate photo identifiers. No photos were changed.');seen.add(identity);const bytes=decode(row.base64);total+=bytes.length;if(bytes.length>MAX_PHOTO||total>MAX_TOTAL)throw Error('This archive exceeds the browser photo limit.');if(await hashRecord(row.key,row.type,bytes)!==row.sha256)throw Error('Photo integrity check failed. No photos were changed.');rows.push({key:row.key,value:new Blob([bytes],{type:row.type})})}if(await hashManifest(parsed.photos)!==parsed.manifestSha256)throw Error('Archive integrity check failed. No photos were changed.');return rows}
async function restoreMissing(rows){const db=await dbOpen();try{return await new Promise((resolve,reject)=>{let restored=0,kept=0;const tx=db.transaction(STORE,'readwrite'),os=tx.objectStore(STORE);tx.oncomplete=()=>resolve({restored,kept});tx.onerror=()=>{};tx.onabort=()=>reject(tx.error||Error('Restore failed; no photos were changed.'));for(const row of rows){const find=os.getKey(row.key);find.onsuccess=()=>{if(find.result!==undefined){kept++;return}try{const add=os.add(row.value,row.key);add.onsuccess=()=>{restored++}}catch(_){tx.abort()}}}})}finally{db.close()}}
function mount(){const parent=document.getElementById('recoveryTools');if(!parent||document.getElementById('lifeosPhotoRecovery'))return;const section=document.createElement('details');section.id='lifeosPhotoRecovery';section.innerHTML='<summary>Device meal photo backup</summary><p>Meal photos stay on this device and are not in the workspace or notes backup. These files are unencrypted: store them privately. Collections above 48 MB can be saved in separate parts. Save each part as a new file, avoid changing photos during backup, and keep the originals until every part is verified.</p><div class="row"><button type="button" class="btn outline" id="lifeosPhotoExport">Export device photos</button><button type="button" class="btn outline" id="lifeosPhotoPartsPrepare" hidden>Export in parts</button></div><div id="lifeosPhotoPartsPanel" hidden><p>Save every numbered part privately. The browser cannot verify whether a file was saved.</p><div class="row"><button type="button" class="btn outline" id="lifeosPhotoPartDownload">Download part</button><button type="button" class="btn outline" id="lifeosPhotoPartConfirm" disabled>I verified this file</button><button type="button" class="btn outline" id="lifeosPhotoPartsCancel">Cancel backup</button></div></div><label for="lifeosPhotoFile">Choose a photo archive to review</label><input id="lifeosPhotoFile" type="file" accept=".json,application/json"><button type="button" class="btn outline" id="lifeosPhotoRestore" disabled>Restore missing photos</button><p id="lifeosPhotoStatus" role="status" aria-live="polite">Existing photos are never replaced. Restore workspace records separately.</p>';const style=document.createElement('style');style.textContent='#lifeosPhotoRecovery{margin:12px 0;padding:12px;border:1px solid #537d7a;border-radius:12px;background:#10273c;color:#f0faf7}#lifeosPhotoRecovery :is(summary,p,label){color:inherit;font-size:14px;line-height:1.4}#lifeosPhotoRecovery summary{font-weight:700}#lifeosPhotoRecovery :is(button,input){min-height:44px;max-width:100%}#lifeosPhotoRecovery input{display:block;width:100%;margin:6px 0}#lifeosPhotoPartsPanel .row{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}#lifeosPhotoPartsPanel button{width:100%;min-width:0;white-space:normal;line-height:1.2}#lifeosPhotoPartsCancel{grid-column:1/-1}html[data-lifeos-theme="light"] #lifeosPhotoRecovery{background:#f2f8f6;color:#173044;border-color:#759c96}html[data-lifeos-theme="light"] #lifeosPhotoRecovery button{background:#fff;color:#12372f;border:1px solid #6b9991}';document.head.append(style);parent.append(section);const out=section.querySelector('#lifeosPhotoStatus'),download=section.querySelector('#lifeosPhotoExport'),input=section.querySelector('#lifeosPhotoFile'),restore=section.querySelector('#lifeosPhotoRestore'),prepareParts=section.querySelector('#lifeosPhotoPartsPrepare'),partsPanel=section.querySelector('#lifeosPhotoPartsPanel'),downloadPart=section.querySelector('#lifeosPhotoPartDownload'),confirmPart=section.querySelector('#lifeosPhotoPartConfirm'),cancelParts=section.querySelector('#lifeosPhotoPartsCancel');let rows=null,generation=0,busy=false,offerParts=false,browserPlan=null;
const nativeReady=()=>!!window.LifeOSNative&&window.LifeOSNativePhotoBackupV1===true&&window.LifeOSNativeBackupV234===true&&typeof window.LifeOSV234BackupBridge?.save==='function';
let focusRevision=0;document.addEventListener('focusin',()=>{focusRevision++});
function movePhotoFocus(from,to,revision){if(focusRevision!==revision||document.visibilityState!=='visible'||!to?.isConnected||to.disabled||to.hidden||!to.getClientRects().length)return;const active=document.activeElement;if(active===from||active===document.body||active===document.documentElement)to.focus()}
function renderParts(){prepareParts.hidden=!!window.LifeOSNative||!offerParts||!!browserPlan;prepareParts.disabled=busy;partsPanel.hidden=!!window.LifeOSNative||!browserPlan;downloadPart.disabled=busy||!browserPlan;confirmPart.disabled=busy||!browserPlan?.pending;cancelParts.disabled=busy||!browserPlan;download.disabled=busy||!!browserPlan||(!!window.LifeOSNative&&!nativeReady());if(browserPlan)downloadPart.textContent='Download part '+(browserPlan.index+1)+' of '+browserPlan.batches.length;restore.disabled=busy||!!browserPlan||!rows}
function refreshNativeCapability(){if(!window.LifeOSNative||busy)return;const interrupted=!!browserPlan;browserPlan=null;offerParts=false;out.textContent=interrupted?'Browser photo backup interrupted by an app change. Keep the originals and start again.':nativeReady()?'Android photo backup is ready. Save every part as a new private file; notes and activities are separate.':'Photo export is not yet available in the Android app. Keep the original device data. Browser photo backups do not include notes or activities.';renderParts()}
renderParts();if(window.LifeOSNative)refreshNativeCapability();window.addEventListener('lifeos-native-ready',refreshNativeCapability);
download.addEventListener('click',async()=>{
 if(busy||browserPlan)return;if(window.LifeOSNative&&!nativeReady()){refreshNativeCapability();return}
 const focusAtStart=focusRevision;busy=true;download.disabled=true;out.textContent='Preparing device photo archive…';let savedParts=0,totalParts=0,savedPhotos=0,totalPhotos=0;
 try{
  if(window.LifeOSNative){
   const metadata=await nativeMetadata(),batches=nativeBatches(metadata),date=new Date().toISOString().slice(0,10).replace(/-/g,''),fingerprints=[];totalParts=batches.length;totalPhotos=metadata.length;
   for(let i=0;i<batches.length;i++){
    const archive=await makeArchive(await nativeReadBatch(batches[i])),contents=JSON.stringify(archive),name='LifeOS_meal_photos_'+date+'_part_'+(i+1)+'_of_'+totalParts+'.json';
    out.textContent='Save part '+(i+1)+' of '+totalParts+' as a new private file. The backup is not complete until every part is confirmed.';
    await window.LifeOSV234BackupBridge.save(name,contents);savedParts++;savedPhotos+=archive.photos.length;for(const row of archive.photos)fingerprints.push({key:row.key,type:row.type,sha256:row.sha256});
   }
   out.textContent='Checking saved photo versions against this device…';await verifyNativeParts(metadata,batches,fingerprints);
   out.textContent='Android confirmed '+savedParts+' of '+totalParts+' photo backup part(s), containing '+savedPhotos+' photo(s). Verify every file and keep the originals. Back up again after photo changes; notes and activities are separate.';
  }else{
   const archive=await makeArchive();const blob=new Blob([JSON.stringify(archive)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='lifeos-device-meal-photos-'+new Date().toISOString().slice(0,10)+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);out.textContent='Download requested for '+archive.photos.length+' photo(s). Verify the file and store it privately; activities and notes are separate.';
  }
 }catch(e){if(!window.LifeOSNative&&e?.code==='PHOTO_COLLECTION_TOO_LARGE')offerParts=true;out.textContent=window.LifeOSNative?'Photo backup not complete: '+savedParts+' of '+totalParts+' part(s) confirmed, '+savedPhotos+' of '+totalPhotos+' photo(s). Keep the original device data. '+String(e.message||e):'Photo export unavailable: '+String(e.message||e)+(offerParts?' You can export this collection in parts.':'')}
 finally{busy=false;renderParts();if(offerParts&&!window.LifeOSNative)movePhotoFocus(download,prepareParts,focusAtStart)}
});
prepareParts.addEventListener('click',async()=>{
 if(busy||browserPlan||window.LifeOSNative||!offerParts)return;const focusAtStart=focusRevision;busy=true;generation++;rows=null;renderParts();out.textContent='Preparing photo backup parts…';
 try{const metadata=await nativeMetadata(),batches=nativeBatches(metadata);if(window.LifeOSNative)throw Error('App mode changed. Keep the originals and start again.');browserPlan={metadata,batches,index:0,pending:null,fingerprints:[],date:new Date().toISOString().slice(0,10).replace(/-/g,'')};out.textContent='Ready to download part 1 of '+batches.length+'. Save each part as a new private file. The browser cannot verify downloads.'}
 catch(e){browserPlan=null;out.textContent='Photo backup not complete. Keep the originals. '+String(e.message||e)}finally{busy=false;renderParts();movePhotoFocus(prepareParts,browserPlan?downloadPart:prepareParts,focusAtStart)}
});
downloadPart.addEventListener('click',async()=>{
 if(busy||!browserPlan||window.LifeOSNative)return;const plan=browserPlan,index=plan.index,focusAtStart=focusRevision;busy=true;renderParts();out.textContent='Preparing part '+(index+1)+' of '+plan.batches.length+'…';
 try{const archive=await makeArchive(await nativeReadBatch(plan.batches[index]));if(window.LifeOSNative||browserPlan!==plan)throw Error('App mode changed. Keep the originals and start again.');const blob=new Blob([JSON.stringify(archive)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='LifeOS_meal_photos_'+plan.date+'_part_'+(index+1)+'_of_'+plan.batches.length+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);plan.pending=archive.photos.map(row=>({key:row.key,type:row.type,sha256:row.sha256}));out.textContent='Download requested for part '+(index+1)+' of '+plan.batches.length+'. Verify the file was saved, then confirm. You may retry this part.'}
 catch(e){browserPlan=null;offerParts=true;out.textContent='Photo backup not complete: '+index+' of '+plan.batches.length+' parts confirmed. Keep the originals. '+String(e.message||e)}finally{busy=false;renderParts();movePhotoFocus(downloadPart,browserPlan?.pending?confirmPart:prepareParts,focusAtStart)}
});
confirmPart.addEventListener('click',async()=>{
 if(busy||!browserPlan?.pending||window.LifeOSNative)return;const plan=browserPlan,focusAtStart=focusRevision;plan.fingerprints.push(...plan.pending);plan.pending=null;plan.index++;
 if(plan.index<plan.batches.length){out.textContent='Ready to download part '+(plan.index+1)+' of '+plan.batches.length+'. Save it as a new private file.';renderParts();movePhotoFocus(confirmPart,downloadPart,focusAtStart);return}
 busy=true;renderParts();out.textContent='Checking photo versions against this device…';
 try{await verifyNativeParts(plan.metadata,plan.batches,plan.fingerprints);if(window.LifeOSNative||browserPlan!==plan)throw Error('App mode changed. Keep the originals and start again.');out.textContent='You confirmed saving '+plan.index+' of '+plan.batches.length+' parts. The browser cannot verify the files. Check each file and keep the originals. Back up again after photo changes.'}
 catch(e){out.textContent='Photo backup not complete: '+plan.index+' of '+plan.batches.length+' parts confirmed. Keep the originals. '+String(e.message||e)}finally{browserPlan=null;offerParts=true;busy=false;renderParts();movePhotoFocus(confirmPart,prepareParts,focusAtStart)}
});
cancelParts.addEventListener('click',()=>{if(busy||!browserPlan)return;const focusAtStart=focusRevision;browserPlan=null;offerParts=true;out.textContent='Photo backup cancelled. No photos changed. Review any downloaded files yourself.';renderParts();movePhotoFocus(cancelParts,prepareParts,focusAtStart)});
input.addEventListener('change',async()=>{if(busy||browserPlan){input.value='';out.textContent='Finish or cancel the photo backup before reviewing an archive.';return}const revision=++generation;rows=null;restore.disabled=true;const file=input.files?.[0];if(!file){out.textContent='No photo archive selected. No photos were changed.';return}out.textContent='Checking photo archive…';try{const candidate=await reviewArchive(file);if(revision!==generation)return;rows=candidate;restore.disabled=false;out.textContent=candidate.length+' photo(s) passed integrity checks. Restore adds only missing photos and keeps every existing photo.'}catch(e){if(revision===generation)out.textContent='Cannot review photo archive: '+String(e.message||e)}});
restore.addEventListener('click',async()=>{if(busy||browserPlan||!rows)return;busy=true;restore.disabled=true;input.disabled=true;const selected=rows;try{const result=await restoreMissing(selected);rows=null;input.value='';out.textContent='Restored '+result.restored+' missing photo(s); kept '+result.kept+' existing photo(s). Verify them on this device. Activity records and cloud data were not changed.'}catch(e){out.textContent='Photo restore failed: '+String(e.message||e);restore.disabled=false}finally{busy=false;input.disabled=false}});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})();
