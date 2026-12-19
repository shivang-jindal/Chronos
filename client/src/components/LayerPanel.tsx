import { useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Globe, History, Layers, Search, X } from 'lucide-react';
import {
  CHANGE_TYPE_METADATA,
  CHANGE_TYPES,
  DATA_LAYERS,
  TEMPORAL_LAYERS,
  TEMPORAL_LAYER_COVERAGE,
  isLayerAvailable,
  VISUALIZATION_STYLES,
  VISUALIZATION_STYLE_METADATA
} from '@chronos/shared';
import { useChronosStore } from '../store/chronosStore';

interface LayerPanelProps {
  isOpen: boolean;
  onClose: () => void;
}

const LAYER_CATEGORIES: Record<string, readonly string[]> = {
  'Temporal Layers': TEMPORAL_LAYERS,
  'Data Layers': DATA_LAYERS,
  'Change Detection': CHANGE_TYPES,
  Visualization: VISUALIZATION_STYLES
};

function layerLabel(layerId: string): string {
  const metadata = VISUALIZATION_STYLE_METADATA[layerId as keyof typeof VISUALIZATION_STYLE_METADATA];
  if (metadata) return metadata.label;
  const changeMeta = CHANGE_TYPE_METADATA[layerId as keyof typeof CHANGE_TYPE_METADATA];
  if (changeMeta) return changeMeta.label;
  return layerId.replace(/_/g, ' ').replace(/\b\w/g, (character) => character.toUpperCase());
}

function LayerIcon({ layerId }: { layerId: string }) {
  if ((TEMPORAL_LAYERS as readonly string[]).includes(layerId)) return <History className="h-4 w-4" aria-hidden="true" />;
  if ((DATA_LAYERS as readonly string[]).includes(layerId)) return <Layers className="h-4 w-4" aria-hidden="true" />;
  if ((CHANGE_TYPES as readonly string[]).includes(layerId))
    return <History className="h-4 w-4" aria-hidden="true" />;
  return <Globe className="h-4 w-4" aria-hidden="true" />;
}

