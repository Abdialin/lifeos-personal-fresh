'use strict';
// No real account or network requests: the fixtures contain synthetic records only.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd(),origin='https://lifeos-today-aplus-preview.onrender.com',fixed=new Date('2026-11-24T16:00:00+01:00');
const serve=route=>{const req=route.request(),url=new URL(req.url()),file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));return url.origin===origin&&req.method()==='GET'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:'offline synthetic recovery fixture'})};
(async()=>{
 const browser=await chromium.launch({headless:true}),errors=[];
 try{
  for(const kind of ['duplicate','uncertain']){
   const context=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'}),page=await context.newPage();
   try{
    page.on('pageerror',error=>errors.push(kind+': '+error.message));await page.route('**/*',serve);await page.clock.install({time:fixed});await page.clock.setFixedTime(fixed);
    await page.addInitScript(kind=>{if(localStorage.getItem('history-recovery-fixture'))return;const t=s=>Date.parse('2026-11-24T'+s+':00+01:00'),r=(id,name,a,b)=>({id,name,status:'finished',startAt:t(a),endAt:t(b),createdAt:t(a),segments:[{start:t(a),end:t(b)}],notes:'synthetic',precision:'measured'});localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions:[r('one','Synthetic sleep','08:00','09:00'),r(kind==='duplicate'?'one':'two','Synthetic study','11:00','11:30')],events:[],schedule:[],todos:[]}));localStorage.setItem('history-recovery-fixture','1')},kind);
    await page.goto(origin+'/');await page.waitForFunction(()=>document.body?.classList.contains('lo-ca-ready')&&window.lifeosReadOnlyWorkspace);const raw=await page.evaluate(()=>localStorage.getItem('lifeos-live-v1'));
    if(kind==='duplicate'){
     assert.equal(await page.evaluate(()=>window.lifeosRecoveryBlocked),true,'Ambiguous saved identities must require recovery');
     await page.locator('#lifeosRecoveryWarning').waitFor({state:'visible'});
     assert(await page.locator('#lifeosRecoveryWarning').getByRole('button',{name:'Export recovery bundle'}).isVisible());
     const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#lifeosRecoveryWarning').getByRole('button',{name:'Export recovery bundle'}).click()]);
     const bundle=JSON.parse(fs.readFileSync(await download.path(),'utf8'));assert.equal(bundle.workspaceMirrorRaw,raw,'The existing recovery export must retain the original saved bytes');
    }else await page.evaluate(()=>{window.lifeosTrackingCheckpointUnverified=true});
    await page.locator('#lifeosNavigation [data-view="tracking"]').click();
    for(const theme of ['dark','light']){
     if(theme==='light')await page.evaluate(()=>document.querySelector('.lifeos-theme-toggle').click());
     for(const tab of ['history','review']){
      await page.locator('[data-ca-tab="'+tab+'"]').click();
      const panel=page.locator(tab==='history'?'#caHistory':'#caReview'),notice=panel.locator('[data-ca-history-unavailable]');
      await notice.waitFor({state:'visible'});assert.match(await notice.innerText(),/unavailable/i);assert.match(await notice.innerText(),/recovery/i);
      assert.equal(await panel.locator('[data-ca-history-total], .ca-history-metrics, .ca-metrics, .ca-donut, [data-ca-sheet="past"]').count(),0,'Unverified data must not be shown as empty or editable');
      assert.doesNotMatch(await panel.innerText(),/No recorded sessions|No finished activity time|0 Activities/i);
      for(const size of [{width:320,height:600},{width:393,height:780}]){await page.setViewportSize(size);await notice.scrollIntoViewIfNeeded();assert(await notice.isVisible())}
      if(kind==='duplicate'&&process.env.TRACK_HISTORY_RECOVERY_CAPTURE&&tab==='history'){await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));fs.mkdirSync('docs/design/track/current',{recursive:true});await page.screenshot({path:'docs/design/track/current/v1-history-recovery-'+theme+'.png'})}
      assert.equal(await page.evaluate(()=>localStorage.getItem('lifeos-live-v1')),raw,'History review must never overwrite saved data');
     }
    }
    if(kind==='uncertain'){
     await page.evaluate(()=>{window.lifeosTrackingCheckpointUnverified=false});await page.locator('[data-ca-tab="history"]').click();await page.locator('#caHistory [data-ca-history-total]').waitFor({state:'visible'});assert.match(await page.locator('#caHistory [data-ca-history-total]').innerText(),/1h 30m/,'Verified data becomes available again after the condition clears');
     for(const tab of ['history','review']){
      await page.locator('[data-ca-tab="'+tab+'"]').click();await page.evaluate(()=>{window.lifeosTrackingCheckpointUnverified=true});
      await page.locator((tab==='history'?'#caHistory':'#caReview')+' [data-ca-history-unavailable]').waitFor({state:'visible',timeout:3000});
      await page.evaluate(()=>{window.lifeosTrackingCheckpointUnverified=false});
     }
     for(const mode of ['missing','throws','invalid'])for(const tab of ['history','review']){
      await page.evaluate(mode=>{window.__historyRecoveryOriginalReader=window.lifeosReadOnlyWorkspace;window.lifeosReadOnlyWorkspace=mode==='missing'?undefined:mode==='throws'?()=>{throw Error('Synthetic reader failure')}:()=>({sessions:null})},mode);
      const panel=page.locator(tab==='history'?'#caHistory':'#caReview'),notice=panel.locator('[data-ca-history-unavailable]');
      try{
       await page.locator('[data-ca-tab="'+tab+'"]').click();await notice.waitFor({state:'visible'});
       for(let check=0;check<2;check++){
        assert(await notice.isVisible(),mode+' reader must not be reported as an empty history');assert.match(await notice.innerText(),/unavailable/i);assert.match(await notice.innerText(),/recovery/i);
        assert.equal(await panel.locator('[data-ca-history-total],.ca-history-metrics,.ca-metrics,.ca-donut,[data-ca-sheet="past"]').count(),0,'Unreadable history must not show totals or editing');
        assert.doesNotMatch(await panel.innerText(),/No recorded sessions|No finished activity time|0 Activities/i);
        if(check===0)await page.waitForTimeout(1100); // Exercise the one-second Track refresh while the reader remains unavailable.
       }
      }finally{await page.evaluate(()=>{window.lifeosReadOnlyWorkspace=window.__historyRecoveryOriginalReader;delete window.__historyRecoveryOriginalReader})}
      await page.locator('[data-ca-tab="'+tab+'"]').click();await panel.locator(tab==='history'?'[data-ca-history-total]':'.ca-metrics').first().waitFor({state:'visible'});
      assert.match(await panel.innerText(),/1h 30m/,'Verified records return when the reader recovers');assert.equal(await page.evaluate(()=>localStorage.getItem('lifeos-live-v1')),raw);
     }
     await page.locator('[data-ca-tab="history"]').click();await page.locator('#caHistory [data-ca-history-total]').waitFor({state:'visible'});assert.equal(await page.evaluate(()=>localStorage.getItem('lifeos-live-v1')),raw);
    }else{
     await page.reload();await page.waitForFunction(()=>document.body?.classList.contains('lo-ca-ready')&&window.lifeosRecoveryBlocked);assert.equal(await page.evaluate(()=>localStorage.getItem('lifeos-live-v1')),raw,'Recovery source survives reload byte-for-byte');await page.locator('#lifeosNavigation [data-view="tracking"]').click();await page.locator('[data-ca-tab="history"]').click();await page.locator('#caHistory [data-ca-history-unavailable]').waitFor({state:'visible'});
    }
   }finally{await context.close()}
  }
  assert.deepEqual(errors,[]);console.log('PASS: Track History and Review identify unverified data without presenting empty totals or overwriting recovery records');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
