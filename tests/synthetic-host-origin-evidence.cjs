'use strict';
// Entirely intercepted requests at the exact synthetic hostname; no credentials or hosted data.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd(),origin='https://lifeos-personal-v1-synthetic-verified.onrender.com',dir='synthetic-mobile-evidence';
const serve=route=>{const req=route.request(),url=new URL(req.url()),file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));return url.origin===origin&&req.method()==='GET'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:'offline synthetic fixture'})};
(async()=>{
 const browser=await chromium.launch({headless:true}),context=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'}),page=await context.newPage(),errors=[];
 try{
  page.on('pageerror',e=>errors.push(e.message));await page.route('**/*',serve);
  const fixed=new Date('2026-11-26T16:00:00+01:00');await page.clock.install({time:fixed});await page.clock.setFixedTime(fixed);
  await page.goto(origin+'/');await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace&&document.body.classList.contains('lo-ca-ready'));
  const before=await page.evaluate(()=>window.lifeosReadOnlyWorkspace());
  assert(before.sessions.length>=5&&before.sessions.every(x=>x.source==='development-seed'),'Only synthetic activities should be seeded at this exact host');
  assert.equal(await page.evaluate(()=>localStorage.getItem('lifeos-synthetic-render-marker')),'synthetic-only-v1');
  assert(await page.locator('#lifeos-synthetic-banner').isVisible());
  assert((await page.locator('input[type="file"]').count())>0&&await page.locator('input[type="file"]').evaluateAll(nodes=>nodes.every(x=>x.disabled)),'File imports are blocked on the synthetic host');
  fs.mkdirSync(dir,{recursive:true});
  const views=[['dashboard','#todayAPlus'],['tracking','#loTrackConceptA'],['schedule','#v136Workspace'],['goals','#gv161-app'],['analytics','#ilv1-app'],['life','#mlv1-app']];
  for(const theme of ['dark','light']){
   if(theme==='light')await page.evaluate(()=>document.querySelector('.lifeos-theme-toggle').click());
   assert.equal(await page.locator('html').getAttribute('data-lifeos-theme'),theme);
   for(const [view,selector] of views){
    await page.locator('#lifeosNavigation [data-view="'+view+'"]').click();await page.waitForFunction(v=>document.body.dataset.lifeosView===v,view);await page.locator(selector).waitFor({state:'visible'});
    await page.waitForTimeout(200);await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
    const state=await page.evaluate(()=>({overflow:document.documentElement.scrollWidth-innerWidth,selected:[...document.querySelectorAll('#lifeosNavigation [aria-current="page"]')].map(x=>x.dataset.view)}));
    assert(state.overflow<=1&&state.selected.length===1&&state.selected[0]===view,'Navigation remains usable without horizontal overflow: '+JSON.stringify({theme,view,state}));
    await page.screenshot({path:path.join(dir,theme+'-'+view+'.png')});
   }
  }
  assert.deepEqual(await page.evaluate(()=>window.lifeosReadOnlyWorkspace()),before,'Navigation and theme changes must not mutate synthetic workspace records');assert.deepEqual(errors,[]);
  console.log('PASS: exact synthetic hostname, guarded sample data, import controls, six-section navigation and dark/light mobile screenshots; all requests intercepted.');
 }finally{await context.close();await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
