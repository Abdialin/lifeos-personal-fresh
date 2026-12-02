'use strict';
// Synthetic mobile Focus view: controls remain reachable in both themes.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd(),origin='https://lifeos-today-aplus-preview.onrender.com';
const serve=route=>{const req=route.request(),url=new URL(req.url()),file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));return url.origin===origin&&req.method()==='GET'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:'offline synthetic fixture'})};
(async()=>{
 const browser=await chromium.launch({headless:true}),context=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true}),page=await context.newPage(),errors=[];
 try{
  page.on('pageerror',error=>errors.push(error.message));await page.route('**/*',serve);await page.addInitScript(()=>{if(!localStorage.getItem('focus-responsive-fixture')){localStorage.setItem('focus-responsive-fixture','1');const at=Date.now()-3600000;localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions:[{id:'study',name:'Synthetic study',status:'running',startAt:at,createdAt:at,endAt:null,segments:[{start:at,end:null}],notes:'',precision:'measured'}],events:[],schedule:[],todos:[]}))}});
  await page.goto(origin+'/');await page.waitForFunction(()=>document.body?.classList.contains('lo-ca-ready')&&document.getElementById('lo207-start-focus'));const before=await page.evaluate(()=>window.lifeosReadOnlyWorkspace());await page.locator('#lifeosNavigation [data-view="tracking"]').click();await page.locator('#caLive [data-ca-sheet="focus"]').click();await page.locator('[data-ca-focus-start]').click();await page.waitForFunction(()=>document.querySelector('#caFocusLiveClock'));
  for(const theme of ['dark','light']){
   if(theme==='light')await page.evaluate(()=>document.querySelector('.lifeos-theme-toggle').click());
   for(const size of [{width:320,height:480},{width:360,height:650},{width:393,height:780},{width:412,height:860}]){
    await page.setViewportSize(size);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Focus must not overflow horizontally');
    for(const selector of ['[data-ca-focus-control="pause"]','[data-ca-focus-control="break"]','button[data-ca-focus-edit]','#loCADialog .ca-focus-live-actions [data-ca-close]','[data-ca-focus-control="end"]']){
     const button=page.locator(selector);await button.scrollIntoViewIfNeeded();const box=await button.boundingBox();assert(box&&box.width>=44&&box.height>=44&&box.y>=0&&box.y+box.height<=size.height+1,theme+' '+JSON.stringify(size)+' '+selector+' must be reachable');
     assert(await button.evaluate(node=>{const box=node.getBoundingClientRect(),hit=document.elementFromPoint(box.left+box.width/2,box.top+box.height/2);return hit===node||node.contains(hit)}),'Focus control is obscured: '+selector);
    }
    const options=page.locator('#loCADialog .ca-focus-options>summary');await options.scrollIntoViewIfNeeded();await options.click();
    for(const selector of ['[data-ca-focus-notifications]','[data-ca-focus-notification-settings]','#loCADialog .ca-focus-dnd>summary']){
     const control=page.locator(selector);await control.scrollIntoViewIfNeeded();const box=await control.boundingBox();assert(box&&box.width>=44&&box.height>=44&&box.y>=0&&box.y+box.height<=size.height+1,'Focus notification control must be reachable: '+selector);assert(await control.evaluate(node=>{const box=node.getBoundingClientRect(),hit=document.elementFromPoint(box.left+box.width/2,box.top+box.height/2);return hit===node||node.contains(hit)}),'Focus notification control is obscured: '+selector);
    }
    await options.scrollIntoViewIfNeeded();await options.click();
    if(size.width===320&&process.env.TRACK_FOCUS_RESPONSIVE_CAPTURE){fs.mkdirSync('docs/design/track/current',{recursive:true});await page.screenshot({path:'docs/design/track/current/v1-focus-short-'+theme+'.png'})}
   }
  }
  assert.deepEqual(await page.evaluate(()=>window.lifeosReadOnlyWorkspace()),before);assert.deepEqual(errors,[]);console.log('PASS: Focus controls remain touchable and unobscured at reduced mobile viewports in both themes');
 }finally{await context.close();await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
