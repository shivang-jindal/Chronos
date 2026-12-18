import { describe, expect, it } from 'vitest';
import {
  changeBriefRunSchema,
  type ChangeBriefResult,
  type ChangeBriefRun,
  type ProjectConfig
} from '@chronos/shared';

import { buildChangeBrief, compareBriefs } from '../src/domain/workbench.js';
import type { SourceSnapshot } from '../src/providers/sources.js';

const config: ProjectConfig = {
  layer: 'landsat_annual',
  startDate: '2019-01-01',
  endDate: '2024-12-31',
  bbox: { west: -62, south: -6, east: -58, north: -2 },
  algorithm: 'ccdc',
  confidenceThreshold: 0.6,
  minAreaHa: 0.5,
  outputFormat: 'geojson'
};

const source: SourceSnapshot = {
  id: 'nasa-eonet',
  label: 'NASA EONET open events',
  url: 'https://example.test/eonet',
  mode: 'embedded',
  fetchedAt: null,
  note: 'Embedded snapshot.',
  events: [
    { id: 'E1', title: 'Flood, Amazonas', category: 'Floods', lat: -4, lon: -60, date: '2026-09-09' },
    { id: 'E2', title: 'Storm, Bay of Bengal', category: 'Severe Storms', lat: 18, lon: 89, date: '2026-09-25' }
  ]
};

function runFrom(output: ChangeBriefResult, overrides: Partial<ChangeBriefRun> = {}): ChangeBriefRun {
  return changeBriefRunSchema.parse({
    id: overrides.id ?? 'run-1',
    projectId: 'project-1',
    kind: 'chronos',
    createdAt: overrides.createdAt ?? '2026-01-01T00:00:00.000Z',
    durationMs: 12,
    provider: 'NASA EONET open events',
    source: 'embedded',
    summary: output.headline,
    note: null,
    output,
    ...overrides
  });
}

describe('buildChangeBrief', () => {
  it('is deterministic for a saved configuration and records provenance', () => {
    const first = buildChangeBrief(config, source);
    const second = buildChangeBrief(config, source);

    expect(first.output.totalChanges).toBe(second.output.totalChanges);
    expect(first.output.totalAreaHa).toBe(second.output.totalAreaHa);
    expect(first.output.headline).toContain('Modeled scenario');
    expect(first.output.source.id).toBe('nasa-eonet');
    expect(first.output.events.length).toBeLessThanOrEqual(8);

    // Only the natural event inside the project bbox is cross-checked.
    expect(first.output.headline).toContain('1 open event overlaps');
  });
});

describe('compareBriefs', () => {
  const base = runFrom(buildChangeBrief(config, source).output, { id: 'base-run' });
  const tightened = buildChangeBrief(
    { ...config, confidenceThreshold: 0.85, minAreaHa: 2 },
    source
  );
  const compare = runFrom(tightened.output, { id: 'compare-run', createdAt: '2026-02-01T00:00:00.000Z' });

  it('reports the compare-minus-base delta on both sides', () => {
    const result = compareBriefs(base, compare, 'Amazon frontier watch');

    expect(result.projectId).toBe('project-1');
    expect(result.projectName).toBe('Amazon frontier watch');
    expect(result.base.id).toBe('base-run');
    expect(result.compare.id).toBe('compare-run');

    expect(result.delta.totalChanges).toBe(compare.output.totalChanges - base.output.totalChanges);
    expect(result.delta.totalAreaHa).toBeCloseTo(
      compare.output.totalAreaHa - base.output.totalAreaHa,
      2
    );
    expect(result.delta.highConfidence).toBe(
      compare.output.confidence.high - base.output.confidence.high
    );
    expect(result.delta.mediumConfidence).toBe(
      compare.output.confidence.medium - base.output.confidence.medium
    );
    expect(result.delta.lowConfidence).toBe(
      compare.output.confidence.low - base.output.confidence.low
    );

    for (const row of result.byType) {
      expect(row.deltaCount).toBe(row.compareCount - row.baseCount);
      expect(row.deltaAreaHa).toBeCloseTo(row.compareAreaHa - row.baseAreaHa, 2);
    }
  });

  it('is all zeros when a run is compared with itself', () => {
    const result = compareBriefs(base, base, 'Amazon frontier watch');

    expect(result.delta).toEqual({
      totalChanges: 0,
      totalAreaHa: 0,
      lowConfidence: 0,
      mediumConfidence: 0,
      highConfidence: 0
    });
    expect(result.byType.every((row) => row.deltaCount === 0 && row.deltaAreaHa === 0)).toBe(true);
    expect(result.anomalies).toEqual([]);
  });

  it('flags anomalies between materially different runs', () => {
    const result = compareBriefs(base, compare, 'Amazon frontier watch');

    expect(result.anomalies.length).toBeGreaterThan(0);
    for (const anomaly of result.anomalies) {
      expect(['info', 'watch', 'alert']).toContain(anomaly.severity);
      expect(anomaly.title.length).toBeGreaterThan(0);
      expect(anomaly.detail.length).toBeGreaterThan(0);
      expect(['new_type', 'vanished_type', 'area_spike', 'area_drop', 'confidence_shift']).toContain(
        anomaly.kind
      );
    }
    // Alerts sort before watches so the most important rows are read first.
    const rank = { alert: 0, watch: 1, info: 2 } as const;
    const ranks = result.anomalies.map((anomaly) => rank[anomaly.severity]);
    expect(ranks).toEqual([...ranks].sort((a, b) => a - b));
    expect(result.anomalies.length).toBeLessThanOrEqual(8);
  });
});
