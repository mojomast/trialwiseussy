import * as vscode from 'vscode';
import { addOrReplaceCheckIn, analyzePlan } from './domain/analyzer';
import { createSamplePlan, safetyCheck } from './domain/designer';
import { DailyCheckIn, TrialPlan } from './domain/model';
import { renderDashboard } from './webview/dashboard';

const STATE_KEY = 'trialwise.currentPlan';

async function getPlan(context: vscode.ExtensionContext): Promise<TrialPlan> {
  const existing = context.globalState.get<TrialPlan>(STATE_KEY);
  if (existing) return existing;
  const plan = createSamplePlan();
  await context.globalState.update(STATE_KEY, plan);
  return plan;
}

async function savePlan(context: vscode.ExtensionContext, plan: TrialPlan): Promise<void> {
  await context.globalState.update(STATE_KEY, plan);
}

function openDashboard(context: vscode.ExtensionContext, plan: TrialPlan): void {
  const panel = vscode.window.createWebviewPanel('trialwiseDashboard', 'Trialwise Dashboard', vscode.ViewColumn.One, { enableScripts: true });
  panel.webview.html = renderDashboard(plan);
}

export function activate(context: vscode.ExtensionContext) {
  context.subscriptions.push(
    vscode.commands.registerCommand('trialwise.createSamplePlan', async () => {
      const plan = createSamplePlan();
      await savePlan(context, plan);
      const safety = safetyCheck(plan.intervention);
      vscode.window.showInformationMessage(`Trialwise sample plan created (${plan.periods.length} periods). ${safety.warnings.join(' ')}`.trim());
    }),
    vscode.commands.registerCommand('trialwise.openDashboard', async () => {
      const plan = await getPlan(context);
      openDashboard(context, plan);
    }),
    vscode.commands.registerCommand('trialwise.recordCheckIn', async () => {
      const plan = await getPlan(context);
      const date = await vscode.window.showInputBox({ prompt: 'Check-in date (YYYY-MM-DD)', value: plan.periods.flatMap(p => p.days).find(d => !plan.checkIns.some(c => c.date === d)) ?? plan.periods[0].days[0] });
      if (!date) return;
      const valueText = await vscode.window.showInputBox({ prompt: `Outcome value for ${plan.outcome.name} (${plan.outcome.unit})`, validateInput: v => Number.isFinite(Number(v)) ? undefined : 'Enter a number' });
      if (!valueText) return;
      const adherenceText = await vscode.window.showInputBox({ prompt: 'Adherence 0-1', value: '1', validateInput: v => Number(v) >= 0 && Number(v) <= 1 ? undefined : 'Enter a number from 0 to 1' });
      if (!adherenceText) return;
      const burdenText = await vscode.window.showInputBox({ prompt: 'Burden 0-10', value: '2', validateInput: v => Number(v) >= 0 && Number(v) <= 10 ? undefined : 'Enter a number from 0 to 10' });
      if (!burdenText) return;
      const confoundsText = await vscode.window.showInputBox({ prompt: 'Optional confound tags, comma-separated (illness, travel, deadline...)', value: '' });
      const checkIn: DailyCheckIn = {
        date,
        outcomeValue: Number(valueText),
        adherence: Number(adherenceText),
        burden: Number(burdenText),
        confidence: 0.8,
        confounds: (confoundsText ?? '').split(',').map(s => s.trim()).filter(Boolean).map(tag => ({ tag, severity: 2 as const }))
      };
      try {
        const updated = addOrReplaceCheckIn(plan, checkIn);
        await savePlan(context, updated);
        vscode.window.showInformationMessage(`Recorded Trialwise check-in for ${date}.`);
      } catch (error) {
        vscode.window.showErrorMessage(error instanceof Error ? error.message : String(error));
      }
    }),
    vscode.commands.registerCommand('trialwise.analyzeCurrentExperiment', async () => {
      const plan = await getPlan(context);
      const report = analyzePlan(plan);
      await vscode.window.showInformationMessage(report.memo, 'Open Dashboard').then(choice => {
        if (choice === 'Open Dashboard') openDashboard(context, plan);
      });
    })
  );
}

export function deactivate() {}
