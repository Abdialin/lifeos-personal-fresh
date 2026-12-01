'use strict';
const { chromium } = require('playwright');
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const root = process.cwd(), origin = 'https://lifeos-today-aplus-preview.onrender.com';
const serve = route => { const request=route.request(), url=new URL(request.url()), file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname)); return url.origin===origin&&request.method()==='GET'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:'isolated synthetic fixture'}); };
(async()=>{
 const browser=await chromium.launch({headless:true});
 try { for(const theme of ['dark','light']){
  const context=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'}),page=await context.newPage(),errors=[];
  try {page.on('pageerror',e=>errors.push(e.message));await page.route('**/*',serve);const now=new Date('2026-11-26T16:00:00+01:00');await page.clock.install({time:now});await page.clock.setFixedTime(now);
   await page.addInitScript(()=>{if(localStorage.getItem('agenda-reference-fixture'))return;const t=time=>Date.parse('2026-11-26T'+time+'+01:00'),plan=(id,name,start,end,extra={})=>({id,name,startAt:t(start),endAt:t(end),status:'planned',sessionId:null,reminder:false,...extra});const schedule=[plan('meeting','Team meeting','10:00:00','10:30:00',{status:'completed'}),plan('dinner','Dinner with family','18:30:00','19:00:00'),plan('morning','Morning routine','07:00:00','07:30:00',{idealProposalId:'approved-morning'}),plan('evening','Evening routine','19:30:00','20:00:00',{idealProposalId:'approved-evening'})],names=['Finish study notes','Plan next week','Reply to emails','Update training plan'],todos=names.map((name,index)=>({id:'task-'+index,name,due:'2026-11-26',done:index===0||index===2}));localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions:[],events:[],schedule,todos}));localStorage.setItem('agenda-reference-fixture','1')});
   await page.goto(origin+'/');await page.waitForFunction(()=>document.body.classList.contains('lo-ca-ready')&&window.lifeosTodayAPlusSnapshot);if(theme==='light')await page.locator('#todayAPlus .ap-header button').click();const before=await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),checkpoint=await page.evaluate(()=>localStorage.getItem('lifeos-v4-stage21-atomic'));await page.locator('#apTab2').click();const agenda=page.locator('#apPage2');
   const commitmentCard=agenda.locator('.ap-v1-next-card');
   assert.deepEqual(await commitmentCard.locator('#apAgendaCommitments [data-ap-detail="plan"]').evaluateAll(nodes=>nodes.map(node=>node.dataset.apKey)),['meeting','dinner'],'A short day retains its ordinary commitments while routines have their own checklist');
   assert.equal(await commitmentCard.locator('h3').innerText(),'Commitments (4)','All approved plans remain in the commitment count');
   const menu=commitmentCard.locator('.ap-v1-next-actions summary');await menu.click();
   assert(await commitmentCard.getByRole('button',{name:'Start now'}).isVisible());assert(await commitmentCard.getByRole('button',{name:'Remind me'}).isVisible());await menu.click();
   for(const width of [360,393,412]){await page.setViewportSize({width,height:780});await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));await page.waitForFunction(()=>{const n=document.getElementById('lifeosNavigation')?.getBoundingClientRect(),v=window.visualViewport;return n&&v&&Math.abs(n.bottom-v.offsetTop-v.height)<2});const geometry=await agenda.evaluate(node=>{const nav=document.getElementById('lifeosNavigation').getBoundingClientRect(),bounds=selector=>[...node.querySelectorAll(selector)].map(e=>{const r=e.getBoundingClientRect();return {text:e.innerText,top:r.top,bottom:r.bottom,height:r.height}});return {navTop:nav.top,tasks:bounds('.ap-v1-agenda-tasks .ap-v1-agenda-task'),routines:bounds('.ap-v1-agenda-routines .ap-v1-agenda-task')}});assert(geometry.tasks.length===4&&geometry.routines.length===2&&geometry.tasks.concat(geometry.routines).every(item=>item.height>=44&&item.top>=0&&item.bottom<=geometry.navTop+1),'Four tasks and two routines remain usable above navigation in the reference-sized fixture: '+JSON.stringify({theme,width,geometry}));assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));if(process.env.TODAY_AGENDA_REFERENCE_CAPTURE){fs.mkdirSync('docs/design/today/current',{recursive:true});await page.screenshot({path:`docs/design/today/current/v1-agenda-reference-first-${theme}-${width}.png`})}}
   await page.setViewportSize({width:393,height:780});await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
   if(process.env.TODAY_AGENDA_ACTIONS_CAPTURE){fs.mkdirSync('docs/design/today/current',{recursive:true});await page.screenshot({path:`docs/design/today/current/v1-agenda-actions-${theme}.png`})}
   for(const size of [{width:320,height:600},{width:393,height:460},{width:393,height:780}]){
    await page.setViewportSize(size);
    const buttons=agenda.locator('.ap-v1-agenda-entries .ap-v1-agenda-task > button');
    assert.equal(await buttons.count(),6);
    for(const button of await buttons.all()){
     await button.scrollIntoViewIfNeeded();
     const metrics=await button.evaluate(node=>{
      const bounds=node.getBoundingClientRect(),nav=document.getElementById('lifeosNavigation').getBoundingClientRect(),hit=document.elementFromPoint((bounds.left+bounds.right)/2,(bounds.top+bounds.bottom)/2),style=getComputedStyle(node),parent=getComputedStyle(node.closest('.ap-v1-agenda-entries'));
      const rgb=value=>value.match(/[\d.]+/g).slice(0,3).map(Number),lum=value=>rgb(value).map(x=>x/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4).reduce((sum,x,index)=>sum+x*[.2126,.7152,.0722][index],0),a=lum(style.color),b=lum(parent.backgroundColor);
      return {width:bounds.width,height:bounds.height,bottom:bounds.bottom,navTop:nav.top,hit:hit===node||node.contains(hit),background:style.backgroundColor,contrast:(Math.max(a,b)+.05)/(Math.min(a,b)+.05)};
     });
     assert(metrics.width>=44&&metrics.height>=44&&metrics.bottom<=metrics.navTop+1&&metrics.hit,'Agenda detail actions remain separate, reachable touch targets: '+JSON.stringify({theme,size,metrics}));
     assert.equal(metrics.background,'rgba(0, 0, 0, 0)','Checklist chevrons share the card surface');
     assert(metrics.contrast>=3,'Checklist chevrons remain distinguishable in both themes: '+JSON.stringify({theme,size,metrics}));
    }
    await page.keyboard.press('Tab');const first=buttons.first();await first.focus();assert.notEqual(await first.evaluate(node=>getComputedStyle(node).outlineStyle),'none','Keyboard focus remains visible');
   }
   for(const selector of ['[data-ap-live-todo="task-3"]','[data-ap-live-routine="evening"]']){const control=agenda.locator(selector);await control.locator('xpath=..').scrollIntoViewIfNeeded();const reachable=await control.locator('xpath=..').evaluate(node=>{const r=node.getBoundingClientRect(),nav=document.getElementById('lifeosNavigation').getBoundingClientRect(),hit=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2);return r.height>=44&&r.bottom<=nav.top+1&&(hit===node||node.contains(hit))});assert(reachable,'Checklist remains reachable when scrolled: '+selector)}
   await agenda.getByRole('button',{name:/View all commitments/}).click();assert.equal(await agenda.locator('#apAgendaCommitments [data-ap-detail="plan"]').count(),4);assert.equal(await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),before);assert.equal(await page.evaluate(()=>localStorage.getItem('lifeos-v4-stage21-atomic')),checkpoint);assert.deepEqual(errors,[]);
  }finally{await context.close()}
 }
 // A mixed-day summary must never hide an already-running routine, the next
 // routine, or the next commitment after midnight merely to match the board.
 for(const scenario of ['current-routine','next-routine','tomorrow-following']){
  const context=await browser.newContext({viewport:{width:393,height:780},timezoneId:'Europe/Stockholm'}),page=await context.newPage();
  try{
   await page.route('**/*',serve);const now=new Date('2026-11-26T16:00:00+01:00');await page.clock.install({time:now});await page.clock.setFixedTime(now);
   await page.addInitScript(kind=>{
    const t=(day,time)=>Date.parse('2026-11-'+day+'T'+time+'+01:00');
    const plan=(id,day,start,end,extra={})=>({id,name:id,startAt:t(day,start),endAt:t(day,end),status:'planned',sessionId:null,...extra});
    let schedule;
    if(kind==='current-routine')schedule=[plan('current-routine','26','15:45:00','16:30:00',{idealProposalId:'routine-current'}),plan('next-ordinary','26','17:00:00','17:30:00'),plan('other-routine','26','19:00:00','19:30:00',{idealProposalId:'routine-other'}),plan('later-ordinary','26','20:00:00','20:30:00')];
    else if(kind==='next-routine')schedule=[plan('earlier-ordinary','26','10:00:00','10:30:00'),plan('next-routine','26','17:00:00','17:30:00',{idealProposalId:'routine-next'}),plan('next-ordinary','26','18:00:00','18:30:00'),plan('other-routine','26','19:00:00','19:30:00',{idealProposalId:'routine-other'})];
    else schedule=[plan('earlier-ordinary','26','10:00:00','10:30:00',{status:'completed'}),plan('routine-one','26','07:00:00','07:30:00',{status:'completed',idealProposalId:'routine-one'}),plan('routine-two','26','08:00:00','08:30:00',{status:'completed',idealProposalId:'routine-two'}),plan('next-ordinary','26','17:00:00','17:30:00'),plan('tomorrow','27','08:00:00','08:30:00')];
    localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions:[],events:[],todos:[],schedule}));
   },scenario);
   await page.goto(origin+'/');await page.waitForFunction(()=>document.body.classList.contains('lo-ca-ready')&&window.lifeosTodayAPlusSnapshot);const before=await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace()));await page.locator('#apTab2').click();
   const keys=await page.locator('#apAgendaCommitments [data-ap-detail="plan"]').evaluateAll(nodes=>nodes.map(node=>node.dataset.apKey));
   const expected=scenario==='current-routine'?['current-routine','next-ordinary']:scenario==='next-routine'?['next-routine','next-ordinary']:['next-ordinary','tomorrow'];
   assert.deepEqual(keys,expected,'The compact view retains time-sensitive commitments: '+scenario);assert.equal(await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),before);
  }finally{await context.close()}
 }
 console.log('PASS: populated Agenda reference fixture, time-sensitive commitments and both themes') } finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
