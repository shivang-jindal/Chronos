import { useState } from 'react';
import { AlertCircle, ChevronDown, Globe, HelpCircle, Keyboard, MessageSquare, Share2 } from 'lucide-react';
import { Modal } from './Modal';

interface HelpModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type Tab = 'getting-started' | 'keyboard-shortcuts' | 'data-and-limits' | 'faq';

const SHORTCUTS = [
  { keys: 'Space', action: 'Play or pause the timeline' },
  { keys: '← / →', action: 'Step back or forward one year' },
  { keys: 'L', action: 'Open the layers panel' },
  { keys: 'A', action: 'Open the AI assistant' },
  { keys: 'M', action: 'Open the scenario builder' },
  { keys: 'S', action: 'Open share' },
  { keys: 'E', action: 'Open export' },
  { keys: '?', action: 'Open this help dialog' },
  { keys: 'Esc', action: 'Close the open dialog or menu' }
];

const FAQS = [
  {
    q: 'Is the change brief real satellite analysis?',
    a: 'No. Workbench briefs and change-detection polygons come from an illustrative deterministic model of the saved configuration. No satellite pixels are read and nothing is validated against imagery. Scene Search is the place for real STAC metadata.'
  },
  {
    q: 'Where is my data stored?',
    a: 'Projects, runs and preferences stay on this machine: the server keeps workspace data locally and the client stores preferences in your browser. Nothing is uploaded unless you export or share it yourself.'
  },
  {
    q: 'How do I take a brief to another app?',
    a: 'Open the Workbench, select a project, then export CSV, JSON, GeoJSON, the printable brief, or a Gods-Eye envelope. Per-run exports are also available in Run history.'
  },
  {
    q: 'Why does a button look disabled?',
    a: 'Exports and the printable brief need at least one run. Save and run the project first; the controls enable as soon as a run exists.'
  },
  {
    q: 'How do I report a bug?',
    a: 'Open an issue at github.com/shivang-jindal/Chronos/issues with what you did, what you expected and what happened.'
  }
];