export function LayerPanel({ isOpen, onClose }: LayerPanelProps) {
  const { layers, toggleLayer, setLayerOpacity, setLayerStyle } = useChronosStore();
  const currentYear = useChronosStore((state) => state.temporal.currentYear);
  const [query, setQuery] = useState('');
  const [expandedCategories, setExpandedCategories] = useState<Record<string, boolean>>({
    'Temporal Layers': true,
    'Data Layers': true,
    'Change Detection': false,
    Visualization: true
  });

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return LAYER_CATEGORIES;
    return Object.fromEntries(
      Object.entries(LAYER_CATEGORIES)
        .map(([category, ids]) => [category, ids.filter((id) => layerLabel(id).toLowerCase().includes(normalized))])
        .filter(([, ids]) => (ids as string[]).length > 0)
    ) as Record<string, readonly string[]>;
  }, [query]);

  const visibleCount = Object.values(layers).filter((layer) => layer.visible).length;

  return (
    <div
      role="dialog"
      aria-label="Layers panel"
      className={`fixed bottom-0 right-0 top-14 z-40 flex w-80 max-w-[90vw] flex-col border-l border-line bg-surface transition-transform duration-300 ${
        isOpen ? 'translate-x-0' : 'translate-x-full'
      }`}
    >
      <div className="flex items-center justify-between border-b border-line p-3">
        <div>
          <h2 className="text-sm font-semibold text-ink">Layers</h2>
          <p className="text-2xs text-ink-faint">{visibleCount} visible</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1.5 text-ink-muted transition-colors hover:bg-white/5 hover:text-ink"
          aria-label="Close layers panel"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <div className="border-b border-line p-3">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search layers…"
            className="input pl-9"
            aria-label="Search layers"
          />
        </div>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-3">
        {Object.keys(filtered).length === 0 ? (
          <p className="rounded-lg border border-line bg-surface-sunken px-3 py-4 text-center text-xs text-ink-muted">
            No layers match “{query}”.
          </p>
        ) : (
          Object.entries(filtered).map(([category, layerIds]) => (
            <div key={category} className="space-y-1">
              <button
                type="button"
                onClick={() => setExpandedCategories((prev) => ({ ...prev, [category]: !prev[category] }))}
                className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-xs font-semibold text-ink-muted transition-colors hover:bg-white/5 hover:text-ink"
                aria-expanded={expandedCategories[category] ?? true}
              >
                <span className="flex items-center gap-2">
                  <span>{category}</span>
                  <span className="rounded-full border border-line bg-surface-raised px-1.5 py-0.5 text-2xs font-medium text-ink-faint">
                    {layerIds.length}
                  </span>
                </span>
                {expandedCategories[category] ?? true ? (
                  <ChevronUp className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-4 w-4" aria-hidden="true" />
                )}
              </button>

              {(expandedCategories[category] ?? true) && (
                <ul className="space-y-1 border-l border-line pl-2">
                  {layerIds.map((layerId) => {
                    const config = layers[layerId] ?? {
                      visible: false,
                      opacity: 1,
                      style: 'natural',
                      timeEnabled: true
                    };
                    const label = layerLabel(layerId);
                    const coverage = (TEMPORAL_LAYERS as readonly string[]).includes(layerId)
                      ? TEMPORAL_LAYER_COVERAGE[layerId as keyof typeof TEMPORAL_LAYER_COVERAGE]
                      : null;
                    const availableNow = coverage ? isLayerAvailable(layerId as keyof typeof TEMPORAL_LAYER_COVERAGE, currentYear) : true;
                    return (
                      <li
                        key={layerId}
                        className={`rounded-lg p-2 transition-colors hover:bg-white/5 ${availableNow ? '' : 'opacity-60'}`}
                      >
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => toggleLayer(layerId)}
                            className={`rounded p-1.5 transition-colors ${
                              config.visible
                                ? 'bg-brand-500/15 text-brand-200'
                                : 'text-ink-faint hover:bg-white/5 hover:text-ink-muted'
                            }`}
                            aria-label={config.visible ? `Hide ${label}` : `Show ${label}`}
                            aria-pressed={config.visible}
                          >
                            <LayerIcon layerId={layerId} />
                          </button>
                          <span className="min-w-0 flex-1 truncate text-xs font-medium text-ink">{label}</span>
                          {coverage ? (
                            <span
                              className={`shrink-0 rounded-full border px-1.5 py-0.5 text-2xs ${
                                availableNow
                                  ? 'border-line text-ink-faint'
                                  : 'border-amber-400/30 bg-amber-400/10 text-amber-200'
                              }`}
                              title={coverage.note}
                            >
                              {availableNow ? `${coverage.start}+` : `no data in ${currentYear}`}
                            </span>
                          ) : null}
                          <span className="text-2xs capitalize text-ink-faint">{config.style}</span>
                        </div>
                        <div className="mt-1.5 flex items-center gap-2 pl-1">
                          <input
                            type="range"
                            min={0}
                            max={100}
                            value={Math.round(config.opacity * 100)}
                            onChange={(event) => setLayerOpacity(layerId, Number.parseInt(event.target.value, 10) / 100)}
                            className="h-1.5 flex-1 rounded-full accent-brand-400"
                            aria-label={`${label} opacity`}
                          />
                          <span className="w-8 text-right text-2xs tabular-nums text-ink-faint">
                            {Math.round(config.opacity * 100)}%
                          </span>
                        </div>
                        <select
                          value={config.style}
                          onChange={(event) => setLayerStyle(layerId, event.target.value)}
                          className="input mt-1.5 px-2 py-1 text-2xs"
                          aria-label={`${label} style`}
                        >
                          {VISUALIZATION_STYLES.map((style) => (
                            <option key={style} value={style}>
                              {VISUALIZATION_STYLE_METADATA[style as keyof typeof VISUALIZATION_STYLE_METADATA]?.label ||
                                style}
                            </option>
                          ))}
                        </select>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
