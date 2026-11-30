'use strict';
// Isolated synthetic evidence; no application records are modified.
const assert=require('node:assert/strict');
global.LifeOSActivityIntelligenceV251=require('../personal_activity_intelligence_v251.js');
global.lifeosActivityClassification=s=>s.category?{group:s.category,reason:'explicit'}:s.name==='Sleep'?{group:'Sleep',reason:'recognized'}:{group:'Other / review',reason:s.name==='Sleep study'?'ambiguous':'unmatched'};
const engine=require('../personal_activity_analytics_v253.js'),insights=require('../personal_insights_overview_v257.js');
const now=Date.parse('2026-11-26T16:00:00Z'),start=now-3600000;
const session=(id,name,a,b,extra={})=>({id,name,status:'finished',startAt:a,endAt:b,segments:[{start:a,end:b}],...extra});
const workspace={sessions:[session('unknown','Test',start,start+10000),session('ambiguous','Sleep study',start+20000,start+40000),session('family','Family time',start+50000,start+80000),session('sleep','Sleep',start+100000,start+160000),session('explicit','Gym',start+170000,start+190000,{activityDetailsV252:{category:'Prayer'}}),session('named-family','Family time',start+200000,start+210000,{category:'family'}),session('example','Gym',start+220000,start+250000,{category:'Fitness',isExample:true}),session('assumed','Gym',start+250000,start+280000,{category:'Fitness',assumed:true})]};
const original=JSON.stringify(workspace),summary=insights.rangeSummary(workspace,7,now,engine);
assert.equal(engine.category(workspace.sessions[2]),'other','An unmatched shared classification is not reclassified by a second vocabulary');
assert.equal(engine.category(workspace.sessions[5]),'family','An explicit custom category remains recognized');
assert.equal(summary.available,true);assert.equal(summary.all.find(x=>x.id==='other').ms,60000);assert.equal(summary.all.find(x=>x.id==='other').count,3);assert.equal(summary.all.find(x=>x.id==='prayer').ms,20000);assert.equal(summary.all.find(x=>x.id==='sleep').ms,60000);assert.equal(summary.all.find(x=>x.id==='family').ms,10000);assert(!summary.all.some(x=>x.id==='fitness'),'Marked example and assumed records are excluded');assert.equal(summary.totalMs,150000,'Raw category milliseconds are aggregated before formatting');assert.equal(JSON.stringify(workspace),original);
for(const broken of [{},{calculate(){throw Error('unavailable')}},{calculate(){return null}}]){const result=insights.rangeSummary(workspace,7,now,broken);assert.equal(result.available,false);assert.equal(result.totalMs,null);assert.equal(result.categories,null);assert(insights.recommendation(result,{rows:[]},{conflicts:0,unverified:0}).some(item=>item.title==='Category insights unavailable'))}
const saved=global.LifeOSActivityIntelligenceV251;delete global.LifeOSActivityIntelligenceV251;assert.equal(insights.rangeSummary(workspace,7,now,engine).available,false);global.LifeOSActivityIntelligenceV251=saved;
const classification=global.lifeosActivityClassification;delete global.lifeosActivityClassification;assert.equal(insights.rangeSummary(workspace,7,now,engine).available,false,'Missing shared classification must not trigger a second guessed vocabulary');global.lifeosActivityClassification=classification;
assert.throws(()=>insights.rangeSummary(workspace,3,now,engine));
console.log('PASS: Insights preserves Other / review and reports unavailable category evidence honestly');
