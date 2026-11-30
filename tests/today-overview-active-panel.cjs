'use strict';
// Local, intercepted synthetic data only. Opening details must never write records.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd(),origin='https://lifeos-today-aplus-preview.onrender.com';
const serve=route=>{const req=route.request(),url=new URL(req.url()),file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));return url.origin===origin&&req.method()==='GET'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:'offline synthetic Overview fixture'})};
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{for(const status of ['running','paused']){
  const context=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.route('**/*',serve);
  const now=new Date('2026-11-26T16:00:00+01:00');await page.clock.install({time:now});await page.clock.setFixedTime(now);
  await page.addInitScript(status=>{const t=s=>Date.parse('2026-11-26T'+s+':00+01:00'),start=t('15:00'),session={id:'study',name:'University study',status,startAt:start,endAt:null,createdAt:start,plannedId:'plan',segments:[{start,end:status==='paused'?t('15:30'):null}],activityDetailsV252:{category:'University'}},plan={id:'plan',name:'University study',status:'started',startAt:start,endAt:t('16:30'),sessionId:'study'};localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions:[session],schedule:[plan],events:[],todos:[]}))},status);
  try{
   await page.goto(origin+'/');await page.waitForFunction(()=>document.body.classList.contains('lo-ca-ready')&&window.lifeosReadOnlyWorkspace&&document.querySelector('#apPage0 .ap-v1-live-panel'));
   const before=await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),checkpoint=await page.evaluate(()=>localStorage.getItem('lifeos-v4-stage21-atomic'));
   for(const theme of ['dark','light']){
    if(theme==='light')await page.locator('#todayAPlus .ap-header button').click();
    const panel=page.locator('#apPage0 .ap-v1-live-panel'),primary=panel.locator('.ap-v1-live-detail'),action=panel.locator('[data-ap-live-action="'+(status==='paused'?'resume':'pause')+'"]');
    assert((await primary.getAttribute('aria-label')).includes('University study'));assert((await panel.locator('.ap-v1-live-start').innerText()).includes(status==='paused'?'Paused':'Running'));
    assert((await panel.locator('.ap-v1-live-plan').innerText()).includes(status==='paused'?'33% of planned time':'67% of planned time'));
    for(const size of [{width:320,height:600},{width:360,height:650},{width:393,height:460},{width:393,height:780},{width:412,height:780}]){
     await page.setViewportSize(size);await page.waitForFunction(h=>innerHeight===h,size.height);await panel.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
     const state=await panel.evaluate(node=>{const box=node.getBoundingClientRect(),card=node.closest('.ap-v1-live-card').getBoundingClientRect(),children=[...node.querySelectorAll('button')].map(btn=>{const r=btn.getBoundingClientRect(),hit=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2);return {name:btn.getAttribute('aria-label'),width:r.width,height:r.height,left:r.left,right:r.right,top:r.top,bottom:r.bottom,hit:hit===btn||btn.contains(hit)}}),lum=value=>value.match(/[\d.]+/g).slice(0,3).map(Number).map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4}).reduce((sum,x,i)=>sum+x*[.2126,.7152,.0722][i],0),ratio=(a,b)=>(Math.max(a,b)+.05)/(Math.min(a,b)+.05),background=lum(getComputedStyle(node).backgroundColor),text=lum(getComputedStyle(node.querySelector('.ap-v1-live-start')).color),a=node.querySelector('[data-ap-live-action="pause"],[data-ap-live-action="resume"]'),style=getComputedStyle(a);return {panel:{left:box.left,right:box.right,top:box.top,bottom:box.bottom},card:{left:card.left,right:card.right,top:card.top,bottom:card.bottom},children,textContrast:ratio(text,background),actionContrast:ratio(lum(style.color),lum(style.backgroundColor))}});
     assert(state.panel.left>=state.card.left&&state.panel.right<=state.card.right&&state.panel.top>=state.card.top&&state.panel.bottom<=state.card.bottom,'Active panel stays within its card: '+JSON.stringify({theme,size,state}));
     assert(state.children.length===4&&state.children.every(x=>x.name&&x.width>=44&&x.height>=44&&x.left>=state.panel.left&&x.right<=state.panel.right&&x.hit),'Identity and timer controls are named, reachable and retain 44px targets: '+JSON.stringify({theme,size,state}));
     assert(state.textContrast>=4.5&&state.actionContrast>=4.5,'Timer text and primary action contrast remain readable: '+JSON.stringify({theme,size,state}));assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
     const groups=await page.locator('#apPage0').evaluate(node=>[...node.children].filter(child=>child.getClientRects().length&&getComputedStyle(child).position!=='absolute').map(child=>{const r=child.getBoundingClientRect();return {name:child.className,top:r.top,bottom:r.bottom}}));assert(groups.every((group,index)=>!index||group.top>=groups[index-1].bottom+3),'Compact Overview groups remain distinct and do not overlap: '+JSON.stringify({theme,size,groups}));
     for(const font of ['','Arial, sans-serif','monospace']){
      await page.locator('#todayAPlus').evaluate((node,value)=>node.style.fontFamily=value,font);
      const labels=await primary.evaluate(node=>{const start=node.querySelector('.ap-v1-live-start'),clock=node.querySelector('.ap-v1-live-clock'),small=clock.closest('small'),outer=node.getBoundingClientRect(),a=start.getBoundingClientRect(),b=clock.getBoundingClientRect();return {font:parseFloat(getComputedStyle(start).fontSize),startClipped:start.scrollWidth>start.clientWidth+1||start.scrollHeight>start.clientHeight+1,clockClipped:small.scrollWidth>small.clientWidth+1||small.scrollHeight>small.clientHeight+1,inside:a.left>=outer.left-1&&a.right<=outer.right+1&&a.bottom<=outer.bottom+1&&b.left>=outer.left-1&&b.right<=outer.right+1&&b.bottom<=outer.bottom+1,clock:clock.textContent,start:start.textContent}});
      assert(labels.font>=12&&!labels.startClipped&&!labels.clockClipped&&labels.inside&&labels.start.includes('Started'),'The clock, status and start remain visible inside the activity target: '+JSON.stringify({theme,size,font,labels}));
     }
     await page.locator('#todayAPlus').evaluate(node=>node.style.fontFamily='');
    }
    await page.setViewportSize({width:393,height:780});await page.waitForFunction(()=>innerHeight===780);await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    if(process.env.TODAY_ACTIVE_PANEL_CAPTURE){fs.mkdirSync('docs/design/today/current',{recursive:true});await page.screenshot({path:'docs/design/today/current/v1-overview-active-panel-'+status+'-'+theme+'.png'})}
    assert((await action.getAttribute('aria-label')).startsWith(status==='paused'?'Resume ':'Pause '));await primary.click();await page.locator('#loCADialog').waitFor({state:'visible'});assert((await page.locator('#caDialogBody').innerText()).includes('University study'));await page.locator('#loCADialog [data-ca-close]').last().click();
   }
   assert.equal(await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),before);assert.equal(await page.evaluate(()=>localStorage.getItem('lifeos-v4-stage21-atomic')),checkpoint);await page.reload();await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace&&document.body.classList.contains('lo-ca-ready'));assert.equal(await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),before);assert.deepEqual(errors,[]);
  }finally{await context.close()}
 }}finally{await browser.close()}
 console.log('PASS: Overview running and paused panels keep plan evidence, details, accessible actions and records');
})().catch(error=>{console.error(error);process.exitCode=1});
