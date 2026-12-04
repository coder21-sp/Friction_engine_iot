export type ReplayEvent = {
  event_id: string;
  timestamp: string;
  device_id: string;
  event_type: string;
  label: 'benign' | 'attack';
  attack_category?: string;
  human_friction_score?: number | null;
  hfs_source?: 'measured' | 'simulated' | 'not_available';
  technical_threat_score?: number;
  combined_risk_score?: number | null;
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
    (event.human_friction_score === null || optionalScore(event.human_friction_score)) &&
    (event.hfs_source === undefined || (event.human_friction_score == null
      ? event.hfs_source === 'not_available'
      : event.hfs_source === 'simulated' || event.hfs_source === 'measured')) &&
    (event.attack_category === undefined || (event.label === 'attack' &&
      typeof event.attack_category === 'string' && event.attack_category.trim().length > 0)) &&
    optionalScore(event.technical_threat_score) && (event.combined_risk_score === null || optionalScore(event.combined_risk_score)) &&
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
      throw new Error(`Row ${index + 1} needs an event ID, timestamp, device ID, event type, benign or attack label, and valid optional scores, HFS source and prediction fields.`);
    }
    if (eventIds.has(row.event_id)) throw new Error(`Duplicate event ID in row ${index + 1}.`);
    eventIds.add(row.event_id);

    if (row.combined_risk_score != null) {
      if (row.technical_threat_score === undefined) {
        throw new Error(`Row ${index + 1} needs technical_threat_score to validate combined_risk_score.`);
      }
      if (row.human_friction_score == null) throw new Error(`Row ${index + 1} needs HFS to validate combined risk.`);
      const expected = 0.70 * row.technical_threat_score + 0.30 * row.human_friction_score;
      // Both engines report two decimal places, with different tie rounding.
      if (Math.abs(row.combined_risk_score - expected) > 0.005 + 1e-12) {
        throw new Error(`Row ${index + 1} combined_risk_score must be 70% technical threat + 30% HFS (approximately ${expected.toFixed(2)}).`);
      }
    }

    return { ...row, attack_category: row.attack_category?.trim() };
  });

  return events.sort((left, right) => Date.parse(left.timestamp) - Date.parse(right.timestamp));
}
