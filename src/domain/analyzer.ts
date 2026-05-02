import { AnalysisReport, DailyCheckIn, DirectionBetter, Period, PeriodSummary, Recommendation, TrialPlan } from './model';

function mean(values: number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

function periodForDate(periods: Period[], date: string): Period | undefined {
  return periods.find(p => p.days.includes(date));
}

function confoundScore(checkIn: DailyCheckIn): number {
  return checkIn.confounds.reduce((sum, c) => sum + c.severity, 0);
}

export function summarizePeriods(plan: TrialPlan): PeriodSummary[] {
  return plan.periods.map(period => {
    const entries = plan.checkIns.filter(c => period.days.includes(c.date));
    return {
      periodId: period.id,
      label: period.label,
      condition: period.condition,
      mean: mean(entries.map(e => e.outcomeValue)),
      adherence: mean(entries.map(e => e.adherence)),
      burden: mean(entries.map(e => e.burden)),
      confoundBurden: period.days.length === 0 ? 0 : round(entries.reduce((s, e) => s + confoundScore(e), 0) / (period.days.length * 3)),
      n: entries.length
    };
  });
}

function adjustedDelta(baseline: number, intervention: number, direction: DirectionBetter): number {
  return direction === 'higher' ? intervention - baseline : baseline - intervention;
}

export function analyzePlan(plan: TrialPlan): AnalysisReport {
  const summaries = summarizePeriods(plan);
  const baselineEntries = plan.checkIns.filter(c => periodForDate(plan.periods, c.date)?.condition === 'baseline');
  const interventionEntries = plan.checkIns.filter(c => periodForDate(plan.periods, c.date)?.condition === 'intervention');
  const allScored = [...baselineEntries, ...interventionEntries];
  const baselineMean = mean(baselineEntries.map(e => e.outcomeValue));
  const interventionMean = mean(interventionEntries.map(e => e.outcomeValue));
  const rawDelta = baselineMean === null || interventionMean === null ? null : adjustedDelta(baselineMean, interventionMean, plan.outcome.directionBetter);
  const adherence = mean(interventionEntries.map(e => e.adherence)) ?? 0;
  const averageBurden = mean(interventionEntries.map(e => e.burden)) ?? 0;
  const plannedScoredDays = plan.periods.filter(p => p.condition !== 'washout').reduce((sum, p) => sum + p.days.length, 0);
  const missingness = plannedScoredDays === 0 ? 1 : 1 - allScored.length / plannedScoredDays;
  const confoundBurden = plannedScoredDays === 0 ? 0 : allScored.reduce((sum, e) => sum + confoundScore(e), 0) / (plannedScoredDays * 3);
  const caveats: string[] = [];
  if (baselineEntries.length === 0) caveats.push('No baseline check-ins recorded.');
  if (interventionEntries.length === 0) caveats.push('No intervention check-ins recorded.');
  if (missingness > 0.25) caveats.push('More than 25% of scored days are missing.');
  if (adherence < plan.decisionRule.minimumAdherence) caveats.push('Intervention adherence is below the precommitted minimum.');
  if (averageBurden > plan.decisionRule.maximumAverageBurden) caveats.push('Average burden exceeds the maximum acceptable burden.');
  if (confoundBurden > plan.decisionRule.maximumConfoundBurden) caveats.push('Confound burden is high; period effects may dominate.');

  let confidence = 1;
  confidence -= Math.min(0.35, missingness);
  confidence -= adherence < plan.decisionRule.minimumAdherence ? 0.25 : 0;
  confidence -= Math.min(0.3, confoundBurden);
  confidence -= rawDelta === null ? 0.4 : 0;
  confidence = Math.max(0, Math.min(1, confidence));

  let recommendation: Recommendation = 'inconclusive';
  if (rawDelta !== null && caveats.length === 0 && confidence >= 0.65) {
    if (rawDelta >= plan.decisionRule.keepThreshold) recommendation = 'keep';
    else if (plan.decisionRule.rejectThreshold !== undefined && rawDelta <= plan.decisionRule.rejectThreshold) recommendation = 'reject';
    else recommendation = 'repeat';
  } else if (rawDelta !== null && confidence >= 0.45 && rawDelta >= plan.decisionRule.keepThreshold) {
    recommendation = 'repeat';
  }

  const deltaText = rawDelta === null ? 'not computable yet' : `${round(rawDelta)} ${plan.outcome.unit}`;
  const memo = `Decision: ${recommendation}. Estimated useful-direction delta is ${deltaText}. Confidence ${round(confidence * 100)}%. Precommitted keep threshold: ${plan.decisionRule.keepThreshold} ${plan.outcome.unit}.`;
  return {
    planId: plan.id,
    periodSummaries: summaries.map(s => ({ ...s, mean: s.mean === null ? null : round(s.mean), adherence: s.adherence === null ? null : round(s.adherence), burden: s.burden === null ? null : round(s.burden) })),
    baselineMean: baselineMean === null ? null : round(baselineMean),
    interventionMean: interventionMean === null ? null : round(interventionMean),
    delta: rawDelta === null ? null : round(rawDelta),
    adherence: round(adherence),
    averageBurden: round(averageBurden),
    confoundBurden: round(confoundBurden),
    confidence: round(confidence),
    recommendation,
    memo,
    caveats
  };
}

export function addOrReplaceCheckIn(plan: TrialPlan, checkIn: DailyCheckIn): TrialPlan {
  const knownDate = plan.periods.some(p => p.days.includes(checkIn.date));
  if (!knownDate) throw new Error(`Date ${checkIn.date} is outside the experiment schedule`);
  const filtered = plan.checkIns.filter(c => c.date !== checkIn.date);
  return { ...plan, checkIns: [...filtered, checkIn].sort((a, b) => a.date.localeCompare(b.date)) };
}
