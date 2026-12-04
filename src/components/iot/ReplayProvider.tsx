'use client';

import { createContext, useContext, useState, type ReactNode } from 'react';
import type { ReplayEvent } from '@/lib/replay-dataset';

type Dataset = { id: string; name: string; events: ReplayEvent[] };
type ReplayCatalog = {
  datasets: Dataset[];
  selected: Dataset | undefined;
  select: (id: string) => void;
  add: (dataset: Dataset) => void;
};

const Context = createContext<ReplayCatalog | null>(null);

export function ReplayProvider({ children }: { children: ReactNode }) {
  const [datasets, setDatasets] = useState<Dataset[]>([]);
  const [selectedId, select] = useState('');
  const selected = datasets.find((dataset) => dataset.id === selectedId);

  function add(dataset: Dataset) {
    setDatasets((previous) => previous.some(item => item.id === dataset.id) ? previous : [...previous, dataset]);
    select(dataset.id);
  }

  return <Context.Provider value={{ datasets, selected, select, add }}>{children}</Context.Provider>;
}

export function useReplayCatalog() {
  const catalog = useContext(Context);
  if (!catalog) throw new Error('Replay catalog is unavailable.');
  return catalog;
}
