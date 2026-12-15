import { useState } from 'react';
import { Settings } from 'lucide-react';
import {
  DATA_LAYERS,
  TEMPORAL_LAYERS,
  TEMPORAL_RESOLUTIONS,
  VISUALIZATION_STYLES,
  VISUALIZATION_STYLE_METADATA
} from '@chronos/shared';
import { useChronosStore } from '../store/chronosStore';
import { Modal } from './Modal';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type Tab = 'general' | 'layers' | 'advanced';

const MOTION_KEY = 'chronos-reduce-motion';

export function SettingsModal({ isOpen, onClose }: SettingsModalProps) {
  const {
    visualizationStyle,
    temporal,
    timeRange,
    layers,
    setVisualizationStyle,
    setResolution,
    setTimeRange,
    toggleLayer,
    reset
  } = useChronosStore();
  const [activeTab, setActiveTab] = useState<Tab>('general');
  const [confirmReset, setConfirmReset] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(
    () => typeof document !== 'undefined' && document.documentElement.dataset.reduceMotion === 'true'
  );

  const tabs: Array<{ id: Tab; label: string }> = [
    { id: 'general', label: 'General' },
    { id: 'layers', label: 'Layers' },
    { id: 'advanced', label: 'Advanced' }
  ];

  const toggleReduceMotion = (enabled: boolean) => {
    setReduceMotion(enabled);
    document.documentElement.dataset.reduceMotion = String(enabled);
    window.localStorage.setItem(MOTION_KEY, String(enabled));
  };

  const handleReset = () => {
    reset();
    toggleReduceMotion(false);
    setConfirmReset(false);
  };

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      title="Settings"
      description="Preferences are stored in this browser."
      size="lg"
      icon={<Settings className="h-5 w-5" aria-hidden="true" />}
    >
      <div className="flex gap-1 border-b border-line" role="tablist" aria-label="Settings sections">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            aria-controls={`settings-panel-${tab.id}`}
            id={`settings-tab-${tab.id}`}
            onClick={() => setActiveTab(tab.id)}
            className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium transition-colors ${
              activeTab === tab.id
                ? 'border-brand-400 text-brand-200'
                : 'border-transparent text-ink-faint hover:text-ink'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div
        id={`settings-panel-${activeTab}`}
        role="tabpanel"
        aria-labelledby={`settings-tab-${activeTab}`}
        className="mt-4 space-y-5"
      >
        {activeTab === 'general' && (
          <>
            <div>
              <label htmlFor="settings-style" className="label">
                Default visualization style
              </label>
              <select
                id="settings-style"
                value={visualizationStyle}
                onChange={(event) => setVisualizationStyle(event.target.value)}
                className="input"
              >
                {VISUALIZATION_STYLES.map((style) => (
                  <option key={style} value={style}>
                    {VISUALIZATION_STYLE_METADATA[style as keyof typeof VISUALIZATION_STYLE_METADATA]?.label || style}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="settings-resolution" className="label">
                Timeline resolution
              </label>
              <select
                id="settings-resolution"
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

            <fieldset>
              <legend className="label">Timeline range</legend>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="settings-start" className="sr-only">
                    Start year
                  </label>
                  <input
                    id="settings-start"
                    type="number"
                    min={1984}
                    max={2050}
                    value={timeRange.start}
                    onChange={(event) =>
                      setTimeRange({ start: Number(event.target.value), end: Math.max(Number(event.target.value), timeRange.end) })
                    }
                    className="input"
                  />
                </div>
                <div>
                  <label htmlFor="settings-end" className="sr-only">
                    End year
                  </label>
                  <input
                    id="settings-end"
                    type="number"
                    min={1984}
                    max={2050}
                    value={timeRange.end}
                    onChange={(event) =>
                      setTimeRange({ start: Math.min(timeRange.start, Number(event.target.value)), end: Number(event.target.value) })
                    }
                    className="input"
                  />
                </div>
              </div>
              <p className="mt-1.5 text-xs text-ink-faint">
                {timeRange.start}–{timeRange.end} · current year {temporal.currentYear}
              </p>
            </fieldset>

            <label className="flex cursor-pointer items-start gap-2">
              <input
                type="checkbox"
                checked={reduceMotion}
                onChange={(event) => toggleReduceMotion(event.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-line"
              />
              <span>
                <span className="block text-sm text-ink">Reduce motion</span>
                <span className="block text-xs text-ink-faint">Turns off transitions and animation effects.</span>
              </span>
            </label>
          </>
        )}

        {activeTab === 'layers' && (
          <>
            <fieldset>
              <legend className="label">Data layers</legend>
              <div className="grid gap-1.5 sm:grid-cols-2">
                {DATA_LAYERS.map((layer) => (
                  <label key={layer} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-ink-muted hover:bg-white/5">
                    <input
                      type="checkbox"
                      checked={layers[layer]?.visible ?? false}
                      onChange={() => toggleLayer(layer)}
                      className="h-4 w-4 rounded border-line"
                    />
                    <span className="capitalize">{layer.replace(/_/g, ' ')}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend className="label">Temporal layers</legend>
              <div className="grid gap-1.5 sm:grid-cols-2">
                {TEMPORAL_LAYERS.map((layer) => (
                  <label key={layer} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-ink-muted hover:bg-white/5">
                    <input
                      type="checkbox"
                      checked={layers[layer]?.visible ?? false}
                      onChange={() => toggleLayer(layer)}
                      className="h-4 w-4 rounded border-line"
                    />
                    <span className="capitalize">{layer.replace(/_/g, ' ')}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          </>
        )}

        {activeTab === 'advanced' && (
          <div className="space-y-4">
            <div className="rounded-lg border border-line bg-surface-sunken p-3 text-xs leading-relaxed text-ink-muted">
              Chronos v1.0.0 · preferences live in <code className="font-mono text-ink">localStorage</code> under{' '}
              <code className="font-mono text-ink">chronos-store</code>. Clearing site data restores the defaults.
            </div>

            {confirmReset ? (
              <div className="alert alert-warning flex-wrap items-center justify-between" role="alert">
                <span>Reset every saved preference (layers, timeline, style)?</span>
                <span className="flex gap-2">
                  <button type="button" className="btn btn-ghost" onClick={() => setConfirmReset(false)}>
                    Cancel
                  </button>
                  <button type="button" className="btn btn-danger" onClick={handleReset}>
                    Reset preferences
                  </button>
                </span>
              </div>
            ) : (
              <button type="button" className="btn btn-danger" onClick={() => setConfirmReset(true)}>
                Reset all preferences
              </button>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
