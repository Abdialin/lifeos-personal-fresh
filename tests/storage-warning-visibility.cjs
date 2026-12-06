'use strict';
// Offline browser contexts use synthetic padding only; no personal records or network writes.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd(),origin='https://lifeos-preview.local';
function serve(route){const req=route.request(),url=new URL(req.url()),file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));return url.origin===origin&&req.method()==='GET'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:'offline fixture'})}
(async()=>{const browser=await chromium.launch({headless:true});try{
 for(const [theme,size] of [['dark',{width:320,height:480}],['light',{width:393,height:780}]]){
  const context=await browser.newContext({viewport:size,isMobile:true,hasTouch:true}),page=await context.newPage(),errors=[];
  try{
   page.on('pageerror',error=>errors.push(error.message));await page.route('**/*',serve);
   await page.addInitScript(()=>{localStorage.setItem('synthetic-padding','x'.repeat(1850000))});
   await page.goto(origin+'/');await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace&&document.body?.classList.contains('lo-ca-ready'));
   if(theme==='light')await page.evaluate(()=>document.querySelector('.lifeos-theme-toggle').click());
   await page.locator('#lifeosNavigation [data-view="tracking"]').click();
   const warning=page.locator('#loTrackConceptA #lo265-storage-rescue');await warning.waitFor({state:'visible'});
   assert.equal(await warning.getAttribute('data-storage-condition'),'high');
   assert.match(await warning.innerText(),/estimate, not proof that storage is full/i);
   assert.doesNotMatch(await warning.innerText(),/storage has reached its limit/i);
   const contrast=await warning.evaluate(panel=>{const rgb=value=>value.match(/[\d.]+/g).map(Number),luminance=values=>values.slice(0,3).map(v=>{v/=255;return v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4}).reduce((sum,v,i)=>sum+v*[0.2126,0.7152,0.0722][i],0),ratio=(a,b)=>{const x=luminance(a),y=luminance(b);return (Math.max(x,y)+0.05)/(Math.min(x,y)+0.05)},panelStyle=getComputedStyle(panel),buttonStyle=getComputedStyle(panel.querySelector('.lo265-check')),background=rgb(buttonStyle.backgroundColor),actualBackground=background.length>3&&background[3]===0?rgb(panelStyle.backgroundColor):background;return {text:ratio(rgb(panelStyle.color),rgb(panelStyle.backgroundColor)),button:ratio(rgb(buttonStyle.color),actualBackground)}});
   assert(contrast.text>=4.5&&contrast.button>=4.5,'Storage warning and action text remain readable: '+JSON.stringify(contrast));
   const before=await page.evaluate(()=>({checkpoint:localStorage.getItem('lifeos-v4-stage21-atomic'),mirror:localStorage.getItem('lifeos-live-v1'),padding:localStorage.getItem('synthetic-padding')}));
   await warning.getByRole('button',{name:'Check storage usage'}).click();assert.match(await warning.innerText(),/Approximate local storage:/);
   await page.locator('[data-ca-tab="history"]').click();await page.locator('[data-ca-tab="live"]').click();
   assert(await warning.isVisible(),'The warning survives Track workspace redraws');assert.equal(await page.locator('#lo265-storage-rescue').count(),1);
   await page.evaluate(()=>{document.getElementById('syncStatus').textContent='Browser storage capacity exceeded';window.dispatchEvent(new Event('lifeos-v77-tracking-changed'))});
   await page.waitForFunction(()=>document.querySelector('#lo265-storage-rescue')?.dataset.storageCondition==='full');
   assert.match(await warning.innerText(),/browser reported that local storage is full/i);assert.match(await warning.innerText(),/save may not have been confirmed/i);
   await page.evaluate(()=>{document.getElementById('syncStatus').textContent='Local storage';window.dispatchEvent(new Event('lifeos-v77-tracking-changed'))});
   assert.equal(await warning.getAttribute('data-storage-condition'),'full','A confirmed quota failure remains visible until reload');
   assert.deepEqual(await page.evaluate(()=>({checkpoint:localStorage.getItem('lifeos-v4-stage21-atomic'),mirror:localStorage.getItem('lifeos-live-v1'),padding:localStorage.getItem('synthetic-padding')})),before,'Inspection and warning updates do not alter saved data');
   await warning.getByRole('button',{name:'Open backup & repair'}).click();await page.waitForFunction(()=>document.body.dataset.lifeosView==='settings');
   assert.equal(await page.locator('#recoveryTools').evaluate(el=>el.open),true,'The existing recovery controls are opened');
   const exportButton=page.locator('#exportRecovery');try{await exportButton.waitFor({state:'visible',timeout:7000})}catch(error){console.error('Synthetic recovery ancestors:',JSON.stringify(await page.evaluate(()=>{let a=[],p=document.getElementById('exportRecovery');for(;p;p=p.parentElement){let s=getComputedStyle(p);a.push({tag:p.tagName,id:p.id,display:s.display,hidden:p.hidden,open:p.open})}return a})));throw error}await exportButton.scrollIntoViewIfNeeded();
   assert(await exportButton.isEnabled(),'Recovery export remains available');
   assert(await exportButton.evaluate(el=>{const r=el.getBoundingClientRect(),hit=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2);return hit===el||el.contains(hit)}),'Recovery export is not covered by navigation');
   assert.deepEqual(errors,[]);
  }finally{await context.close()}
 }
 const c=await browser.newContext(),p=await c.newPage();try{await p.route('**/*',serve);await p.goto(origin+'/');await p.waitForFunction(()=>window.lifeosReadOnlyWorkspace&&document.body?.classList.contains('lo-ca-ready'));await p.locator('#lifeosNavigation [data-view="tracking"]').click();await p.waitForSelector('#loTrackConceptA #lo265-storage-rescue',{state:'attached'});assert.equal(await p.locator('#lo265-storage-rescue').getAttribute('data-storage-condition'),'normal');assert.equal(await p.locator('#lo265-storage-rescue').isVisible(),false,'Ordinary storage does not display a warning')}finally{await c.close()}
 console.log('PASS: storage warnings are visible in current Track, accurately distinguish high usage from quota failure, preserve data and open recovery');
}finally{await browser.close()}})().catch(error=>{console.error(error);process.exitCode=1});
