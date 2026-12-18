/**
 * The Chronos workbench job: turn a saved change-detection configuration into
 * a brief an analyst can hand on.
 *
 * The figures come from the deterministic illustrative model behind
 * `/change-detection`: the same configuration always produces the same
 * polygons, but nothing here reads satellite pixels or validates change
 * against imagery. What the brief adds is the part that makes the output
 * usable as an artifact: areas by change type, a confidence split, the largest
 * events with their centroids, and a cross-check against the natural-event
 * feed for anything currently burning or flooding inside the same area of
 * interest. That feed is context, not a detection source.
 */

import {
  changeBriefResultSchema,
  runComparisonSchema,
  type ChangeBriefResult,
  type ChangeBriefRun,
  type ComparisonAnomaly,
  type ProjectConfig,
  type RunComparison
} from '@chronos/shared';

import { detectChanges } from './engine.js';
import type { SourceEvent, SourceSnapshot } from '../providers/sources.js';

const DEFAULT_BBOX = { west: -180, south: -60, east: 180, north: 80 };

function centroidOf(ring: number[][]): { lat: number; lon: number } {
  if (ring.length === 0) return { lat: 0, lon: 0 };
  let lon = 0;
  let lat = 0;
  for (const point of ring) {
    lon += point[0] ?? 0;
    lat += point[1] ?? 0;
  }
  return {
    lon: Number((lon / ring.length).toFixed(4)),
    lat: Number((lat / ring.length).toFixed(4))
  };
}

function overlaps(
  bbox: { west: number; south: number; east: number; north: number },
  event: SourceEvent
): boolean {
  return (
    event.lon >= bbox.west &&
    event.lon <= bbox.east &&
    event.lat >= bbox.south &&
    event.lat <= bbox.north
  );
}

function formatHa(value: number): string {
  return `${Math.round(value).toLocaleString('en-US')} ha`;
}

