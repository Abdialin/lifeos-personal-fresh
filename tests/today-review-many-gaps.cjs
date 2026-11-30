'use strict';
// All requests and records in this test are isolated synthetic fixtures.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd(),origin='https://lifeos-today-aplus-preview.onrender.com';
const serve=route=>{const request=route.request(),url=new URL(request.url()),file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));return url.origin===origin&&request.method()==='GET'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:'offline synthetic fixture'})};
const hm=ms=>{const d=new Date(ms);return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')};
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  for(const theme of ['dark','light']){
   const context=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'}),page=await context.newPage(),errors=[];
   try{
    page.on('pageerror',error=>errors.push(error.message));await page.route('**/*',serve);
    const instant=new Date('2026-11-26T16:00:00+01:00');await page.clock.install({time:instant});await page.clock.setFixedTime(instant);
    await page.addInitScript(()=>{
     if(localStorage.getItem('many-gaps-fixture'))return;
     const t=(h,m)=>Date.parse('2026-11-26T'+String(h).padStart(2,'0')+':'+String(m).padStart(2,'0')+':00+01:00');
     const intervals=Array.from({length:10},(_,i)=>[t(i,50),t(i,55)]);intervals.push([t(8,0),t(8,2)]);
     const sessions=intervals.map(([a,b],i)=>({id:'synthetic-'+i,name:'Synthetic activity '+i,status:'finished',createdAt:a,startAt:a,endAt:b,segments:[{start:a,end:b}]}));
     for(let i=0;i<4;i++){const a=Date.parse('2026-11-25T'+String(i).padStart(2,'0')+':50:00+01:00'),b=a+5*60000;sessions.push({id:'previous-'+i,name:'Previous synthetic '+i,status:'finished',createdAt:a,startAt:a,endAt:b,segments:[{start:a,end:b}]})}
     localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions,events:[],schedule:[],todos:[]}));localStorage.setItem('many-gaps-fixture','1');
    });
    await page.goto(origin+'/');await page.waitForFunction(()=>window.lifeosTodayAPlusSnapshot&&window.lifeosReadOnlyWorkspace&&document.body.classList.contains('lo-ca-ready'));
    const before=await page.evaluate(()=>window.lifeosReadOnlyWorkspace()),model=await page.evaluate(()=>window.lifeosTodayAPlusSnapshot());
    const long=model.gaps.filter(g=>g.b-g.a>=45*60000),short=model.gaps.filter(g=>g.b-g.a<45*60000);
    assert(long.length>4&&short.length>0,'fixture exercises both long and short gaps');
    await page.locator('#apTab3').click();if(theme==='light')await page.locator('#todayAPlus .ap-header button').click();
    const card=page.locator('#apPage3 .ap-v1-unlogged-card'),more=card.locator('.ap-v1-long-gap-more summary'),shorter=card.locator('details').filter({hasText:'shorter intervals'}).locator('summary');
    assert.equal(await card.locator('.ap-v250-gap').count(),model.gaps.length,'every unlogged interval is retained');
    assert.equal(await card.locator('.ap-v250-gap:visible').count(),3,'only the first three long gaps appear initially');
    assert.equal(await more.innerText(),'Show '+(long.length-3)+' more long intervals');
    assert.equal(await shorter.innerText(),'Show '+short.length+' shorter intervals');
    for(const size of [{width:320,height:600},{width:393,height:460},{width:393,height:780},{width:412,height:915}]){
     await page.setViewportSize(size);await more.evaluate(node=>node.scrollIntoView({block:'center',behavior:'instant'}));
     const m=await more.evaluate(node=>{const r=node.getBoundingClientRect(),nav=document.getElementById('lifeosNavigation').getBoundingClientRect(),hit=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2);return {width:r.width,height:r.height,top:r.top,bottom:r.bottom,nav:nav.top,hit:hit===node||node.contains(hit)}});
     assert(m.width>=44&&m.height>=44&&m.top>=0&&m.bottom<=m.nav+1&&m.hit,'disclosure remains reachable '+JSON.stringify({theme,size,m}));
     assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'no horizontal overflow');
    }
    if(process.env.TODAY_REVIEW_MANY_GAPS_CAPTURE){await page.setViewportSize({width:393,height:780});await card.evaluate(node=>node.scrollIntoView({block:'start',behavior:'instant'}));fs.mkdirSync('docs/design/today/current',{recursive:true});await page.screenshot({path:'docs/design/today/current/v1-review-many-gaps-'+theme+'.png'})}
    await more.focus();await page.keyboard.press('Enter');await page.waitForFunction(node=>node.textContent.startsWith('Hide '),await more.elementHandle());
    assert.equal(await card.locator('.ap-v250-gap:visible').count(),long.length,'all long gaps are reachable on expansion');
    const ids=await card.locator('.ap-v1-long-gap-more [data-ap-live-action="gap"]').evaluateAll(nodes=>nodes.map(x=>x.dataset.apLiveId));
    assert.deepEqual(ids,long.slice(3).map(g=>g.a+':'+g.b),'each expanded action retains its exact boundaries');
    await shorter.focus();await page.keyboard.press('Enter');await page.waitForFunction(node=>node.textContent.startsWith('Hide '),await shorter.elementHandle());
    assert.equal(await card.locator('.ap-v250-gap:visible').count(),model.gaps.length,'all remaining gaps can be opened');
    const target=long[3],start=target.a+10*60000,end=target.a+25*60000;assert(end<target.b);
    await card.locator('[data-ap-live-action="gap"][data-ap-live-id="'+target.a+':'+target.b+'"]').click();
    assert.equal(await page.locator('#caPastStart').evaluate(node=>new Date(node.value).getTime()),target.a);
    await page.locator('#caGapStartTime').fill(await page.evaluate(hm,start));await page.locator('#caGapEndTime').fill(await page.evaluate(hm,end));
    assert((await page.locator('#caGapSummary').innerText()).includes('Recording 15m'));
    await page.locator('#caPastName').fill('Synthetic partial gap');await page.locator('[data-ca-save-past]').click();await page.getByText('Activity saved',{exact:true}).waitFor({state:'visible'});
    const after=await page.evaluate(()=>window.lifeosReadOnlyWorkspace()),updated=await page.evaluate(()=>window.lifeosTodayAPlusSnapshot());
    assert.deepEqual(after.sessions.filter(x=>x.name!=='Synthetic partial gap'),before.sessions,'original activity records remain unchanged');
    const saved=after.sessions.filter(x=>x.name==='Synthetic partial gap');assert.equal(saved.length,1);assert.equal(saved[0].startAt,start);assert.equal(saved[0].endAt,end);
    assert.equal(updated.metrics.unique,model.metrics.unique+15*60000);assert.equal(updated.metrics.unlogged,model.metrics.unlogged-15*60000);
    assert(updated.gaps.some(g=>g.a===target.a&&g.b===start));assert(updated.gaps.some(g=>g.a===end&&g.b===target.b));
    await page.locator('#loCADialog [data-ca-close]').last().click();
    const remainingLong=updated.gaps.filter(g=>g.b-g.a>=45*60000).length;
    try{await page.waitForFunction(count=>document.querySelector('#apPage3 .ap-v1-long-gap-more summary')?.textContent==='Hide '+(count-3)+' more long intervals',remainingLong,{timeout:10000})}catch(error){console.error('Review after save:',JSON.stringify({remainingLong,...await card.evaluate(node=>({text:node.querySelector('.ap-v1-long-gap-more summary')?.textContent,open:node.querySelector('.ap-v1-long-gap-more')?.open,gaps:node.querySelectorAll('.ap-v250-gap').length}))}));throw error}
    assert(await card.locator('.ap-v1-long-gap-more').evaluate(node=>node.open),'the expanded list remains open when the gap count changes after saving');
    assert.equal(await card.locator('.ap-v250-gap').count(),updated.gaps.length,'the visible review is refreshed with the recalculated gaps');
    await page.locator('[data-ap-review-shift="-1"]').click();
    assert.equal(await card.locator('.ap-v1-long-gap-more summary').innerText(),'Show 2 more long intervals');
    assert.equal(await card.locator('.ap-v1-long-gap-more').evaluate(node=>node.open),false,'expansion does not leak into another local day');
    await page.locator('[data-ap-review-shift="1"]').click();
    await page.reload();await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace?.().sessions.some(x=>x.name==='Synthetic partial gap'));
    assert.deepEqual((await page.evaluate(()=>window.lifeosReadOnlyWorkspace())).sessions,after.sessions,'saved entry persists exactly once after reload');assert.deepEqual(errors,[]);
   }finally{await context.close()}
  }
  console.log('PASS: Review groups many gaps while preserving every interval, actions and partial saves in both themes');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
