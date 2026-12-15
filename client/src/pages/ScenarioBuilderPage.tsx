import { useState } from 'react';
import { Brain, Loader2, Play } from 'lucide-react';
import {
  POLICY_LEVERS,
  SCENARIO_FORCINGS,
  SCENARIO_TYPES,
  type ScenarioResult
} from '@chronos/shared';
import { useToast } from '../components/Toast';

interface ScenarioState {
  name: string;
  description: string;
  type: string;
  baseYear: number;
  horizonYear: number;
  climateModel: string;
  ensembleSize: number;
  policyLevers: Record<string, number>;
}

const INITIAL: ScenarioState = {
  name: '',
  description: '',
  type: 'custom',
  baseYear: 2024,
  horizonYear: 2050,
  climateModel: 'ssp2_45',
  ensembleSize: 50,
  policyLevers: Object.fromEntries(POLICY_LEVERS.map((lever) => [lever, 0]))
};

export function ScenarioBuilderPage() {
  const { addToast } = useToast();
  const [scenario, setScenario] = useState<ScenarioState>(INITIAL);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ScenarioResult | null>(null);
  const [touched, setTouched] = useState(false);

  const nameError = touched && !scenario.name.trim() ? 'Give the scenario a name.' : null;
  const yearError = scenario.horizonYear <= scenario.baseYear ? 'The horizon year must be after the base year.' : null;
  const activeLevers = Object.values(scenario.policyLevers).filter((value) => value > 0).length;

  const update = <K extends keyof ScenarioState>(key: K, value: ScenarioState[K]) =>
    setScenario((current) => ({ ...current, [key]: value }));

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setTouched(true);
    if (!scenario.name.trim() || yearError) return;

    setRunning(true);
    setError(null);
    setResult(null);
    try {
      const response = await fetch('/api/v1/scenarios', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: scenario.name.trim(),
          description: scenario.description.trim() || undefined,
          type: scenario.type,
          baseYear: scenario.baseYear,
          horizonYear: scenario.horizonYear,
          forcings: {},
          policyLevers: scenario.policyLevers,
          climateModel: scenario.climateModel,
          region: { west: -180, south: -90, east: 180, north: 90 },
          layers: [],
          ensembleSize: scenario.ensembleSize,
          outputFormat: 'cog'
        })
      });
      if (!response.ok) throw new Error(`Scenario run failed (${response.status}).`);
      const data = (await response.json()) as ScenarioResult;
      setResult(data);
      addToast({ type: 'success', title: 'Scenario created', message: data.name });
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Unexpected error';
      setError(message);
      addToast({ type: 'error', title: 'Scenario failed', message });
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="page page-stack">
      <header>
        <p className="eyebrow">
          <Brain className="h-3.5 w-3.5" aria-hidden="true" />
          What-if analysis
        </p>
        <h1 className="page-title mt-1">Scenario Builder</h1>
        <p className="page-subtitle">
          Combine a climate path with policy levers and run the illustrative scenario model. Outputs are generated
          from your inputs, not from validated science.
        </p>
      </header>

      <div className="grid gap-5 lg:grid-cols-[380px_minmax(0,1fr)]">
        <form className="card h-fit p-4" onSubmit={handleSubmit} noValidate>
          <h2 className="section-title">Scenario definition</h2>

          <div className="mt-3 space-y-3">
            <div>
              <label htmlFor="scenario-page-name" className="label">
                Name
              </label>
              <input
                id="scenario-page-name"
                value={scenario.name}
                onChange={(event) => update('name', event.target.value)}
                onBlur={() => setTouched(true)}
                className="input"
                placeholder="e.g. Carbon transition 2030"
                aria-invalid={Boolean(nameError)}
                aria-describedby={nameError ? 'scenario-page-name-error' : undefined}
                maxLength={100}
              />
              {nameError && (
                <p id="scenario-page-name-error" className="field-error" role="alert">
                  {nameError}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="scenario-page-description" className="label">
                Description <span className="normal-case text-ink-faint">(optional)</span>
              </label>
              <textarea
                id="scenario-page-description"
                value={scenario.description}
                onChange={(event) => update('description', event.target.value)}
                className="textarea"
                rows={2}
                maxLength={1000}
                placeholder="What question should this scenario answer?"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="scenario-page-type" className="label">
                  Scenario type
                </label>
                <select
                  id="scenario-page-type"
                  value={scenario.type}
                  onChange={(event) => update('type', event.target.value)}
                  className="input"
                >
                  {SCENARIO_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {type.replace(/_/g, ' ')}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="scenario-page-model" className="label">
                  Climate model
                </label>
                <select
                  id="scenario-page-model"
                  value={scenario.climateModel}
                  onChange={(event) => update('climateModel', event.target.value)}
                  className="input"
                >
                  {SCENARIO_FORCINGS.map((forcing) => (
                    <option key={forcing} value={forcing}>
                      {forcing.toUpperCase()}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="scenario-page-base" className="label">
                  Base year
                </label>
                <input
                  id="scenario-page-base"
                  type="number"
                  min={1984}
                  max={2024}
                  value={scenario.baseYear}
                  onChange={(event) => update('baseYear', Math.min(2024, Math.max(1984, Number(event.target.value) || 2024)))}
                  className="input"
                />
              </div>
              <div>
                <label htmlFor="scenario-page-horizon" className="label">
                  Horizon year
                </label>
                <input
                  id="scenario-page-horizon"
                  type="number"
                  min={2025}
                  max={2100}
                  value={scenario.horizonYear}
                  onChange={(event) => update('horizonYear', Math.min(2100, Math.max(2025, Number(event.target.value) || 2050)))}
                  className="input"
                  aria-invalid={Boolean(yearError)}
                  aria-describedby={yearError ? 'scenario-page-year-error' : undefined}
                />
              </div>
            </div>
            {yearError && (
              <p id="scenario-page-year-error" className="field-error" role="alert">
                {yearError}
              </p>
            )}

            <fieldset>
              <legend className="label">Policy levers</legend>
              <div className="grid grid-cols-2 gap-x-3 gap-y-2">
                {POLICY_LEVERS.map((lever) => (
                  <div key={lever}>
                    <label htmlFor={`lever-${lever}`} className="mb-0.5 block truncate text-2xs capitalize text-ink-muted">
                      {lever.replace(/_/g, ' ')}
                    </label>
                    <input
                      id={`lever-${lever}`}
                      type="number"
                      min={0}
                      step={1}
                      value={scenario.policyLevers[lever] ?? 0}
                      onChange={(event) =>
                        update('policyLevers', {
                          ...scenario.policyLevers,
                          [lever]: Math.max(0, Number(event.target.value) || 0)
                        })
                      }
                      className="input px-2 py-1 text-xs"
                    />
                  </div>
                ))}
              </div>
              <p className="mt-1 text-2xs text-ink-faint">{activeLevers} levers above zero</p>
            </fieldset>

            <div>
              <label htmlFor="scenario-page-ensemble" className="label">
                Ensemble size
              </label>
              <input
                id="scenario-page-ensemble"
                type="number"
                min={10}
                max={1000}
                value={scenario.ensembleSize}
                onChange={(event) => update('ensembleSize', Math.min(1000, Math.max(10, Number(event.target.value) || 10)))}
                className="input"
              />
            </div>

            <button type="submit" className="btn btn-primary w-full justify-center" disabled={running}>
              {running ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Play className="h-4 w-4" aria-hidden="true" />}
              {running ? 'Running scenario…' : 'Create & run scenario'}
            </button>
          </div>
        </form>

        <section className="min-w-0 space-y-5" aria-label="Scenario preview and results">
          {error && (
            <div className="alert alert-danger" role="alert">
              {error} Adjust the inputs and run again.
            </div>
          )}

          <div className="card p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="section-title">Preview</h2>
              <span className="chip">{scenario.type.replace(/_/g, ' ')}</span>
            </div>
            <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2 xl:grid-cols-4">
              {[
                ['Name', scenario.name.trim() || 'Untitled scenario'],
                ['Window', `${scenario.baseYear} → ${scenario.horizonYear}`],
                ['Climate path', scenario.climateModel.toUpperCase()],
                ['Ensemble', `${scenario.ensembleSize} members`]
              ].map(([label, value]) => (
                <div key={label} className="rounded-lg border border-line bg-surface-sunken px-3 py-2">
                  <dt className="text-xs text-ink-faint">{label}</dt>
                  <dd className="mt-0.5 truncate text-sm text-ink">{value}</dd>
                </div>
              ))}
            </dl>
            {scenario.description.trim() && (
              <p className="mt-3 text-sm leading-relaxed text-ink-muted">{scenario.description.trim()}</p>
            )}
          </div>

          {!result ? (
            <div className="card flex min-h-[280px] flex-col items-center justify-center p-8 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-500/10 text-brand-300">
                <Brain className="h-6 w-6" aria-hidden="true" />
              </div>
              <h2 className="mt-4 text-lg font-semibold text-ink">No scenario output yet</h2>
              <p className="mt-2 max-w-md text-sm text-ink-muted">
                Define the scenario on the left and run it. Generated outputs appear here with their layer, year and
                asset reference.
              </p>
            </div>
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-3">
                {[
                  ['Outputs', result.outputs.length.toLocaleString()],
                  ['Ensemble', result.metadata.ensembleSize.toLocaleString()],
                  ['Processing', `${result.metadata.processingTimeMs} ms`]
                ].map(([label, value]) => (
                  <div key={label} className="rounded-xl border border-line bg-surface-sunken p-4">
                    <p className="text-xs text-ink-faint">{label}</p>
                    <p className="mt-1 text-lg font-semibold text-brand-200">{value}</p>
                  </div>
                ))}
              </div>

              <div className="card overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
                  <h2 className="section-title">Generated outputs</h2>
                  <span className="chip">{result.name}</span>
                </div>
                {result.outputs.length === 0 ? (
                  <p className="px-4 py-8 text-center text-sm text-ink-muted">The model returned no outputs.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-line text-left text-xs uppercase tracking-wide text-ink-faint">
                          <th className="px-4 py-2 font-medium">Layer</th>
                          <th className="px-4 py-2 text-right font-medium">Year</th>
                          <th className="px-4 py-2 font-medium">Asset</th>
                        </tr>
                      </thead>
                      <tbody>
                        {result.outputs.map((output, index) => (
                          <tr key={`${output.layer}-${output.year}-${index}`} className="border-b border-line/60">
                            <td className="px-4 py-2 capitalize text-ink">{output.layer.replace(/_/g, ' ')}</td>
                            <td className="px-4 py-2 text-right tabular-nums text-ink-muted">{output.year}</td>
                            <td className="max-w-[18rem] truncate px-4 py-2 font-mono text-xs text-ink-muted">
                              <a href={output.assetUrl} target="_blank" rel="noreferrer" className="hover:text-brand-300">
                                {output.assetUrl}
                              </a>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <p className="text-xs text-ink-faint">
                Uncertainty method: {result.metadata.uncertaintyMethod}. Outputs are modeled, not measured.
              </p>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
