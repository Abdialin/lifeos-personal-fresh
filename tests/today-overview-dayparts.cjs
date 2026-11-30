'use strict';
// Synthetic records and intercepted requests only; no hosted account is used.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd(),origin='https://lifeos-today-aplus-preview.onrender.com';
const serve=route=>{const request=route.request(),url=new URL(request.url()),file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));return url.origin===origin&&request.method()==='GET'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:'offline synthetic day-part fixture'})};
const at=Date.parse;
function finished(id,name,intervals){return {id,name,status:'finished',createdAt:intervals[0][0],startAt:intervals[0][0],endAt:intervals.at(-1)[1],segments:intervals.map(([start,end])=>({start,end}))}}
const t=value=>at('2026-11-26T'+value+':00+01:00');
const ordinary=[
 finished('night','Overnight boundary',[[at('2026-11-25T23:30:00+01:00'),t('00:30')]]),
 finished('morning','Morning boundary',[[t('05:30'),t('06:30')]]),
 finished('midday','Midday boundary',[[t('11:45'),t('12:15')]]),
 finished('evening','Evening boundary',[[t('17:30'),t('18:30')]]),
 finished('paused','Paused interval',[[t('06:00'),t('06:10')],[t('06:20'),t('06:50')]]),
 {id:'live',name:'Late running timer',status:'running',createdAt:t('23:45'),startAt:t('23:45'),endAt:null,segments:[{start:t('23:45'),end:null}]}
];
const cases=[
 {name:'ordinary',now:'2026-11-26T23:50:00+01:00',sessions:ordinary,parts:[
  {index:0,name:'Morning',rows:[['morning','30m'],['paused','40m'],['midday','15m']]},
  {index:1,name:'Afternoon',rows:[['midday','15m'],['evening','30m']]},
  {index:2,name:'Evening',rows:[['evening','30m'],['live','5m']]},
  {index:3,name:'Night',rows:[['night','30m'],['morning','30m']]}
 ]},
 {name:'spring-forward',now:'2026-03-29T16:00:00+02:00',sessions:[finished('spring','Spring clock change',[[at('2026-03-29T01:30:00+01:00'),at('2026-03-29T03:30:00+02:00')]])],parts:[{index:3,name:'Night',rows:[['spring','1h']]}]},
 {name:'fall-back',now:'2026-10-25T16:00:00+01:00',sessions:[finished('fall','Repeated clock hour',[[at('2026-10-25T02:15:00+02:00'),at('2026-10-25T02:45:00+01:00')]])],parts:[{index:3,name:'Night',rows:[['fall','1h 30m']]}]}
];
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{for(const scenario of cases)for(const theme of ['dark','light']){
  const context=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'}),page=await context.newPage(),errors=[];page.on('pageerror',error=>errors.push(error.message));await page.route('**/*',serve);
  try{
   const now=new Date(scenario.now);await page.clock.install({time:now});await page.clock.setFixedTime(now);
   await page.addInitScript(sessions=>localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions,events:[],schedule:[],todos:[]})),scenario.sessions);
   await page.goto(origin+'/');await page.waitForFunction(()=>document.body.classList.contains('lo-ca-ready')&&window.lifeosTodayAPlusSnapshot);
   if(theme==='light')await page.locator('#todayAPlus .ap-header button').first().click();
   const before=await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),checkpoint=await page.evaluate(()=>localStorage.getItem('lifeos-v4-stage21-atomic'));
   for(const part of scenario.parts){
    const button=page.locator('#apPage0 [data-ap-live-part="'+part.index+'"]');
    for(const size of scenario.name==='ordinary'?[{width:320,height:600},{width:393,height:460},{width:393,height:780}]:[{width:393,height:780}]){
     await page.setViewportSize(size);await page.waitForFunction(()=>{const nav=document.getElementById('lifeosNavigation')?.getBoundingClientRect(),v=window.visualViewport;return nav&&Math.abs(nav.bottom-((v?.offsetTop||0)+(v?.height||innerHeight)))<2});await button.evaluate(node=>node.scrollIntoView({block:'center',behavior:'instant'}));
     const geometry=await button.evaluate(node=>{const r=node.getBoundingClientRect(),nav=document.getElementById('lifeosNavigation').getBoundingClientRect(),hit=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2);return {width:r.width,height:r.height,top:r.top,bottom:r.bottom,navTop:nav.top,hit:hit===node||node.contains(hit)}});
     assert(geometry.width>=44&&geometry.height>=44&&geometry.top>=0&&geometry.bottom<=geometry.navTop+1&&geometry.hit,'The day-part action remains reachable: '+JSON.stringify({scenario:scenario.name,theme,part:part.name,size,geometry}));
     await button.focus();await page.keyboard.press('Space');await page.waitForFunction(index=>document.querySelector('#apPage0 [data-ap-live-part="'+index+'"]')?.getAttribute('aria-pressed')==='true',part.index);
     assert(await button.evaluate(node=>document.activeElement===node),'Day-part selection retains keyboard focus after refresh');
    }
    assert.equal(await button.getAttribute('aria-label'),part.name+' · '+part.rows.length+' recorded '+(part.rows.length===1?'activity':'activities'));
    const card=button.locator('xpath=ancestor::section[1]'),rows=card.locator('[data-ap-detail="record"]');
    assert.deepEqual((await rows.evaluateAll(nodes=>nodes.map(node=>node.dataset.apKey))).sort(),part.rows.map(row=>row[0]).sort(),scenario.name+' '+part.name+' activity identity');
    for(const [id,duration] of part.rows){const row=card.locator('[data-ap-detail="record"][data-ap-key="'+id+'"]');assert.equal(await row.count(),1,'Each activity appears only once in a day part');assert((await row.innerText()).includes(duration+' active'),JSON.stringify({scenario:scenario.name,theme,part:part.name,id,actual:await row.innerText()}));if(id==='paused')assert((await row.innerText()).includes('2 intervals'))}
   }
   assert.equal(await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),before,'Browsing day parts does not change activity records');assert.equal(await page.evaluate(()=>localStorage.getItem('lifeos-v4-stage21-atomic')),checkpoint,'Browsing does not write a checkpoint');assert.deepEqual(errors,[]);
  }finally{await context.close()}
 }}finally{await browser.close()}
 console.log('PASS: four Overview day parts clip overnight, paused and running activity time and handle 23- and 25-hour days in both themes');
})().catch(error=>{console.error(error);process.exitCode=1});
