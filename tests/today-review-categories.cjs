'use strict';
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=process.cwd(),origin='https://lifeos-today-aplus-preview.onrender.com';
const serve=route=>{const request=route.request(),url=new URL(request.url()),file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));if(url.origin===origin&&request.method()==='GET'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile())return route.fulfill({path:file});return route.fulfill({status:404,body:'isolated synthetic review fixture'})};
(async()=>{
 const browser=await chromium.launch({headless:true}),errors=[];
 async function setup(populated){
  const context=await browser.newContext({viewport:{width:360,height:650},isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'}),page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));await page.route('**/*',serve);
  const fixed=new Date('2026-11-24T16:00:00+01:00');await page.clock.install({time:fixed});await page.clock.setFixedTime(fixed);
  await page.addInitScript(populated=>{
   const names=['Sleep','Work & business','University','Quran & Arabic','Prayer','Nutrition','Fitness','Distraction','Other / review','Study'],base=Date.parse('2026-11-24T06:00:00+01:00');let cursor=base;
   const sessions=populated?names.map((category,i)=>{const start=cursor,end=start+(i+1)*60000;cursor=end;return {id:'synthetic-'+i,name:'Synthetic activity '+i,status:'finished',startAt:start,endAt:end,createdAt:start,segments:[{start,end}],precision:'measured',notes:'Synthetic test fixture',activityDetailsV252:{category}}}):[];
   localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions,events:[],schedule:[],todos:[]}));
  },populated);
  await page.goto(origin+'/');await page.waitForFunction(()=>window.lifeosTodayAPlusSnapshot&&document.body.classList.contains('ap-today'));await page.locator('#apTab3').click();return {context,page};
 }
 try{
  let {context,page}=await setup(true);const model=await page.evaluate(()=>window.lifeosTodayAPlusSnapshot()),rows=page.locator('#apPage3 [data-ap-live-reviewcat]');assert.equal(model.categories.length,10);assert.equal(await rows.count(),10);assert.equal(await rows.filter({visible:true}).count(),6);
  for(const theme of ['dark','light']){
   if(theme==='light')await page.locator('#todayAPlus .ap-header button').click();
   for(const size of [{width:320,height:600},{width:360,height:650},{width:393,height:460},{width:412,height:780}]){
    await page.setViewportSize(size);const geometry=await rows.filter({visible:true}).evaluateAll(nodes=>nodes.map(node=>{const r=node.getBoundingClientRect();return {top:r.top,bottom:r.bottom,height:r.height,left:r.left,right:r.right}}));
    assert.equal(geometry.length,6);assert(geometry.every((r,i)=>r.height>=44&&r.left>=0&&r.right<=size.width+1&&(!i||Math.abs(r.top-geometry[i-1].bottom)<1)),'Compact category targets should remain distinct: '+JSON.stringify({theme,size,geometry}));
    const last=rows.filter({visible:true}).last();await last.evaluate(node=>node.scrollIntoView({block:'center',behavior:'instant'}));await page.waitForFunction(node=>{const r=node.getBoundingClientRect(),hit=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2);return hit===node||node.contains(hit)},await last.elementHandle());const reachable=await last.evaluate(node=>{const r=node.getBoundingClientRect(),hit=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2);return {ok:hit===node||node.contains(hit),rect:{top:r.top,bottom:r.bottom,left:r.left,right:r.right},hit:hit?{tag:hit.tagName,id:hit.id,cls:hit.getAttribute('class')}:null}});assert(reachable.ok,'Category target should not be covered: '+JSON.stringify({theme,size,reachable}));assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   }
  }
  const summary=page.locator('#apPage3 details summary').filter({hasText:'more categories'});assert((await summary.innerText()).startsWith('Show 4'));await summary.click();await page.waitForFunction(()=>[...document.querySelectorAll('#apPage3 details summary')].some(x=>x.textContent.startsWith('Hide 4 more categories')));assert.equal(await rows.filter({visible:true}).count(),10);
  for(const category of model.categories){const row=page.locator('#apPage3 [data-ap-live-reviewcat]').filter({hasText:category.name}).first(),label=await row.getAttribute('aria-label'),width=await row.locator('.ap-v1-review-track i').evaluate(el=>parseFloat(el.style.width));assert(label.includes(category.name));assert(Math.abs(width-category.durationMs/model.metrics.total*100)<0.001);assert.equal(await row.locator('.ap-v1-review-icon').getAttribute('aria-hidden'),'true','Decorative category icons do not replace the accessible label')}
  const target=model.categories.at(-1).name,targetButton=page.locator('#apPage3 [data-ap-live-reviewcat]').filter({hasText:target}).last();await targetButton.focus();await page.keyboard.press('Enter');assert.equal(await page.locator('#apTab1').getAttribute('aria-selected'),'true');assert.equal(await page.locator('#apPage1 [data-ap-live-cat]').filter({hasText:target}).first().getAttribute('aria-pressed'),'true');await context.close();
  ({context,page}=await setup(false));assert((await page.locator('#apPage3').innerText()).includes('No recorded activities'));assert.equal(await page.locator('#apPage3 [data-ap-live-reviewcat]').count(),0);assert(!(await page.locator('#apPage3').innerText()).includes('NaN'));await context.close();assert.deepEqual(errors,[]);console.log('PASS: Review category overflow, raw-duration bars, accessible drill-down and empty state');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
