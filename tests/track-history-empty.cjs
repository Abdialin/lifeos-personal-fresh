'use strict';
// Offline blank workspace, never personal data.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd(),origin='https://lifeos-today-aplus-preview.onrender.com',out='docs/design/track/current';
const serve=route=>{const req=route.request(),url=new URL(req.url()),file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));return url.origin===origin&&req.method()==='GET'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:'offline empty fixture'})};
(async()=>{const browser=await chromium.launch({headless:true}),context=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'}),page=await context.newPage(),errors=[];
 try{
  page.on('pageerror',error=>errors.push(error.message));await page.route('**/*',serve);await page.addInitScript(()=>localStorage.setItem('lifeos-history-empty-fixture','1'));await page.goto(origin+'/');await page.waitForFunction(()=>document.body?.classList.contains('lo-ca-ready')&&window.lifeosReadOnlyWorkspace);const before=await page.evaluate(()=>window.lifeosReadOnlyWorkspace());assert.deepEqual(before.sessions,[]);
  await page.locator('#lifeosNavigation [data-view="tracking"]').click();
  for(const theme of ['dark','light']){
   if(theme==='light')await page.evaluate(()=>document.querySelector('.lifeos-theme-toggle').click());
   for(const tab of ['history','review']){
    await page.locator('[data-ca-tab="'+tab+'"]').click();const panel=page.locator(tab==='history'?'#caHistory':'#caReview');assert(await page.locator('#lo86-timer').isHidden());
    if(tab==='history'){assert.equal(await panel.locator('[data-ca-history-total]').innerText(),'0m');assert.equal(await panel.locator('[data-ca-history-count]').innerText(),'0');assert((await panel.innerText()).includes('No recorded sessions match these filters'));if(theme==='light'){const palette=await panel.locator('.ca-panel.ca-empty').evaluate(node=>({background:getComputedStyle(node).backgroundColor,image:getComputedStyle(node).backgroundImage,color:getComputedStyle(node).color}));assert.equal(palette.image,'none','Empty History must use the light surface rather than a dark gradient: '+JSON.stringify(palette));assert.equal(palette.background,'rgb(255, 255, 255)');}}
    else assert((await panel.innerText()).includes('No finished activity time in this period'));
    for(const size of [{width:320,height:480},{width:360,height:650},{width:393,height:780},{width:412,height:860}]){
     await page.setViewportSize(size);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'No horizontal overflow '+JSON.stringify({theme,tab,size}));const action=panel.locator(tab==='history'?'[data-ca-sheet="past"]':'[data-ca-review-period="week"]');await action.evaluate(node=>node.scrollIntoView({block:'center',behavior:'instant'}));await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));const r=await action.evaluate(node=>{const r=node.getBoundingClientRect(),n=document.getElementById('lifeosNavigation').getBoundingClientRect(),hit=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2);return {width:r.width,height:r.height,top:r.top,bottom:r.bottom,nav:n.top,hit:hit===node||node.contains(hit)}});assert(r.width>=44&&r.height>=44&&r.top>=0&&r.bottom<=r.nav+1&&r.hit,'Empty action reachable '+JSON.stringify({theme,tab,size,r}));
    }
    await page.setViewportSize({width:393,height:780});await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));if(process.env.TRACK_HISTORY_EMPTY_CAPTURE){fs.mkdirSync(out,{recursive:true});await page.screenshot({path:path.join(out,'v1-history-empty-'+tab+'-'+theme+'.png')})}
    if(tab==='history'){const action=panel.locator('[data-ca-sheet="past"]');await action.focus();await page.keyboard.press('Enter');assert(await page.locator('#loCADialog #caPastName').isVisible());await page.locator('#loCADialog [data-ca-close]').last().click()}
   }
  }
  assert.deepEqual(await page.evaluate(()=>window.lifeosReadOnlyWorkspace()),before);assert.deepEqual(errors,[]);console.log('PASS: empty History and Review, keyboard manual-entry access, both themes and reduced viewports, without changing records');
 }finally{await context.close();await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
