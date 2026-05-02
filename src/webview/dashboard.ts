import { AnalysisReport, TrialPlan } from '../domain/model';
import { analyzePlan } from '../domain/analyzer';

function esc(value: unknown): string {
  return String(value).replace(/[&<>'"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[ch] ?? ch));
}

export function renderDashboard(plan: TrialPlan, report: AnalysisReport = analyzePlan(plan)): string {
  const timeline = plan.periods.map(p => {
    const cls = p.condition;
    return `<div class="period ${cls}"><strong>${esc(p.label)}</strong><span>${esc(p.condition)}</span><small>${esc(p.startDate)} → ${esc(p.endDate)}</small>${p.washout ? '<em>Washout buffer</em>' : ''}</div>`;
  }).join('');
  const rows = report.periodSummaries.map(s => `<tr><td>${esc(s.label)}</td><td>${esc(s.condition)}</td><td>${s.mean ?? '—'}</td><td>${s.adherence ?? '—'}</td><td>${s.confoundBurden}</td><td>${s.n}</td></tr>`).join('');
  const caveats = report.caveats.length ? report.caveats.map(c => `<li>${esc(c)}</li>`).join('') : '<li>No major caveats against the precommitted rule.</li>';
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Trialwise Dashboard</title>
<style>
  body { font-family: var(--vscode-font-family, system-ui, sans-serif); color: var(--vscode-foreground); background: var(--vscode-editor-background); margin: 24px; }
  .hero { border: 1px solid var(--vscode-panel-border); border-radius: 12px; padding: 18px; background: color-mix(in srgb, var(--vscode-editor-background), var(--vscode-button-background) 8%); }
  .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 12px; margin: 18px 0; }
  .card, .period { border: 1px solid var(--vscode-panel-border); border-radius: 10px; padding: 12px; }
  .metric { font-size: 1.8rem; font-weight: 700; }
  .timeline { display: flex; gap: 8px; overflow-x: auto; padding-bottom: 8px; }
  .period { min-width: 150px; display: grid; gap: 6px; }
  .baseline { border-top: 5px solid #579ddb; }
  .intervention { border-top: 5px solid #74b566; }
  .washout { border-top: 5px solid #d7aa4b; opacity: .9; }
  table { border-collapse: collapse; width: 100%; margin-top: 12px; }
  th, td { border: 1px solid var(--vscode-panel-border); padding: 8px; text-align: left; }
  button { background: var(--vscode-button-background); color: var(--vscode-button-foreground); border: 0; border-radius: 6px; padding: 8px 10px; cursor: pointer; }
  pre { white-space: pre-wrap; background: var(--vscode-textCodeBlock-background); padding: 12px; border-radius: 8px; }
</style>
</head>
<body>
<section class="hero">
  <h1>${esc(plan.question.title)}</h1>
  <p>${esc(plan.question.question)}</p>
  <p><strong>Intervention:</strong> ${esc(plan.intervention.description)}</p>
</section>
<section class="grid">
  <div class="card"><div>Recommendation</div><div class="metric">${esc(report.recommendation.toUpperCase())}</div></div>
  <div class="card"><div>Delta</div><div class="metric">${report.delta ?? '—'}</div><small>${esc(plan.outcome.unit)}</small></div>
  <div class="card"><div>Confidence</div><div class="metric">${Math.round(report.confidence * 100)}%</div></div>
  <div class="card"><div>Adherence</div><div class="metric">${Math.round(report.adherence * 100)}%</div></div>
</section>
<h2>Timeline</h2>
<div class="timeline">${timeline}</div>
<h2>Period summaries</h2>
<table><thead><tr><th>Period</th><th>Condition</th><th>Mean</th><th>Adherence</th><th>Confound burden</th><th>n</th></tr></thead><tbody>${rows}</tbody></table>
<h2>Decision memo</h2>
<pre>${esc(report.memo)}</pre>
<h2>Caveats</h2>
<ul>${caveats}</ul>
<button id="toggle">Show stored JSON</button>
<pre id="json" hidden>${esc(JSON.stringify({ plan, report }, null, 2))}</pre>
<script>
  document.getElementById('toggle').addEventListener('click', () => {
    const el = document.getElementById('json');
    el.hidden = !el.hidden;
  });
</script>
</body>
</html>`;
}
