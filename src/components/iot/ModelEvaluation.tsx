import { FlowPrediction, ResearchBenchmarks } from './ResearchEvaluation';
import { useState } from 'react';
import { useReplayCatalog } from './ReplayProvider';
import { useLiveSnapshot } from '@/hooks/use-live-snapshot';

function PrivateModelStatus() {
  const { data, error, isLoading } = useLiveSnapshot();
  const model = data?.admin.modelStatus;

  return (
    <>
      {isLoading && <p role="status" className="text-sm text-muted-foreground">Loading model status…</p>}
      {error && <p role="alert" className="text-sm text-destructive">Model status could not be refreshed.</p>}
      {model && (
        <dl className="grid gap-4 border bg-[#F1F3F6] p-4 text-sm sm:grid-cols-3">
          <div><dt className="text-muted-foreground">Anomaly detector</dt><dd className="mt-1 font-semibold">{model.anomalyDetectorTrained ? 'Trained' : 'Untrained'}</dd></div>
          <div><dt className="text-muted-foreground">Friction predictor</dt><dd className="mt-1 font-semibold">{model.frictionPredictorTrained ? 'Trained' : 'Untrained'}</dd></div>
          <div><dt className="text-muted-foreground">Last retrained</dt><dd className="mt-1 font-semibold">{model.lastRetrainedAt ? new Date(model.lastRetrainedAt).toLocaleString() : 'Unavailable'}</dd></div>
        </dl>
      )}
    </>
  );
}

export function ModelEvaluation({ demoMode }: { demoMode: boolean }) {
  const { datasets } = useReplayCatalog();
  const [groupBy, setGroupBy] = useState<'dataset' | 'model'>('dataset');
  // Only compare rows with explicit labels and predictions attributed to a model.
  const groups = new Map<string, { display: string; samples: number; correct: number }>();
  for (const dataset of datasets) {
    for (const event of dataset.events) {
      if (!event.ml_prediction || !event.model_id) continue;
      const key = JSON.stringify([dataset.id, event.model_id]);
      const display = groupBy === 'dataset'
        ? dataset.name + ' / ' + event.model_id : event.model_id + ' / ' + dataset.name;
      const result = groups.get(key) ?? { display, samples: 0, correct: 0 };
      result.samples += 1;
      if (event.label === event.ml_prediction) result.correct += 1;
      groups.set(key, result);
    }
  }

  return (
    <section className="space-y-4" aria-labelledby="model-status-title">
      <h2 id="model-status-title" className="font-semibold">Model status</h2>
      {demoMode
        ? <p className="text-sm text-muted-foreground">Live model status is available in the private workspace. You can compare predictions from files imported in Dataset Replay.</p>
        : <PrivateModelStatus />}
      <ResearchBenchmarks />
      {!demoMode && <FlowPrediction />}
      <div className="rounded-sm border p-4">
        <h2 className="font-semibold">Dataset evaluation</h2>
        <p className="mt-1 text-sm text-muted-foreground">Compare imported predictions that include a model ID and a matching dataset label.</p>
        <label className="mt-3 block text-sm">Compare by
          <select className="ml-2 rounded-sm border bg-white px-2 py-1" value={groupBy}
            onChange={(event) => setGroupBy(event.target.value === 'model' ? 'model' : 'dataset')}>
            <option value="dataset">Dataset</option>
            <option value="model">Model</option>
          </select>
        </label>
        {groups.size ? (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-secondary"><tr>
                <th scope="col" className="p-2">{groupBy === 'dataset' ? 'Dataset / model' : 'Model / dataset'}</th>
                <th scope="col" className="p-2">Matched rows</th><th scope="col" className="p-2">Accuracy on matched rows</th>
              </tr></thead>
              <tbody className="divide-y">{Array.from(groups, ([key, result]) => <tr key={key}>
                <th scope="row" className="p-2 font-medium">{result.display}</th><td className="p-2">{result.samples}</td>
                <td className="p-2">{(100 * result.correct / result.samples).toFixed(1)}%</td>
              </tr>)}</tbody>
            </table>
          </div>
        ) : <p className="mt-3 text-sm text-muted-foreground">No matched predictions available.</p>}
      </div>
    </section>
  );
}
