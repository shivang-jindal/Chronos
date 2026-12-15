import { useState } from 'react';
import { Loader2, Zap } from 'lucide-react';
import {
  CHANGE_DETECTION_ALGORITHMS,
  CHANGE_TYPES,
  TEMPORAL_LAYERS,
  type ChangeDetectionResult
} from '@chronos/shared';
import { Modal } from './Modal';
import { useToast } from './Toast';

interface ChangeDetectionModalProps {
  isOpen: boolean;
  onClose: () => void;
}

function titleCase(value: string): string {
  return value.replace(/_/g, ' ').replace(/\b\w/g, (character) => character.toUpperCase());
}

export function ChangeDetectionModal({ isOpen, onClose }: ChangeDetectionModalProps) {
  const { addToast } = useToast();
  const [params, setParams] = useState({
    layer: 'landsat_annual',
    startDate: '2020-01-01',
    endDate: '2024-12-31',
    algorithm: 'ccdc',
    changeTypes: [] as string[],
    confidenceThreshold: 0.6,
    minAreaHa: 0.1,
    outputFormat: 'geojson'
  });
  const [running, setRunning] = useState(false);
  const [results, setResults] = useState<ChangeDetectionResult | null>(null);

  const dateInvalid = params.startDate > params.endDate;

  const handleSubmit = async () => {
    if (dateInvalid) {
      addToast({ type: 'warning', title: 'Check the dates', message: 'The start date must come before the end date.' });
      return;
    }
    setRunning(true);
    try {
      const response = await fetch('/api/v1/change-detection', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params)
      });
      if (!response.ok) throw new Error(`Change detection failed (${response.status}).`);
      const data = (await response.json()) as ChangeDetectionResult;
      setResults(data);
      addToast({ type: 'success', title: 'Analysis complete', message: `${data.summary.totalChanges} modeled changes` });
    } catch (error) {
      addToast({ type: 'error', title: 'Run failed', message: error instanceof Error ? error.message : 'Unexpected error' });
    } finally {
      setRunning(false);
    }
  };

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      title="Change detection"
      description="Run the illustrative model and inspect the modeled polygons."
      size="lg"
      icon={<Zap className="h-5 w-5" aria-hidden="true" />}
      footer={
        <>
          <button type="button" onClick={onClose} className="btn btn-ghost">
            Close
          </button>
          <button type="button" onClick={() => void handleSubmit()} disabled={running} className="btn btn-primary">
            {running ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Zap className="h-4 w-4" aria-hidden="true" />}
            {running ? 'Running…' : 'Run detection'}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="alert alert-warning">
          Modeled output only: no satellite pixels are read and nothing is validated against imagery.
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="detect-modal-layer" className="label">
              Layer
            </label>
            <select
              id="detect-modal-layer"
              value={params.layer}
              onChange={(event) => setParams({ ...params, layer: event.target.value })}
              className="input"
            >
              {TEMPORAL_LAYERS.map((layer) => (
                <option key={layer} value={layer}>
                  {titleCase(layer)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="detect-modal-algorithm" className="label">
              Algorithm
            </label>
            <select
              id="detect-modal-algorithm"
              value={params.algorithm}
              onChange={(event) => setParams({ ...params, algorithm: event.target.value })}
              className="input"
            >
              {CHANGE_DETECTION_ALGORITHMS.map((algorithm) => (
                <option key={algorithm} value={algorithm}>
                  {algorithm.toUpperCase()}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="detect-modal-start" className="label">
              Start date
            </label>
            <input
              id="detect-modal-start"
              type="date"
              value={params.startDate}
              onChange={(event) => setParams({ ...params, startDate: event.target.value })}
              className="input"
              aria-invalid={dateInvalid}
            />
          </div>
          <div>
            <label htmlFor="detect-modal-end" className="label">
              End date
            </label>
            <input
              id="detect-modal-end"
              type="date"
              value={params.endDate}
              onChange={(event) => setParams({ ...params, endDate: event.target.value })}
              className="input"
              aria-invalid={dateInvalid}
            />
          </div>
        </div>
        {dateInvalid && (
          <p className="field-error" role="alert">
            The start date must come before the end date.
          </p>
        )}

        <fieldset>
          <legend className="label">Change types</legend>
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
            {CHANGE_TYPES.map((type) => (
              <label key={type} className="flex cursor-pointer items-center gap-2 text-sm text-ink-muted">
                <input
                  type="checkbox"
                  checked={params.changeTypes.includes(type)}
                  onChange={(event) =>
                    setParams({
                      ...params,
                      changeTypes: event.target.checked
                        ? [...params.changeTypes, type]
                        : params.changeTypes.filter((candidate) => candidate !== type)
                    })
                  }
                  className="h-4 w-4 rounded border-line"
                />
                <span className="capitalize">{type.replace(/_/g, ' ')}</span>
              </label>
            ))}
          </div>
          <p className="mt-1 text-xs text-ink-faint">None selected means every change type.</p>
        </fieldset>

        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor="detect-modal-confidence" className="label">
              Confidence ≥ {params.confidenceThreshold.toFixed(2)}
            </label>
            <input
              id="detect-modal-confidence"
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={params.confidenceThreshold}
              onChange={(event) => setParams({ ...params, confidenceThreshold: Number(event.target.value) })}
              className="w-full"
            />
          </div>
          <div>
            <label htmlFor="detect-modal-min-area" className="label">
              Min area (ha)
            </label>
            <input
              id="detect-modal-min-area"
              type="number"
              min={0.01}
              step={0.01}
              value={params.minAreaHa}
              onChange={(event) => setParams({ ...params, minAreaHa: Math.max(0.01, Number(event.target.value) || 0.01) })}
              className="input"
            />
          </div>
          <div>
            <label htmlFor="detect-modal-format" className="label">
              Output format
            </label>
            <select
              id="detect-modal-format"
              value={params.outputFormat}
              onChange={(event) => setParams({ ...params, outputFormat: event.target.value })}
              className="input"
            >
              <option value="geojson">GeoJSON</option>
              <option value="csv">CSV</option>
              <option value="json">JSON</option>
            </select>
          </div>
        </div>

        {results && (
          <section aria-label="Detection results" className="rounded-xl border border-line bg-surface-sunken p-4">
            <h3 className="text-sm font-semibold text-ink">Results</h3>
            <div className="mt-2 grid gap-2 sm:grid-cols-3">
              {[
                ['Total changes', results.summary.totalChanges.toLocaleString()],
                ['Total area', `${results.summary.totalAreaHa.toLocaleString()} ha`],
                ['Processing time', `${results.metadata.processingTimeMs} ms`]
              ].map(([label, value]) => (
                <div key={label} className="rounded-lg border border-line bg-surface px-3 py-2">
                  <p className="text-xs text-ink-faint">{label}</p>
                  <p className="mt-0.5 text-lg font-semibold tabular-nums text-brand-200">{value}</p>
                </div>
              ))}
            </div>
            <dl className="mt-3 grid gap-1 text-sm sm:grid-cols-2">
              {Object.entries(results.summary.byType).map(([type, count]) => (
                <div key={type} className="flex justify-between border-b border-line/60 py-1">
                  <dt className="capitalize text-ink-muted">{type.replace(/_/g, ' ')}</dt>
                  <dd className="tabular-nums text-ink">{count}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}
      </div>
    </Modal>
  );
}
