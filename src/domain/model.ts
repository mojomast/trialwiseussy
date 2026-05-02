export type Condition = 'baseline' | 'intervention' | 'washout';
export type TemplateType = 'AB' | 'BA' | 'ABAB' | 'randomized-crossover';
export type DirectionBetter = 'higher' | 'lower';
export type Recommendation = 'keep' | 'reject' | 'repeat' | 'inconclusive';

export interface RoutineExperimentQuestion {
  title: string;
  question: string;
  category: string;
  safetyNotes: string;
  stopConditions: string[];
}

export interface OutcomeMetric {
  name: string;
  unit: string;
  directionBetter: DirectionBetter;
  minimumUsefulDifference: number;
}

export interface Intervention {
  description: string;
  category: string;
  reversible: boolean;
  lowRisk: boolean;
  carryoverExpected: boolean;
  burdenLimit: number;
}

export interface Period {
  id: string;
  label: string;
  condition: Condition;
  startDate: string;
  endDate: string;
  days: string[];
  washout: boolean;
  sequenceIndex: number;
}

export interface Confound {
  tag: string;
  severity: 1 | 2 | 3;
  note?: string;
}

export interface DailyCheckIn {
  date: string;
  outcomeValue: number;
  adherence: number;
  burden: number;
  confidence: number;
  confounds: Confound[];
  notes?: string;
}

export interface DecisionRule {
  keepThreshold: number;
  rejectThreshold?: number;
  maximumAverageBurden: number;
  minimumAdherence: number;
  maximumConfoundBurden: number;
}

export interface TrialPlan {
  id: string;
  createdAt: string;
  question: RoutineExperimentQuestion;
  outcome: OutcomeMetric;
  intervention: Intervention;
  periods: Period[];
  decisionRule: DecisionRule;
  checkIns: DailyCheckIn[];
}

export interface PeriodSummary {
  periodId: string;
  label: string;
  condition: Condition;
  mean: number | null;
  adherence: number | null;
  burden: number | null;
  confoundBurden: number;
  n: number;
}

export interface AnalysisReport {
  planId: string;
  periodSummaries: PeriodSummary[];
  baselineMean: number | null;
  interventionMean: number | null;
  delta: number | null;
  adherence: number;
  averageBurden: number;
  confoundBurden: number;
  confidence: number;
  recommendation: Recommendation;
  memo: string;
  caveats: string[];
}