export function buildChangeBrief(
  config: ProjectConfig,
  source: SourceSnapshot
): { summary: string; output: ChangeBriefResult; provider: string } {
  const result = detectChanges(config);
  const bbox = config.bbox ?? DEFAULT_BBOX;

  const byType = Object.entries(result.summary.byType)
    .map(([type, count]) => {
      const areaHa = result.changes
        .filter((change) => change.type === type)
        .reduce((sum, change) => sum + change.areaHa, 0);
      return { type, count, areaHa: Number(areaHa.toFixed(2)) };
    })
    .sort((a, b) => b.areaHa - a.areaHa);

  const events = result.changes
    .map((change) => {
      const ring = change.geometry.coordinates[0] ?? [];
      return {
        id: change.id,
        type: change.type,
        areaHa: change.areaHa,
        confidence: change.confidence,
        centroid: centroidOf(ring)
      };
    })
    .sort((a, b) => b.areaHa - a.areaHa)
    .slice(0, 8);

  const overlapping = source.events.filter((event) => overlaps(bbox, event));
  const leadType = byType[0];
  const low = result.summary.byConfidence.low ?? 0;
  const medium = result.summary.byConfidence.medium ?? 0;
  const high = result.summary.byConfidence.high ?? 0;
  const confidenceTotal = low + medium + high;

  const headline = [
    `Modeled scenario: ${result.summary.totalChanges} change${result.summary.totalChanges === 1 ? '' : 's'} across ${formatHa(result.summary.totalAreaHa)}`,
    leadType ? `led by ${leadType.type.replace(/_/g, ' ')}` : '',
    `${confidenceTotal > 0 ? Math.round((high / confidenceTotal) * 100) : 0}% high confidence`
  ]
    .filter(Boolean)
    .join(', ');

  const overlapNote =
    overlapping.length > 0
      ? ` Natural-event cross-check: ${overlapping.length} open event${overlapping.length === 1 ? '' : 's'} ${overlapping.length === 1 ? 'overlaps' : 'overlap'} the area of interest.`
      : '';

  const output = changeBriefResultSchema.parse({
    headline: `${headline}.${overlapNote}`,
    totalChanges: result.summary.totalChanges,
    totalAreaHa: Number(result.summary.totalAreaHa.toFixed(2)),
    byType,
    confidence: {
      low,
      medium,
      high
    },
    events,
    source: {
      id: source.id,
      label: source.label,
      mode: source.mode,
      fetchedAt: source.fetchedAt,
      note: source.note
    },
    generatedAt: new Date().toISOString()
  });

  return {
    summary: output.headline,
    output,
    provider: source.label
  };
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

const ANOMALY_RANK: Record<ComparisonAnomaly['severity'], number> = { alert: 0, watch: 1, info: 2 };

function ha(value: number): string {
  return `${Math.round(value).toLocaleString('en-US')} ha`;
}

/**
 * The "look here first" layer of a diff: types that appeared or vanished,
 * areas that moved by half their base, and a shift in the high-confidence
 * share. Thresholds are deliberately coarse so the list stays short enough to
 * read, and every anomaly explains the numbers behind it.
 */
function buildAnomalies(
  byType: RunComparison['byType'],
  base: ChangeBriefRun,
  compare: ChangeBriefRun
): ComparisonAnomaly[] {
  const anomalies: ComparisonAnomaly[] = [];

  for (const row of byType) {
    const label = row.type.replace(/_/g, ' ');
    if (row.baseCount === 0 && row.compareCount > 0) {
      anomalies.push({
        kind: 'new_type',
        severity: 'alert',
        type: row.type,
        title: `New change type: ${label}`,
        detail: `${row.compareCount} event${row.compareCount === 1 ? '' : 's'} (${ha(row.compareAreaHa)}) in the compare run; absent from the base run.`
      });
      continue;
    }
    if (row.baseCount > 0 && row.compareCount === 0) {
      anomalies.push({
        kind: 'vanished_type',
        severity: 'alert',
        type: row.type,
        title: `Change type vanished: ${label}`,
        detail: `${row.baseCount} event${row.baseCount === 1 ? '' : 's'} (${ha(row.baseAreaHa)}) in the base run; none in the compare run.`
      });
      continue;
    }
    if (row.baseAreaHa > 0) {
      const ratio = (row.compareAreaHa - row.baseAreaHa) / row.baseAreaHa;
      if (ratio >= 0.5) {
        anomalies.push({
          kind: 'area_spike',
          severity: 'watch',
          type: row.type,
          title: `Area up ${Math.round(ratio * 100)}%: ${label}`,
          detail: `${ha(row.baseAreaHa)} → ${ha(row.compareAreaHa)} between the base and compare runs.`
        });
      } else if (ratio <= -0.5) {
        anomalies.push({
          kind: 'area_drop',
          severity: 'watch',
          type: row.type,
          title: `Area down ${Math.round(Math.abs(ratio) * 100)}%: ${label}`,
          detail: `${ha(row.baseAreaHa)} → ${ha(row.compareAreaHa)} between the base and compare runs.`
        });
      }
    }
  }

  const confidenceTotal = (run: ChangeBriefRun) =>
    run.output.confidence.low + run.output.confidence.medium + run.output.confidence.high;
  const baseTotal = confidenceTotal(base);
  const compareTotal = confidenceTotal(compare);
  const baseShare = baseTotal > 0 ? base.output.confidence.high / baseTotal : 0;
  const compareShare = compareTotal > 0 ? compare.output.confidence.high / compareTotal : 0;
  const shift = compareShare - baseShare;
  if (Math.abs(shift) >= 0.1) {
    anomalies.push({
      kind: 'confidence_shift',
      severity: 'watch',
      type: null,
      title: `High-confidence share ${shift > 0 ? 'up' : 'down'} ${Math.round(Math.abs(shift) * 100)} points`,
      detail: `${Math.round(baseShare * 100)}% → ${Math.round(compareShare * 100)}% of changes at high confidence.`
    });
  }

  return anomalies
    .sort((a, b) => ANOMALY_RANK[a.severity] - ANOMALY_RANK[b.severity] || a.title.localeCompare(b.title))
    .slice(0, 8);
}

function comparisonSide(run: ChangeBriefRun) {
  return {
    id: run.id,
    createdAt: run.createdAt,
    summary: run.summary,
    totalChanges: run.output.totalChanges,
    totalAreaHa: run.output.totalAreaHa,
    confidence: run.output.confidence
  };
}

/**
 * Diff two stored briefs of the same project.
 *
 * Both sides come from the deterministic model, so a difference only appears
 * when the saved configuration changed between runs (or the natural-event feed
 * moved). The result keeps the absolute numbers for each side as well as the
 * signed delta, so a reader can tell a 10 ha increase from a 10 ha total.
 */
export function compareBriefs(
  base: ChangeBriefRun,
  compare: ChangeBriefRun,
  projectName: string
): RunComparison {
  const types = new Set([
    ...base.output.byType.map((row) => row.type),
    ...compare.output.byType.map((row) => row.type)
  ]);

  const byType = [...types]
    .map((type) => {
      const baseRow = base.output.byType.find((row) => row.type === type);
      const compareRow = compare.output.byType.find((row) => row.type === type);
      const baseCount = baseRow?.count ?? 0;
      const compareCount = compareRow?.count ?? 0;
      const baseAreaHa = baseRow?.areaHa ?? 0;
      const compareAreaHa = compareRow?.areaHa ?? 0;
      return {
        type,
        baseCount,
        compareCount,
        baseAreaHa,
        compareAreaHa,
        deltaCount: compareCount - baseCount,
        deltaAreaHa: round2(compareAreaHa - baseAreaHa)
      };
    })
    .sort((a, b) => Math.abs(b.deltaAreaHa) - Math.abs(a.deltaAreaHa) || b.compareAreaHa - a.compareAreaHa);

  return runComparisonSchema.parse({
    projectId: base.projectId,
    projectName,
    base: comparisonSide(base),
    compare: comparisonSide(compare),
    delta: {
      totalChanges: compare.output.totalChanges - base.output.totalChanges,
      totalAreaHa: round2(compare.output.totalAreaHa - base.output.totalAreaHa),
      lowConfidence: compare.output.confidence.low - base.output.confidence.low,
      mediumConfidence: compare.output.confidence.medium - base.output.confidence.medium,
      highConfidence: compare.output.confidence.high - base.output.confidence.high
    },
    byType,
    anomalies: buildAnomalies(byType, base, compare)
  });
}
