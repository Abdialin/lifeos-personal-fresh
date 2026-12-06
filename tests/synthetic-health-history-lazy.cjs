'use strict';
// A synthetic-only rendering fixture; no application records or hosted services.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
(async()=>{
 const browser=await chromium.launch({headless:true}),page=await browser.newPage({viewport:{width:393,height:780}});
 try{
  await page.setContent('<main><div id="fitnessList"></div><div id="mealList"></div></main>');
  await page.evaluate(()=>{
   const day=86400000,start=Date.parse('2021-01-01T12:00:00Z');
   window.__meals=Array.from({length:3650},(_,i)=>({id:'m'+i,name:'Synthetic meal '+i,date:new Date(start+Math.floor(i/2)*day).toISOString().slice(0,10)}));
   window.__workouts=Array.from({length:608},(_,i)=>({id:'w'+i,type:'Synthetic workout '+i,date:new Date(start+i*3*day).toISOString().slice(0,10)}));
   window.__meals.push({id:'unknown-date',name:'Needs date review',date:'invalid'});
   window.lifeosReadOnlyWorkspace=()=>({bodyMetrics:[],bodyGoal:null});
   window.__original=JSON.stringify({meals:window.__meals,workouts:window.__workouts});
  });
  await page.addScriptTag({path:path.resolve('personal_health_history_v10.js')});
  await page.evaluate(()=>window.lifeosHealthHistoryV10.render(window.__workouts,window.__meals));
  const weeks=page.locator('#mealList > details.lo10-week[data-lo10-week-key]');
  assert((await weeks.count())>200,'All recorded weeks remain listed');
  assert(await weeks.first().evaluate(node=>node.open),'The newest week opens by default');
  assert((await page.locator('#mealList *').count())<4000,'Closed weeks do not create thousands of hidden entry nodes');
  const review=page.locator('#mealList > details.lo10-week').filter({hasText:'Date needs review'});
  assert.equal(await review.count(),1);assert(await review.getByRole('button',{name:'Edit Needs date review'}).count());
  const oldest=weeks.last(),key=await oldest.getAttribute('data-lo10-week-key');
  assert(!(await oldest.evaluate(node=>node.open)),'The older week starts collapsed');
  assert.equal(await oldest.locator(':scope > details.lo10-day').count(),0);
  await oldest.locator(':scope > summary').click();
  await page.waitForFunction(key=>{const week=document.querySelector('#mealList [data-lo10-week-key="'+key+'"]');return week?.open&&week.querySelector(':scope > details.lo10-day')},key);
  const day=oldest.locator(':scope > details.lo10-day').first();await day.locator(':scope > summary').click();
  const edit=day.locator('[data-edit-meal]').first(),recordId=await edit.getAttribute('data-edit-meal');
  assert(recordId&&await edit.isVisible(),'An older entry remains reachable and editable');
  assert.equal(await page.evaluate(()=>JSON.stringify({meals:window.__meals,workouts:window.__workouts})),await page.evaluate(()=>window.__original),'Opening history never changes records');
  await page.evaluate(()=>window.lifeosHealthHistoryV10.render(window.__workouts,window.__meals));
  const retained=page.locator('#mealList [data-lo10-week-key="'+key+'"]');
  assert(await retained.evaluate(node=>node.open),'An open week stays open when refreshed');
  assert(await retained.locator('[data-edit-meal="'+recordId+'"]').count(),'Its saved entry remains available after refresh');
  await retained.locator(':scope > summary').click();
  await page.waitForFunction(key=>{const week=document.querySelector('#mealList [data-lo10-week-key="'+key+'"]');return week&&!week.open&&!week.querySelector(':scope > details.lo10-day')},key);
  await retained.locator(':scope > summary').click();
  await page.waitForFunction(key=>document.querySelector('#mealList [data-lo10-week-key="'+key+'"] > details.lo10-day'),key);
  assert(await retained.locator('[data-edit-meal="'+recordId+'"]').count(),'Reopening reconstructs the original entry');
  const workoutWeeks=page.locator('#fitnessList > details.lo10-week[data-lo10-week-key]');assert((await workoutWeeks.count())>100);const olderWorkout=workoutWeeks.last();await olderWorkout.locator(':scope > summary').click();await page.waitForFunction(()=>{const list=[...document.querySelectorAll('#fitnessList > details.lo10-week[data-lo10-week-key]')];return list.at(-1)?.querySelector('[data-edit-workout]')});
  assert.equal(await page.evaluate(()=>JSON.stringify({meals:window.__meals,workouts:window.__workouts})),await page.evaluate(()=>window.__original),'Every original workout and meal remains unchanged');
  console.log('PASS: closed weeks render lazily while older synthetic meals, workouts and review items remain accessible');
 }finally{await page.close();await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
