'use strict';
// Offline synthetic workspace only; preserves the historical editor assertions.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd(),origin='https://lifeos-today-aplus-preview.onrender.com';
const serve=route=>{const req=route.request(),u=new URL(req.url()),f=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));return u.origin===origin&&req.method()==='GET'&&f.startsWith(root+path.sep)&&fs.existsSync(f)&&fs.statSync(f).isFile()?route.fulfill({path:f}):route.fulfill({status:404,body:'offline synthetic fixture'})};
(async()=>{const browser=await chromium.launch({headless:true}),context=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'}),page=await context.newPage(),errors=[];try{
 page.on('pageerror',error=>errors.push(error.message));await page.route('**/*',serve);await page.clock.install({time:new Date('2026-11-26T16:00:00+01:00')});await page.clock.setFixedTime(new Date('2026-11-26T16:00:00+01:00'));
 await page.addInitScript(()=>localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions:[],events:[],schedule:[],todos:[],goals:[],workouts:[{id:'w1',date:'2026-11-25',type:'Strength training',minutes:60}],meals:[{id:'m1',date:'2026-11-26',name:'Lunch',calories:650}],personalLogs:[{id:'r1',date:'2026-11-26',category:'Reading',minutes:20,precision:'measured'}]})));
 await page.goto(origin+'/');await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace&&document.body?.classList.contains('lo-ca-ready'));const before=await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),checkpoint=await page.evaluate(()=>localStorage.getItem('lifeos-v4-stage21-atomic'));
 await page.locator('#lifeosNavigation [data-view="life"]').click();await page.locator('#mlv1-hub [data-ml-open="overview"]').click();await page.locator('#mlv1-overview [data-ml-detail]').click();await page.locator('#loLifeVisual').waitFor({state:'visible'});
 for(const theme of ['dark','light']){
  if(theme==='light')await page.evaluate(()=>document.querySelector('.lifeos-theme-toggle').click());
  for(const size of [{width:320,height:480},{width:393,height:780}]){
   await page.setViewportSize(size);
   for(const [section,id] of [['routines','personalLogForm'],['fitness','fitnessForm'],['nutrition','mealForm']]){
    await page.locator('#loLifeSectionTabs [data-lo-life-section="'+section+'"]').click();await page.waitForFunction(section=>document.body.dataset.loLifeSection===section,section);
    const form=page.locator('#'+id),toggle=page.locator('[data-lo-form-toggle="'+id+'"]');await toggle.waitFor({state:'visible'});assert(await toggle.isVisible(),section+' editor control is visible');assert(await form.isHidden());assert.equal(await toggle.getAttribute('aria-expanded'),'false');
    await toggle.scrollIntoViewIfNeeded();const bounds=await toggle.evaluate(node=>{const r=node.getBoundingClientRect(),hit=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2);return {width:r.width,height:r.height,hit:hit===node||node.contains(hit)}});assert(bounds.width>=44&&bounds.height>=44&&bounds.hit,'Editor control must remain reachable: '+JSON.stringify({theme,size,section,bounds}));
    await toggle.click();await form.waitFor({state:'visible',timeout:5000});assert(await form.isVisible());assert.equal(await toggle.getAttribute('aria-expanded'),'true');await toggle.click();await form.waitFor({state:'hidden',timeout:5000});assert(await form.isHidden());assert.equal(await toggle.getAttribute('aria-expanded'),'false');
    const group=form.locator('xpath=ancestor::details[contains(@class,"lo192-editor")]'),summary=group.locator(':scope > summary'),close=group.locator('.lo193-editor-close');await summary.scrollIntoViewIfNeeded();
    assert((await summary.boundingBox()).height>=44,'The disclosure summary remains tappable');await summary.click();await form.waitFor({state:'visible',timeout:5000});assert.equal(await toggle.getAttribute('aria-expanded'),'true');
    await close.scrollIntoViewIfNeeded();const closeBounds=await close.evaluate(node=>{const r=node.getBoundingClientRect(),hit=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2);return {height:r.height,hit:hit===node||node.contains(hit)}});assert(closeBounds.height>=44&&closeBounds.hit,'The editor close action remains reachable: '+JSON.stringify({theme,size,section,closeBounds}));
    await close.click();await form.waitFor({state:'hidden',timeout:5000});await page.waitForFunction(id=>document.querySelector('[data-lo-form-toggle="'+id+'"]')?.getAttribute('aria-expanded')==='false',id);assert.equal(await toggle.getAttribute('aria-expanded'),'false');await summary.click();await form.waitFor({state:'visible',timeout:5000});await summary.press('Escape');await form.waitFor({state:'hidden',timeout:5000});await page.waitForFunction(id=>document.querySelector('[data-lo-form-toggle="'+id+'"]')?.getAttribute('aria-expanded')==='false',id);assert.equal(await toggle.getAttribute('aria-expanded'),'false');
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   }
  }
 }
 assert.equal(await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),before);assert.equal(await page.evaluate(()=>localStorage.getItem('lifeos-v4-stage21-atomic')),checkpoint);assert.deepEqual(errors,[]);
 console.log('PASS: V4-equivalent My Life routine, fitness and nutrition editor open/close in both themes and mobile viewports');
 }finally{await context.close();await browser.close()}})().catch(error=>{console.error(error);process.exitCode=1});
