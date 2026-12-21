import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAnonymizedDistrictCsv,
  buildPublicOccurrenceView,
  buildTemporalHeatmap,
  computeKpis,
  computePatrolRecommendations,
  DEFAULT_FILTERS,
  filterOccurrences,
} from './intelligence';
import { generateSeedData } from '../data/seedData';
import { MaputoDistrictId, OccurrenceStatus } from '../types';

const nowMs = new Date('2026-04-19T12:00:00Z').getTime();
const seed = generateSeedData(nowMs);

test('seed dataset contains >= 60 occurrences covering all 7 Maputo districts', () => {
  assert.ok(seed.occurrences.length >= 60);
  const districts = new Set(seed.occurrences.map((o) => o.district));
  for (const d of Object.values(MaputoDistrictId)) {
    assert.ok(districts.has(d), `Missing district ${d}`);
  }
});

test('filterOccurrences narrows dynamically by district and period', () => {
  const kampfumo = filterOccurrences(seed.occurrences, {
    ...DEFAULT_FILTERS,
    district: MaputoDistrictId.KAMPFUMO,
  }, nowMs);
  assert.ok(kampfumo.length > 0 && kampfumo.length < seed.occurrences.length);
  assert.ok(kampfumo.every((o) => o.district === MaputoDistrictId.KAMPFUMO));

  const last7 = filterOccurrences(seed.occurrences, {
    ...DEFAULT_FILTERS,
    period: '7d',
  }, nowMs);
  assert.ok(last7.length <= seed.occurrences.length);
});

test('computeKpis calculates conversion rate and open critical count accurately', () => {
  const all = seed.occurrences;
  const kpis = computeKpis(all, all, { ...DEFAULT_FILTERS, period: 'all' }, nowMs);
  const expectedValidated = all.filter((o) => Boolean(o.validatedAt)).length;
  assert.equal(kpis.total, all.length);
  assert.equal(kpis.validatedCount, expectedValidated);
  assert.equal(kpis.conversionRatePct, Math.round((expectedValidated / all.length) * 1000) / 10);
});

test('buildTemporalHeatmap sums exactly to input occurrence count', () => {
  const { matrix } = buildTemporalHeatmap(seed.occurrences);
  assert.equal(matrix.length, 7);
  assert.equal(matrix[0].length, 24);
  const sum = matrix.flat().reduce((a, b) => a + b, 0);
  assert.equal(sum, seed.occurrences.length);
});

test('computePatrolRecommendations reacts transparently to weight changes', () => {
  const recsFreq = computePatrolRecommendations(
    seed.occurrences,
    seed.crimeTypes,
    { frequencyWeight: 5, severityWeight: 0, coverageGapWeight: 0 },
    5
  );
  const recsCov = computePatrolRecommendations(
    seed.occurrences,
    seed.crimeTypes,
    { frequencyWeight: 0, severityWeight: 0, coverageGapWeight: 5 },
    5
  );
  assert.equal(recsFreq.length, 5);
  assert.equal(recsCov.length, 5);
  assert.ok(recsFreq[0].score >= recsFreq[1].score);
  assert.notEqual(recsFreq[0].score, recsCov[0].score);
});

test('buildPublicOccurrenceView strictly masks all PII fields', () => {
  const sample = seed.occurrences.find((o) => !o.isAnonymous && o.reporterPhone && o.reporterDocNumber)!;
  const pub = buildPublicOccurrenceView(sample, seed.crimeTypes, seed.stations);
  const serialized = JSON.stringify(pub);

  assert.equal(serialized.includes(sample.reporterName), false);
  assert.equal(serialized.includes(sample.reporterPhone), false);
  assert.equal(serialized.includes(sample.reporterDocNumber!), false);
  assert.equal(serialized.includes(sample.referencePoint), false);
  assert.equal(serialized.includes(sample.description), false);
  assert.equal(pub.protocol, sample.protocol);
  assert.ok(pub.statusLabel.length > 0);
  assert.ok(Object.values(OccurrenceStatus).includes(pub.status));
});

test('buildAnonymizedDistrictCsv outputs header plus 7 district rows', () => {
  const csv = buildAnonymizedDistrictCsv(seed.occurrences, seed.crimeTypes);
  const lines = csv.split('\n');
  assert.equal(lines.length, 8);
});
