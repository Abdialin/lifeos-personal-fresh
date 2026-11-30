'use strict';
// Intercepted synthetic records; exercising navigation does not save data.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd(),origin='https://lifeos-today-aplus-preview.onrender.com';
const intercept=page=>page.route('**/*',route=>{const req=route.request(),url=new URL(req.url()),file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));return url.origin===origin&&req.method()==='GET'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:'offline synthetic Overview'})});
(async()=>{
 const browser=await chromium.launch({headless:true}),context=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await intercept(page);
 const now=new Date('2026-11-26T16:00:00+01:00');await page.clock.install({time:now});await page.clock.setFixedTime(now);
 await page.addInitScript(()=>{const t=x=>Date.parse('2026-11-26T'+x+':00+01:00'),s=(id,name,a,b)=>({id,name,status:'finished',createdAt:t(a),startAt:t(a),endAt:t(b),segments:[{start:t(a),end:t(b)}]}),sessions=[s('one','Study','08:00','10:00'),s('two','Work','09:30','11:00')],schedule=[{id:'next',name:'Seminar',status:'planned',startAt:t('17:00'),endAt:t('18:00')}];localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions,schedule,todos:[],events:[]}))});
 try{
  await page.goto(origin+'/');await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace&&document.body.classList.contains('lo-ca-ready'));
  const before=await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),checkpoint=await page.evaluate(()=>localStorage.getItem('lifeos-v4-stage21-atomic'));
  const card=page.locator('#apPage0 .ap-card').filter({has:page.getByRole('heading',{name:'Key takeaways',exact:true})}),gap=card.locator('[data-ap-live-action="gap"]'),review=card.locator('[data-ap-tab="3"]');
  assert.equal(await gap.count(),1);assert.equal(await review.count(),1);assert((await gap.getAttribute('aria-label')).includes('Log longest interval. Unlogged:'));assert.equal(await review.getAttribute('aria-label'),'Review your day');
  for(const theme of ['dark','light']){
   if(theme==='light')await page.evaluate(()=>document.querySelector('.lifeos-theme-toggle').click());
   for(const size of [{width:320,height:600},{width:360,height:650},{width:393,height:780},{width:412,height:780},{width:393,height:460}]){
    await page.setViewportSize(size);
    for(const font of ['','Arial, sans-serif','monospace','DejaVu Sans, sans-serif','Liberation Sans, sans-serif','serif']){
     await page.locator('#todayAPlus').evaluate((node,value)=>node.style.fontFamily=value,font);await card.evaluate(node=>node.scrollIntoView({block:'center',behavior:'instant'}));
     await page.waitForFunction(()=>{const nav=document.getElementById('lifeosNavigation'),v=window.visualViewport;return nav&&v&&Math.abs(nav.getBoundingClientRect().bottom-(v.offsetTop+v.height))<2});
     const boxes=await card.locator('button').evaluateAll(nodes=>nodes.map(node=>{
      const r=node.getBoundingClientRect(),hit=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2),style=getComputedStyle(node),canvas=document.createElement('canvas').getContext('2d');canvas.font=style.fontWeight+' '+style.fontSize+' '+style.fontFamily;
      const available=node.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight),background=style.backgroundColor==='rgba(0, 0, 0, 0)'?getComputedStyle(node.closest('.ap-card')).backgroundColor:style.backgroundColor;
      const lum=value=>value.match(/[\d.]+/g).slice(0,3).map(Number).map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4}).reduce((sum,x,i)=>sum+x*[.2126,.7152,.0722][i],0),ratio=(a,b)=>(Math.max(a,b)+.05)/(Math.min(a,b)+.05),b=lum(background),label=node.querySelector('strong');
      return {contrast:ratio(lum(style.color),b),labelContrast:label?ratio(lum(getComputedStyle(label).color),b):null,name:node.innerText,top:r.top,bottom:r.bottom,left:r.left,right:r.right,width:r.width,height:r.height,font:parseFloat(style.fontSize),wordFits:Math.max(...node.innerText.trim().split(/\s+/).map(word=>canvas.measureText(word).width))<=available+.5,clipped:node.scrollWidth>node.clientWidth+1||node.scrollHeight>node.clientHeight+1,hit:hit===node||node.contains(hit)};
     }));
     assert.equal(boxes.length,3);assert(boxes.every(x=>x.width>=44&&x.height>=44&&x.font>=12&&x.contrast>=4.5&&(x.labelContrast===null||x.labelContrast>=4.5)&&x.wordFits&&!x.clipped&&x.hit),'All three actions remain readable and reachable: '+JSON.stringify({theme,size,font,boxes}));
     if(size.width>=390){const lines=await card.locator('.ap-v1-intel-open').evaluate(node=>{const range=document.createRange();range.selectNodeContents(node);return [...range.getClientRects()].length});assert.equal(lines,1,'The intelligence heading remains on one line at wider mobile widths: '+JSON.stringify({theme,size,font,lines}))}
     for(let i=0;i<boxes.length;i++)for(let j=i+1;j<boxes.length;j++){const a=boxes[i],b=boxes[j];assert(a.bottom<=b.top+1||b.bottom<=a.top+1||a.right<=b.left+1||b.right<=a.left+1,'Intelligence, Review and gap actions must not overlap: '+JSON.stringify({theme,size,font,boxes}))}assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    }
    await page.locator('#todayAPlus').evaluate(node=>node.style.fontFamily='');
   }
   await page.setViewportSize({width:393,height:780});await card.evaluate(node=>node.scrollIntoView({block:'center',behavior:'instant'}));await review.focus();await page.keyboard.press('Tab');assert(await gap.evaluate(node=>document.activeElement===node),'Keyboard reaches the gap action after Review');
   const focus=await gap.evaluate(node=>({width:parseFloat(getComputedStyle(node).outlineWidth),style:getComputedStyle(node).outlineStyle}));assert(focus.width>=2&&focus.style!=='none','Keyboard focus remains visible: '+JSON.stringify(focus));
   if(process.env.TODAY_INTEL_ACTION_CAPTURE){await page.evaluate(()=>document.activeElement.blur());fs.mkdirSync('docs/design/today/current',{recursive:true});await page.screenshot({path:'docs/design/today/current/v1-overview-intelligence-actions-'+theme+'.png'})}
  }
  await gap.scrollIntoViewIfNeeded();await gap.click();await page.locator('#caGapContext').waitFor({state:'visible'});await page.locator('#loCADialog .ca-x').click();await review.scrollIntoViewIfNeeded();await review.click();assert.equal(await page.locator('#apTab3').getAttribute('aria-selected'),'true');await page.locator('#apTab0').click();
  assert.equal(await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),before);assert.equal(await page.evaluate(()=>localStorage.getItem('lifeos-v4-stage21-atomic')),checkpoint);assert.deepEqual(errors,[]);
  const covered=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'}),coverPage=await covered.newPage();
  try{
   await intercept(coverPage);await coverPage.clock.install({time:now});await coverPage.clock.setFixedTime(now);
   await coverPage.addInitScript(()=>{const start=Date.parse('2026-11-26T00:00:00+01:00'),end=Date.parse('2026-11-26T16:00:00+01:00');localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions:[{id:'covered',name:'Recorded day',status:'finished',startAt:start,endAt:end,segments:[{start,end}]}],schedule:[],todos:[],events:[]}))});
   await coverPage.goto(origin+'/');await coverPage.waitForFunction(()=>window.lifeosReadOnlyWorkspace&&document.body.classList.contains('lo-ca-ready'));
   const group=coverPage.locator('#apPage0 .ap-v1-overview-intelligence');assert.equal(await group.locator('[data-ap-live-action="gap"]').count(),0);assert.equal(await group.locator('[data-ap-tab="3"]').count(),1);assert((await group.innerText()).includes('No unlogged intervals detected'));
   const reviewOnly=group.locator('[data-ap-tab="3"]');await reviewOnly.scrollIntoViewIfNeeded();const geometry=await reviewOnly.evaluate(node=>{const r=node.getBoundingClientRect(),hit=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2);return {width:r.width,height:r.height,hit:hit===node||node.contains(hit)}});assert(geometry.width>=44&&geometry.height>=44&&geometry.hit,'The Review action remains reachable when there is no gap: '+JSON.stringify(geometry));await reviewOnly.click();assert.equal(await coverPage.locator('#apTab3').getAttribute('aria-selected'),'true');
  }finally{await covered.close()}
  console.log('PASS: compact Overview evidence actions, touch targets, themes and read-only navigation');
 }finally{await context.close();await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
