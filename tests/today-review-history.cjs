'use strict';
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=process.cwd(),origin='https://lifeos-today-aplus-preview.onrender.com';
const serve=route=>{const request=route.request(),url=new URL(request.url()),file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));if(url.origin===origin&&request.method()==='GET'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile())return route.fulfill({path:file});return route.fulfill({status:404,body:'isolated synthetic historical-review fixture'})};
(async()=>{
 const browser=await chromium.launch({headless:true}),context=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'}),page=await context.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.dismiss());await page.route('**/*',serve);
 const fixed=new Date('2026-11-24T16:00:00+01:00');await page.clock.install({time:fixed});await page.clock.setFixedTime(fixed);
 await page.addInitScript(()=>{
  if(localStorage.getItem('review-history-fixture'))return;
  const t=s=>Date.parse(s+'+01:00'),make=(id,name,a,b)=>({id,name,status:'finished',startAt:t(a),endAt:t(b),createdAt:t(a),segments:[{start:t(a),end:t(b)}],precision:'measured',notes:''});
  const sessions=[make('sleep','Sleep','2026-11-23T23:30:00','2026-11-24T00:30:00'),make('study','University','2026-11-23T08:00:00','2026-11-23T09:00:00'),make('work','Work','2026-11-23T08:30:00','2026-11-23T09:30:00')];
  const schedule=[{id:'appointment',name:'Monday appointment',startAt:t('2026-11-23T12:00:00'),endAt:t('2026-11-23T13:00:00'),status:'planned',sessionId:null}];
  localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions,events:[],schedule,todos:[]}));localStorage.setItem('review-history-fixture','1');
 });
 try{
  await page.goto(origin+'/');await page.waitForFunction(()=>window.lifeosTodayAPlusSnapshot&&document.body.classList.contains('lo-ca-ready'));await page.locator('#apTab3').click();
  const input=page.locator('#apPage3 [data-ap-review-date]'),review=page.locator('#apPage3');assert.equal(await input.inputValue(),'2026-11-24');assert(await page.locator('#apPage3 [data-ap-review-shift="1"]').isDisabled());
  await page.locator('#apPage3 [data-ap-review-shift="-1"]').click();assert.equal(await input.inputValue(),'2026-11-23');assert((await review.locator('.ap-v1-review-date').innerText()).includes('23 Nov 2026'));
  const summary=review.locator('section').filter({has:page.getByRole('heading',{name:'Day summary',exact:true})});const summaryText=await summary.innerText();assert(summaryText.includes('2h')&&summaryText.includes('3')&&summaryText.includes('0 / 1'),'Historical day summary: '+summaryText);const reviewText=await review.innerText();assert(reviewText.includes('22h')&&reviewText.includes('30m additional recorded time')&&reviewText.includes('Monday appointment'));assert(!reviewText.includes('missed'));
  await page.clock.setFixedTime(new Date('2026-11-25T00:01:00+01:00'));await page.waitForFunction(()=>document.getElementById('apDate').textContent.includes('25 November'));assert.equal(await input.inputValue(),'2026-11-23','The selected Review day remains stable after midnight');await page.clock.setFixedTime(fixed);await page.waitForFunction(()=>document.getElementById('apDate').textContent.includes('24 November'));
  const beforeInsights=await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace()));
  const insights=review.locator('section').filter({has:page.getByRole('heading',{name:'Review insights',exact:true})});
  await insights.getByRole('button',{name:'Review longest unlogged interval'}).click();
  assert((await page.locator('#caDialogBody').innerText()).includes('Unlogged / unknown'));await page.locator('#loCADialog [data-ca-close]').last().click();
  await insights.getByRole('button',{name:'Inspect concurrent activity'}).click();
  await page.locator('#caDialogBody [data-ca-today-tab="overlap"]').click();
  assert(await page.locator('#caDialogBody [data-ca-today-id]').count(),'The overlap action opens its actual related activity');await page.locator('#loCADialog [data-ca-close]').last().click();
  await insights.getByRole('button',{name:'Review unverified commitment'}).click();
  assert((await page.locator('#caDialogBody').innerText()).includes('Monday appointment'));await page.locator('#loCADialog [data-ca-close]').last().click();
  assert.equal(await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),beforeInsights,'Review suggestions never change records by opening them');
  if(process.env.TODAY_REVIEW_HISTORY_CAPTURE==='1'){fs.mkdirSync('docs/design/today/current',{recursive:true});await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:'docs/design/today/current/release-review-previous-day.png'});}
  await review.getByRole('button',{name:'Monday appointment'}).click();assert((await page.locator('#caDialogBody').innerText()).includes('Monday appointment'));await page.locator('#loCADialog [data-ca-close]').last().click();
  const logGap=review.getByRole('button',{name:'Log longest interval'});
  for(const theme of ['dark','light']){
   if(theme==='light')await page.locator('#todayAPlus .ap-header button').click();
   for(const height of [460,780]){
    await page.setViewportSize({width:393,height});await page.waitForFunction(()=>{const nav=document.getElementById('lifeosNavigation'),v=window.visualViewport;return nav&&Math.abs(nav.getBoundingClientRect().bottom-((v?.offsetTop||0)+(v?.height||innerHeight)))<2});await logGap.evaluate(node=>node.scrollIntoView({block:'center',behavior:'instant'}));await logGap.focus();
    const target=await logGap.evaluate(node=>{const r=node.getBoundingClientRect(),nav=document.getElementById('lifeosNavigation').getBoundingClientRect(),hit=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2);return {height:r.height,width:r.width,top:r.top,bottom:r.bottom,navTop:nav.top,hit:hit===node||node.contains(hit),focused:document.activeElement===node}});
    assert(target.width>=44&&target.height>=44&&target.top>=0&&target.bottom<=target.navTop&&target.hit&&target.focused,'The gap action remains reachable after scrolling: '+JSON.stringify({theme,height,target}));
   }
  }
  await page.locator('#todayAPlus .ap-header button').click();await page.setViewportSize({width:393,height:780});
  await review.getByRole('button',{name:'Log longest interval'}).click();assert((await page.locator('#caGapContext').innerText()).includes('Before: Work'));assert((await page.locator('#caGapContext').innerText()).includes('After: Sleep'));await page.locator('#caPastName').fill('Reading');if(await page.locator('#caGapAdvanced').count())await page.locator('#caGapAdvanced summary').click();await page.locator('#caPastStart').fill('2026-11-23T10:00');await page.locator('#caPastEnd').fill('2026-11-23T11:00');await page.locator('[data-ca-save-past]').click();await page.getByText('Activity saved',{exact:true}).waitFor({state:'visible'});assert((await page.locator('#caDialogBody').innerText()).includes('Remaining unlogged in the selected interval: 13h'));await page.locator('#loCADialog [data-ca-close]').last().click();
  await page.waitForFunction(()=>[...document.querySelectorAll('#apPage3 section')].some(s=>s.querySelector('h3')?.textContent==='Day summary'&&s.textContent.includes('3h')));assert((await review.innerText()).includes('21h'));
  for(const size of [{width:360,height:650},{width:393,height:460},{width:412,height:780}]){await page.setViewportSize(size);await page.waitForFunction(h=>innerHeight===h,size.height);await input.scrollIntoViewIfNeeded();const dateBox=await input.boundingBox(),navigation=await page.locator('#lifeosNavigation').boundingBox();assert(dateBox&&navigation&&dateBox.height>=44&&dateBox.y>=0&&dateBox.y+dateBox.height<=navigation.y+1,'Review date control stays reachable at '+JSON.stringify(size));assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));}await page.setViewportSize({width:393,height:780});
  await review.locator('[data-ap-live-reviewcat="Sleep"]').click();assert.equal(await page.locator('#apTab1').getAttribute('aria-selected'),'true');assert.equal(await page.locator('#apPage1 [data-ap-timeline-date]').inputValue(),'2026-11-23');assert.equal(await page.locator('#apPage1 [data-ap-live-cat="Sleep"]').first().getAttribute('aria-pressed'),'true');
  await page.locator('#apTab3').click();assert.equal(await input.inputValue(),'2026-11-23');await input.fill('2026-11-22');assert((await review.innerText()).includes('24h'));await input.fill('2026-11-25');assert.equal(await input.inputValue(),'2026-11-22','Future review days are rejected');await input.fill('2026-11-23');await page.locator('#apPage3 [data-ap-review-shift="1"]').click();assert.equal(await input.inputValue(),'2026-11-24');assert((await summary.innerText()).includes('30m'),'Returning to Today must restore its own day totals');assert(await page.locator('#apPage3 [data-ap-review-shift="1"]').isDisabled());
  await page.reload();await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace);assert((await page.evaluate(()=>window.lifeosReadOnlyWorkspace().sessions)).some(x=>x.name==='Reading'));assert.deepEqual(errors,[]);
  const extra=await browser.newContext({viewport:{width:360,height:600},isMobile:true,timezoneId:'Europe/Stockholm'}),blank=await extra.newPage();await blank.route('**/*',serve);await blank.clock.install({time:new Date('2026-03-30T12:00:00+02:00')});await blank.clock.setFixedTime(new Date('2026-03-30T12:00:00+02:00'));await blank.goto(origin+'/');await blank.waitForFunction(()=>window.lifeosTodayAPlusSnapshot);await blank.locator('#apTab3').click();await blank.locator('#apPage3 [data-ap-review-shift="-1"]').click();assert.equal(await blank.locator('#apPage3 [data-ap-review-date]').inputValue(),'2026-03-29');assert((await blank.locator('#apPage3').innerText()).includes('23h'),'Spring day has 23 unlogged hours');
  await blank.clock.setFixedTime(new Date('2026-10-26T12:00:00+01:00'));await blank.reload();await blank.waitForFunction(()=>window.lifeosTodayAPlusSnapshot);await blank.locator('#apTab3').click();await blank.locator('#apPage3 [data-ap-review-shift="-1"]').click();assert.equal(await blank.locator('#apPage3 [data-ap-review-date]').inputValue(),'2026-10-25');assert((await blank.locator('#apPage3').innerText()).includes('25h'),'Autumn day has 25 unlogged hours');await extra.close();
  console.log('PASS: Historical Review dates, accounting, unverified commitments, gap saves and DST');
 }finally{await context.close();await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
