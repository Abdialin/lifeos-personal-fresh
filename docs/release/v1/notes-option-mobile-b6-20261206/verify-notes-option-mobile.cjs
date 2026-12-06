'use strict';
// Synthetic browser records only. The Android bridge is mocked; no files are
// written to a real device and no application API requests reach a server.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd(),origin='https://lifeos-today-aplus-preview.onrender.com',notesKey='lifeos.personal.notes.v170';
const original=[{id:'one',text:'Synthetic private note',at:10,unknown:{preserved:true}},{id:'conflict',text:'Original synthetic note',at:11}];
const initial=[{id:'conflict',text:'Different destination note',at:11},{id:'kept',text:'Existing destination note',at:12}];
const serve=route=>{const req=route.request(),url=new URL(req.url()),file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));return url.origin===origin&&req.method()==='GET'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:'isolated synthetic fixture'})};
const input=body=>({name:'synthetic-recovery.json',mimeType:'application/json',buffer:Buffer.from(typeof body==='string'?body:JSON.stringify(body))});
async function openRecovery(page){
 await page.locator('#lifeosNavigation [data-view="schedule"]').click();await page.waitForSelector('#lifeosPlanOverview[data-ready="true"]');
 await page.locator('.pov-settings summary').click();await page.locator('[data-pov-settings]').click();await page.waitForFunction(()=>document.body.dataset.lifeosView==='settings');
 const cloud=page.locator('#cloudSyncPanel');if(await cloud.locator('.lo-advanced-toggle').getAttribute('aria-expanded')==='false')await cloud.locator('.lo-advanced-toggle').click();
 if(!await page.locator('#recoveryTools').evaluate(n=>n.open))await page.locator('#recoveryTools > summary').click();await page.locator('#lifeosV150Backup').waitFor({state:'visible'});
}
async function openNotes(page){
 await page.locator('#lifeosNavigation [data-view="dashboard"]').click();await page.locator('#apTab0').click();await page.locator('[data-ap-quick-open="glance"]').click();await page.locator('#apPage0 [data-ap-live-quick="note"]').click();await page.locator('#l170-note').waitFor({state:'visible'});await page.locator('.l170-note-restore summary').click();
}
(async()=>{const browser=await chromium.launch({headless:true});let context;
 async function setup(notes){
  context=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true,acceptDownloads:true});const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.route('**/*',serve);
  await page.addInitScript(({key,notes})=>{if(sessionStorage.getItem('notes-bundle-fixture'))return;sessionStorage.setItem('notes-bundle-fixture','1');localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions:[],events:[],schedule:[],todos:[],goals:[]}));localStorage.setItem(key,JSON.stringify(notes));localStorage.setItem('lifeos-sync-token-v1','SYNTHETIC-SECRET-NOT-FOR-EXPORT')},{key:notesKey,notes});
  await page.goto(origin+'/');await page.waitForFunction(()=>document.body.classList.contains('lo-ca-ready'));return {page,errors};
 }
 try{
  let {page,errors}=await setup(original);await openRecovery(page);
  for(const theme of ['dark','light']){
   if(theme==='light')await page.evaluate(()=>document.querySelector('.lifeos-theme-toggle').click());
   for(const size of [{width:320,height:480},{width:360,height:640},{width:393,height:780},{width:412,height:780}]){
    await page.setViewportSize(size);const label=page.locator('label.lifeos-v150-notes-choice');await label.evaluate(node=>node.scrollIntoView({block:'center',behavior:'instant'}));
    const status=await label.evaluate(node=>{const r=node.getBoundingClientRect(),nav=document.getElementById('lifeosNavigation').getBoundingClientRect(),hit=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2);return{width:r.width,height:r.height,top:r.top,bottom:r.bottom,nav:nav.top,hit:hit===node||node.contains(hit),overflow:document.documentElement.scrollWidth-innerWidth}});
    assert(status.width>=44&&status.height>=44&&status.top>=0&&status.bottom<=status.nav+1&&status.hit&&status.overflow<=1,'Notes choice remains reachable: '+JSON.stringify({theme,size,status}));
    const dir=process.env.NOTES_OPTION_CAPTURE_DIR;if(dir){fs.mkdirSync(dir,{recursive:true});await page.screenshot({path:path.join(dir,'notes-choice-'+theme+'-'+size.width+'.png')})}
   }
  }
  await page.setViewportSize({width:393,height:780});
  assert.equal(await page.locator('#lifeosV150IncludeNotes').isChecked(),false,'Notes must be excluded by default');
  let wait=page.waitForEvent('download');await page.locator('#lifeosV150Backup').click();let saved=await wait,body=fs.readFileSync(await saved.path(),'utf8'),bundle=JSON.parse(body);
  assert(!Object.prototype.hasOwnProperty.call(bundle,'privateNotesRaw'));assert(!body.includes('SYNTHETIC-SECRET-NOT-FOR-EXPORT'));assert.match(bundle.warning,/notes and meal photos are not included/i);
  await page.locator('#lifeosV150IncludeNotes').check();wait=page.waitForEvent('download');await page.locator('#lifeosV150Backup').click();saved=await wait;body=fs.readFileSync(await saved.path(),'utf8');bundle=JSON.parse(body);
  assert.deepEqual(JSON.parse(bundle.privateNotesRaw),original);assert.match(bundle.warning,/private notes.*included/i);assert(!body.includes('SYNTHETIC-SECRET-NOT-FOR-EXPORT'));assert.deepEqual(JSON.parse(await page.evaluate(k=>localStorage.getItem(k),notesKey)),original);
  // Reuse the established SAF bridge; the mock must acknowledge the exact
  // bytes before the UI can report a save. No native binary is built here.
  await page.evaluate(()=>{window.LifeOSNativeBackupV234=true;window.LifeOSNative={postMessage(raw){const message=JSON.parse(raw);if(message.kind!=='backup-export')return;window.__nativeNotesBundle=message;setTimeout(()=>window.LifeOSV234BackupBridge.ack(message.requestId,true),0)}}});
  await page.locator('#lifeosV150Backup').click();await page.locator('#journalDetails').getByText(/Android confirmed.*saved/).waitFor();
  const native=await page.evaluate(()=>window.__nativeNotesBundle);assert.equal(native.filename,'LifeOS_v234_android_local_before_adoption.json');assert.deepEqual(JSON.parse(JSON.parse(native.contents).privateNotesRaw),original);assert(!native.contents.includes('SYNTHETIC-SECRET-NOT-FOR-EXPORT'));
  await page.evaluate(()=>{window.LifeOSNative.postMessage=raw=>{const m=JSON.parse(raw);if(m.kind==='backup-export')setTimeout(()=>window.LifeOSV234BackupBridge.ack(m.requestId,false),0)}});
  await page.locator('#lifeosV150Backup').click();await page.locator('#journalDetails').getByText(/BACKUP NOT CONFIRMED/).waitFor();assert.deepEqual(JSON.parse(await page.evaluate(k=>localStorage.getItem(k),notesKey)),original);
  // An unreadable notes store must abort an opted-in export rather than
  // falsely report a complete backup or ask Android to save one.
  await page.evaluate(key=>{const original=Storage.prototype.getItem;window.__restoreNotesRead=()=>Storage.prototype.getItem=original;window.__nativeNotesBundle=null;Storage.prototype.getItem=function(k){if(k===key)throw Error('Synthetic notes read failure');return original.call(this,k)}},notesKey);
  await page.locator('#lifeosV150Backup').click();await page.locator('#journalDetails').getByText(/BACKUP NOT CONFIRMED.*notes read failure/).waitFor();assert.equal(await page.evaluate(()=>window.__nativeNotesBundle),null);await page.evaluate(()=>window.__restoreNotesRead());assert.deepEqual(JSON.parse(await page.evaluate(k=>localStorage.getItem(k),notesKey)),original);assert.deepEqual(errors,[]);await context.close();
  // Restore into a separate browser profile. Merely choosing a backup must not
  // write; existing identities win and only the explicitly confirmed missing
  // note is added. Both plain and compressed recovery bundles are accepted.
  ({page,errors}=await setup(initial));await openNotes(page);
  await page.locator('#l170-note-import-file').setInputFiles(input(bundle));await page.locator('#l170-note-import-status').getByText(/1 can be added.*1 conflicting/s).waitFor();assert.deepEqual(JSON.parse(await page.evaluate(k=>localStorage.getItem(k),notesKey)),initial);
  await page.locator('#l170-note-import-confirm').check();await page.locator('#l170-note-import-apply').click();await page.locator('#l170-note-msg').getByText(/Added 1 note/).waitFor();assert.deepEqual(JSON.parse(await page.evaluate(k=>localStorage.getItem(k),notesKey)),[...initial,original[0]]);
  await page.reload();await openNotes(page);assert.deepEqual(JSON.parse(await page.evaluate(k=>localStorage.getItem(k),notesKey)),[...initial,original[0]]);
  // A full long-history workspace can exceed the old 10 MiB notes-import
  // limit even though the notes themselves are small.
  const large={...bundle,syntheticPadding:'x'.repeat(10*1024*1024)};assert(Buffer.byteLength(JSON.stringify(large))>10*1024*1024);await page.locator('#l170-note-import-file').setInputFiles(input(large));await page.locator('#l170-note-import-status').getByText(/0 can be added.*1 already present.*1 conflicting/s).waitFor();assert(await page.locator('#l170-note-import-apply').isDisabled());
  const compressed=await page.evaluate(b=>window.LifeOSCompressedCheckpointV1.packBundle(b,window.pako),bundle);await page.locator('#l170-note-import-file').setInputFiles(input(compressed));await page.locator('#l170-note-import-status').getByText(/0 can be added.*1 already present.*1 conflicting/s).waitFor();assert(await page.locator('#l170-note-import-apply').isDisabled());
  const noNotes={...bundle};delete noNotes.privateNotesRaw;await page.locator('#l170-note-import-file').setInputFiles(input(noNotes));await page.locator('#l170-note-import-status').getByText(/not a readable notes backup/).waitFor();assert(await page.locator('#l170-note-import-apply').isDisabled());
  const bad={...bundle,privateNotesRaw:'{broken'};await page.locator('#l170-note-import-file').setInputFiles(input(bad));await page.locator('#l170-note-import-status').getByText(/not a readable notes backup/).waitFor();assert.deepEqual(JSON.parse(await page.evaluate(k=>localStorage.getItem(k),notesKey)),[...initial,original[0]]);
  assert.deepEqual(errors,[]);await context.close();
  console.log('PASS: opt-in private notes backup, mock Android acknowledgement, non-destructive reviewed plain/compressed restoration and invalid files');
 }finally{await context?.close().catch(()=>{});await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
