import { useState } from 'react';
import { RotateCcw, Settings } from 'lucide-react';
import { TEMPORAL_RESOLUTIONS, VISUALIZATION_STYLES, VISUALIZATION_STYLE_METADATA } from '@chronos/shared';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useToast } from '../components/Toast';
import { useChronosStore } from '../store/chronosStore';

export function SettingsPage() {
  const { visualizationStyle, setVisualizationStyle, temporal, setResolution, reset } = useChronosStore();
  const [confirmReset, setConfirmReset] = useState(false);
  const { addToast } = useToast();

  return (
    <div className="page page-stack">
      <header>
        <p className="eyebrow">
          <Settings className="h-3.5 w-3.5" aria-hidden="true" />
          Preferences
        </p>
        <h1 className="page-title mt-1">Settings</h1>
        <p className="page-subtitle">
          Tune how Chronos renders and animates time. Preferences are saved in this browser, not on the server.
        </p>
      </header>

      <section aria-labelledby="settings-visualisation" className="card max-w-2xl p-5">
        <h2 id="settings-visualisation" className="section-title">
          Visualisation
        </h2>
        <p className="mt-1 text-xs text-ink-muted">Applied to the globe and the map layers that support styling.</p>
        <div className="mt-4">
          <label htmlFor="visualization-style" className="label">
            Default visualization style
          </label>
          <select
            id="visualization-style"
            value={visualizationStyle}
            onChange={(event) => setVisualizationStyle(event.target.value)}
            className="input"
            aria-describedby="visualization-style-help"
          >
            {VISUALIZATION_STYLES.map((style) => (
              <option key={style} value={style}>
                {VISUALIZATION_STYLE_METADATA[style as keyof typeof VISUALIZATION_STYLE_METADATA]?.label || style}
              </option>
            ))}
          </select>
          <p id="visualization-style-help" className="mt-1.5 text-xs text-ink-faint">
            Changes take effect immediately across the app.
          </p>
        </div>
      </section>

      <section aria-labelledby="settings-temporal" className="card max-w-2xl p-5">
        <h2 id="settings-temporal" className="section-title">
          Temporal
        </h2>
        <p className="mt-1 text-xs text-ink-muted">Controls the granularity of the timeline.</p>
        <div className="mt-4">
          <label htmlFor="resolution" className="label">
            Timeline resolution
          </label>
          <select
            id="resolution"
            value={temporal.resolution}
            onChange={(event) => setResolution(event.target.value as typeof temporal.resolution)}
            className="input"
          >
            {TEMPORAL_RESOLUTIONS.map((resolution) => (
              <option key={resolution} value={resolution}>
                {resolution.charAt(0).toUpperCase() + resolution.slice(1)}
              </option>
            ))}
          </select>
        </div>
      </section>

      <section aria-labelledby="settings-reset" className="card max-w-2xl border-danger/25 p-5">
        <h2 id="settings-reset" className="section-title">
          Reset
        </h2>
        <p className="mt-1 text-xs text-ink-muted">
          Restore the default layers, timeline range and visualization style.
        </p>
        <button type="button" className="btn btn-danger mt-4" onClick={() => setConfirmReset(true)}>
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          Reset all preferences
        </button>
      </section>

      <ConfirmDialog
        open={confirmReset}
        title="Reset all preferences?"
        description="Layers, timeline range and visualization style return to their defaults. Saved projects and briefs are not affected."
        confirmLabel="Reset preferences"
        onClose={() => setConfirmReset(false)}
        onConfirm={() => {
          reset();
          setConfirmReset(false);
          addToast({ type: 'success', title: 'Preferences reset' });
        }}
      />
    </div>
  );
}
