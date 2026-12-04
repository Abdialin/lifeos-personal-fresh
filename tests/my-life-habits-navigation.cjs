'use strict';
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const root = process.cwd(), origin = 'https://lifeos-today-aplus-preview.onrender.com';
const serve = route => {
  const request=route.request(),url=new URL(request.url()),file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));
  return url.origin===origin&&request.method()==='GET'&&file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile()
    ? route.fulfill({path:file}) : route.fulfill({status:404,body:'isolated fixture'});
};
(async()=>{const browser=await chromium.launch({headless:true});try{
  for(const theme of ['dark','light']) {
    const context=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'}),page=await context.newPage(),errors=[];
    page.on('pageerror',error=>errors.push(error.message)); await page.route('**/*',serve);
    const fixed=new Date('2026-11-26T16:00:00+01:00');await page.clock.install({time:fixed});await page.clock.setFixedTime(fixed);
    await page.addInitScript(()=>{localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions:[],events:[],schedule:[],todos:[{id:'keep',name:'Keep task'}],goals:[],habitDefinitions:[{id:'h1',title:'Reading',startDate:'2026-11-20',everyDays:1}],habitChecks:[],personalLogs:[],workouts:[]}))});
    try{
      await page.goto(origin+'/');await page.waitForFunction(()=>document.body.classList.contains('lo-ca-ready')&&window.lifeosReadOnlyWorkspace);
      if(theme==='light')await page.locator('#todayAPlus .ap-header button').first().click();
      const before=await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace()));
      await page.locator('#lifeosNavigation [data-view="life"]').click();await page.locator('#mlv1-hub [data-ml-open="habits"]').click();
      await page.locator('#lo32HabitHub').waitFor({state:'visible'});await page.locator('#lo253-activity-analytics').waitFor({state:'hidden'});
      assert(await page.locator('#loLifeSectionTabs').isHidden(),'Legacy section tabs must not appear before the dedicated Habits view');
      assert(await page.locator('#mlv1-app [data-ml-back]').isVisible(),'The My Life back action remains available');
      await page.waitForFunction(()=>document.querySelectorAll('#lo32HabitHub .lo190-heading strong,#lo32HabitHub .lo190-heading span,#lo32HabitHub .lo188-habit-editor > summary').length===3);
      const readability=await page.evaluate(()=>{
        const lum=value=>{const rgba=(value.match(/[\d.]+/g)||[]).slice(0,3).map(Number).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4});return rgba.reduce((total,value,index)=>total+value*[.2126,.7152,.0722][index],0)};
        const surface=node=>{for(let current=node;current;current=current.parentElement){const value=getComputedStyle(current).backgroundColor,parts=value.match(/[\d.]+/g)||[];if(parts.length<4||Number(parts[3])>0)return value}return 'rgb(255,255,255)'};
        return [...document.querySelectorAll('#lo32HabitHub .lo190-heading strong,#lo32HabitHub .lo190-heading span,#lo32HabitHub .lo188-habit-editor > summary')].map(node=>{const a=lum(getComputedStyle(node).color),b=lum(surface(node));return {text:node.textContent,font:parseFloat(getComputedStyle(node).fontSize),ratio:(Math.max(a,b)+.05)/(Math.min(a,b)+.05)}});
      });
      assert.equal(readability.length,3);assert(readability.every(row=>row.font>=12&&row.ratio>=4.5),'Habits heading and editor must be readable: '+JSON.stringify({theme,readability}));
      const heading=await page.locator('#lo32HabitHub .lo190-toolbar').elementHandle();
      await page.locator('#lo32HabitDate').fill('2026-11-25');
      assert(await heading.evaluate(node=>node.isConnected),'Changing the reviewed date retains the Habits heading');
      for(const size of [{width:393,height:780},{width:320,height:480}]){
        await page.setViewportSize(size);await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'No horizontal page overflow');
        const hub=await page.locator('#lo32HabitHub').boundingBox();assert(hub && hub.y<150,'Habits is reached without scrolling past an unrelated dashboard');
      }
      await page.locator('#mlv1-app [data-ml-back]').click();await page.locator('#mlv1-hub [data-ml-open="overview"]').click();await page.locator('#mlv1-overview [data-ml-detail]').click();
      await page.locator('#lo253-activity-analytics').waitFor({state:'visible'});
      assert.equal(await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),before,'Navigation must not change records');assert.deepEqual(errors,[]);
    }finally{await context.close();}
  }
  console.log('PASS: Habits navigation keeps its own content first and preserves the analytics route in both themes');
}finally{await browser.close()}})().catch(error=>{console.error(error);process.exitCode=1});
