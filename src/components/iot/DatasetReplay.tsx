'use client';

import { useEffect, useState } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';

import { parseReplayDataset, type ReplayEvent } from '@/lib/replay-dataset';

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const control = 'inline-flex items-center gap-2 rounded border px-3 py-2 text-sm hover:bg-secondary disabled:opacity-50';

export function DatasetReplay() {
  const [events, setEvents] = useState<ReplayEvent[]>([]);
  const [filename, setFilename] = useState('');
  const [cursor, setCursor] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const current = events[cursor];
  const attackCount = events.filter((event) => event.label === 'attack').length;
  const atEnd = cursor >= events.length - 1;

  useEffect(() => {
    if (!playing || atEnd) return;
    const timer = window.setTimeout(() => setCursor((index) => index + 1), 1000);
    return () => window.clearTimeout(timer);
  }, [playing, atEnd, cursor]);

  async function load(file: File) {
    setPlaying(false);
    setLoading(true);
    setError('');
    try {
      if (file.size > MAX_FILE_BYTES) throw new Error('Choose a JSON file up to 5 MB.');
      const parsed = parseReplayDataset(await file.text());
      setEvents(parsed);
      setFilename(file.name);
      setCursor(0);
    } catch (cause) {
      setError(cause instanceof SyntaxError ? 'This file contains invalid JSON.' :
        cause instanceof Error ? cause.message : 'Unable to read the dataset.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="rounded-sm border bg-card p-5" aria-labelledby="replay-heading">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 id="replay-heading" className="font-semibold">Dataset replay</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Review a labeled dataset in timestamp order. Playback uses the HFS recorded in each row.
          </p>
        </div>
        <label className="flex flex-col gap-1 text-sm font-medium">
          Scored JSON dataset
          <input type="file" accept=".json,application/json" disabled={loading} aria-describedby="replay-format"
            className="max-w-full text-sm file:mr-2 file:rounded file:border-0 file:bg-accent file:px-3 file:py-2 file:text-primary"
            onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = '';
              if (file) void load(file);
            }} />
        </label>
      </div>
      <details id="replay-format" className="mt-3 text-sm text-muted-foreground">
        <summary className="cursor-pointer text-primary">Required dataset fields</summary>
        <p className="mt-2 break-words">
          Supply a JSON array with event_id, timestamp, device_id, event_type, label (benign or attack),
          and human_friction_score (0 to 100). Playback stays in this browser.
        </p>
      </details>
      {error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
      {current && (
        <div className="mt-4 space-y-3 border-t pt-4">
          <figure className="space-y-2">
            <figcaption className="text-sm font-semibold">Dataset label distribution</figcaption>
            <div className="flex h-2 overflow-hidden rounded-sm" aria-hidden="true">
              <div className="bg-[#0078D4]" style={{ flexGrow: events.length - attackCount }} />
              <div className="bg-[#A52A37]" style={{ flexGrow: attackCount }} />
            </div>
            <p className="text-sm text-muted-foreground">Benign {events.length - attackCount} · Attack {attackCount}</p>
          </figure>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className={control} disabled={loading || atEnd}
              onClick={() => setPlaying((active) => !active)}>
              {playing && !atEnd ? <Pause size={15} /> : <Play size={15} />}
              {playing && !atEnd ? 'Pause' : 'Play'}
            </button>
            <button type="button" className={control} disabled={loading} onClick={() => {
              setCursor(0);
              setPlaying(false);
            }}>
              <RotateCcw size={15} /> Restart
            </button>
            <span className="break-all text-sm text-muted-foreground">{filename}</span>
          </div>
          <label className="flex flex-wrap items-center gap-3 text-sm">
            Event {cursor + 1} of {events.length}
            <input type="range" min={0} max={events.length - 1} value={cursor}
              disabled={loading || events.length < 2} className="min-w-32 flex-1 accent-primary"
              onChange={(event) => {
                setPlaying(false);
                setCursor(Number(event.target.value));
              }} />
          </label>
          <dl className="grid gap-3 rounded bg-secondary p-4 text-sm sm:grid-cols-4">
            <div><dt className="text-muted-foreground">Event</dt><dd className="break-words font-semibold">{current.event_type}</dd><dd className="break-all font-mono text-xs text-muted-foreground">{current.event_id}</dd></div>
            <div><dt className="text-muted-foreground">Device / time</dt><dd className="break-words">{current.device_id}<br />{new Date(current.timestamp).toLocaleString()}</dd></div>
            <div><dt className="text-muted-foreground">Dataset label</dt><dd className={current.label === 'attack' ? 'font-semibold text-destructive' : 'font-semibold text-emerald-800'}>{current.label === 'attack' ? 'Attack' : 'Benign'}</dd></div>
            <div><dt className="text-muted-foreground">HFS</dt><dd className="font-mono font-semibold">{current.human_friction_score} / 100</dd></div>
          </dl>
          <p className="text-xs text-muted-foreground">ML predictions are unavailable for this replay.</p>
        </div>
      )}
    </section>
  );
}
