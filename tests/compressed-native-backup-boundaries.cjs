'use strict';
// Mock native messaging and synthetic data; not a native Android test.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),pako=require('pako'),codec=require('../personal_compressed_checkpoint_v1.js');
const root=process.cwd(),origin='https://lifeos-native-backup.local';
const serve=route=>{const req=route.request(),u=new URL(req.url()),f=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));return u.origin===origin&&req.method()==='GET'&&f.startsWith(root+path.sep)&&fs.existsSync(f)&&fs.statSync(f).isFile()?route.fulfill({path:f}):route.fulfill({status:404})};
(async()=>{const browser=await chromium.launch({headless:true});try{for(const scenario of ['small','unicode']){
 const context=await browser.newContext({viewport:{width:393,height:780}}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.route('**/*',serve);
 const workspace={version:1,sessions:[],events:[],schedule:[],todos:[],goals:[],workouts:[],meals:[],...(scenario==='unicode'?{unknownFuture:'Å'.repeat(2600000)}:{})},checkpoint={format:2,workspace,journalCompact:[],meta:{revision:null,dirty:false},committedAt:1},compressed=JSON.stringify(codec.pack(checkpoint,pako));
 try{
  await page.addInitScript(raw=>{localStorage.setItem('lifeos-v4-stage21-atomic',raw)},compressed);await page.goto(origin+'/');await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace&&document.body?.classList.contains('lo-ca-ready'));
  await page.evaluate(()=>{window.LifeOSNativeBackupV234=true;window.LifeOSNative={postMessage(raw){const message=JSON.parse(raw);if(message.kind!=='backup-export')return;window.__nativeBackup=message.contents;setTimeout(()=>window.LifeOSV234BackupBridge.ack(message.requestId,true),0)}}});
  await page.evaluate(()=>document.getElementById('exportRecovery').click());await page.waitForFunction(()=>window.__nativeBackup&&document.querySelector('#journalDetails')?.textContent.includes('Android confirmed'));
  const contents=await page.evaluate(()=>window.__nativeBackup),value=JSON.parse(contents);assert(Buffer.byteLength(contents)<=10000000);
  if(scenario==='small')assert.equal(value.format,'lifeos-recovery-v1','Small backups retain the existing uncompressed format');
  else{assert.equal(value.format,'lifeos-recovery-compressed-v1','UTF-8 bytes, not JS character count, determine the native limit');const decoded=codec.unpackBundle(value,pako);assert.equal(decoded.workspace.unknownFuture,workspace.unknownFuture);const plain=JSON.stringify(decoded);assert(plain.length<10000000&&Buffer.byteLength(plain)>10000000,'The fixture exercises the character/byte mismatch')}
  assert.deepEqual(errors,[]);
 }finally{await context.close()}
 }console.log('PASS: mock bridge keeps small backups compatible and safely compresses UTF-8 payloads exceeding the native byte limit; no Android device was tested')}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
