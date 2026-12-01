'use strict';
// Local assets and synthetic activity records only; no hosted account is used.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd(),origin='https://lifeos-today-aplus-preview.onrender.com';
(async()=>{
 const browser=await chromium.launch({headless:true});
 const context=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'});
 const page=await context.newPage(),errors=[];page.on('pageerror',error=>errors.push(error.message));
 await page.route('**/*',route=>{const req=route.request(),url=new URL(req.url()),file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));return url.origin===origin&&req.method()==='GET'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:'offline synthetic category fixture'})});
 const now=new Date('2026-11-26T12:00:00+01:00');await page.clock.install({time:now});await page.clock.setFixedTime(now);
 await page.addInitScript(()=>{
  if(localStorage.getItem('review-color-fixture'))return;
  const start=Date.parse('2026-11-26T06:00:00+01:00');
  const categories=['Sleep','Work & business','University','Quran & Arabic','Prayer','Nutrition','Fitness','Distraction','Other / review','Study'];
  const sessions=categories.map((category,i)=>{const a=start+i*1800000,b=a+1800000;return {id:'color-'+i,name:category,status:'finished',createdAt:a,startAt:a,endAt:b,segments:[{start:a,end:b}],precision:'measured',activityDetailsV252:{category}}});
  localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions,events:[],schedule:[],todos:[]}));
  localStorage.setItem('review-color-fixture','1');
 });
 try{
  await page.goto(origin+'/');await page.waitForFunction(()=>window.lifeosTodayAPlusSnapshot&&document.body.classList.contains('lo-ca-ready'));
  const before=await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace()));
  const snapshot=await page.evaluate(()=>window.lifeosTodayAPlusSnapshot());assert.equal(snapshot.categories.length,10);
  for(const theme of ['dark','light']){
   if(theme==='light')await page.locator('#todayAPlus .ap-header button').click();
   assert.equal(await page.locator('html').getAttribute('data-lifeos-theme'),theme,'The fixture must measure the intended theme');
   for(const size of [{width:320,height:600},{width:393,height:780}]){
    await page.setViewportSize(size);await page.locator('#apTab1').click();
    const markers=await page.locator('#apPage1 .ap-v1-legend [data-ap-live-cat]').evaluateAll(nodes=>nodes.map(node=>{
     const dot=node.querySelector('i'),style=getComputedStyle(dot),rgb=value=>value.match(/[\d.]+/g).slice(0,3).map(Number),lum=color=>color.map(x=>x/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4).reduce((sum,x,index)=>sum+x*[.2126,.7152,.0722][index],0),surface=lum(rgb(getComputedStyle(node.closest('.ap-card')).backgroundColor)),ratio=value=>{const x=lum(rgb(value));return (Math.max(x,surface)+.05)/(Math.min(x,surface)+.05)};
     return {name:node.dataset.apLiveCat,color:style.backgroundColor,fill:ratio(style.backgroundColor),outline:style.outlineStyle,outlineWidth:parseFloat(style.outlineWidth),outlineContrast:ratio(style.outlineColor)};
    }));
    assert.equal(markers.length,10);assert(markers.every(marker=>marker.fill>=3||marker.outline!=='none'&&marker.outlineWidth>=1&&marker.outlineContrast>=3),'Timeline category markers need a visible boundary against the card: '+JSON.stringify({theme,size,markers}));
    const colors=Object.fromEntries(markers.map(marker=>[marker.name,marker.color]));
    await page.locator('#apTab3').click();const toggle=page.locator('#apPage3 [data-ap-review-categories-toggle]');
    if(await toggle.getAttribute('aria-expanded')!=='true')await toggle.click();
    const rows=await page.locator('#apPage3 .ap-v1-review-category').filter({visible:true}).evaluateAll(nodes=>nodes.map(node=>{
     const track=node.querySelector('.ap-v1-review-track'),bar=track.firstElementChild,t=track.getBoundingClientRect(),b=bar.getBoundingClientRect();
     const css=element=>getComputedStyle(element).backgroundColor,color=element=>css(element).match(/[\d.]+/g).map(Number),paint=color(bar),base=color(track),surface=color(node),alpha=base[3]??1,composite=base.slice(0,3).map((channel,index)=>channel*alpha+surface[index]*(1-alpha));
     const lum=rgb=>rgb.map(x=>x/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4).reduce((sum,x,index)=>sum+x*[.2126,.7152,.0722][index],0),a=lum(paint.slice(0,3)),c=lum(composite);
     return {name:node.dataset.apLiveReviewcat,color:css(bar),contrast:(Math.max(a,c)+.05)/(Math.min(a,c)+.05),fraction:b.width/t.width};
    }));
    assert.equal(rows.length,10,'Every category is individually available in Review');
    for(const row of rows){const category=snapshot.categories.find(item=>item.name===row.name);assert(category,'Category remains present in the snapshot');assert.equal(row.color,colors[row.name],'Review and Timeline use the same category colour');assert(row.contrast>=3,'Filled and unfilled portions need distinguishable contrast: '+JSON.stringify({theme,size,row}));assert(Math.abs(row.fraction-category.durationMs/snapshot.metrics.total)<.025,'Bar geometry must use the raw recorded share: '+JSON.stringify({theme,size,row}))}
    assert.equal(await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),before,'Viewing categories must not alter records');
   }
   const selected=page.locator('#apPage3 [data-ap-live-reviewcat="Sleep"]');await selected.scrollIntoViewIfNeeded();await selected.focus();await page.keyboard.press('Enter');assert.equal(await page.locator('#apTab1').getAttribute('aria-selected'),'true');assert.equal(await page.locator('#apPage1 .ap-v1-legend [data-ap-live-cat="Sleep"]').getAttribute('aria-pressed'),'true');
   await page.reload();await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace&&document.body.classList.contains('lo-ca-ready'));assert.equal(await page.locator('html').getAttribute('data-lifeos-theme'),theme,'The selected theme survives reload');assert.equal(await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),before,'Reload retains the original activity records');
  }
  assert.deepEqual(errors,[]);console.log('PASS: Review category colours retain contrast, raw proportions and Timeline consistency in both themes');
 }finally{await context.close();await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
