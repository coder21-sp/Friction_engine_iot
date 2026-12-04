import type { ReplayEvent } from './replay-dataset';

export const SYNTHETIC_REPLAY_DATASET = {
  id: 'hfme-synthetic-sample',
  name: 'Synthetic sample · 3 events',
  events: [
    {
      event_id: 'sample-1',
      timestamp: '2026-01-01T09:00:00Z',
      device_id: 'sample-camera',
      event_type: 'Routine status report',
      label: 'benign',
      hfs_source: 'simulated',
      human_friction_score: 10,
      technical_threat_score: 0,
      combined_risk_score: 3,
    },
    {
      event_id: 'sample-2',
      timestamp: '2026-01-01T09:01:00Z',
      device_id: 'sample-camera',
      event_type: 'Repeated login failures',
      label: 'attack',
      attack_category: 'Credential abuse',
      hfs_source: 'simulated',
      human_friction_score: 40,
      technical_threat_score: 70,
      combined_risk_score: 61,
    },
    {
      event_id: 'sample-3',
      timestamp: '2026-01-01T09:02:00Z',
      device_id: 'sample-gateway',
      event_type: 'Unusual traffic volume',
      label: 'attack',
      attack_category: 'Traffic flood',
      hfs_source: 'simulated',
      human_friction_score: 30,
      technical_threat_score: 80,
      combined_risk_score: 65,
    },
  ] satisfies ReplayEvent[],
};
