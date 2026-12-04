'use client';

import { useEffect, useState } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';

import { parseReplayDataset, type ReplayEvent } from '@/lib/replay-dataset';
import { SYNTHETIC_REPLAY_DATASET } from '@/lib/replay-sample';
import { useReplayCatalog } from './ReplayProvider';

const control = 'inline-flex items-center gap-2 rounded-sm border px-3 py-2 text-sm hover:bg-secondary disabled:opacity-50';
const input = 'mt-1 block w-full rounded-sm border bg-white px-2 py-1.5 text-sm';
const PAGE_SIZE = 25;

export function DatasetLabelDistribution() {
  const { selected } = useReplayCatalog();
  const attackEvents = selected?.events.filter((event) => event.label === 'attack') ?? [];
  const attacks = attackEvents.length;
  const categories = new Map<string, number>();
  for (const event of attackEvents) {
    const category = event.attack_category ?? 'Unspecified';
    categories.set(category, (categories.get(category) ?? 0) + 1);
  }

  return (
    <section className="rounded-sm border p-4">
      <h2 className="font-semibold">Attack distribution</h2>
      {selected ? (
        <>
          <p className="mt-1 break-all text-sm text-muted-foreground">{selected.name}</p>
          <div className="my-4 flex h-2 overflow-hidden rounded-sm" aria-hidden="true">
            <div className="bg-[#0078D4]" style={{ flexGrow: selected.events.length - attacks }} />
            <div className="bg-[#A52A37]" style={{ flexGrow: attacks }} />
          </div>
          <dl className="grid grid-cols-2 gap-4 text-sm">
            <div><dt>Benign</dt><dd className="font-semibold">{selected.events.length - attacks}</dd></div>
            <div><dt>Attack</dt><dd className="font-semibold">{attacks}</dd></div>
          </dl>
          {categories.size > 0 && (
            <ul aria-label="Attack categories" className="mt-3 divide-y border-t text-sm">
              {Array.from(categories, ([category, count]) => (
                <li key={category} className="flex justify-between gap-2 py-1.5">
                  <span className="min-w-0 break-words">{category}</span><span>{count}</span>
                </li>
              ))}
            </ul>
          )}
        </>
      ) : <p className="mt-2 text-sm text-muted-foreground">Select a labeled file in Dataset Replay to see its distribution.</p>}
    </section>
  );
}

