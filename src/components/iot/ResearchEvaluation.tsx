import { useState } from 'react';
import network from '../../../research/advanced/output/network_results.json';
import cic from '../../../research/advanced/output/cic_results.json';

const names: Record<string, string> = { ton: 'TON_IoT', iot23: 'IoT-23' };
const rows = [
  ...Object.entries(network.runs).flatMap(([fit, tests]) => Object.entries(tests).map(([dataset, result]) => {
    const [source, model] = fit.split('/');
    return { fit: names[source], model, dataset: names[dataset], metrics: result.all };
  })),
  ...Object.entries(cic.runs).flatMap(([configuration, run]) => Object.entries(run.models).map(([model, result]) =>
    ({ fit: 'CICIoT2023 · ' + configuration, model, dataset: 'CICIoT2023', metrics: result.all }))),
];

export function ResearchBenchmarks() {
  return <details className="rounded-sm border p-4 text-sm">
    <summary className="cursor-pointer font-semibold">Published research benchmarks</summary>
    <p className="my-3 text-muted-foreground">647,209 source records across three datasets. TON_IoT was split by IP pair and IoT-23 by capture. CICIoT2023 used separate derivative shards with a different feature schema.</p>
    <div className="overflow-x-auto"><table className="w-full text-left">
      <thead className="bg-secondary"><tr>{['Training dataset', 'Model', 'Test dataset', 'Test rows', 'Balanced accuracy', 'False positive rate', 'F1'].map(title => <th className="p-2" key={title}>{title}</th>)}</tr></thead>
      <tbody>{rows.map(({ fit, model, dataset, metrics }) => <tr className="border-b" key={[fit, model, dataset].join('/')}>
        {[fit, model, dataset, metrics.n.toLocaleString('en-US'), ...[metrics.balanced_accuracy, metrics.fpr, metrics.f1].map(v => (v * 100).toFixed(2) + '%')].map((cell, index) => <td className="p-2" key={index}>{cell}</td>)}
      </tr>)}</tbody></table></div>
  </details>;
}

type Prediction = {
  model: string; ml_prediction: string; technical_ml_score: number; hfs: number | null;
  hfs_source: string; combined_experimental_risk: number | null; logit_intercept: number;
  logit_contributions: Record<string, number>; missing_numeric: string[]; unknown_categories: string[];
};

export function FlowPrediction() {
  const [input, setInput] = useState('');
  const [result, setResult] = useState<Prediction | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    setResult(null);
    setError('');
    try {
      const response = await fetch('/api/iot/ml/predict', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: input });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Prediction failed.');
      setResult(data);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Prediction failed.');
    } finally { setBusy(false); }
  }

  return <details className="rounded-sm border p-4 text-sm">
    <summary className="cursor-pointer font-semibold">Score a network flow</summary>
    <p className="my-2">Enter a JSON object with a flow containing duration, src_bytes, dst_bytes, missed_bytes, src_pkts, src_ip_bytes, dst_pkts, dst_ip_bytes, proto, service and conn_state. Numeric observations can be null. At least one must be present.</p>
    <p className="mb-2 text-muted-foreground">For HFS, supply workflow (avgTime, retries, idleTime, backNav, dropOffRate), expected_time, and workflow_source (measured or simulated).</p>
    <label className="block">Inference request<textarea className="block w-full border p-2 font-mono" rows={4} disabled={busy} value={input} onChange={event => { setInput(event.target.value); setResult(null); setError(''); }} /></label>
    <button className="my-2 rounded-sm border px-3 py-2 text-primary" disabled={busy || !input.trim()} onClick={submit}>{busy ? 'Scoring…' : 'Run prediction'}</button>
    {error && <p role="alert">{error}</p>}
    {result && <div aria-live="polite"><dl className="grid grid-cols-2 gap-2">
      {Object.entries({ Model: result.model, 'ML prediction': result.ml_prediction, 'Technical score (uncalibrated)': result.technical_ml_score.toFixed(2), HFS: result.hfs?.toFixed(2) ?? 'Unavailable', 'HFS source': result.hfs_source.replace('_', ' '), 'Combined risk': result.combined_experimental_risk?.toFixed(2) ?? 'Unavailable' }).map(([key,value]) => <div key={key}><dt className="text-muted-foreground">{key}</dt><dd>{value}</dd></div>)}
    </dl><details className="mt-3"><summary>Feature contributions (log-odds)</summary>
      <p>Intercept {result.logit_intercept.toFixed(4)}</p>
      {Object.entries(result.logit_contributions).map(([key,value]) => <p key={key}>{key} {value.toFixed(4)}</p>)}
      <p>Median-imputed features: {result.missing_numeric.join(', ') || 'None'}</p>
      <p>Unknown categories: {result.unknown_categories.join(', ') || 'None'}</p>
    </details></div>}
  </details>;
}
