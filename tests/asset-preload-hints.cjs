'use strict';
// Synthetic offline browser check: preload hints do not execute code, duplicate
// asset requests, change tracked records or disrupt six-section navigation.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{spawnSync}=require('node:child_process');
const root=process.cwd(),origin='https://lifeos-synthetic-testing-preview.onrender.com',source=fs.readFileSync(path.join(root,'index.html'),'utf8');
assert(source.indexOf('<meta charset=')>=0&&source.indexOf('<meta charset=')<1024,'Encoding declaration stays near the start of the document');
assert(source.indexOf('name="viewport"')<source.indexOf('lifeos-asset-preloads:start'),'Viewport metadata precedes preload hints');
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'lifeos-preload-manifest-'));
try{
 const file=path.join(temp,'index.html'),generator=path.join(root,'scripts/generate_asset_preloads.py'),stale=source.replace(/<link rel="preload"[^>]+>\n/,'');assert.notEqual(stale,source);fs.writeFileSync(file,stale);
 let result=spawnSync('python3',[generator,'--check','--index',file]);assert.equal(result.status,1,'A stale manifest fails verification');assert.equal(fs.readFileSync(file,'utf8'),stale,'Checking never writes the file');
 result=spawnSync('python3',[generator,'--index',file]);assert.equal(result.status,0);assert.equal(fs.readFileSync(file,'utf8'),source,'Regeneration restores the exact manifest');
 const unsafe=source.replace('</head>','<script src="https://example.invalid/unreviewed.js"></script></head>');fs.writeFileSync(file,unsafe);result=spawnSync('python3',[generator,'--check','--index',file]);assert.equal(result.status,1,'External fetches need explicit review');assert.equal(fs.readFileSync(file,'utf8'),unsafe);
}finally{fs.rmSync(temp,{recursive:true,force:true})}
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{for(const theme of ['dark','light'])for(const size of [{width:393,height:780},{width:320,height:480}]){
  const context=await browser.newContext({viewport:size,isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'}),page=await context.newPage(),errors=[],requests=[];
  try{
   page.on('pageerror',error=>errors.push(error.message));
   await page.route('**/*',route=>{const req=route.request(),url=new URL(req.url());if(url.origin!==origin||req.method()!=='GET'||url.pathname.startsWith('/api/'))return route.fulfill({status:404,body:'offline synthetic fixture'});const file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return route.fulfill({status:404,body:'offline synthetic fixture'});if(url.pathname!=='/')requests.push(url.pathname+url.search);return route.fulfill({path:file,headers:{'Cache-Control':'no-store, max-age=0'}})});
   const fixed=new Date('2026-11-26T16:00:00+01:00');await page.clock.install({time:fixed});await page.clock.setFixedTime(fixed);
   await page.addInitScript(()=>{if(localStorage.getItem('preload-fixture'))return;const start=Date.parse('2026-11-26T14:00:00+01:00'),end=Date.parse('2026-11-26T15:00:00+01:00');localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions:[{id:'synthetic-preload',name:'Synthetic study',status:'finished',startAt:start,createdAt:start,endAt:end,segments:[{start,end}],precision:'measured'}],events:[],schedule:[],todos:[{id:'synthetic-task',name:'Synthetic task'}]}));localStorage.setItem('preload-fixture','1')});
   await page.goto(origin+'/',{waitUntil:'load',timeout:90000});await page.waitForFunction(()=>document.body?.classList.contains('lo-ca-ready')&&window.lifeosReadOnlyWorkspace,null,{timeout:45000});
   const manifest=await page.evaluate(text=>{const parsed=new DOMParser().parseFromString(text,'text/html'),nodes=[...parsed.querySelectorAll('script[src],link[rel="stylesheet"][href]')];const actual=[...parsed.querySelectorAll('head link[rel="preload"]')].map(node=>({kind:node.getAttribute('as'),url:new URL(node.getAttribute('href'),location.href).pathname+new URL(node.getAttribute('href'),location.href).search}));const expected=nodes.map(node=>{const kind=node.tagName==='SCRIPT'?'script':'style',url=new URL(node.getAttribute(kind==='script'?'src':'href'),location.href);return {kind,url:url.pathname+url.search}});return {actual,expected}},source);
   assert(manifest.actual.length>200,'The app asset hints are present');assert.deepEqual(manifest.actual,manifest.expected,'Hints match the original same-origin assets in order');
   if(theme==='light')await page.evaluate(()=>document.querySelector('.lifeos-theme-toggle').click());
   const before=await page.evaluate(()=>window.lifeosReadOnlyWorkspace());
   for(const view of ['dashboard','tracking','schedule','goals','analytics','life']){await page.locator('#lifeosNavigation [data-view="'+view+'"]').click();await page.waitForFunction(v=>document.body.dataset.lifeosView===v,view)}
   assert.deepEqual(await page.evaluate(()=>window.lifeosReadOnlyWorkspace()),before,'Navigation and preload hints do not alter records');
   const counts=new Map();for(const item of requests)counts.set(item,(counts.get(item)||0)+1);const duplicates=manifest.expected.filter(item=>(counts.get(item.url)||0)>1);assert.deepEqual(duplicates,[],'No hinted asset is fetched twice during startup and six-section navigation');
   assert.deepEqual(errors,[]);
  }finally{await context.close()}
 }console.log('PASS: preload hints match assets, avoid duplicate requests and preserve six-section synthetic navigation in both themes')}finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
