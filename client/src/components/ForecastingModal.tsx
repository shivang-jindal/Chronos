import { useState } from 'react';
import { Loader2, Zap } from 'lucide-react';
import {
  EXPORT_FORMATS,
  FORECASTING_MODELS,
  SCENARIO_FORCINGS,
  TEMPORAL_LAYERS,
  type ForecastingResult
} from '@chronos/shared';
import { Modal } from './Modal';
import { useToast } from './Toast';

interface ForecastingModalProps {
  isOpen: boolean;
  onClose: () => void;
}

function titleCase(value: string): string {
  return value.replace(/_/g, ' ').replace(/\b\w/g, (character) => character.toUpperCase());
}

export function ForecastingModal({ isOpen, onClose }: ForecastingModalProps) {
  const { addToast } = useToast();
  const [params, setParams] = useState({
    layer: 'landsat_annual',
    location: { type: 'point', coordinates: [0, 0] as [number, number] },
    horizonYears: 10,
    model: 'earthformer',
    scenario: 'ssp2_45',
    policyLevers: {} as Record<string, number>,
    confidenceLevel: 0.9,
    ensembleSize: 50,
    outputFormat: 'cog'
  });
  const [running, setRunning] = useState(false);
  const [results, setResults] = useState<ForecastingResult | null>(null);
  const [activeTab, setActiveTab] = useState<'setup' | 'results'>('setup');

  const handleSubmit = async () => {
    setRunning(true);
    try {
      const response = await fetch('/api/v1/forecasting', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params)
      });
      if (!response.ok) throw new Error(`Forecasting failed (${response.status}).`);
      const data = (await response.json()) as ForecastingResult;
      setResults(data);
      setActiveTab('results');
      addToast({ type: 'success', title: 'Forecast complete', message: `Generated a ${params.horizonYears}-year forecast.` });
    } catch (error) {
      addToast({ type: 'error', title: 'Forecast failed', message: error instanceof Error ? error.message : 'Unexpected error' });
    } finally {
      setRunning(false);
    }
  };

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      title="Forecasting"
      description="Run the illustrative forecast model for a layer and location."
      size="lg"
      icon={<Zap className="h-5 w-5" aria-hidden="true" />}
      footer={
        <>
          <button type="button" onClick={onClose} className="btn btn-ghost">
            Close
          </button>
          <button type="button" onClick={() => void handleSubmit()} disabled={running} className="btn btn-primary">
            {running ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Zap className="h-4 w-4" aria-hidden="true" />}
            {running ? 'Running…' : 'Run forecast'}
          </button>
        </>
      }
    >
      <div className="flex gap-1 border-b border-line" role="tablist" aria-label="Forecast sections">
        {(['setup', 'results'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            role="tab"
            aria-selected={activeTab === tab}
            aria-controls={`forecast-panel-${tab}`}
            onClick={() => setActiveTab(tab)}
            className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium capitalize transition-colors ${
              activeTab === tab ? 'border-brand-400 text-brand-200' : 'border-transparent text-ink-faint hover:text-ink'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      <div id={`forecast-panel-${activeTab}`} role="tabpanel" className="mt-4 space-y-4">
        {activeTab === 'setup' && (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="forecast-layer" className="label">
                  Layer
                </label>
                <select
                  id="forecast-layer"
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
                <label htmlFor="forecast-model" className="label">
                  Model
                </label>
                <select
                  id="forecast-model"
                  value={params.model}
                  onChange={(event) => setParams({ ...params, model: event.target.value })}
                  className="input"
                >
                  {FORECASTING_MODELS.map((model) => (
                    <option key={model} value={model}>
                      {titleCase(model)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="forecast-location-type" className="label">
                  Location type
                </label>
                <select
                  id="forecast-location-type"
                  value={params.location.type}
                  onChange={(event) =>
                    setParams({ ...params, location: { ...params.location, type: event.target.value } })
                  }
                  className="input"
                >
                  <option value="point">Point</option>
                  <option value="bbox">Bounding box</option>
                  <option value="polygon">Polygon</option>
                </select>
              </div>
              <div>
                <span className="label">Coordinates (lon, lat)</span>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="forecast-lon" className="sr-only">
                      Longitude
                    </label>
                    <input
                      id="forecast-lon"
                      type="number"
                      step="0.0001"
                      min={-180}
                      max={180}
                      placeholder="Longitude"
                      value={params.location.coordinates[0]}
                      onChange={(event) =>
                        setParams({
                          ...params,
                          location: { ...params.location, coordinates: [Number(event.target.value) || 0, params.location.coordinates[1]] }
                        })
                      }
                      className="input"
                    />
                  </div>
                  <div>
                    <label htmlFor="forecast-lat" className="sr-only">
                      Latitude
                    </label>
                    <input
                      id="forecast-lat"
                      type="number"
                      step="0.0001"
                      min={-90}
                      max={90}
                      placeholder="Latitude"
                      value={params.location.coordinates[1]}
                      onChange={(event) =>
                        setParams({
                          ...params,
                          location: { ...params.location, coordinates: [params.location.coordinates[0], Number(event.target.value) || 0] }
                        })
                      }
                      className="input"
                    />
                  </div>
                </div>
              </div>
              <div>
                <label htmlFor="forecast-horizon" className="label">
                  Horizon (years)
                </label>
                <input
                  id="forecast-horizon"
                  type="number"
                  min={1}
                  max={50}
                  value={params.horizonYears}
                  onChange={(event) => setParams({ ...params, horizonYears: Number(event.target.value) || 1 })}
                  className="input"
                />
              </div>
              <div>
                <label htmlFor="forecast-scenario" className="label">
                  Scenario
                </label>
                <select
                  id="forecast-scenario"
                  value={params.scenario}
                  onChange={(event) => setParams({ ...params, scenario: event.target.value })}
                  className="input"
                >
                  {SCENARIO_FORCINGS.map((scenario) => (
                    <option key={scenario} value={scenario}>
                      {scenario.toUpperCase()}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="forecast-confidence" className="label">
                  Confidence level
                </label>
                <input
                  id="forecast-confidence"
                  type="number"
                  step={0.01}
                  min={0.5}
                  max={0.99}
                  value={params.confidenceLevel}
                  onChange={(event) =>
                    setParams({ ...params, confidenceLevel: Math.min(0.99, Math.max(0.5, Number(event.target.value) || 0.9)) })
                  }
                  className="input"
                />
              </div>
              <div>
                <label htmlFor="forecast-ensemble" className="label">
                  Ensemble size
                </label>
                <input
                  id="forecast-ensemble"
                  type="number"
                  min={10}
                  max={1000}
                  value={params.ensembleSize}
                  onChange={(event) =>
                    setParams({ ...params, ensembleSize: Math.min(1000, Math.max(10, Number(event.target.value) || 10)) })
                  }
                  className="input"
                />
              </div>
              <div>
                <label htmlFor="forecast-format" className="label">
                  Output format
                </label>
                <select
                  id="forecast-format"
                  value={params.outputFormat}
                  onChange={(event) => setParams({ ...params, outputFormat: event.target.value })}
                  className="input"
                >
                  {EXPORT_FORMATS.map((format) => (
                    <option key={format} value={format}>
                      {format.toUpperCase()}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <p className="text-xs text-ink-faint">
              Predictions are modeled from the parameters above, not measured from imagery.
            </p>
          </>
        )}

        {activeTab === 'results' && !results && (
          <div className="rounded-xl border border-dashed border-line px-4 py-10 text-center">
            <p className="text-sm font-medium text-ink">No forecast yet</p>
            <p className="mt-1 text-xs text-ink-muted">Run the model from the Setup tab to see yearly predictions.</p>
            <button type="button" className="btn mt-3" onClick={() => setActiveTab('setup')}>
              Back to setup
            </button>
          </div>
        )}

        {activeTab === 'results' && results && (
          <>
            <dl className="grid gap-2 sm:grid-cols-3">
              {[
                ['Model', results.model],
                ['Horizon', `${results.horizonYears} years`],
                ['Ensemble', `${results.metadata.ensembleSize} members`],
                ['Confidence', `${(results.metadata.confidenceLevel * 100).toFixed(0)}%`],
                ['Uncertainty', results.metadata.uncertaintyMethod],
                ['Processing', `${results.metadata.processingTimeMs} ms`]
              ].map(([label, value]) => (
                <div key={label} className="rounded-lg border border-line bg-surface-sunken px-3 py-2">
                  <dt className="text-xs text-ink-faint">{label}</dt>
                  <dd className="mt-0.5 text-sm capitalize text-ink">{value}</dd>
                </div>
              ))}
            </dl>

            <div className="overflow-x-auto rounded-xl border border-line">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-line text-left text-xs uppercase tracking-wide text-ink-faint">
                    <th className="px-3 py-2 font-medium">Year</th>
                    <th className="px-3 py-2 text-right font-medium">Value</th>
                    <th className="px-3 py-2 text-right font-medium">Lower</th>
                    <th className="px-3 py-2 text-right font-medium">Upper</th>
                    <th className="px-3 py-2 text-right font-medium">Confidence</th>
                  </tr>
                </thead>
                <tbody>
                  {results.predictions.map((prediction) => (
                    <tr key={prediction.year} className="border-b border-line/60">
                      <td className="px-3 py-2 tabular-nums text-ink">{prediction.year}</td>
                      <td className="px-3 py-2 text-right tabular-nums text-ink">{prediction.value.toFixed(2)}</td>
                      <td className="px-3 py-2 text-right tabular-nums text-ink-muted">
                        {prediction.lowerBound?.toFixed(2) ?? 'N/A'}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums text-ink-muted">
                        {prediction.upperBound?.toFixed(2) ?? 'N/A'}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums text-ink-muted">
                        {(prediction.confidence * 100).toFixed(0)}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
