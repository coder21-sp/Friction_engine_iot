import { useLiveSnapshot } from '@/hooks/use-live-snapshot';

export function ModelEvaluation() {
  const { data, error, isLoading } = useLiveSnapshot();
  const model = data?.admin.modelStatus;

  return (
    <section className="space-y-4" aria-labelledby="model-status-title">
      <h2 id="model-status-title" className="font-semibold">Model status</h2>
      {isLoading && <p role="status" className="text-sm text-muted-foreground">Loading model status…</p>}
      {error && <p role="alert" className="text-sm text-destructive">Model status could not be refreshed.</p>}
      {model && (
        <dl className="grid gap-4 border bg-[#F1F3F6] p-4 text-sm sm:grid-cols-3">
          <div><dt className="text-muted-foreground">Anomaly detector</dt><dd className="mt-1 font-semibold">{model.anomalyDetectorTrained ? 'Trained' : 'Untrained'}</dd></div>
          <div><dt className="text-muted-foreground">Friction predictor</dt><dd className="mt-1 font-semibold">{model.frictionPredictorTrained ? 'Trained' : 'Untrained'}</dd></div>
          <div><dt className="text-muted-foreground">Last retrained</dt><dd className="mt-1 font-semibold">{model.lastRetrainedAt ? new Date(model.lastRetrainedAt).toLocaleString() : 'Unavailable'}</dd></div>
        </dl>
      )}
      <div className="rounded-sm border p-4">
        <h2 className="font-semibold">Dataset evaluation</h2>
        <p className="mt-1 text-sm text-muted-foreground">The backend currently reports model status. Evaluation metrics require predictions matched to dataset labels.</p>
      </div>
    </section>
  );
}