export function HelpModal({ isOpen, onClose }: HelpModalProps) {
  const [activeTab, setActiveTab] = useState<Tab>('getting-started');

  const tabs: Array<{ id: Tab; label: string; icon: typeof Globe }> = [
    { id: 'getting-started', label: 'Getting started', icon: Globe },
    { id: 'keyboard-shortcuts', label: 'Shortcuts', icon: Keyboard },
    { id: 'data-and-limits', label: 'Data & limits', icon: AlertCircle },
    { id: 'faq', label: 'FAQ', icon: HelpCircle }
  ];

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      title="Help & documentation"
      description="What Chronos does, what it does not, and how to move around it."
      size="xl"
      icon={<HelpCircle className="h-5 w-5" aria-hidden="true" />}
    >
      <div className="flex gap-1 overflow-x-auto border-b border-line" role="tablist" aria-label="Help sections">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            aria-controls={`help-panel-${tab.id}`}
            id={`help-tab-${tab.id}`}
            onClick={() => setActiveTab(tab.id)}
            className={`-mb-px flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2 text-sm font-medium transition-colors ${
              activeTab === tab.id
                ? 'border-brand-400 text-brand-200'
                : 'border-transparent text-ink-faint hover:text-ink'
            }`}
          >
            <tab.icon className="h-4 w-4" aria-hidden="true" />
            {tab.label}
          </button>
        ))}
      </div>

      <div
        id={`help-panel-${activeTab}`}
        role="tabpanel"
        aria-labelledby={`help-tab-${activeTab}`}
        className="mt-4 space-y-4"
      >
        {activeTab === 'getting-started' && (
          <>
            <p className="text-sm leading-relaxed text-ink-muted">
              Chronos is a temporal Earth workbench: pick a place and a time window, run a brief, compare runs, and
              export the result with its method and provenance attached.
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              {[
                { title: 'Workbench', desc: 'Create or edit a project, run briefs, compare runs, and export per project or per run.' },
                { title: 'Scene Search', desc: 'Query real Sentinel-2 and Landsat STAC records by time and place and inspect footprints.' },
                { title: 'Globe', desc: 'Browse the temporal overview and tune layers, opacity and styling.' },
                { title: 'Change Detection', desc: 'Generate modeled polygons from parameters and keep them as a workbench brief.' },
                { title: 'Forecasting', desc: 'Run the illustrative forecast model and read yearly predictions with bounds.' },
                { title: 'Scenario Builder', desc: 'Assemble forcings and policy levers into a named what-if scenario.' }
              ].map((item) => (
                <div key={item.title} className="rounded-lg border border-line bg-surface-sunken p-3">
                  <h4 className="text-sm font-semibold text-ink">{item.title}</h4>
                  <p className="mt-1 text-xs leading-relaxed text-ink-muted">{item.desc}</p>
                </div>
              ))}
            </div>
          </>
        )}

        {activeTab === 'keyboard-shortcuts' && (
          <>
            <p className="text-sm text-ink-muted">Shortcuts are ignored while you are typing in a field.</p>
            <div className="grid gap-1.5 sm:grid-cols-2">
              {SHORTCUTS.map((shortcut) => (
                <div key={shortcut.keys} className="flex items-center gap-3 rounded-lg border border-line bg-surface-sunken p-2.5">
                  <kbd className="kbd shrink-0">{shortcut.keys}</kbd>
                  <span className="text-sm text-ink-muted">{shortcut.action}</span>
                </div>
              ))}
            </div>
          </>
        )}

        {activeTab === 'data-and-limits' && (
          <div className="space-y-3 text-sm leading-relaxed text-ink-muted">
            <p>
              <span className="font-semibold text-ink">Real data:</span> Scene Search reads live STAC metadata from
              Microsoft Planetary Computer. Asset downloads may need a signed URL and can be throttled.
            </p>
            <p>
              <span className="font-semibold text-ink">Illustrative models:</span> change briefs, change polygons,
              forecasts and scenarios are deterministic outputs of your parameters. They are reproducible scenarios,
              not measurements, and must not be used for operational decisions.
            </p>
            <p>
              <span className="font-semibold text-ink">Natural events:</span> briefs cross-check open natural events
              in the same area. That feed is context, not a detection source.
            </p>
            <p>
              <span className="font-semibold text-ink">Exports:</span> every brief export carries its modeling basis.
              CSV, JSON, GeoJSON and the printable brief are generated by the local server; nothing is sent to a third
              party.
            </p>
          </div>
        )}

        {activeTab === 'faq' && (
          <div className="space-y-2">
            {FAQS.map((faq) => (
              <details key={faq.q} className="group rounded-lg border border-line bg-surface-sunken">
                <summary className="flex cursor-pointer list-none items-center justify-between p-3 text-sm font-medium text-ink">
                  {faq.q}
                  <ChevronDown className="h-4 w-4 text-ink-faint transition-transform group-open:rotate-180" aria-hidden="true" />
                </summary>
                <p className="px-3 pb-3 text-sm leading-relaxed text-ink-muted">{faq.a}</p>
              </details>
            ))}
          </div>
        )}

        <div className="flex flex-wrap gap-2 border-t border-line pt-3">
          <a
            href="https://github.com/shivang-jindal/Chronos"
            target="_blank"
            rel="noreferrer"
            className="btn btn-ghost text-brand-300"
          >
            <Globe className="h-4 w-4" aria-hidden="true" />
            GitHub repository
          </a>
          <a
            href="https://github.com/shivang-jindal/Chronos/issues"
            target="_blank"
            rel="noreferrer"
            className="btn btn-ghost text-brand-300"
          >
            <AlertCircle className="h-4 w-4" aria-hidden="true" />
            Report an issue
          </a>
          <a
            href="https://github.com/shivang-jindal/Chronos/discussions"
            target="_blank"
            rel="noreferrer"
            className="btn btn-ghost text-brand-300"
          >
            <MessageSquare className="h-4 w-4" aria-hidden="true" />
            Discussions
          </a>
          <span className="btn btn-ghost pointer-events-none text-ink-faint">
            <Share2 className="h-4 w-4" aria-hidden="true" />
            Chronos v1.0.0
          </span>
        </div>
      </div>
    </Modal>
  );
}
