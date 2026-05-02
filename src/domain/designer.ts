import { Intervention, Period, TemplateType, TrialPlan } from './model';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export interface DesignOptions {
  template: TemplateType;
  startDate: string;
  phaseLengthDays: number;
  washoutDays: number;
  randomSeed?: number;
  randomizationAllowed?: boolean;
}

export interface SafetyResult {
  ok: boolean;
  warnings: string[];
  blockedReasons: string[];
}

export function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * MS_PER_DAY);
}

function mulberry32(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t += 0x6D2B79F5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

export function safetyCheck(intervention: Intervention): SafetyResult {
  const warnings: string[] = [];
  const blockedReasons: string[] = [];
  const medicalWords = /medicat|dose|drug|insulin|antidepress|blood pressure|diagnos|treat/i;
  if (!intervention.lowRisk) blockedReasons.push('Intervention is not marked low risk.');
  if (!intervention.reversible) blockedReasons.push('Intervention is not marked reversible.');
  if (medicalWords.test(intervention.description) || medicalWords.test(intervention.category)) {
    blockedReasons.push('Medical or medication changes are outside Trialwise scope.');
  }
  if (intervention.carryoverExpected) warnings.push('Carryover expected: include washout days and interpret conservatively.');
  if (intervention.burdenLimit > 7) warnings.push('High acceptable burden may make a keep decision less useful.');
  return { ok: blockedReasons.length === 0, warnings, blockedReasons };
}

function sequenceFor(options: DesignOptions): Array<'A' | 'B'> {
  switch (options.template) {
    case 'AB': return ['A', 'B'];
    case 'BA': return ['B', 'A'];
    case 'ABAB': return ['A', 'B', 'A', 'B'];
    case 'randomized-crossover': {
      if (!options.randomizationAllowed) return ['A', 'B'];
      const rand = mulberry32(options.randomSeed ?? 171);
      return rand() < 0.5 ? ['A', 'B'] : ['B', 'A'];
    }
  }
}

export function generateSchedule(options: DesignOptions): Period[] {
  if (options.phaseLengthDays < 1) throw new Error('phaseLengthDays must be at least 1');
  if (options.washoutDays < 0) throw new Error('washoutDays cannot be negative');
  const sequence = sequenceFor(options);
  const periods: Period[] = [];
  let cursor = new Date(`${options.startDate}T00:00:00.000Z`);
  let idx = 0;

  sequence.forEach((token, tokenIndex) => {
    const condition = token === 'A' ? 'baseline' : 'intervention';
    const days = Array.from({ length: options.phaseLengthDays }, (_, i) => isoDate(addDays(cursor, i)));
    periods.push({
      id: `p${idx + 1}`,
      label: `${token}${tokenIndex + 1}`,
      condition,
      startDate: days[0],
      endDate: days[days.length - 1],
      days,
      washout: false,
      sequenceIndex: idx++
    });
    cursor = addDays(cursor, options.phaseLengthDays);
    if (options.washoutDays > 0 && tokenIndex < sequence.length - 1) {
      const washDays = Array.from({ length: options.washoutDays }, (_, i) => isoDate(addDays(cursor, i)));
      periods.push({
        id: `p${idx + 1}`,
        label: `Washout ${tokenIndex + 1}`,
        condition: 'washout',
        startDate: washDays[0],
        endDate: washDays[washDays.length - 1],
        days: washDays,
        washout: true,
        sequenceIndex: idx++
      });
      cursor = addDays(cursor, options.washoutDays);
    }
  });
  return periods;
}

export function createSamplePlan(startDate = isoDate(new Date())): TrialPlan {
  const periods = generateSchedule({ template: 'ABAB', startDate, phaseLengthDays: 3, washoutDays: 1 });
  return {
    id: 'sample-trialwise-plan',
    createdAt: new Date(`${startDate}T00:00:00.000Z`).toISOString(),
    question: {
      title: 'Afternoon walk focus test',
      question: 'Does a 2 p.m. 15-minute walk improve late-afternoon focus enough to keep?',
      category: 'routine timing',
      safetyNotes: 'Low-risk walking route; skip for unsafe weather or pain.',
      stopConditions: ['pain', 'unsafe weather', 'illness']
    },
    outcome: { name: 'Late-afternoon focus', unit: '1-10 rating', directionBetter: 'higher', minimumUsefulDifference: 1 },
    intervention: {
      description: 'Take a 15-minute walk at 2 p.m.',
      category: 'work break',
      reversible: true,
      lowRisk: true,
      carryoverExpected: true,
      burdenLimit: 4
    },
    periods,
    decisionRule: { keepThreshold: 1, rejectThreshold: 0.2, maximumAverageBurden: 4, minimumAdherence: 0.75, maximumConfoundBurden: 0.35 },
    checkIns: []
  };
}
