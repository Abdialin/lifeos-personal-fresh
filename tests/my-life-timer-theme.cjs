'use strict';
// A synthetic live timer only; no personal account or hosted service is used.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd(),origin='https://lifeos-today-aplus-preview.onrender.com';
const serve=route=>{const r=route.request(),u=new URL(r.url()),f=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));return u.origin===origin&&r.method()==='GET'&&f.startsWith(root+path.sep)&&fs.existsSync(f)&&fs.statSync(f).isFile()?route.fulfill({path:f}):route.fulfill({status:404,body:'offline synthetic timer fixture'})};
function luminance(value){const a=value.match(/[\d.]+/g);assert(a&&a.length>=3,'Expected computed RGB color');return a.slice(0,3).map(Number).map(v=>{v/=255;return v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4}).reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0)}
function contrast(a,b){const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)}
(async()=>{const browser=await chromium.launch({headless:true});try{
 for(const theme of ['dark','light'])for(const size of [{width:320,height:480},{width:393,height:780}]){
  const context=await browser.newContext({viewport:size,isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'}),page=await context.newPage(),errors=[];
  try{page.on('pageerror',e=>errors.push(e.message));await page.route('**/*',serve);const now=new Date('2026-11-26T16:00:00+01:00');await page.clock.install({time:now});await page.clock.setFixedTime(now);
   await page.addInitScript(()=>{if(localStorage.getItem('life-timer-theme-fixture'))return;const start=Date.parse('2026-11-26T15:00:00+01:00');localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions:[{id:'running',name:'Synthetic Reading',status:'running',createdAt:start,startAt:start,endAt:null,segments:[{start,end:null}],precision:'measured'}],events:[],schedule:[],todos:[]}));localStorage.setItem('life-timer-theme-fixture','1')});
   await page.goto(origin+'/');await page.waitForFunction(()=>window.lifeosReadOnlyWorkspace&&document.body?.classList.contains('lo-ca-ready'));if(theme==='light')await page.locator('#todayAPlus .ap-header button').first().click();
   const before=await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace()));await page.locator('#lifeosNavigation [data-view="life"]').click();await page.waitForFunction(()=>document.body.dataset.lifeosView==='life');const timer=page.locator('#mlv1-timer-slot #lo86-timer');await timer.waitFor({state:'visible'});
   const styles=await timer.evaluate(node=>{const s=getComputedStyle(node),b=getComputedStyle(node.querySelector('#lo86-toggle'));return {background:s.backgroundColor,color:s.color,buttonBackground:b.backgroundColor,buttonColor:b.color}});
   assert(theme==='light'?luminance(styles.background)>.65:luminance(styles.background)<.15,'Timer surface must follow the chosen theme: '+JSON.stringify({theme,styles}));
   assert(contrast(styles.background,styles.color)>=4.5,'Timer text must remain readable: '+JSON.stringify({theme,styles}));assert(contrast(styles.buttonBackground,styles.buttonColor)>=4.5,'Timer button must remain readable: '+JSON.stringify({theme,styles}));
   if(process.env.LIFEOS_VISUAL_OUTPUT&&size.width===393){fs.mkdirSync(process.env.LIFEOS_VISUAL_OUTPUT,{recursive:true});await page.screenshot({path:path.join(process.env.LIFEOS_VISUAL_OUTPUT,'my-life-timer-'+theme+'.png')})}
   const toggle=timer.locator('#lo86-toggle');await toggle.click();assert(await timer.locator('#lo86-details').isVisible());await toggle.click();assert(await timer.locator('#lo86-details').isHidden());assert.equal(await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),before,'Theme and timer disclosure do not change activities');assert.deepEqual(errors,[]);
  }finally{await context.close()}
 }
 console.log('PASS: My Life live timer follows both themes with accessible contrast and unchanged records');
 }finally{await browser.close()}})().catch(error=>{console.error(error);process.exitCode=1});