export function DatasetReplay() {
  const { datasets, selected, select, add } = useReplayCatalog();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function load(file: File) {
    setLoading(true);
    setError('');
    try {
      if (file.size > 5 * 1024 * 1024) throw new Error('Choose a JSON file up to 5 MB.');
      const events = parseReplayDataset(await file.text());
      add({ id: crypto.randomUUID(), name: file.name, events });
    } catch (cause) {
      setError(cause instanceof SyntaxError ? 'This file contains invalid JSON.' :
        cause instanceof Error ? cause.message : 'Unable to read the dataset.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-4">
      <section className="rounded-sm border p-4">
        {!selected && (
          <div className="mb-4 border-b pb-4">
            <h2 className="font-semibold">Choose a dataset to replay</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Upload scored JSON or load the synthetic sample. Set the speed and event limit, then select Start to see the rows in timestamp order.
            </p>
            <button type="button" className={`${control} mt-3 text-primary`} disabled={loading} onClick={() => {
              setError('');
              add(SYNTHETIC_REPLAY_DATASET);
            }}>Load synthetic sample</button>
            <p className="mt-1 text-xs text-muted-foreground">The sample contains three fictional events and no ML predictions.</p>
          </div>
        )}
        <div className="flex flex-wrap gap-4">
          <label className="text-sm font-medium">
            Upload scored JSON
            <input type="file" accept=".json,application/json" disabled={loading} aria-describedby="replay-format"
              className="mt-1 block max-w-full text-sm file:mr-2 file:rounded-sm file:border-0 file:bg-accent file:px-3 file:py-2 file:text-primary"
              onChange={(event) => {
                const file = event.currentTarget.files?.[0];
                event.currentTarget.value = '';
                if (file) void load(file);
              }} />
          </label>
          <label className="text-sm font-medium">
            Dataset
            <select className={input} value={selected?.id ?? ''} disabled={loading || !datasets.length}
              onChange={(event) => select(event.target.value)}>
              {!datasets.length && <option value="">No datasets uploaded</option>}
              {datasets.map((dataset) => <option key={dataset.id} value={dataset.id}>{dataset.name}</option>)}
            </select>
          </label>
        </div>
        <details id="replay-format" className="mt-3 text-sm text-muted-foreground">
          <summary className="cursor-pointer text-primary">JSON format</summary>
          <p className="mt-2 break-words">
            Upload an array with event_id, timestamp, device_id, event_type, label (benign or attack), and
            human_friction_score (0–100). Optional fields are technical_threat_score, combined_risk_score,
            ml_prediction (benign or attack), model_id, and attack_category for attack rows.
            When combined_risk_score is supplied, include technical_threat_score so the importer can verify
            the 70% threat / 30% HFS calculation. Files stay in this browser tab.
          </p>
        </details>
        {error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
      </section>
      {selected && <Playback key={selected.id} events={selected.events} disabled={loading} />}
    </div>
  );
}

function Playback({ events, disabled }: { events: ReplayEvent[]; disabled: boolean }) {
  const [limit, setLimit] = useState(events.length);
  const [speed, setSpeed] = useState(1);
  const [processed, setProcessed] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [page, setPage] = useState(0);

  useEffect(() => {
    if (!playing || disabled || processed >= limit) return;
    const timer = window.setTimeout(() => setProcessed((count) => count + 1), 1000 / speed);
    return () => window.clearTimeout(timer);
  }, [playing, disabled, processed, limit, speed]);

  const active = playing && processed < limit;
  const pageCount = Math.max(1, Math.ceil(processed / PAGE_SIZE));
  const rows = events.slice(page * PAGE_SIZE, Math.min((page + 1) * PAGE_SIZE, processed));

  function reset() {
    setPlaying(false);
    setProcessed(0);
    setPage(0);
  }

  return (
    <section className="space-y-4 rounded-sm border p-4" aria-label="Replay playback">
      <div className="flex flex-wrap items-end gap-3">
        <label className="text-sm font-medium">Playback speed
          <select className={input} value={speed} onChange={(event) => setSpeed(Number(event.target.value))}>
            {[0.5, 1, 2, 4, 10].map((value) => <option key={value} value={value}>{value}×</option>)}
          </select>
        </label>
        <label className="text-sm font-medium">Event limit
          <input className={input} type="number" min={1} max={events.length} step={1} value={limit}
            disabled={active} onChange={(event) => {
              const value = event.target.valueAsNumber;
              if (Number.isInteger(value) && value >= 1 && value <= events.length) {
                setLimit(value);
                reset();
              }
            }} />
        </label>
        <button type="button" className={control} disabled={disabled || processed >= limit}
          onClick={() => setPlaying(!active)}>
          {active ? <Pause size={15} /> : <Play size={15} />}
          {active ? 'Pause' : processed ? 'Resume' : 'Start'}
        </button>
        <button type="button" className={control} onClick={reset}><RotateCcw size={15} /> Reset</button>
      </div>
      <label className="block text-sm text-muted-foreground">
        {processed} of {limit} events replayed
        <progress className="mt-1 block w-full accent-primary" value={processed} max={limit} />
      </label>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[850px] text-left text-sm">
          <thead className="bg-secondary"><tr>
            {['Time', 'Event / device', 'Dataset label', 'Attack category', 'ML prediction', 'HFS', 'Technical threat', 'Combined risk'].map((label) =>
              <th scope="col" className="px-3 py-2" key={label}>{label}</th>)}
          </tr></thead>
          <tbody className="divide-y">
            {rows.map((event) => (
              <tr key={event.event_id}>
                <td className="px-3 py-2">{new Date(event.timestamp).toLocaleString()}</td>
                <td className="px-3 py-2">{event.event_type}<br /><span className="text-xs text-muted-foreground">{event.device_id} · {event.event_id}</span></td>
                <td className="px-3 py-2 capitalize">{event.label}</td>
                <td className="px-3 py-2 break-words">{event.attack_category ?? "—"}</td>
                <td className="px-3 py-2 capitalize">{event.ml_prediction ?? '—'}{event.model_id && <span className="block text-xs normal-case text-muted-foreground">{event.model_id}</span>}</td>
                <td className="px-3 py-2 tabular-nums">{event.human_friction_score}</td>
                <td className="px-3 py-2 tabular-nums">{event.technical_threat_score ?? '—'}</td>
                <td className="px-3 py-2 tabular-nums">{event.combined_risk_score ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {processed === 0 && <p className="text-sm text-muted-foreground">Start playback to see results.</p>}
      {pageCount > 1 && <div className="flex items-center gap-3 text-sm">
        <button type="button" className={control} disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</button>
        <span>Page {page + 1} of {pageCount}</span>
        <button type="button" className={control} disabled={page + 1 >= pageCount} onClick={() => setPage(page + 1)}>Next</button>
      </div>}
    </section>
  );
}
