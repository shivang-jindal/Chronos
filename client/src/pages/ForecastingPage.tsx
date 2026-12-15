import { useState } from 'react';
import { Loader2, Play, Sparkles } from 'lucide-react';
import {
  EXPORT_FORMATS,
  FORECASTING_MODELS,
  SCENARIO_FORCINGS,
  TEMPORAL_LAYERS,
  type ForecastingResult
} from '@chronos/shared';
import { useToast } from '../components/Toast';

function titleCase(value: string): string {
  return value.replace(/_/g, ' ').replace(/\b\w/g, (character) => character.toUpperCase());
}

interface ForecastParams {
  layer: string;
  location: { type: string; coordinates: [number, number] };
  horizonYears: number;
  model: string;
  scenario: string;
  policyLevers: Record<string, number>;
  confidenceLevel: number;
  ensembleSize: number;
  outputFormat: string;
}

const INITIAL_PARAMS: ForecastParams = {
  layer: 'landsat_annual',
  location: { type: 'point', coordinates: [0, 0] },
  horizonYears: 10,
  model: 'earthformer',
  scenario: 'ssp2_45',
  policyLevers: {},
  confidenceLevel: 0.9,
  ensembleSize: 50,
  outputFormat: 'cog'
};

export function ForecastingPage() {
  const { addToast } = useToast();
  const [params, setParams] = useState<ForecastParams>(INITIAL_PARAMS);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<ForecastingResult | null>(null);

  const update = <K extends keyof ForecastParams>(key: K, value: ForecastParams[K]) =>
    setParams((current) => ({ ...current, [key]: value }));

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setRunning(true);
    setError(null);
    try {
      const response = await fetch('/api/v1/forecasting', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params)
      });
      if (!response.ok) throw new Error(`Forecasting failed (${response.status}).`);
      const data = (await response.json()) as ForecastingResult;
      setResults(data);
      addToast({ type: 'success', title: 'Forecast complete', message: `${data.predictions.length} yearly predictions` });
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Unexpected error';
      setError(message);
      addToast({ type: 'error', title: 'Forecast failed', message });
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="page page-stack">
      <header>
        <p className="eyebrow">
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          Illustrative model
        </p>
        <h1 className="page-title mt-1">Forecasting</h1>
        <p className="page-subtitle">
          Project a layer forward from a location and horizon. Predictions are modeled from your parameters with an
          uncertainty band; they are not measured from imagery.
        </p>
      </header>

      <div className="grid gap-5 lg:grid-cols-[360px_minmax(0,1fr)]">
        <form className="card h-fit p-4" onSubmit={handleSubmit}>
          <h2 className="section-title">Parameters</h2>

          <div className="mt-3 space-y-3">
            <div>
              <label htmlFor="forecast-page-layer" className="label">
                Layer
              </label>
              <select
                id="forecast-page-layer"
                value={params.layer}
                onChange={(event) => update('layer', event.target.value)}
                className="input"
              >
                {TEMPORAL_LAYERS.map((layer) => (
                  <option key={layer} value={layer}>
                    {titleCase(layer)}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="forecast-page-location" className="label">
                  Location
                </label>
                <select
                  id="forecast-page-location"
                  value={params.location.type}
                  onChange={(event) => update('location', { ...params.location, type: event.target.value })}
                  className="input"
                >
                  <option value="point">Point</option>
                  <option value="bbox">Bounding box</option>
                  <option value="polygon">Polygon</option>
                </select>
              </div>
              <div>
                <label htmlFor="forecast-page-model" className="label">
                  Model
                </label>
                <select
                  id="forecast-page-model"
                  value={params.model}
                  onChange={(event) => update('model', event.target.value)}
                  className="input"
                >
                  {FORECASTING_MODELS.map((model) => (
                    <option key={model} value={model}>
                      {titleCase(model)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="forecast-page-lon" className="label">
                  Longitude
                </label>
                <input
                  id="forecast-page-lon"
                  type="number"
                  step="0.0001"
                  min={-180}
                  max={180}
                  value={params.location.coordinates[0]}
                  onChange={(event) =>
                    update('location', {
                      ...params.location,
                      coordinates: [Number(event.target.value) || 0, params.location.coordinates[1]]
                    })
                  }
                  className="input"
                />
              </div>
              <div>
                <label htmlFor="forecast-page-lat" className="label">
                  Latitude
                </label>
                <input
                  id="forecast-page-lat"
                  type="number"
                  step="0.0001"
                  min={-90}
                  max={90}
                  value={params.location.coordinates[1]}
                  onChange={(event) =>
                    update('location', {
                      ...params.location,
                      coordinates: [params.location.coordinates[0], Number(event.target.value) || 0]
                    })
                  }
                  className="input"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="forecast-page-horizon" className="label">
                  Horizon (years)
                </label>
                <input
                  id="forecast-page-horizon"
                  type="number"
                  min={1}
                  max={50}
                  value={params.horizonYears}
                  onChange={(event) => update('horizonYears', Math.min(50, Math.max(1, Number(event.target.value) || 1)))}
                  className="input"
                />
              </div>
              <div>
                <label htmlFor="forecast-page-scenario" className="label">
                  Scenario
                </label>
                <select
                  id="forecast-page-scenario"
                  value={params.scenario}
                  onChange={(event) => update('scenario', event.target.value)}
                  className="input"
                >
                  {SCENARIO_FORCINGS.map((scenario) => (
                    <option key={scenario} value={scenario}>
                      {scenario.toUpperCase()}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="forecast-page-confidence" className="label">
                  Confidence ≥ {params.confidenceLevel.toFixed(2)}
                </label>
                <input
                  id="forecast-page-confidence"
                  type="range"
                  min={0.5}
                  max={0.99}
                  step={0.01}
                  value={params.confidenceLevel}
                  onChange={(event) => update('confidenceLevel', Number(event.target.value))}
                  className="w-full"
                />
              </div>
              <div>
                <label htmlFor="forecast-page-ensemble" className="label">
                  Ensemble size
                </label>
                <input
                  id="forecast-page-ensemble"
                  type="number"
                  min={10}
                  max={1000}
                  value={params.ensembleSize}
                  onChange={(event) => update('ensembleSize', Math.min(1000, Math.max(10, Number(event.target.value) || 10)))}
                  className="input"
                />
              </div>
            </div>

            <div>
              <label htmlFor="forecast-page-format" className="label">
                Output format
              </label>
              <select
                id="forecast-page-format"
                value={params.outputFormat}
                onChange={(event) => update('outputFormat', event.target.value)}
                className="input"
              >
                {EXPORT_FORMATS.map((format) => (
                  <option key={format} value={format}>
                    {format.toUpperCase()}
                  </option>
                ))}
              </select>
            </div>

            <button type="submit" className="btn btn-primary w-full justify-center" disabled={running}>
              {running ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Play className="h-4 w-4" aria-hidden="true" />}
              {running ? 'Running forecast…' : 'Run forecast'}
            </button>
          </div>
        </form>

        <section className="min-w-0 space-y-5" aria-label="Forecast results">
          {error && (
            <div className="alert alert-danger" role="alert">
              <span>{error} Adjust the parameters and try again.</span>
            </div>
          )}

          {!results ? (
            <div className="card flex min-h-[360px] flex-col items-center justify-center p-8 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-500/10 text-brand-300">
                <Sparkles className="h-6 w-6" aria-hidden="true" />
              </div>
              <h2 className="mt-4 text-lg font-semibold text-ink">No forecast yet</h2>
              <p className="mt-2 max-w-md text-sm text-ink-muted">
                Set a layer, location and horizon, then run the model. Yearly predictions appear here with their
                uncertainty bounds.
              </p>
            </div>
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {[
                  ['Model', titleCase(results.model)],
                  ['Horizon', `${results.horizonYears} years`],
                  ['Ensemble', `${results.metadata.ensembleSize}`],
                  ['Processing', `${results.metadata.processingTimeMs} ms`]
                ].map(([label, value]) => (
                  <div key={label} className="rounded-xl border border-line bg-surface-sunken p-4">
                    <p className="text-xs text-ink-faint">{label}</p>
                    <p className="mt-1 truncate text-lg font-semibold text-brand-200">{value}</p>
                  </div>
                ))}
              </div>

              <div className="card overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
                  <h2 className="section-title">Yearly predictions</h2>
                  <span className="chip">{results.predictions.length} rows</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-line text-left text-xs uppercase tracking-wide text-ink-faint">
                        <th className="px-4 py-2 font-medium">Year</th>
                        <th className="px-4 py-2 text-right font-medium">Value</th>
                        <th className="px-4 py-2 text-right font-medium">Lower bound</th>
                        <th className="px-4 py-2 text-right font-medium">Upper bound</th>
                        <th className="px-4 py-2 text-right font-medium">Confidence</th>
                      </tr>
                    </thead>
                    <tbody>
                      {results.predictions.map((prediction) => (
                        <tr key={prediction.year} className="border-b border-line/60">
                          <td className="px-4 py-2 tabular-nums text-ink">{prediction.year}</td>
                          <td className="px-4 py-2 text-right tabular-nums text-ink">{prediction.value.toFixed(2)}</td>
                          <td className="px-4 py-2 text-right tabular-nums text-ink-muted">
                            {prediction.lowerBound?.toFixed(2) ?? 'N/A'}
                          </td>
                          <td className="px-4 py-2 text-right tabular-nums text-ink-muted">
                            {prediction.upperBound?.toFixed(2) ?? 'N/A'}
                          </td>
                          <td className="px-4 py-2 text-right tabular-nums text-ink-muted">
                            {(prediction.confidence * 100).toFixed(0)}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <p className="text-xs text-ink-faint">
                Uncertainty method: {results.metadata.uncertaintyMethod}. Values are modeled, not observed.
              </p>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
