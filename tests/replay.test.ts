import assert from 'node:assert/strict';
import { test } from 'node:test';

import { parseReplayDataset } from '../src/lib/replay-dataset';
import { SYNTHETIC_REPLAY_DATASET } from '../src/lib/replay-sample';
import { calculateFrictionScore } from '../src/lib/utils';

const [benign, attack] = SYNTHETIC_REPLAY_DATASET.events;
const parse = (...rows: unknown[]) => parseReplayDataset(JSON.stringify(rows));

test('replay orders rows by timestamp and keeps labels, attack categories, and predictions distinct', () => {
  const rows = parse({ ...attack, attack_category: '  Credential abuse  ', ml_prediction: 'benign' }, benign);
  assert.deepEqual(rows.map((row) => row.event_id), [benign.event_id, attack.event_id]);
  assert.equal(rows[1].label, 'attack');
  assert.equal(rows[1].attack_category, 'Credential abuse');
  assert.equal(rows[1].ml_prediction, 'benign');
});

test('synthetic sample passes the same importer as a file', () => {
  const rows = parse(...SYNTHETIC_REPLAY_DATASET.events);
  assert.equal(rows.length, 3);
  assert.equal(rows.filter((row) => row.label === 'attack').length, 2);
  assert(rows.every((row) => row.ml_prediction === undefined));
});

test('replay rejects empty files, duplicate IDs and invalid attack categories', () => {
  assert.throws(() => parse(), /non-empty/);
  assert.throws(() => parse(attack, attack), /Duplicate event ID in row 2/);
  assert.throws(() => parse({ ...benign, attack_category: 'Traffic flood' }), /Row 1/);
  assert.throws(() => parse({ ...attack, attack_category: '   ' }), /Row 1/);
});

test('combined risk validates against the 70:30 formula and requires both inputs', () => {
  assert.equal(parse(attack)[0].combined_risk_score, 61);
  assert.throws(() => parse({ ...attack, combined_risk_score: 60.99 }), /70% technical threat \+ 30% HFS/);
  assert.throws(() => parse({ ...attack, technical_threat_score: undefined }), /needs technical_threat_score/);
  assert.equal(parse({ ...attack, technical_threat_score: undefined, combined_risk_score: undefined })[0].combined_risk_score, undefined);
});

test('combined risk accepts both engine roundings at a half-cent tie', () => {
  const event = { ...benign, human_friction_score: 0, technical_threat_score: 0.15 };
  assert.equal(parse({ ...event, combined_risk_score: 0.10 })[0].combined_risk_score, 0.10);
  assert.equal(parse({ ...event, combined_risk_score: 0.11 })[0].combined_risk_score, 0.11);
  assert.throws(() => parse({ ...event, combined_risk_score: 0.12 }), /combined_risk_score must/);
});

test('workflow HFS preserves existing weights and the upper cap', () => {
  const metrics = { avgTime: 45, expectedTime: 30, retries: 2, idleTime: 30, backNav: 1, dropOffRate: 0.25 };
  assert(Math.abs(calculateFrictionScore(metrics) - 0.345) < 1e-12);
  assert.equal(calculateFrictionScore({ ...metrics, avgTime: 600 }), 1);
});

test('research replay preserves an incorrect prediction and explicitly simulated HFS', async () => {
  const { readFileSync } = await import('node:fs');
  const rows = parseReplayDataset(readFileSync('research/advanced/output/iot23_demo_SIMULATED_HFS.json', 'utf8'));
  assert.equal(rows.length, 40);
  assert(rows.every(row => row.hfs_source === 'simulated'));
  assert(rows.some(row => row.label !== row.ml_prediction));
});

test('network-only observations retain missing HFS and combined risk', () => {
  const technical = { ...benign, human_friction_score: null, hfs_source: 'not_available', combined_risk_score: null };
  assert.equal(parse(technical)[0].human_friction_score, null);
  assert.throws(() => parse({ ...technical, combined_risk_score: 0 }), /needs HFS/);
  assert.throws(() => parse({ ...technical, hfs_source: 'measured' }), /Row 1/);
});
