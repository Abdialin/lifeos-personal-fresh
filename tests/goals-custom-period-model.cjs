'use strict';
// Civil-day periods are user-defined and must not inherit weekly assumptions.
const assert = require('node:assert/strict');
const model = require('../personal_progress.js');
const goal = { name: 'Study', category: 'sessions', match: 'Study', unit: 'hours', target: 3,
  goalPeriodV1: 'custom', goalPeriodDaysV1: 3, goalPeriodAnchorV1: '2026-03-27' };
const t = text => new Date(text).getTime();
const state = model.goalPeriodState(goal);
assert.deepEqual(state, { ok: true, period: 'custom', days: 3, anchor: '2026-03-27' });
assert.deepEqual(model.localGoalPeriodForGoal(goal, t('2026-03-28T12:00:00')), {
  start: t('2026-03-27T00:00:00'), end: t('2026-03-30T00:00:00')
});
assert.equal(model.localGoalPeriodForGoal(goal, t('2026-03-26T23:59:59')), null,
  'A custom goal does not invent periods before its chosen anchor');
assert.equal(model.localGoalPeriodForGoal(goal, t('2026-03-28T12:00:00'), -1), null);
assert.deepEqual(model.localGoalPeriodForGoal(goal, t('2026-03-30T12:00:00'), -1), {
  start: t('2026-03-27T00:00:00'), end: t('2026-03-30T00:00:00')
});
const range = model.localGoalPeriodForGoal(goal, t('2026-03-28T12:00:00'));
assert.equal(model.goalPace(goal, {value: 1, records: 1, periodStart: range.start, periodEnd: range.end}, t('2026-03-28T12:00:00')).code, 'below_pace');
assert.equal(model.goalPace(goal, {value: 2, records: 1, periodStart: range.start, periodEnd: range.end}, t('2026-03-28T12:00:00')).code, 'on_pace');
for (const bad of [
  {...goal, goalPeriodDaysV1: 0}, {...goal, goalPeriodDaysV1: 1}, {...goal, goalPeriodDaysV1: 367},
  {...goal, goalPeriodDaysV1: 2.5}, {...goal, goalPeriodDaysV1: '3'},
  {...goal, goalPeriodAnchorV1: '2026-02-30'}, {...goal, goalPeriodAnchorV1: ''},
  {...goal, goalPeriodV1: 'weekly'}
]) assert.equal(model.goalPeriodState(bad).ok, false, 'Malformed or inconsistent custom settings require review');
assert.deepEqual(model.goalPeriodState({}), {ok: true, period: 'weekly'});
const snap = model.goalRuleSnapshot(goal);
assert.equal(snap.goalPeriodDaysV1, 3);
assert.equal(snap.goalPeriodAnchorV1, '2026-03-27');
const thresholdGoal={...goal,goalMilestonesV1:[{id:'m',title:'Two hours',completed:false,thresholdV1:{value:2,rule:snap}}]};
assert.equal(model.goalMilestoneProgress(thresholdGoal,thresholdGoal.goalMilestonesV1[0],{value:2,records:1,periodStart:range.start,periodEnd:range.end},t('2026-03-28T12:00:00')).code,'recorded_reached');
const changedRule={...thresholdGoal,goalPeriodDaysV1:4};
assert.equal(model.goalMilestoneProgress(changedRule,changedRule.goalMilestonesV1[0],{value:2,records:1,periodStart:range.start,periodEnd:range.end},t('2026-03-28T12:00:00')).code,'review','A milestone retains its original custom period');
const previousTZ = process.env.TZ;
try {
  process.env.TZ = 'Europe/Stockholm';
  const dst = model.localGoalPeriodForGoal(goal, t('2026-03-28T12:00:00'));
  assert.equal(dst.end - dst.start, 71 * 3600000, 'Three local dates spanning spring DST contain 71 hours');
  const autumn = {...goal, goalPeriodAnchorV1:'2026-10-23'};
  const fall = model.localGoalPeriodForGoal(autumn, t('2026-10-24T12:00:00'));
  assert.equal(fall.end - fall.start, 73 * 3600000, 'Three local dates spanning autumn DST contain 73 hours');
  process.env.TZ = 'Pacific/Apia';
  assert.equal(model.goalPeriodState({goalPeriodV1:'custom',goalPeriodDaysV1:2,goalPeriodAnchorV1:'2011-12-30'}).ok, false,
    'A skipped local anchor date is not silently moved');
  assert.equal(model.localGoalPeriodForGoal({goalPeriodV1:'custom',goalPeriodDaysV1:3,goalPeriodAnchorV1:'2011-12-29'}, t('2011-12-29T12:00:00')), null,
    'A skipped civil date inside the interval needs review');
} finally {
  if (previousTZ === undefined) delete process.env.TZ; else process.env.TZ = previousTZ;
}
console.log('PASS: custom goal periods respect explicit anchors, civil days, DST and invalid saved rules');
