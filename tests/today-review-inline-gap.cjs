'use strict';
// All records and network responses in this fixture are synthetic.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd(),origin='https://lifeos-today-aplus-preview.onrender.com';
const serve=route=>{const request=route.request(),url=new URL(request.url()),file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));return url.origin===origin&&request.method()==='GET'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:'offline Review gap fixture'})};
(async()=>{
 const browser=await chromium.launch({headless:true}),context=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'}),page=await context.newPage(),errors=[],dialogs=[];
 try{
  page.on('pageerror',error=>errors.push(error.message));page.on('dialog',dialog=>{dialogs.push(dialog.type());dialog.dismiss()});await page.route('**/*',serve);const now=new Date('2026-11-26T16:00:00+01:00');await page.clock.install({time:now});await page.clock.setFixedTime(now);
  await page.addInitScript(()=>{
   const t=time=>Date.parse('2026-11-26T'+time+':00+01:00'),session=(id,name,category,start,end)=>({id,name,category,status:'finished',createdAt:t(start),startAt:t(start),endAt:t(end),segments:[{start:t(start),end:t(end)}],precision:'measured'});
   const sessions=[session('sleep','Sleep','Sleep','00:00','06:20'),session('prayer','Prayer','Prayer','06:20','06:35'),session('breakfast','Breakfast','Nutrition','06:35','07:05'),session('study','University lecture','University','08:00','10:00'),session('work','Work project','Work & business','10:00','12:00'),session('overlap','Study notes','Study','10:30','11:00'),session('fitness','Gym session','Fitness','12:00','13:00'),session('reading','Quran reading','Quran & Arabic','13:15','14:00'),{id:'active',name:'Research project',category:'Work & business',status:'running',createdAt:t('15:00'),startAt:t('15:00'),endAt:null,segments:[{start:t('15:00'),end:null}],precision:'measured'}];
   localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions,events:[],schedule:[],todos:[]}));
  });
  await page.goto(origin+'/');await page.waitForFunction(()=>document.body.classList.contains('lo-ca-ready')&&window.lifeosTodayAPlusSnapshot);const original=await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace()));await page.locator('#apTab3').click();
  for(const theme of ['dark','light']){
   if(theme==='light')await page.locator('#todayAPlus .ap-header button').click();
   for(const size of [{width:393,height:780},{width:320,height:600},{width:360,height:650},{width:393,height:460},{width:412,height:780}]){
    await page.setViewportSize(size);await page.waitForFunction(expected=>{const nav=document.getElementById('lifeosNavigation')?.getBoundingClientRect(),v=window.visualViewport;return innerHeight===expected.height&&nav&&Math.abs(nav.bottom-((v?.offsetTop||0)+(v?.height||innerHeight)))<2},size);
    for(const font of ['','Arial, sans-serif','monospace']){
     await page.locator('#todayAPlus').evaluate((node,value)=>{node.style.fontFamily=value},font);const card=page.locator('#apPage3 .ap-v1-review-key'),button=card.getByRole('button',{name:'Log longest interval'});assert.equal(await button.count(),1);assert.equal(await button.evaluate(node=>node.closest('.ap-v1-review-takeaways')!==null),true,'The action belongs to its gap takeaway');
     await card.evaluate(node=>node.scrollIntoView({block:'center',behavior:'instant'}));
     const measure=await button.evaluate(node=>{
      const rect=x=>{const r=x.getBoundingClientRect();return {top:r.top,bottom:r.bottom,left:r.left,right:r.right,width:r.width,height:r.height}},b=rect(node),card=node.closest('.ap-v1-review-key'),c=rect(card),nav=rect(document.getElementById('lifeosNavigation'));
      const text=[...card.querySelectorAll('.ap-v1-review-takeaway > span')].map(rect),hits=[[b.left+2,b.top+2],[b.right-2,b.bottom-2],[(b.left+b.right)/2,(b.top+b.bottom)/2]].map(([x,y])=>{const target=document.elementFromPoint(x,y);return {ok:target===node||node.contains(target),tag:target?.tagName,cls:target?.className,id:target?.id}}),hit=hits.every(item=>item.ok),overlap=text.some(t=>b.left<t.right-1&&b.right>t.left+1&&b.top<t.bottom-1&&b.bottom>t.top+1);
      const lum=value=>value.match(/[\d.]+/g).slice(0,3).map(Number).map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4}).reduce((sum,x,i)=>sum+x*[.2126,.7152,.0722][i],0),a=lum(getComputedStyle(node).color),back=lum(getComputedStyle(card).backgroundColor);return {b,c,nav,hit,hits,overlap,contrast:(Math.max(a,back)+.05)/(Math.min(a,back)+.05)};
     });
     assert(measure.b.width>=44&&measure.b.height>=44&&measure.b.left>=measure.c.left&&measure.b.right<=measure.c.right&&measure.b.top>=measure.c.top&&measure.b.bottom<=measure.c.bottom,'The action must have a complete target within its card: '+JSON.stringify({theme,size,font,measure}));
     assert(measure.hit&&!measure.overlap&&measure.b.bottom<=measure.nav.top&&measure.contrast>=4.5,'The action must be readable and unobstructed without covering factual text: '+JSON.stringify({theme,size,font,measure}));assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    }
   }
   await page.locator('#todayAPlus').evaluate(node=>{node.style.fontFamily=''});await page.setViewportSize({width:393,height:780});await page.waitForFunction(()=>innerHeight===780&&Math.abs(document.getElementById('lifeosNavigation').getBoundingClientRect().bottom-(window.visualViewport.offsetTop+window.visualViewport.height))<2);await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
   // The floating timer disappears on the next scroll update when its inline
   // counterpart is visible. Measure the settled first viewport, not its
   // temporary return-from-scroll layout.
   try{await page.waitForFunction(()=>{const timer=document.getElementById('lo86-timer');return scrollY===0&&timer&&(getComputedStyle(timer).visibility==='hidden'||getComputedStyle(timer).display==='none')})}
   catch(error){
    const state=await page.evaluate(()=>{const box=node=>{const r=node?.getBoundingClientRect();return r&&{top:r.top,bottom:r.bottom,width:r.width,height:r.height}},timer=document.getElementById('lo86-timer'),row=document.querySelector('#apPage3:not([hidden]) .ap-v1-section-live>summary'),nav=document.getElementById('lifeosNavigation');return {scrollY,viewport:{height:visualViewport?.height,top:visualViewport?.offsetTop},timer:{box:box(timer),hidden:timer?.hidden,classes:timer?.className,display:timer&&getComputedStyle(timer).display,visibility:timer&&getComputedStyle(timer).visibility,selected:document.getElementById('lo86-select')?.value,detailsHidden:document.getElementById('lo86-details')?.hidden},inline:{box:box(row),id:row?.querySelector('[data-ap-live-clock]')?.dataset.apLiveClock},nav:box(nav)}});
    fs.mkdirSync('docs/design/today/current',{recursive:true});await page.screenshot({path:'docs/design/today/current/v1-review-inline-timer-diagnostic-'+theme+'.png'});throw new Error('Review timer handoff did not settle: '+JSON.stringify({theme,state}),{cause:error});
   }
   const initial=await page.locator('#apPage3 .ap-v1-review-key').evaluate(card=>{const nav=document.getElementById('lifeosNavigation').getBoundingClientRect(),rows=[...card.querySelectorAll('.ap-v1-review-takeaway')].map(n=>n.getBoundingClientRect()),button=card.querySelector('button').getBoundingClientRect();return {nav:nav.top,rows:rows.map(r=>({top:r.top,bottom:r.bottom})),button:{top:button.top,bottom:button.bottom}}});assert(initial.rows.length>=3&&initial.rows.slice(0,3).every(r=>r.top>=0&&r.bottom<=initial.nav-4)&&initial.button.bottom<=initial.nav-4,'The three factual takeaways and their gap action fit above browser navigation in the populated view: '+JSON.stringify({theme,initial}));
   if(process.env.TODAY_REVIEW_INLINE_GAP_CAPTURE){fs.mkdirSync('docs/design/today/current',{recursive:true});await page.screenshot({path:'docs/design/today/current/v1-review-inline-gap-'+theme+'.png'})}
   const action=page.locator('#apPage3 .ap-v1-review-key').getByRole('button',{name:'Log longest interval'});await action.focus();await page.keyboard.press('Enter');await page.locator('#caGapContext').waitFor({state:'visible'});const contextText=await page.locator('#caGapContext').innerText();assert(contextText.includes('Quran reading')&&contextText.includes('Research project'),'The existing manual entry retains preceding and following activity context');await page.locator('#loCADialog [data-ca-close]').last().click();assert.equal(await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),original,'Inspecting a gap must not write records');
  }
  assert.deepEqual(errors,[]);assert.deepEqual(dialogs,[]);
  for(const scenario of ['single-gap','fully-covered']){
   const extra=await browser.newContext({viewport:{width:320,height:600},isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'}),check=await extra.newPage(),checkErrors=[];
   try{
    check.on('pageerror',error=>checkErrors.push(error.message));await check.route('**/*',serve);await check.clock.install({time:now});await check.clock.setFixedTime(now);
    await check.addInitScript(scenario=>{const t=time=>Date.parse('2026-11-26T'+time+':00+01:00'),s=(id,name,start,end)=>({id,name,status:'finished',createdAt:t(start),startAt:t(start),endAt:t(end),segments:[{start:t(start),end:t(end)}],precision:'measured'}),sessions=scenario==='single-gap'?[s('first','First activity','00:00','08:00'),s('second','Second activity','09:00','16:00')]:[s('covered','Covered day','00:00','16:00')];localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions,events:[],schedule:[],todos:[]}))},scenario);
    await check.goto(origin+'/');await check.waitForFunction(()=>document.body.classList.contains('lo-ca-ready')&&window.lifeosTodayAPlusSnapshot);const before=await check.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace()));await check.locator('#apTab3').click();
    for(const theme of ['dark','light']){
     if(theme==='light')await check.locator('#todayAPlus .ap-header button').click();const card=check.locator('#apPage3 .ap-v1-review-key'),button=card.getByRole('button',{name:'Log longest interval'});
     if(scenario==='fully-covered'){assert.equal(await button.count(),0,'A fully covered day offers no fictitious gap');continue}
     assert.equal(await card.locator('.ap-v1-review-takeaway').count(),2,'The normal no-overlap day has two factual takeaways');
     for(const size of [{width:320,height:600},{width:393,height:780},{width:412,height:780}]){
      await check.setViewportSize(size);await check.waitForFunction(expected=>{const nav=document.getElementById('lifeosNavigation')?.getBoundingClientRect(),v=window.visualViewport;return innerHeight===expected.height&&nav&&Math.abs(nav.bottom-((v?.offsetTop||0)+(v?.height||innerHeight)))<2},size);await card.evaluate(node=>node.scrollIntoView({block:'center',behavior:'instant'}));
      const g=await button.evaluate(node=>{const b=node.getBoundingClientRect(),card=node.closest('.ap-v1-review-key').getBoundingClientRect(),next=node.closest('section').nextElementSibling.getBoundingClientRect(),hit=document.elementFromPoint((b.left+b.right)/2,(b.top+b.bottom)/2);return {top:b.top,bottom:b.bottom,width:b.width,height:b.height,cardTop:card.top,cardBottom:card.bottom,nextTop:next.top,hit:hit===node||node.contains(hit)}});
      assert(g.width>=44&&g.height>=44&&g.top>=g.cardTop&&g.bottom<=g.cardBottom&&g.bottom<=g.nextTop&&g.hit,'A last-row gap action remains inside its card and does not cover the next control: '+JSON.stringify({theme,size,g}));
     }
     await button.click();await check.locator('#caGapContext').waitFor({state:'visible'});await check.locator('#loCADialog [data-ca-close]').last().click();
    }
    assert.equal(await check.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),before);assert.deepEqual(checkErrors,[]);
   }finally{await extra.close()}
  }
  console.log('PASS: Review groups its reachable gap action with factual takeaways in both themes and reduced browser viewports');
 }finally{await context.close();await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
