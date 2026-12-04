'use strict';
// Dedicated synthetic service or disposable loopback only. API writes are blocked.
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const hosted='https://lifeos-synthetic-testing-preview.onrender.com';
const origin=process.env.LIFEOS_SYNTHETIC_TEST_ORIGIN||hosted,parsed=new URL(origin);
if(origin!==hosted&&!(parsed.protocol==='http:'&&parsed.hostname==='127.0.0.1'&&parsed.port&&parsed.pathname==='/'&&!parsed.search&&!parsed.hash))throw Error('Only the synthetic service or an explicit loopback rehearsal is allowed');
const credentials=JSON.parse(fs.readFileSync(process.env.LIFEOS_SYNTHETIC_CREDENTIALS_FILE||(()=>{throw Error('Set LIFEOS_SYNTHETIC_CREDENTIALS_FILE')})(),'utf8'));
const output=process.env.LIFEOS_SYNTHETIC_EVIDENCE_DIR||path.join(require('node:os').tmpdir(),'lifeos-hosted-areas-evidence');fs.mkdirSync(output,{recursive:true});
(async()=>{
 const browser=await chromium.launch({headless:true,proxy:origin===hosted&&process.env.HTTPS_PROXY?{server:process.env.HTTPS_PROXY}:undefined});
 try{for(const theme of ['dark','light'])for(const mode of ['populated','empty']){
  const context=await browser.newContext({viewport:{width:393,height:780},isMobile:true,hasTouch:true,timezoneId:'Europe/Stockholm',ignoreHTTPSErrors:origin===hosted}),page=await context.newPage(),errors=[];
  try{
   page.setDefaultTimeout(15000);page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
   await context.route('**/*',route=>{const request=route.request(),url=new URL(request.url());return url.origin!==origin||url.pathname.startsWith('/api/')&&request.method()!=='GET'?route.abort():route.continue()});
   const fixed=new Date('2026-11-26T16:00:00+01:00');await page.clock.install({time:fixed});await page.clock.setFixedTime(fixed);
   await page.addInitScript(({mode})=>{
    if(localStorage.getItem('synthetic-area-friends-fixture'))return;
    const t=s=>Date.parse('2026-11-26T'+s+':00+01:00'),make=(id,name,category,start,end)=>({id,name,category,status:'finished',startAt:t(start),endAt:t(end),segments:[{start:t(start),end:t(end)}]});
    const sessions=mode==='populated'?[make('study','Synthetic study','University','09:00','10:00'),make('gym','Synthetic gym','Fitness','09:30','10:30')]:[];
    localStorage.setItem('lifeos-live-v1',JSON.stringify({version:1,sessions,events:[],schedule:[],todos:[{id:'keep-task',name:'Synthetic unrelated task'}],goals:[],workouts:[],meals:[],personalLogs:[],habitDefinitions:[],habitChecks:[]}));
    if(mode==='populated')localStorage.setItem('lifeos.personal.challenges.local.v197',JSON.stringify([{id:'study-challenge',title:'Synthetic study',match:'Study',period:'week',metric:'sessions',target:2,unit:'',joinedAt:1}]));
    localStorage.setItem('synthetic-area-friends-fixture','1');
   },{mode});
   assert.equal((await context.request.get(origin+'/healthz')).status(),200);
   await page.goto(origin+'/login',{waitUntil:'domcontentloaded',timeout:90000});assert.match(await page.locator('body').innerText(),/Do not enter your personal LifeOS credentials/i);
   await page.locator('#username').fill(credentials.username);await page.locator('#password').fill(credentials.password);await page.getByRole('button',{name:'Sign in securely'}).click();
   await page.waitForFunction(()=>document.body?.dataset.lifeosView&&window.lifeosReadOnlyWorkspace&&window.lifeosAreaState&&window.LifeOSLifeAreasUIV1,null,{timeout:45000});await page.clock.runFor(2500);
   assert.match(await page.locator('#lifeos-synthetic-banner').innerText(),/Synthetic test data only/);assert(await page.locator('input[type="file"]').evaluateAll(nodes=>nodes.every(n=>n.disabled)));
   for(const asset of ['personal_life_areas_v1.js','personal_life_areas_ui_v1.js','personal_life_areas_v1.css','personal_my_life_hub_v1.css'])assert.equal((await context.request.get(origin+'/'+asset)).status(),200,asset);
   const server=async()=>{const r=await context.request.get(origin+'/api/state',{headers:{'X-LifeOS-Token':credentials.token}});assert.equal(r.status(),200);return r.json()};
   const beforeServer=await server(),read=()=>page.evaluate(()=>window.lifeosReadOnlyWorkspace()),before=await read();
   await page.locator('#lifeosNavigation [data-view="life"]').click();const hub=page.locator('#mlv1-hub');if(theme==='light'){await hub.locator('.mlv1-menu summary').click();await hub.locator('[data-ml-action="theme"]').click();assert.equal(await page.locator('html').getAttribute('data-lifeos-theme'),'light')}
   await hub.locator('[data-ml-open="areas"]').click();const areas=page.locator('#mlv1-areas');await areas.waitFor({state:'visible'});assert.match(await areas.innerText(),/No Life Areas yet/);await page.screenshot({path:path.join(output,'areas-empty-'+theme+'-'+mode+'.png')});
   await areas.locator('[data-la-create]').click();await areas.locator('[data-la-field="name"]').fill('Synthetic learning');await areas.locator('.mla-category-pick summary').click();await areas.locator('[data-la-category="University"]').check();await areas.locator('[data-la-field="target"]').fill('120');await areas.locator('[data-la-save]').click();await page.waitForFunction(()=>window.lifeosAreaState().areas.some(a=>a.name==='Synthetic learning'));
   let area=await page.evaluate(()=>window.lifeosAreaState().areas.find(a=>a.name==='Synthetic learning')),row=areas.locator('[data-la-open="'+area.id+'"]');if(mode==='populated')assert.match(await row.innerText(),/1h unique recorded[\s\S]*50% of weekly target/i);else assert.doesNotMatch(await row.innerText(),/0% of weekly target/i);
   await page.evaluate(()=>scrollTo({top:0,behavior:'instant'}));await page.screenshot({path:path.join(output,'areas-'+theme+'-'+mode+'.png')});await row.click();await areas.getByRole('button',{name:'Activities',exact:true}).click();if(mode==='populated')assert.match(await areas.innerText(),/Synthetic study/);
   await page.locator('#mlv1-app [data-ml-back]').click();await hub.locator('[data-ml-open="friends"]').click();const friends=page.locator('#lo197-challenges');await friends.waitFor({state:'visible'});assert.equal(await friends.locator('[data-lo197-count]').innerText(),mode==='populated'?'1':'0');assert.match(await friends.innerText(),/private sharing/i);assert.match(await friends.innerText(),/live progress is not shown/i);
   await page.evaluate(()=>scrollTo({top:0,behavior:'instant'}));await page.screenshot({path:path.join(output,'friends-'+theme+'-'+mode+'.png')});await friends.locator('[data-lo197-tab="challenges"]').click();if(mode==='populated')assert.match(await friends.innerText(),/1 \/ 2 sessions recorded/i);else assert.match(await friends.innerText(),/No challenges joined yet/i);
   await friends.locator('.lo197-actions').getByRole('button',{name:'Create challenge'}).click();await friends.locator('#lo197-form [name="title"]').fill('Synthetic reading');await friends.locator('#lo197-form [name="match"]').fill('Reading');await friends.locator('#lo197-form [name="target"]').fill('3');await friends.locator('#lo197-form button[type="submit"]').click();await friends.locator('.lo197-card').getByText('Synthetic reading').waitFor();
   await page.locator('#mlv1-app [data-ml-back]').click();await hub.locator('[data-ml-open="settings"]').click();const settings=page.locator('#mlv1-settings');await settings.waitFor({state:'visible'});assert.match(await settings.innerText(),/Notifications[\s\S]*Privacy[\s\S]*Preferences[\s\S]*Data & backup[\s\S]*Account/);await page.evaluate(()=>scrollTo({top:0,behavior:'instant'}));await page.screenshot({path:path.join(output,'settings-'+theme+'-'+mode+'.png')});
   await settings.locator('[data-ml-settings-target="backup"]').click();await page.clock.runFor(500);await page.waitForFunction(()=>document.body.dataset.lifeosView==='settings');await page.locator('#recoveryTools').waitFor({state:'visible'});assert(await page.locator('#recoveryTools').evaluate(node=>node.open));
   const after=await read();assert.deepEqual(after.sessions,before.sessions);assert.deepEqual(after.todos,before.todos);
   await page.reload({waitUntil:'domcontentloaded',timeout:90000});await page.waitForFunction(()=>window.lifeosAreaState?.().areas?.some(a=>a.name==='Synthetic learning'),null,{timeout:45000});assert.deepEqual((await read()).sessions,before.sessions);assert.deepEqual((await read()).todos,before.todos);
   const challenges=await page.evaluate(()=>JSON.parse(localStorage.getItem('lifeos.personal.challenges.local.v197')));assert(challenges.some(c=>c.title==='Synthetic reading'));assert.deepEqual(await server(),beforeServer,'Synthetic server state must remain unchanged');assert.deepEqual(errors,[]);
  }finally{await context.close()}
 }}finally{await browser.close()}
 console.log('PASS: synthetic hosted Life Areas, local challenges, Settings, reload and unchanged server state in both themes');
})().catch(e=>{console.error(e);process.exitCode=1});
