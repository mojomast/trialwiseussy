# Trialwise

Trialwise is a VS Code extension for planning and reviewing small, safe, reversible **N-of-1 crossover experiments** for personal routines. It helps you turn questions like “does an earlier caffeine cutoff improve my sleep?” into a bounded experiment with baseline periods, intervention periods, washout buffers, daily check-ins, and a conservative precommitted decision memo.

> Trialwise is for low-risk lifestyle and workflow routines only. It is not medical advice and intentionally blocks medical, medication, supplement-dosage, or non-reversible interventions.

## Why it exists

People constantly run informal experiments on themselves: less coffee, a new bedtime, a different breakfast, a standing-desk interval, a magnesium supplement, a writing block, or a commute change. Most of those experiments are confounded and forgotten. Trialwise borrows from N-of-1 crossover design to make personal experiments safer, smaller, and easier to interpret.

## Features

- Domain model for routine experiment questions, outcome metrics, interventions, periods, daily check-ins, confounds, and decision rules.
- Trial designer for AB, BA, ABAB, and seeded randomized crossover schedules with washout days.
- Safety and reversibility checks that block high-risk or medical/medication-style interventions.
- Analyzer for period means, useful-direction deltas, adherence, burden, confound burden, confidence, and keep/reject/repeat/inconclusive recommendations.
- Webview dashboard showing the experiment timeline, washout buffers, confidence, decision memo, caveats, and JSON details.
- VS Code commands backed by `ExtensionContext.globalState` (Memento), not files or SQLite.

## Commands

After installing the extension, open the command palette and run:

- `Trialwise: Create Sample Plan` — stores a sample caffeine-cutoff experiment in VS Code global state.
- `Trialwise: Open Dashboard` — opens a webview report for the current experiment.
- `Trialwise: Record Check-In` — records a sample daily observation for demonstration/testing.
- `Trialwise: Analyze Current Experiment` — computes a conservative recommendation and shows the decision memo.

## Development install

```bash
npm install
npm run compile
npm test
```

To run in VS Code during development, open this folder and use the extension host launch configuration or package the extension with your preferred VS Code extension tooling.

## Architecture

```text
src/domain/model.ts       Core data types and sample plan/check-in helpers
src/domain/designer.ts    AB, BA, ABAB, and randomized crossover schedule generation
src/domain/analyzer.ts    Period summaries, adherence/confound scoring, recommendations
src/webview/dashboard.ts  HTML dashboard renderer for timeline + decision memo
src/extension.ts          VS Code command registration and Memento persistence
src/test/suite/*.test.ts  Pure TypeScript Mocha tests; no Electron launch required
```

## Test command

```bash
npm test
```

Current verification: **11 passing tests** covering schedule generation, washout insertion, deterministic randomization, safety blocking, period summaries, recommendation logic, low-adherence conservatism, and check-in replacement.

## Safety scope

Trialwise is intentionally conservative. It is designed for reversible routines such as timing, workspace setup, journaling, practice blocks, or caffeine timing. It should not be used to decide medication changes, medical treatments, supplement dosage, sleep deprivation, risky diets, or anything that could cause harm without a qualified professional.
