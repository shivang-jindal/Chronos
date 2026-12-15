import { useState } from 'react';
import { Check, Copy, Share2 } from 'lucide-react';
import { useChronosStore } from '../store/chronosStore';
import { Modal } from './Modal';

interface ShareModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function ShareModal({ isOpen, onClose }: ShareModalProps) {
  const { temporal, layers, visualizationStyle, timeRange } = useChronosStore();
  const [copied, setCopied] = useState<'link' | 'embed' | 'scene' | null>(null);
  const [tab, setTab] = useState<'link' | 'embed' | 'scene'>('link');

  const baseUrl = window.location.origin;
  const payload = {
    lat: 0,
    lon: 0,
    zoom: 2,
    time: { mode: 'range', value: { start: '1984-01-01', end: '2024-12-31' } },
    layers: Object.entries(layers)
      .filter(([, config]) => config.visible)
      .map(([id, config]) => ({ id, visible: config.visible, opacity: config.opacity, style: config.style })),
    camera: { lat: 0, lon: 0, zoom: 2, bearing: 0, pitch: 0 }
  };
  const fullUrl = `${baseUrl}/?share=${btoa(JSON.stringify(payload))}`;
  const embedCode = `<iframe src="${fullUrl}" width="100%" height="500" frameborder="0" allowfullscreen></iframe>`;
  const sceneData = {
    time: { currentYear: temporal.currentYear, startYear: temporal.startYear, endYear: temporal.endYear },
    layers: Object.entries(layers)
      .filter(([, config]) => config.visible)
      .map(([id, config]) => ({ id, opacity: config.opacity, style: config.style })),
    visualizationStyle,
    timeRange
  };

  const copy = async (kind: 'link' | 'embed' | 'scene', text: string) => {
    await navigator.clipboard.writeText(text);
    setCopied(kind);
    window.setTimeout(() => setCopied(null), 2000);
  };

  const tabs = [
    { id: 'link', label: 'Link' },
    { id: 'embed', label: 'Embed' },
    { id: 'scene', label: 'Scene JSON' }
  ] as const;

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      title="Share this view"
      description="The link carries the visible layers and their styling. Nothing is uploaded."
      size="md"
      icon={<Share2 className="h-5 w-5" aria-hidden="true" />}
    >
      <div className="space-y-4">
        <div role="tablist" aria-label="Share format" className="flex gap-1 border-b border-line">
          {tabs.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              onClick={() => setTab(item.id)}
              className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium transition-colors ${
                tab === item.id
                  ? 'border-brand-400 text-brand-200'
                  : 'border-transparent text-ink-faint hover:text-ink'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {tab === 'link' && (
          <div>
            <label htmlFor="share-url" className="label">
              Share link
            </label>
            <div className="flex gap-2">
              <input id="share-url" type="text" value={fullUrl} readOnly className="input flex-1 font-mono text-xs" />
              <button type="button" onClick={() => copy('link', fullUrl)} className="btn btn-primary shrink-0">
                {copied === 'link' ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
                {copied === 'link' ? 'Copied' : 'Copy'}
              </button>
            </div>
          </div>
        )}

        {tab === 'embed' && (
          <div>
            <label htmlFor="share-embed" className="label">
              Embed code
            </label>
            <textarea id="share-embed" readOnly value={embedCode} rows={4} className="textarea w-full font-mono text-xs" />
            <button type="button" onClick={() => copy('embed', embedCode)} className="btn mt-2">
              {copied === 'embed' ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
              {copied === 'embed' ? 'Copied' : 'Copy embed code'}
            </button>
          </div>
        )}

        {tab === 'scene' && (
          <div>
            <div className="flex items-center justify-between">
              <span className="label mb-0">Scene data</span>
              <button
                type="button"
                onClick={() => copy('scene', JSON.stringify(sceneData, null, 2))}
                className="btn btn-ghost px-2 py-1 text-xs"
              >
                {copied === 'scene' ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
                {copied === 'scene' ? 'Copied' : 'Copy JSON'}
              </button>
            </div>
            <pre className="mt-1 max-h-56 overflow-auto rounded-lg border border-line bg-surface-sunken p-3 font-mono text-xs text-ink-muted">
              {JSON.stringify(sceneData, null, 2)}
            </pre>
          </div>
        )}
      </div>
    </Modal>
  );
}
