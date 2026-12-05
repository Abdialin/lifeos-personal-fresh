'use strict';
// Synthetic, intercepted browser fixture. Two Overview links intentionally
// share a destination; a timed redraw must retain the exact focused action.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd(),origin='https://lifeos-today-aplus-preview.onrender.com';
const serve=route=>{const req=route.request(),u=new URL(req.url()),name=u.pathname==='/'?'/index.html':u.pathname;let file=path.resolve(root,'.'+name);if(name==='/index.html'&&process.env.LIFEOS_BASELINE_INDEX_FILE)file=process.env.LIFEOS_BASELINE_INDEX_FILE;return u.origin===origin&&req.method()==='GET'&&fs.existsSync(file)&&fs.statSync(file).isFile()?route.fulfill({path:file}):route.fulfill({status:404,body:'offline synthetic fixture'})};
(async()=>{const browser=await chromium.launch({headless:true}),context=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm'}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.route('**/*',serve);await page.clock.install({time:new Date('2026-11-26T16:00:00+01:00')});
 try{await page.goto(origin+'/');await page.waitForFunction(()=>window.lifeosTodayAPlusSnapshot&&document.body.classList.contains('lo-ca-ready'));const workspace=await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace()));
  for(const label of ['View tasks →','View agenda →']){const target=page.getByRole('button',{name:label,exact:true});assert.equal(await target.count(),1);await target.focus();assert.equal(await page.evaluate(()=>document.activeElement?.textContent.trim()),label);await page.clock.fastForward(60000);await page.waitForTimeout(100);assert.equal(await page.evaluate(()=>document.activeElement?.textContent.trim()),label,'A Today redraw must retain the exact focused action');}
  assert.equal(await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),workspace);assert.deepEqual(errors,[]);console.log('PASS: Today redraw retains the exact uniquely identified Overview link');
 }finally{await context.close();await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
