'use strict';
// Offline synthetic overlaps, including lane reuse and a three-way collision.
const { chromium } = require('playwright');
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const root = process.cwd(), origin = 'https://lifeos-today-aplus-preview.onrender.com';
const serve = route => {
 const req=route.request(), url=new URL(req.url()), file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));
 return url.origin===origin&&req.method()==='GET'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:'offline synthetic lane fixture'});
};
(async()=>{
 const browser=await chromium.launch({headless:true}), context=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'}), page=await context.newPage(), errors=[];
 try{
  page.on('pageerror',error=>errors.push(error.message));await page.route('**/*',serve);
  const now=new Date('2026-11-26T12:00:00+01:00');await page.clock.install({time:now});await page.clock.setFixedTime(now);
  const fixture=[['university','University','06:00','08:00'],['business','Business','07:00','09:00'],['cooking','Cooking','08:00','09:00'],['three-a','Reading','09:30','11:00'],['three-b','Fitness','09:45','10:15'],['three-c','Prayer','10:00','10:45'],['alone','Sleep','11:00','12:00']];
  await page.addInitScript(rows=>{const t=s=>Date.parse('2026-11-26T'+s+':00+01:00'),sessions=rows.map(([id,name,start,end])=>({id,name,status:'finished',createdAt:t(start),startAt:t(start),endAt:t(end),segments:[{start:t(start),end:t(end)}]})),schedule=[['p1','Lecture','06:00','08:00'],['p2','Meeting','07:00','09:00']].map(([id,name,start,end])=>({id,name,status:'planned',sessionId:null,startAt:t(start),endAt:t(end)}));localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions,schedule,events:[],todos:[]}));},fixture);
  await page.goto(origin+'/');await page.waitForFunction(()=>window.lifeosTodayAPlusSnapshot&&document.body.classList.contains('lo-ca-ready'));const before=await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace()));await page.locator('#apTab1').click();await page.locator('#apPage1 [data-ap-live-period="1"]').click();
  for(const theme of ['dark','light']){
   if(theme==='light')await page.locator('#todayAPlus .ap-header button').click();
   for(const width of [320,360,393,412])for(const font of ['', 'Arial, sans-serif', 'DejaVu Sans, sans-serif']){
    await page.setViewportSize({width,height:780});await page.locator('#todayAPlus').evaluate((node,value)=>node.style.fontFamily=value,font);await page.locator('#apPage1 [data-ap-live-period="0"]').click();await page.locator('#apPage1 [data-ap-live-period="1"]').click();
    const result=await page.locator('#apPage1 svg.ap-v1-timeline-map').evaluate(svg=>{const lane=svg.querySelector('[data-ap-map-lane="actual"]'),top=Number(lane.getAttribute('y')),height=Number(lane.getAttribute('height')),scale=svg.getScreenCTM().a,blocks=[...svg.querySelectorAll('[data-ap-detail="record"],[data-ap-detail="plan"]')].map(node=>{const r=node.querySelector(':scope > rect'),label=node.querySelector(':scope > text'),box=label?.getBBox();return {id:node.dataset.apKey,kind:node.dataset.apDetail,name:node.getAttribute('aria-label'),x:Number(r.getAttribute('x')),y:Number(r.getAttribute('y')),width:Number(r.getAttribute('width')),height:Number(r.getAttribute('height')),font:Number(label?.getAttribute('font-size'))*scale,label:label?.textContent,labelLeft:box?.x,labelRight:box?box.x+box.width:null}});return {top,height,laneWidth:Number(lane.getAttribute('width')),scale,blocks}});
    const byId=id=>result.blocks.find(block=>block.id===id);
    for(const [id,,start,end] of fixture){const block=byId(id),minutes=(Number(end.slice(0,2))*60+Number(end.slice(3)))-(Number(start.slice(0,2))*60+Number(start.slice(3)));assert(block&&Math.abs(block.height/result.height-minutes/360)<1e-9,'Every recorded interval keeps its true duration: '+JSON.stringify({id,theme,width,font,result}));assert(block.name.includes(fixture.find(row=>row[0]===id)[1]),'Full record name remains accessible');if(block.label)assert(block.font>=11.9&&block.labelLeft>=block.x-1&&block.labelRight<=block.x+block.width+1,'A visible label fits at readable size: '+JSON.stringify({theme,width,font,block}));}
    const records=fixture.map(([id,,start,end])=>({id,start,end,kind:'record'})),plans=[{id:'p1',start:'06:00',end:'08:00',kind:'plan'},{id:'p2',start:'07:00',end:'09:00',kind:'plan'}],intervals=records.concat(plans);
    for(const plan of plans)assert(Math.abs(byId(plan.id).height/result.height-1/3)<1e-9,'Planned intervals keep the same elapsed-time scale');
    for(let i=0;i<intervals.length;i++)for(let j=i+1;j<intervals.length;j++){
     const a=intervals[i],b=intervals[j];if(a.kind!==b.kind||a.start>=b.end||b.start>=a.end)continue;
     const left=byId(a.id),right=byId(b.id);assert(left.x+left.width<=right.x+1||right.x+right.width<=left.x+1,'Concurrent blocks occupy separate lanes: '+JSON.stringify({theme,width,font,a,b,left,right}));
    }
    for(const ids of [['university','business'],['business','cooking'],['three-a','three-b'],['three-a','three-c'],['three-b','three-c'],['p1','p2']]){const a=byId(ids[0]),b=byId(ids[1]);assert(a&&b&&(a.x+a.width<=b.x+1||b.x+b.width<=a.x+1),'Concurrent intervals remain in distinct lanes: '+JSON.stringify({theme,width,font,ids,a,b}));}
    assert(Math.abs(byId('alone').width-(result.laneWidth-8))<.01,'An isolated block retains the full actual lane');
    assert(byId('university').width*result.scale>=44&&byId('business').width*result.scale>=44,'Balanced two-lane blocks retain at least 44 CSS pixels in width');
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'No horizontal overflow');
   }
  }
  await page.locator('#apPage1 .ap-v250-access summary').click();await page.locator('#apPage1 .ap-v250-access [data-ap-key="three-c"]').click();assert((await page.locator('#caDialogBody').innerText()).includes('Prayer'));await page.locator('#loCADialog [data-ca-close]').last().click();assert.equal(await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),before);assert.deepEqual(errors,[]);
  console.log('PASS: Timeline lane balancing preserves concurrent geometry, isolated widths, accessible names and records');
 }finally{await context.close();await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
