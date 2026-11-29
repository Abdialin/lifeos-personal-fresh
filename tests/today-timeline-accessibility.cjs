'use strict';
// Intercepted browser fixture; synthetic data never leaves the local process.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd(),origin='https://lifeos-today-aplus-preview.onrender.com';
const serve=route=>{const req=route.request(),url=new URL(req.url()),file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));return url.origin===origin&&req.method()==='GET'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:'offline synthetic Timeline fixture'})};
(async()=>{
 const browser=await chromium.launch({headless:true}),context=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'}),page=await context.newPage(),errors=[];
 page.on('pageerror',error=>errors.push(error.message));await page.route('**/*',serve);
 const now=new Date('2026-11-26T12:00:00+01:00');await page.clock.install({time:now});await page.clock.setFixedTime(now);
 await page.addInitScript(()=>{
  const t=value=>Date.parse('2026-11-26T'+value+'+01:00'),session=(id,name,start,end)=>({id,name,status:'finished',createdAt:t(start),startAt:t(start),endAt:t(end),segments:[{start:t(start),end:t(end)}],precision:'measured'});
  const microStart=t('09:10:00')+100,microEnd=microStart+350;
  const sessions=[session('sleep','Sleep','06:00:00','06:30:00'),session('study','Study','06:30:30','07:00:00'),session('brief','Brief recorded check-in','09:00:00','09:00:30'),{id:'micro',name:'Very brief check-in',status:'finished',startAt:microStart,createdAt:microStart,endAt:microEnd,segments:[{start:microStart,end:microEnd}],precision:'measured'},{id:'live',name:'Ongoing work',status:'running',startAt:t('11:55:00'),createdAt:t('11:55:00'),endAt:null,segments:[{start:t('11:55:00'),end:null}],precision:'measured'}];
  const schedule=[{id:'short-plan',name:'Brief planned check-in',startAt:t('08:00:00'),endAt:t('08:00:30'),status:'planned',sessionId:null,reminder:false}];
  localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions,events:[],schedule,todos:[]}));
 });
 try{
  await page.goto(origin+'/');await page.waitForFunction(()=>window.lifeosTodayAPlusSnapshot&&document.body.classList.contains('lo-ca-ready'));
  const before=await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),gapKey=await page.evaluate(()=>{const d=window.lifeosTodayAPlusSnapshot(),g=d.gaps.find(x=>x.b-x.a===30000);return g&&g.a+':'+g.b});assert(gapKey,'The synthetic day includes a 30-second unlogged interval');
  await page.locator('#apTab1').click();await page.locator('#apPage1 [data-ap-live-period="1"]').click();
  const list=page.locator('#apPage1 .ap-v250-access');
  const cases=[{selector:'[data-ap-detail="record"][data-ap-key="brief"]',expected:'Brief recorded check-in',range:'09:00:00–09:00:30 · 30s'}, {selector:'[data-ap-detail="plan"][data-ap-key="short-plan"]',expected:'Brief planned check-in',range:'08:00:00–08:00:30 · 30s'}, {selector:'[data-ap-detail="gap"][data-ap-key="'+gapKey+'"]',expected:'Unlogged / unknown',range:'06:30:00–06:30:30 · 30s'}, {selector:'[data-ap-detail="record"][data-ap-key="micro"]',expected:'Very brief check-in',range:'09:10:00–09:10:00 · <1s'}];
  for(const theme of ['dark','light']){
   if(theme==='light')await page.locator('#todayAPlus .ap-header button').click();
   if(!(await list.evaluate(node=>node.open)))await list.locator('summary').click();
   for(const item of cases){const button=list.locator(item.selector),label=await page.locator('#apPage1 svg '+item.selector).getAttribute('aria-label');assert((await button.innerText()).includes(item.range),'List distinguishes short interval times and durations: '+JSON.stringify({theme,item,text:await button.innerText()}));assert(label.includes(item.range),'The map accessible label distinguishes short interval times and durations: '+JSON.stringify({theme,item,label}));}
   for(const size of [{width:320,height:600},{width:393,height:460},{width:412,height:780}]){
    await page.setViewportSize(size);
    for(const item of cases){const button=list.locator(item.selector);assert.equal(await button.count(),1);await button.scrollIntoViewIfNeeded();const result=await button.evaluate(node=>{const r=node.getBoundingClientRect(),nav=document.getElementById('lifeosNavigation').getBoundingClientRect(),hit=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2),lum=color=>color.match(/[\d.]+/g).slice(0,3).map(Number).map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4}).reduce((n,x,i)=>n+x*[.2126,.7152,.0722][i],0),bg=lum(getComputedStyle(node).backgroundColor),ratio=color=>{const fg=lum(color);return (Math.max(fg,bg)+.05)/(Math.min(fg,bg)+.05)},texts=[...node.querySelectorAll('strong,small')];return {width:r.width,height:r.height,left:r.left,right:r.right,bottom:r.bottom,navTop:nav.top,hit:hit===node||node.contains(hit),text:texts.map(x=>({contrast:ratio(getComputedStyle(x).color),clipped:x.scrollWidth>x.clientWidth+1||x.scrollHeight>x.clientHeight+1}))}});assert(result.width>=44&&result.height>=44&&result.left>=0&&result.right<=size.width+1&&result.bottom<=result.navTop+1&&result.hit&&result.text.length>=2&&result.text.every(t=>t.contrast>=4.5&&!t.clipped),'Short timeline alternative stays readable and reachable: '+JSON.stringify({theme,size,item:item.selector,result}));}
   }
   for(const [i,item] of cases.entries()){const button=list.locator(item.selector);await button.focus();await page.keyboard.press(i===1?'Space':'Enter');assert((await page.locator('#caDialogBody').innerText()).includes(item.expected),'Keyboard opens the selected short interval: '+item.expected);await page.locator('#loCADialog [data-ca-close]').last().click();}
   if(process.env.TODAY_TIMELINE_ACCESS_CAPTURE){await page.setViewportSize({width:393,height:780});await list.locator('summary').evaluate(node=>window.scrollBy({top:node.getBoundingClientRect().top-150,behavior:'instant'}));await page.waitForTimeout(150);fs.mkdirSync('docs/design/today/current',{recursive:true});await page.screenshot({path:'docs/design/today/current/v1-timeline-short-items-'+theme+'.png'})}
   const live=page.locator('#apTimelineLiveDetails');if(!(await live.evaluate(node=>node.open)))await live.locator('summary').click();await page.locator('#apPage1 [data-ap-detail="active"][data-ap-key="live"]').click();assert((await page.locator('#caDialogBody').innerText()).includes('Ongoing work'));await page.locator('#loCADialog [data-ca-close]').last().click();
  }
  assert.equal(await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),before,'Inspecting Timeline records does not change the workspace');assert.deepEqual(errors,[]);console.log('PASS: short recorded, planned and unlogged Timeline alternatives, live details, keyboard, contrast and reduced viewports');
 }finally{await context.close();await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
