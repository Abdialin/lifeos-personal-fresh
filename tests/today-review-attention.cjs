'use strict';
// Synthetic records only. Every request is intercepted; no hosted account is used.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd(),origin='https://lifeos-today-aplus-preview.onrender.com';
const scenarios=[
 {name:'empty',durations:[],expected:0,heading:'Recording review',label:'No concurrency or commitment flags'},
 {name:'subsecond',durations:[350],expected:350,heading:'Recording review',label:'<1s additional recorded time'},
 {name:'short',durations:[30000],expected:30000,heading:'Recording review',label:'30s additional recorded time'},
 {name:'just-under-minute',durations:[59999],expected:59999,heading:'Recording review',label:'<1m additional recorded time'},
 {name:'separate-short-pairs',durations:[30000,30000,30000],expected:90000,heading:'Recording review',label:'1m 30s additional recorded time'},
 {name:'threshold',durations:[60000],expected:60000,heading:'Needs your attention',label:'1m additional recorded time'},
 {name:'unverified',durations:[],expected:0,heading:'Needs your attention',label:'1 potentially unconfirmed',planned:true}
];
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  for(const scenario of scenarios){
   const context=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.route('**/*',route=>{const req=route.request(),url=new URL(req.url()),file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));return url.origin===origin&&req.method()==='GET'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:'offline Review attention fixture'})});
   const fixed=new Date('2026-11-26T16:00:00+01:00');await page.clock.install({time:fixed});await page.clock.setFixedTime(fixed);
   await page.addInitScript(({durations,planned})=>{if(localStorage.getItem('review-attention-init'))return;const base=Date.parse('2026-11-26T08:00:00+01:00'),sessions=[];durations.forEach((duration,i)=>{const start=base+i*7200000,end=start+duration;for(const letter of ['a','b'])sessions.push({id:'pair-'+i+letter,name:'Synthetic '+i+letter,status:'finished',createdAt:start,startAt:start,endAt:end,segments:[{start,end}],precision:'measured'})});const schedule=planned?[{id:'unverified',name:'Synthetic consultation',status:'planned',startAt:base,endAt:base+3600000}]:[];localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions,events:[],schedule,todos:[]}));localStorage.setItem('review-attention-init','1')},scenario);
   try{
    await page.goto(origin+'/');await page.waitForFunction(()=>window.lifeosTodayAPlusSnapshot&&document.body.classList.contains('lo-ca-ready'));const before=await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),snapshot=await page.evaluate(()=>window.lifeosTodayAPlusSnapshot());assert.equal(snapshot.metrics.overlap,scenario.expected,scenario.name+' retains raw additional overlap');
    for(const theme of ['dark','light']){
     if(theme==='light')await page.locator('#todayAPlus .ap-header button').click();await page.locator('#apTab3').click();
     const review=page.locator('#apPage3'),section=review.locator('.ap-card').filter({has:page.getByRole('heading',{name:scenario.heading,exact:true})});assert.equal(await section.count(),1,scenario.name+' has the correct neutral or warning heading');const content=await section.innerText();assert(content.includes(scenario.label),scenario.name+' displays its actual evidence: '+content);assert(!/\bmissed\b/i.test(content),'Untracked plans are never treated as missed');
     if(scenario.heading==='Recording review')assert.equal(await review.getByRole('heading',{name:'Needs your attention',exact:true}).count(),0,'Sub-minute overlaps must not create a warning');
     if(!scenario.durations.length&&!scenario.planned){assert(content.includes('No concurrent activity or unverified commitments detected.'));assert(!content.includes('0m additional recorded time'));assert.equal(await section.locator('button').count(),0)}
     if(scenario.durations.length&&scenario.heading==='Recording review'){assert(content.includes('no overlap is listed for review at one minute or longer.'));assert.equal(await section.locator('.ap-v250-overlap').count(),0);assert.equal(await section.getByRole('button',{name:'Review concurrent sessions'}).count(),1)}
     if(scenario.name==='threshold'){assert.equal(await section.locator('.ap-v250-overlap').count(),1);assert.equal(await section.locator('.ap-v250-overlap [data-ap-detail="record"]').count(),2)}
     if(scenario.planned){assert(content.includes('Synthetic consultation'));assert(!content.includes('Overlapping activities'));assert.equal(await section.getByRole('button',{name:'Review commitments'}).count(),1)}
     for(const size of [{width:320,height:600},{width:393,height:460},{width:412,height:780}]){await page.setViewportSize(size);await page.waitForFunction(()=>{const nav=document.getElementById('lifeosNavigation')?.getBoundingClientRect(),viewport=window.visualViewport;return nav&&viewport&&Math.abs(nav.bottom-(viewport.offsetTop+viewport.height))<2});for(const button of await section.locator('button').all()){await button.evaluate(node=>node.scrollIntoView({block:'center',behavior:'instant'}));const g=await button.evaluate(node=>{const r=node.getBoundingClientRect(),nav=document.getElementById('lifeosNavigation').getBoundingClientRect(),hit=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2);return{width:r.width,height:r.height,top:r.top,bottom:r.bottom,navTop:nav.top,hit:hit===node||node.contains(hit)}});assert(g.width>=44&&g.height>=44&&g.top>=0&&g.bottom<=g.navTop+1&&g.hit,'Each review action stays reachable above navigation: '+JSON.stringify({scenario:scenario.name,theme,size,g}))}assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))}
     await page.setViewportSize({width:393,height:780});await section.evaluate(node=>node.scrollIntoView({block:'center',behavior:'instant'}));
     if(process.env.TODAY_ATTENTION_CAPTURE&&['empty','short'].includes(scenario.name)){fs.mkdirSync('docs/design/today/current',{recursive:true});await page.evaluate(()=>document.activeElement.blur());await page.screenshot({path:'docs/design/today/current/v1-review-attention-'+scenario.name+'-'+theme+'.png'})}
     if(scenario.name==='short'){await section.getByRole('button',{name:'Review concurrent sessions'}).click();assert.equal(await page.locator('#apTab1').getAttribute('aria-selected'),'true');await page.locator('#apTab3').click()}
     if(scenario.name==='threshold'){for(const action of await section.locator('.ap-v250-overlap [data-ap-detail="record"]').all()){await action.click();assert((await page.locator('#caDialogBody').innerText()).includes('Synthetic'));await page.locator('#loCADialog [data-ca-close]').last().click()}}
     if(scenario.planned){await section.locator('[data-ap-detail="plan"]').first().click();assert((await page.locator('#caDialogBody').innerText()).includes('Synthetic consultation'));await page.locator('#loCADialog [data-ca-close]').last().click()}
    }
    assert.equal(await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),before,'Reviewing evidence leaves all records unchanged');await page.reload();await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace&&document.body.classList.contains('lo-ca-ready'));assert.equal(await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),before,'The same records remain after reload');assert.deepEqual(errors,[]);
   }finally{await context.close()}
  }
  console.log('PASS: Review shows neutral empty and sub-minute states, real overlap and unverified-plan actions without changing records');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
