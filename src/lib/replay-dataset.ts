export type ReplayEvent = {
  event_id: string;
  timestamp: string;
  device_id: string;
  event_type: string;
  label: 'benign' | 'attack';
  human_friction_score: number;
  technical_threat_score?: number;
  combined_risk_score?: number;
  ml_prediction?: 'benign' | 'attack';
  model_id?: string;
};

function optionalScore(value: unknown) {
  return value === undefined || (typeof value === 'number' && value >= 0 && value <= 100);
}

function isReplayEvent(value: unknown): value is ReplayEvent {
  if (typeof value !== 'object' || value === null) return false;

  const event = value as Record<string, unknown>;
  return (
    typeof event.event_id === 'string' && event.event_id.trim().length > 0 &&
    typeof event.timestamp === 'string' && Number.isFinite(Date.parse(event.timestamp)) &&
    typeof event.device_id === 'string' && event.device_id.trim().length > 0 &&
    typeof event.event_type === 'string' && event.event_type.trim().length > 0 &&
    (event.label === 'benign' || event.label === 'attack') &&
    typeof event.human_friction_score === 'number' &&
    event.human_friction_score >= 0 && event.human_friction_score <= 100 &&
    optionalScore(event.technical_threat_score) && optionalScore(event.combined_risk_score) &&
    (event.ml_prediction === undefined || event.ml_prediction === 'benign' || event.ml_prediction === 'attack') &&
    (event.model_id === undefined || (typeof event.model_id === 'string' && event.model_id.trim().length > 0))
  );
}

export function parseReplayDataset(input: string): ReplayEvent[] {
  const rows: unknown = JSON.parse(input);
  if (!Array.isArray(rows) || rows.length === 0) {
    throw new Error('Upload a non-empty JSON array of scored events.');
  }

  const eventIds = new Set<string>();
  const events = rows.map((row: unknown, index) => {
    if (!isReplayEvent(row)) {
      throw new Error(`Row ${index + 1} needs an event ID, timestamp, device ID, event type, benign or attack label, and HFS from 0 to 100. Check any optional scores and prediction fields.`);
    }
    if (eventIds.has(row.event_id)) throw new Error(`Duplicate event ID in row ${index + 1}.`);
    eventIds.add(row.event_id);
    return row;
  });

  return events.sort((left, right) => Date.parse(left.timestamp) - Date.parse(right.timestamp));
}
