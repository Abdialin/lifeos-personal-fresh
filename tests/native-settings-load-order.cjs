'use strict';
// Local synthetic browser and a mocked native receiver; no Android device or network.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=process.cwd(),origin='https://lifeos-today-aplus-preview.onrender.com';

(async()=>{
 const browser=await chromium.launch({headless:true}),errors=[];
 try{
  const scenarios=[['personal_structure_v14.js','__releaseStructure'],['personal_focus_alarm_v207.js','__releaseFocus']].filter(([file])=>!process.env.NATIVE_LOAD_ORDER_SCENARIO||file.includes(process.env.NATIVE_LOAD_ORDER_SCENARIO));
  for(const [delayed,release] of scenarios){
   const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),page=await context.newPage();
   try{
    page.on('pageerror',e=>errors.push(delayed+': '+(e.stack||e.message)));await page.addInitScript(()=>{window.__nativeMessages=[];window.LifeOSNative={postMessage:value=>window.__nativeMessages.push(JSON.parse(value))}});
    await page.route('**/*',route=>{const req=route.request(),url=new URL(req.url()),file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));if(url.origin!==origin||req.method()!=='GET'||!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return route.fulfill({status:404,body:'offline native fixture'});if(path.basename(file)===delayed)return route.fulfill({contentType:'application/javascript',body:'window.'+release+'=function(){\n'+fs.readFileSync(file,'utf8')+'\n};'});return route.fulfill({path:file})});
    await page.goto(origin+'/');await page.waitForFunction(()=>document.body.classList.contains('lo-ca-ready')&&document.getElementById('lo252-review')&&window.lifeosReadOnlyWorkspace);
    if(delayed==='personal_structure_v14.js')await page.waitForSelector('#lo207-focus',{state:'attached'});else await page.waitForSelector('#lo14SettingsHub',{state:'attached'});
    await page.waitForTimeout(1100);await page.evaluate(name=>window[name](),release);
    await page.waitForFunction(()=>document.getElementById('lo14SettingsHub')&&document.getElementById('lo207-focus'));await page.waitForFunction(()=>document.querySelector('#lo14SettingsHub #lo252-android-settings #lo227-native-test')&&document.getElementById('lo252-focus-quick'),null,{timeout:6000});
    await page.evaluate(()=>{window.dispatchEvent(new Event('lifeos-v14-settings-ready'));window.dispatchEvent(new Event('lifeos-v207-focus-ready'))});assert.equal(await page.locator('#lo252-android-settings').count(),1);assert.equal(await page.locator('#lo227-native-test').count(),1,'Repeated readiness events do not duplicate native controls');assert.equal(await page.locator('#lo252-focus-quick').count(),1,'Repeated readiness events do not duplicate the Focus shortcut');
    const before=await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace()));await page.locator('#lifeosNavigation [data-view="dashboard"]').click();await page.getByRole('button',{name:'Open app settings and actions'}).click();await page.locator('#lo14SettingsButton').click();await page.waitForFunction(()=>document.body.dataset.lifeosView==='settings');
    for(const theme of ['dark','light']){if(theme==='light')await page.evaluate(()=>document.querySelector('.lifeos-theme-toggle').click());for(const size of [{width:320,height:600},{width:390,height:844}]){await page.setViewportSize(size);for(const selector of ['#lo227-native-test','#lo230-diagnostics']){const button=page.locator(selector);await button.scrollIntoViewIfNeeded();const g=await button.evaluate(node=>{const r=node.getBoundingClientRect(),hit=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2);return {width:r.width,height:r.height,hit:hit===node||node.contains(hit)}});assert(g.width>=44&&g.height>=44&&g.hit,'Native settings remain reachable: '+JSON.stringify({theme,delayed,size,selector,g}))}}}
    await page.locator('#lo227-native-test').click();await page.locator('#lo230-diagnostics').click();await page.waitForFunction(()=>window.__nativeMessages.some(x=>x.kind==='alarm-test')&&window.__nativeMessages.some(x=>x.kind==='settings-request'&&x.target==='diagnostics'));assert.equal(await page.evaluate(()=>JSON.stringify(window.lifeosReadOnlyWorkspace())),before,'Opening native settings does not change records');
   }finally{await context.close()}
  }
  assert.deepEqual(errors,[]);console.log('PASS: delayed settings and Focus initialization retain reachable native controls and minimal bridge requests');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
