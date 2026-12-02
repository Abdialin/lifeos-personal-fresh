'use strict';
// All records are synthetic and served by an offline asset fixture.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd(),origin='https://lifeos-today-aplus-preview.onrender.com';
const serve=route=>{const request=route.request(),url=new URL(request.url()),file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));return url.origin===origin&&request.method()==='GET'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:'offline synthetic plan coverage fixture'})};
const fixture={
 now:'2026-11-26T16:00:00+01:00',
 sessions:[
  {id:'study',name:'Synthetic study',status:'finished',startAt:Date.parse('2026-11-26T09:00:00+01:00'),endAt:Date.parse('2026-11-26T11:00:00+01:00'),segments:[{start:Date.parse('2026-11-26T09:00:00+01:00'),end:Date.parse('2026-11-26T10:00:00+01:00')},{start:Date.parse('2026-11-26T10:30:00+01:00'),end:Date.parse('2026-11-26T11:00:00+01:00')}],activityDetailsV252:{category:'University',historyTagsV1:'Research'}},
  {id:'work',name:'Synthetic work',status:'finished',startAt:Date.parse('2026-11-26T09:30:00+01:00'),endAt:Date.parse('2026-11-26T10:30:00+01:00'),segments:[{start:Date.parse('2026-11-26T09:30:00+01:00'),end:Date.parse('2026-11-26T10:30:00+01:00')}],activityDetailsV252:{category:'Work & business'}},
  {id:'sleep',name:'Synthetic sleep',status:'finished',startAt:Date.parse('2026-11-25T23:30:00+01:00'),endAt:Date.parse('2026-11-26T00:30:00+01:00'),segments:[{start:Date.parse('2026-11-25T23:30:00+01:00'),end:Date.parse('2026-11-26T00:30:00+01:00')}],activityDetailsV252:{category:'Sleep'}},
  {id:'other',name:'Synthetic mystery',status:'finished',startAt:Date.parse('2026-11-26T12:00:00+01:00'),endAt:Date.parse('2026-11-26T12:30:00+01:00'),segments:[{start:Date.parse('2026-11-26T12:00:00+01:00'),end:Date.parse('2026-11-26T12:30:00+01:00')}]}
 ],
 schedule:[
  ['overnight','2026-11-25T23:30:00+01:00','2026-11-26T00:30:00+01:00','planned'],
  ['one','2026-11-26T09:00:00+01:00','2026-11-26T10:00:00+01:00','planned'],
  ['two','2026-11-26T09:30:00+01:00','2026-11-26T10:30:00+01:00','planned'],
  ['ongoing','2026-11-26T15:00:00+01:00','2026-11-26T17:00:00+01:00','planned'],
  ['cancelled','2026-11-26T00:00:00+01:00','2026-11-26T15:00:00+01:00','cancelled'],
  ['skipped','2026-11-26T12:00:00+01:00','2026-11-26T14:00:00+01:00','skipped'],
  ['future','2026-11-26T17:00:00+01:00','2026-11-26T18:00:00+01:00','planned']
 ].map(([id,start,end,status])=>({id,name:'Synthetic '+id,startAt:Date.parse(start),endAt:Date.parse(end),status}))
};
(async()=>{const browser=await chromium.launch({headless:true});try{
 for(const theme of ['dark','light']){
  const context=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'}),page=await context.newPage(),errors=[];
  try{
   page.on('pageerror',error=>errors.push(error.message));await page.route('**/*',serve);await page.clock.install({time:new Date(fixture.now)});await page.clock.setFixedTime(new Date(fixture.now));
   await page.addInitScript(data=>{if(localStorage.getItem('history-plan-coverage-fixture'))return;localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions:data.sessions.map(s=>({...s,createdAt:s.startAt,notes:'Synthetic only',precision:'measured'})),events:[],schedule:data.schedule,todos:[]}));localStorage.setItem('history-plan-coverage-fixture','1')},fixture);
   await page.goto(origin+'/');await page.waitForFunction(()=>document.body?.classList.contains('lo-ca-ready')&&window.lifeosReadOnlyWorkspace);if(theme==='light')await page.evaluate(()=>document.querySelector('.lifeos-theme-toggle').click());
   const before=await page.evaluate(()=>window.lifeosReadOnlyWorkspace());await page.locator('#lifeosNavigation [data-view="tracking"]').click();await page.locator('[data-ca-tab="history"]').click();
   const metric=page.locator('[data-ca-history-plan-overlap]'),note=page.locator('[data-ca-history-plan-note]');await metric.waitFor({state:'visible',timeout:5000});
   assert.equal(await metric.innerText(),'71%','Week counts each overlapping planned and recorded instant once');
   await page.locator('[data-ca-period="today"]').click();assert.equal(await metric.innerText(),'67%','Today excludes future and cancelled or skipped plans');assert.match(await note.innerText(),/2h.*3h/i);assert.match(await note.innerText(),/current saved plans/i);assert.match(await note.innerText(),/does not (confirm|prove).*completion/i);assert.match(await note.innerText(),/unrecorded.*unknown/i);assert.equal(await page.locator('[data-ca-history-days]').innerText(),'1','Existing active-day information remains available');
   for(const size of [{width:320,height:480},{width:393,height:780}]){await page.setViewportSize(size);await metric.scrollIntoViewIfNeeded();assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Coverage must not create horizontal overflow');const box=await metric.evaluate(node=>{const r=node.getBoundingClientRect(),card=node.parentElement.getBoundingClientRect();return {left:r.left,right:r.right,cardLeft:card.left,cardRight:card.right,font:parseFloat(getComputedStyle(node).fontSize)}});assert(box.left>=box.cardLeft-1&&box.right<=box.cardRight+1&&box.font>=12,'Coverage stays legible inside its card '+JSON.stringify({theme,size,box}))}
   await page.locator('[data-ca-history-filter="category"]').selectOption('University');assert.equal(await metric.innerText(),'33%','Filtering limits the recorded numerator, not scheduled denominator');await page.locator('[data-ca-history-filter="category"]').selectOption('Sleep');assert.equal(await metric.innerText(),'17%');await page.locator('[data-ca-history-filter="category"]').selectOption('Other / review');assert.equal(await metric.innerText(),'0%','Zero recorded overlap is not proof of a missed plan');assert.match(await note.innerText(),/unrecorded.*unknown/i);await page.locator('[data-ca-history-filter="category"]').selectOption('');
   await page.locator('[data-ca-history-filter="tag"]').selectOption({label:'Research'});assert.equal(await metric.innerText(),'33%');await page.locator('[data-ca-history-filter="tag"]').selectOption('');
   if(process.env.TRACK_HISTORY_COVERAGE_CAPTURE){fs.mkdirSync('docs/design/track/current',{recursive:true});await metric.scrollIntoViewIfNeeded();await page.screenshot({path:'docs/design/track/current/v1-history-plan-overlap-'+theme+'.png'})}
   await page.locator('#caHistory [data-ca-history-move="-1"]').click();assert.equal(await metric.innerText(),'100%','Overnight records and plans are clipped to each local day');await page.locator('#caHistory [data-ca-history-move="-1"]').click();assert.equal(await metric.innerText(),'—');assert.match(await note.innerText(),/no.*scheduled/i);
   await page.locator('#caHistory [data-ca-history-move="1"]').click();await page.locator('#caHistory [data-ca-history-move="1"]').click();assert.equal(await metric.innerText(),'67%');
   await page.evaluate(()=>{window.__coverageRead=window.lifeosReadOnlyWorkspace;window.lifeosReadOnlyWorkspace=()=>{const copy=window.__coverageRead();return {...copy,schedule:[...copy.schedule,{id:'example',name:'Synthetic example plan',status:'planned',assumed:true,startAt:null,endAt:null}]}}});
   await page.clock.setFixedTime(new Date(Date.parse(fixture.now)+9000));await page.waitForFunction(()=>document.querySelector('[data-ca-history-plan-note]')?.textContent.includes('Examples are excluded'),null,{timeout:5000});assert.equal(await metric.innerText(),'67%','Unverified examples are excluded rather than treated as real plans');
   await page.evaluate(()=>{window.lifeosReadOnlyWorkspace=()=>{const copy=window.__coverageRead();return {...copy,schedule:[...copy.schedule,{id:'added',name:'Synthetic added plan',startAt:Date.parse('2026-11-26T13:00:00+01:00'),endAt:Date.parse('2026-11-26T14:00:00+01:00'),status:'planned'}]}}});
   await page.clock.setFixedTime(new Date(Date.parse(fixture.now)+18000));await page.waitForFunction(()=>document.querySelector('[data-ca-history-plan-overlap]')?.textContent==='50%',null,{timeout:5000});
   await page.evaluate(()=>{window.lifeosReadOnlyWorkspace=()=>{const copy=window.__coverageRead();return {...copy,schedule:[...copy.schedule,{id:'broken',name:'Synthetic invalid plan',status:'planned',startAt:null,endAt:null}]}}});
   await page.clock.setFixedTime(new Date(Date.parse(fixture.now)+27000));await page.waitForFunction(()=>document.querySelector('[data-ca-history-plan-overlap]')?.textContent==='—',null,{timeout:5000});assert.match(await note.innerText(),/unavailable|review/i);
   await page.evaluate(()=>{window.lifeosReadOnlyWorkspace=()=>{const copy=window.__coverageRead();return {...copy,sessions:copy.sessions.map(row=>row.id==='study'?{...row,segments:[...row.segments,{start:row.endAt,end:null}]}:row)}}});
   await page.clock.setFixedTime(new Date(Date.parse(fixture.now)+36000));await page.waitForFunction(()=>document.querySelector('[data-ca-history-plan-note]')?.textContent.includes('activity intervals need review'),null,{timeout:5000});assert.equal(await metric.innerText(),'—','Malformed session intervals cannot produce a guessed percentage');
   await page.evaluate(()=>{window.lifeosReadOnlyWorkspace=window.__coverageRead;delete window.__coverageRead});assert.deepEqual(await page.evaluate(()=>window.lifeosReadOnlyWorkspace()),before,'Reviewing coverage must not alter records');assert.deepEqual(errors,[]);
  }finally{await context.close()}
 }
 // A repeated local hour contains two separate real-hour intervals. Pauses
 // are excluded and elapsed plan time is measured by the actual timestamps.
 const dst=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'}),page=await dst.newPage();try{
  await page.route('**/*',serve);const now=new Date('2026-10-25T04:00:00+01:00');await page.clock.install({time:now});await page.clock.setFixedTime(now);
  await page.addInitScript(()=>{const at=s=>Date.parse('2026-10-25T'+s),session={id:'dst',name:'Synthetic repeated-hour activity',status:'finished',createdAt:at('02:15:00+02:00'),startAt:at('02:15:00+02:00'),endAt:at('02:45:00+01:00'),segments:[{start:at('02:15:00+02:00'),end:at('02:45:00+02:00')},{start:at('02:15:00+01:00'),end:at('02:45:00+01:00')}],precision:'measured'},plan={id:'dst-plan',name:'Synthetic repeated-hour plan',status:'planned',startAt:at('02:00:00+02:00'),endAt:at('03:00:00+01:00')};localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions:[session],events:[],schedule:[plan],todos:[]}))});
  await page.goto(origin+'/');await page.waitForFunction(()=>document.body?.classList.contains('lo-ca-ready'));await page.locator('#lifeosNavigation [data-view="tracking"]').click();await page.locator('[data-ca-tab="history"]').click();await page.locator('[data-ca-period="today"]').click();assert.equal(await page.locator('[data-ca-history-plan-overlap]').innerText(),'50%','Both repeated hours are measured in raw instants, excluding pauses');
 }finally{await dst.close()}
 // Positive sub-percent values and near-complete overlap are not rounded to
 // the false claims 0% or 100%; the calculation still uses raw milliseconds.
 const precision=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'}),tiny=await precision.newPage();try{
  await tiny.route('**/*',serve);const now=new Date(fixture.now);await tiny.clock.install({time:now});await tiny.clock.setFixedTime(now);
  await tiny.addInitScript(()=>{const start=Date.parse('2026-11-26T10:00:00+01:00'),row=(id,end,category)=>({id,name:'Synthetic '+id,status:'finished',createdAt:start,startAt:start,endAt:start+end,segments:[{start,end:start+end}],precision:'measured',activityDetailsV252:{category}});localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions:[row('tiny',500,'University'),row('nearly',99500,'Nutrition')],events:[],schedule:[{id:'plan',name:'Synthetic plan',status:'planned',startAt:start,endAt:start+100000}],todos:[]}))});
  await tiny.goto(origin+'/');await tiny.waitForFunction(()=>document.body?.classList.contains('lo-ca-ready'));await tiny.locator('#lifeosNavigation [data-view="tracking"]').click();await tiny.locator('[data-ca-tab="history"]').click();await tiny.locator('[data-ca-period="today"]').click();assert.equal(await tiny.locator('[data-ca-history-plan-overlap]').innerText(),'>99%');await tiny.locator('[data-ca-history-filter="category"]').selectOption('University');assert.equal(await tiny.locator('[data-ca-history-plan-overlap]').innerText(),'<1%');assert.match(await tiny.locator('[data-ca-history-plan-note]').innerText(),/<1s.*1m 40s/i);
 }finally{await precision.close()}
 console.log('PASS: History plan-time overlap uses raw unique intervals, selected records, cutoff, DST and explicit unknown states');
}finally{await browser.close()}})().catch(error=>{console.error(error);process.exitCode=1});
