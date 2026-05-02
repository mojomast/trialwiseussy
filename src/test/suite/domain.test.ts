import * as assert from 'assert';
import { addOrReplaceCheckIn, analyzePlan, summarizePeriods } from '../../domain/analyzer';
import { createSamplePlan, generateSchedule, safetyCheck } from '../../domain/designer';
import { DailyCheckIn, TrialPlan } from '../../domain/model';

function fill(plan: TrialPlan, baselineValue: number, interventionValue: number): TrialPlan {
  const checkIns: DailyCheckIn[] = [];
  for (const p of plan.periods) {
    if (p.condition === 'washout') continue;
    for (const d of p.days) {
      checkIns.push({
        date: d,
        outcomeValue: p.condition === 'baseline' ? baselineValue : interventionValue,
        adherence: p.condition === 'intervention' ? 1 : 0,
        burden: p.condition === 'intervention' ? 2 : 0,
        confidence: 0.9,
        confounds: []
      });
    }
  }
  return { ...plan, checkIns };
}

suite('Trialwise domain logic', () => {
  test('generates AB schedule with baseline then intervention', () => {
    const periods = generateSchedule({ template: 'AB', startDate: '2026-01-01', phaseLengthDays: 2, washoutDays: 0 });
    assert.strictEqual(periods.length, 2);
    assert.deepStrictEqual(periods.map(p => p.condition), ['baseline', 'intervention']);
    assert.strictEqual(periods[0].startDate, '2026-01-01');
    assert.strictEqual(periods[1].startDate, '2026-01-03');
  });

  test('generates BA schedule with intervention first', () => {
    const periods = generateSchedule({ template: 'BA', startDate: '2026-01-01', phaseLengthDays: 1, washoutDays: 0 });
    assert.deepStrictEqual(periods.map(p => p.condition), ['intervention', 'baseline']);
  });

  test('inserts washout periods between ABAB phases', () => {
    const periods = generateSchedule({ template: 'ABAB', startDate: '2026-01-01', phaseLengthDays: 2, washoutDays: 1 });
    assert.strictEqual(periods.length, 7);
    assert.strictEqual(periods.filter(p => p.washout).length, 3);
    assert.strictEqual(periods[1].condition, 'washout');
  });

  test('randomized crossover is deterministic with a seed', () => {
    const a = generateSchedule({ template: 'randomized-crossover', startDate: '2026-01-01', phaseLengthDays: 1, washoutDays: 0, randomSeed: 42, randomizationAllowed: true });
    const b = generateSchedule({ template: 'randomized-crossover', startDate: '2026-01-01', phaseLengthDays: 1, washoutDays: 0, randomSeed: 42, randomizationAllowed: true });
    assert.deepStrictEqual(a.map(p => p.condition), b.map(p => p.condition));
  });

  test('safety check blocks non-reversible and medical interventions', () => {
    const result = safetyCheck({ description: 'Change medication dose', category: 'medication', reversible: false, lowRisk: false, carryoverExpected: true, burdenLimit: 3 });
    assert.strictEqual(result.ok, false);
    assert.ok(result.blockedReasons.length >= 3);
    assert.ok(result.warnings.some(w => w.includes('Carryover')));
  });

  test('summarizes period means from daily check-ins', () => {
    const plan = fill(createSamplePlan('2026-01-01'), 5, 7);
    const summaries = summarizePeriods(plan);
    assert.strictEqual(summaries.find(s => s.condition === 'baseline')?.mean, 5);
    assert.strictEqual(summaries.find(s => s.condition === 'intervention')?.mean, 7);
  });

  test('analyzer recommends keep for clear useful improvement', () => {
    const report = analyzePlan(fill(createSamplePlan('2026-01-01'), 5, 7));
    assert.strictEqual(report.delta, 2);
    assert.strictEqual(report.recommendation, 'keep');
    assert.ok(report.confidence >= 0.65);
  });

  test('analyzer recommends reject for no useful improvement', () => {
    const report = analyzePlan(fill(createSamplePlan('2026-01-01'), 6, 6));
    assert.strictEqual(report.delta, 0);
    assert.strictEqual(report.recommendation, 'reject');
  });

  test('analyzer is conservative with low adherence', () => {
    const plan = fill(createSamplePlan('2026-01-01'), 5, 8);
    const lowAdherence = { ...plan, checkIns: plan.checkIns.map(c => ({ ...c, adherence: c.adherence === 0 ? 0 : 0.3 })) };
    const report = analyzePlan(lowAdherence);
    assert.notStrictEqual(report.recommendation, 'keep');
    assert.ok(report.caveats.some(c => c.includes('adherence')));
  });

  test('addOrReplaceCheckIn stores one entry per scheduled date', () => {
    const plan = createSamplePlan('2026-01-01');
    const date = plan.periods[0].days[0];
    const first = addOrReplaceCheckIn(plan, { date, outcomeValue: 4, adherence: 1, burden: 1, confidence: 1, confounds: [] });
    const second = addOrReplaceCheckIn(first, { date, outcomeValue: 6, adherence: 1, burden: 1, confidence: 1, confounds: [] });
    assert.strictEqual(second.checkIns.length, 1);
    assert.strictEqual(second.checkIns[0].outcomeValue, 6);
  });
});
