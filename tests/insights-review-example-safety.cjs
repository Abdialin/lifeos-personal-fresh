'use strict';
// Pure synthetic records: no browser, server, files or personal data are modified.
const assert = require('node:assert/strict');
const suite = require('../personal_insights_suite_v94.js');
const now = Date.parse('2026-11-26T15:00:00Z');
const date = (() => { const d = new Date(now); return [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-'); })();
const markers = [
  ['seed batch', { seedBatch: 'synthetic-batch' }],
  ['assumed flag', { assumed: true }],
  ['example flag', { isExample: true }],
  ['development example', { developmentExample: true }],
  ['starter source', { source: 'development-starter' }],
  ['development seed', { source: 'development-seed' }],
  ['assumed source', { source: 'assumed-demo' }],
  ['imported example', { source: 'imported-example' }],
  ['synthetic note', { notes: 'Synthetic Preview test record' }],
];
const distraction = (id, marker = {}) => ({ id, name: 'Distraction: example', activityType: 'distraction', status: 'finished', segments: [{ start: now - 3600000, end: now - 1800000 }], ...marker });
for (const [label, marker] of markers) {
  const workspace = { sessions: [distraction(label, marker)] }, before = structuredClone(workspace);
  const result = suite.distraction(workspace, now, 7);
  assert.equal(result.count, 0, label + ' must not count as a real distraction');
  assert.equal(result.totalMs, 0, label + ' must not add real distraction duration');
  assert.deepEqual(workspace, before, label + ' marker and source record must remain unchanged');
}
const real = distraction('real');
const unknown = { id: 'unknown', name: 'Unclassified activity', status: 'finished', segments: [{ start: now - 1800000, end: now - 600000 }] };
const examples = markers.map(([label, marker]) => distraction(label, marker));
const workout = (id, marker = {}) => ({ id, type: 'Gym', date, minutes: 45, ...marker });
const meal = (id, marker = {}) => ({ id, name: 'Lunch', date, ...marker });
const plan = (id, marker = {}) => ({ id, name: 'Review', status: 'planned', startAt: now - 1800000, endAt: now + 1800000, ...marker });
const workspace = { sessions: [real, unknown, ...examples], workouts: [workout('real'), ...markers.map(([name, marker]) => workout(name, marker))], meals: [meal('real'), ...markers.map(([name, marker]) => meal(name, marker))], schedule: [plan('real'), ...markers.map(([name, marker]) => plan(name, marker))] };
const before = structuredClone(workspace), interruptions = suite.distraction(workspace, now, 7), lifestyle = suite.lifestyle(workspace, now, 7), planning = suite.planQuality(workspace, now, 7);
assert.equal(interruptions.count, 1, 'Only the explicitly recorded, non-example distraction counts');
assert.equal(interruptions.totalMs, 1800000, 'Raw recorded duration remains accurate');
assert.deepEqual(interruptions.rows.map(row => row.id), ['real']);
assert.match(interruptions.caveat, /Missing time.*never assumed/i);
assert.equal(lifestyle.workouts, 1); assert.equal(lifestyle.meals, 1);
assert.equal(planning.plans, 1); assert.equal(planning.confirmed, 0, 'An unlinked plan is not assumed completed');
assert.deepEqual(workspace, before, 'Calculations must not mutate any records');
console.log('PASS: marked examples are excluded from distraction, lifestyle and planning evidence');
