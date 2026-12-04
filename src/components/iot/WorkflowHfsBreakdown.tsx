import { useState } from 'react';
import { useLiveSnapshot } from '@/hooks/use-live-snapshot';

const percent = new Intl.NumberFormat(undefined, { style: 'percent', maximumFractionDigits: 2 });

export function WorkflowHfsBreakdown() {
  const { data, error, isLoading } = useLiveSnapshot();
  const [stepId, setStepId] = useState('');
  const steps = data?.workflows.flatMap((workflow) =>
    workflow.steps.map((step) => ({ ...step, displayName: `${workflow.name} / ${step.name}` }))) ?? [];
  const step = steps.find((item) => item.id === stepId) ?? steps[0];
  const metric = step?.current;
  // Match calculate_friction_score in ai-service/live_runtime.py. These are
  // display-only contributions; the displayed total is the reported score.
  const terms = step && metric ? [
    { name: 'Time overrun', formula: 'max(0, (average − expected) / max(expected, 1))', raw: `${metric.avgTime} s / ${step.expectedTimeSeconds} s`, normalized: Math.max(0, (metric.avgTime - step.expectedTimeSeconds) / Math.max(step.expectedTimeSeconds, 1)), weight: 0.25 },
    { name: 'Retries', formula: 'min(retries / 10, 1)', raw: metric.retries, normalized: Math.min(metric.retries / 10, 1), weight: 0.20 },
    { name: 'Idle time', formula: 'min(idle seconds / 60, 1)', raw: `${metric.idleTime} s`, normalized: Math.min(metric.idleTime / 60, 1), weight: 0.20 },
    { name: 'Back navigation', formula: 'min(back navigations / 5, 1)', raw: metric.backNav, normalized: Math.min(metric.backNav / 5, 1), weight: 0.15 },
    { name: 'Drop-off rate', formula: 'min(drop-off rate, 1)', raw: percent.format(metric.dropOffRate), normalized: Math.min(metric.dropOffRate, 1), weight: 0.20 },
  ] : [];

  return (
    <section className="space-y-3 rounded-sm border p-4">
      <h2 className="font-semibold">Workflow HFS contributions</h2>
      <p className="text-sm text-muted-foreground">HFS is the weighted sum of the normalized inputs, capped at 1. The rows use the selected step’s latest backend metrics.</p>
      {isLoading && <p role="status" className="text-sm">Loading workflow metrics…</p>}
      {error && <p role="alert" className="text-sm text-destructive">Workflow metrics could not be refreshed.</p>}
      {step && metric && <>
        <label className="block text-sm">
          Workflow step
          <select className="mt-1 block max-w-full rounded-sm border bg-white p-2"
            value={step.id} onChange={(event) => setStepId(event.target.value)}>
            {steps.map((item) => <option key={item.id} value={item.id}>{item.displayName}</option>)}
          </select>
        </label>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[750px] text-left text-sm">
            <thead className="bg-secondary"><tr>
              {['Input', 'Normalization', 'Observed', 'Normalized', 'Weight', 'Contribution'].map((label) =>
                <th scope="col" className="px-3 py-2" key={label}>{label}</th>)}
            </tr></thead>
            <tbody className="divide-y">
              {terms.map((term) => <tr key={term.name}>
                <th scope="row" className="px-3 py-2 font-medium">{term.name}</th>
                <td className="px-3 py-2">{term.formula}</td>
                <td className="px-3 py-2 tabular-nums">{term.raw}</td>
                <td className="px-3 py-2 tabular-nums">{term.normalized.toFixed(4)}</td>
                <td className="px-3 py-2">{percent.format(term.weight)}</td>
                <td className="px-3 py-2 tabular-nums">{(term.normalized * term.weight).toFixed(4)}</td>
              </tr>)}
            </tbody>
          </table>
        </div>
        <p className="text-sm font-semibold">Reported HFS {metric.frictionScore.toFixed(4)} / 1</p>
      </>}
      {!step && !error && !isLoading && <p className="text-sm text-muted-foreground">No workflow step metrics are available.</p>}
    </section>
  );
}
