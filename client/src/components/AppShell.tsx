import { LogoMark } from './LogoMark';
import { useState, useEffect, useRef } from 'react';
import { Link, Outlet, useLocation, NavLink, useNavigate } from 'react-router-dom';
import {
  Menu,
  X,
  Globe,
  Layers,
  Zap,
  Brain,
  Settings,
  HelpCircle,
  ChevronLeft,
  ChevronRight,
  Mic,
  Download,
  Share2,
  Briefcase,
  History,
  Satellite
} from 'lucide-react';
import { useToast } from './Toast';
import { useAuth } from '../lib/auth';
import { useChronosStore } from '../store/chronosStore';
import { TemporalControl } from './TemporalControl';
import { LayerPanel } from './LayerPanel';
import { ShareModal } from './ShareModal';
import { ExportModal } from './ExportModal';
import { ScenarioBuilderModal } from './ScenarioBuilderModal';
import { ChangeDetectionModal } from './ChangeDetectionModal';
import { ForecastingModal } from './ForecastingModal';
import { AIChatModal } from './AIChatModal';
import { SettingsModal } from './SettingsModal';
import { HelpModal } from './HelpModal';

type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  start: () => void;
  stop: () => void;
};
type SpeechWindow = Window & {
  SpeechRecognition?: new () => SpeechRecognitionLike;
  webkitSpeechRecognition?: new () => SpeechRecognitionLike;
};

const NAV_ITEMS = [
  { to: '/workbench', label: 'Workbench', short: 'Workbench', icon: Briefcase },
  { to: '/globe', label: 'Globe', short: 'Globe', icon: Globe },
  { to: '/change-detection', label: 'Change Detection', short: 'Detect', icon: History },
  { to: '/forecasting', label: 'Forecasting', short: 'Forecast', icon: Zap },
  { to: '/scenario-builder', label: 'Scenario Builder', short: 'Scenarios', icon: Brain },
  { to: '/ai-chat', label: 'AI Oracle', short: 'Oracle', icon: Brain },
  { to: '/scenes', label: 'Scene Search', short: 'Scenes', icon: Satellite },
  { to: '/settings', label: 'Settings', short: 'Settings', icon: Settings }
];

const TOOL_ACTIONS = [
  { id: 'layers', label: 'Layers', icon: Layers },
  { id: 'ai-chat', label: 'AI assistant', icon: Brain },
  { id: 'scenario-builder', label: 'Scenarios', icon: Zap },
  { id: 'share', label: 'Share view', icon: Share2 },
  { id: 'export', label: 'Export data', icon: Download },
  { id: 'settings', label: 'Settings', icon: Settings },
  { id: 'help', label: 'Help', icon: HelpCircle }
];

const ICON_BUTTON =
  'rounded-lg p-2 text-ink-muted transition-colors hover:bg-white/5 hover:text-ink focus-visible:outline-2';

/** Signed-out visitors get a sign-in link; signed-in ones see who they are. */
function AccountControl() {
  const { user, loading, signOut } = useAuth();
  if (loading) return null;

  if (!user) {
    return (
      <Link to="/sign-in" className="btn px-2.5 text-xs">
        Sign in
      </Link>
    );
  }

  return (
    <div className="flex items-center gap-1">
      <span className="hidden max-w-36 truncate text-xs text-ink-muted lg:block" title={user.email}>
        {user.displayName}
      </span>
      <button
        type="button"
        className="btn btn-ghost px-2 text-xs"
        onClick={() => void signOut()}
        title={`Sign out ${user.email}`}
      >
        Sign out
      </button>
    </div>
  );
}

function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <span className="flex min-w-0 items-center gap-2">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-brand-400/30 bg-brand-500/10 text-brand-300">
        <LogoMark />
      </span>
      {!compact && <span className="truncate text-base font-bold tracking-tight text-ink">Chronos</span>}
    </span>
  );
}

export function AppShell() {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(() => window.innerWidth >= 1024);
  const [activeModal, setActiveModal] = useState<string | null>(null);
  const [voiceActive, setVoiceActive] = useState(false);
  const [voiceListening, setVoiceListening] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const mobileCloseRef = useRef<HTMLButtonElement>(null);
  const location = useLocation();
  const navigate = useNavigate();
  const { addToast } = useToast();

  useEffect(() => {
    setMobileNavOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileNavOpen) return;
    mobileCloseRef.current?.focus();
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileNavOpen(false);
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [mobileNavOpen]);

  // Global shortcuts, kept out of the way while typing or while a dialog is open.
  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      const typing =
        target?.closest('input, textarea, select, [contenteditable="true"]') ?? target?.isContentEditable ?? false;

      if (event.key === 'Escape') {
        setActiveModal(null);
        setMobileNavOpen(false);
        return;
      }
      if (typing) return;

      const dialogOpen = activeModal !== null || mobileNavOpen;
      const key = event.key.toLowerCase();
      const modalFor: Record<string, string> = {
        l: 'layers',
        a: 'ai-chat',
        m: 'scenario-builder',
        s: 'share',
        e: 'export'
      };

      if (key === '?') {
        event.preventDefault();
        setActiveModal('help');
        return;
      }
      if (modalFor[key]) {
        event.preventDefault();
        setActiveModal(modalFor[key]!);
        return;
      }
      if (dialogOpen) return;

      const { temporal, setPlaying, setCurrentYear } = useChronosStore.getState();
      if (event.key === ' ') {
        event.preventDefault();
        setPlaying(!temporal.playing);
      } else if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
        event.preventDefault();
        const delta = event.key === 'ArrowRight' ? 1 : -1;
        setCurrentYear(Math.min(temporal.endYear, Math.max(temporal.startYear, temporal.currentYear + delta)));
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [activeModal, mobileNavOpen]);

  const handleVoiceCommand = (spoken: string) => {
    const command = spoken
      .toLowerCase()
      .replace(/[^a-z0-9 ]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    const destinations: Array<[RegExp, string]> = [
      [/\b(workbench|briefs?)\b/, '/workbench'],
      [/\b(globe|earth)\b/, '/globe'],
      [/\b(change|detection)\b/, '/change-detection'],
      [/\b(forecast|forecasting)\b/, '/forecasting'],
      [/\b(scenes?|satellite|imagery)\b/, '/scenes'],
      [/\b(data explorer|datasets?)\b/, '/data-explorer'],
      [/\b(scenarios?)\b/, '/scenario-builder'],
      [/\b(settings?)\b/, '/settings']
    ];
    const destination = destinations.find(([pattern]) => pattern.test(command));
    if (destination) {
      navigate(destination[1]);
      addToast({
        type: 'success',
        title: `Opening ${destination[1].slice(1).replaceAll('-', ' ')}`,
        message: `Recognized: “${spoken}”`
      });
    } else if (/\b(layers?|layer panel)\b/.test(command)) {
      openModal('layers');
      addToast({ type: 'success', title: 'Layer controls opened', message: `Recognized: “${spoken}”` });
    } else if (/\b(chat|assistant|ask)\b/.test(command)) {
      openModal('ai-chat');
      addToast({ type: 'info', title: 'Assistant opened', message: 'Type your question in the chat panel.' });
    } else {
      addToast({
        type: 'info',
        title: 'Command not recognized',
        message: `Try “open scenes”, “show globe”, or “open layers”. Heard: “${spoken}”`
      });
    }
  };

  const handleVoiceToggle = () => {
    if (voiceActive) {
      recognitionRef.current?.stop();
      recognitionRef.current = null;
      setVoiceActive(false);
      setVoiceListening(false);
      return;
    }
    const speechWindow = window as SpeechWindow;
    const Recognition = speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition;
    if (!Recognition) {
      addToast({
        type: 'error',
        title: 'Voice input unavailable',
        message: 'This browser does not support speech recognition. Use the navigation menu or keyboard shortcuts.'
      });
      return;
    }
    const recognition = new Recognition();
    recognition.lang = navigator.language || 'en-US';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.onstart = () => {
      setVoiceActive(true);
      setVoiceListening(true);
    };
    recognition.onend = () => {
      setVoiceActive(false);
      setVoiceListening(false);
      recognitionRef.current = null;
    };
    recognition.onerror = () => {
      addToast({ type: 'error', title: 'Voice input stopped', message: 'Check microphone permission and try again.' });
    };
    recognition.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript?.trim();
      if (transcript) handleVoiceCommand(transcript);
    };
    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      recognitionRef.current = null;
      setVoiceActive(false);
      setVoiceListening(false);
      addToast({
        type: 'error',
        title: 'Could not start voice input',
        message: 'Try again after allowing microphone access.'
      });
    }
  };

  const openModal = (modal: string) => setActiveModal(modal);
  const closeModal = () => setActiveModal(null);

  return (
    <div className="flex h-dvh overflow-hidden bg-surface-sunken">
      <a href="#main" className="skip-link">
        Skip to main content
      </a>

      {/* Desktop sidebar */}
      <aside
        className={`hidden shrink-0 flex-col border-r border-line bg-surface transition-[width] duration-200 lg:flex ${
          sidebarOpen ? 'w-64' : 'w-16'
        }`}
      >
        <div className={`flex h-14 items-center border-b border-line px-3 ${sidebarOpen ? 'justify-between' : 'justify-center'}`}>
          {sidebarOpen ? (
            <NavLink to="/workbench" className="min-w-0" aria-label="Chronos home">
              <Brand />
            </NavLink>
          ) : (
            <NavLink to="/workbench" aria-label="Chronos home">
              <Brand compact />
            </NavLink>
          )}
          <button
            type="button"
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className={ICON_BUTTON}
            aria-label={sidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'}
            title={sidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'}
          >
            {sidebarOpen ? (
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
            ) : (
              <ChevronRight className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>

        <nav aria-label="Main" className="flex flex-1 flex-col gap-0.5 overflow-y-auto p-2">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/globe'}
              title={sidebarOpen ? undefined : item.label}
              className={({ isActive }) =>
                `group flex items-center gap-3 rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
                  isActive
                    ? 'border-brand-500/25 bg-brand-500/10 text-brand-200'
                    : 'border-transparent text-ink-muted hover:bg-white/5 hover:text-ink'
                } ${sidebarOpen ? '' : 'justify-center'}`
              }
            >
              <item.icon className="h-5 w-5 shrink-0" aria-hidden="true" />
              {sidebarOpen ? <span className="truncate">{item.label}</span> : <span className="sr-only">{item.label}</span>}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-line p-3">
          {sidebarOpen ? (
            <p className="text-center text-2xs leading-relaxed text-ink-faint">
              Chronos v1.0.0
              <br />
              4D Temporal Earth Engine
            </p>
          ) : (
            <p className="text-center font-mono text-2xs text-ink-faint" aria-hidden="true">
              v1
            </p>
          )}
        </div>
      </aside>

      {/* Mobile navigation drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            className="absolute inset-0 h-full w-full cursor-default bg-black/60"
            onClick={() => setMobileNavOpen(false)}
            aria-label="Close navigation menu"
            tabIndex={-1}
          />
          <div
            id="mobile-nav"
            role="dialog"
            aria-modal="true"
            aria-label="Navigation menu"
            className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] animate-slide-in flex-col border-r border-line bg-surface"
          >
            <div className="flex h-14 items-center justify-between border-b border-line px-3">
              <Brand />
              <button
                ref={mobileCloseRef}
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className={ICON_BUTTON}
                aria-label="Close navigation menu"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <nav aria-label="All pages" className="flex-1 overflow-y-auto p-2">
              <p className="px-3 py-2 text-2xs font-semibold uppercase tracking-[0.14em] text-ink-faint">Pages</p>
              {NAV_ITEMS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/globe'}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
                      isActive
                        ? 'border-brand-500/25 bg-brand-500/10 text-brand-200'
                        : 'border-transparent text-ink-muted hover:bg-white/5 hover:text-ink'
                    }`
                  }
                >
                  <item.icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                  {item.label}
                </NavLink>
              ))}

              <p className="mt-4 px-3 py-2 text-2xs font-semibold uppercase tracking-[0.14em] text-ink-faint">Tools</p>
              <div className="grid grid-cols-2 gap-1.5 px-1">
                {TOOL_ACTIONS.map((tool) => (
                  <button
                    key={tool.id}
                    type="button"
                    onClick={() => {
                      setMobileNavOpen(false);
                      openModal(tool.id);
                    }}
                    className="flex items-center gap-2 rounded-lg border border-line bg-surface-raised px-2.5 py-2 text-left text-xs font-medium text-ink-muted transition-colors hover:border-brand-400/40 hover:text-ink"
                  >
                    <tool.icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{tool.label}</span>
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setMobileNavOpen(false);
                    handleVoiceToggle();
                  }}
                  className="flex items-center gap-2 rounded-lg border border-line bg-surface-raised px-2.5 py-2 text-left text-xs font-medium text-ink-muted transition-colors hover:border-brand-400/40 hover:text-ink"
                  aria-pressed={voiceActive}
                >
                  <Mic className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">Voice input</span>
                </button>
              </div>
            </nav>

            <p className="border-t border-line p-3 text-center text-2xs text-ink-faint">Chronos v1.0.0</p>
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top bar */}
        <header className="flex shrink-0 items-center gap-2 border-b border-line bg-surface-sunken px-2 py-2 md:px-3">
          <button
            type="button"
            onClick={() => setMobileNavOpen(true)}
            className={`${ICON_BUTTON} lg:hidden`}
            aria-label="Open navigation menu"
            aria-expanded={mobileNavOpen}
            aria-controls="mobile-nav"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>

          <div className="min-w-0 flex-1 overflow-x-auto py-0.5">
            <TemporalControl />
          </div>

          <div className="hidden shrink-0 items-center gap-0.5 md:flex">
            <button
              type="button"
              onClick={handleVoiceToggle}
              className={`${ICON_BUTTON} ${
                voiceActive ? 'bg-brand-500/15 text-brand-200 ring-2 ring-brand-500' : ''
              }`}
              aria-label={voiceActive ? 'Stop voice command capture' : 'Speak a navigation command'}
              title={voiceActive ? 'Stop voice capture' : 'Speak: “open scenes”, “show globe”, “open layers”'}
              aria-pressed={voiceActive}
            >
              <Mic className={`h-5 w-5 ${voiceListening ? 'animate-pulse text-danger' : ''}`} aria-hidden="true" />
            </button>
            <span className="mx-1 h-5 w-px bg-line" aria-hidden="true" />
            {TOOL_ACTIONS.map((tool) => (
              <button
                key={tool.id}
                type="button"
                onClick={() => openModal(tool.id)}
                className={ICON_BUTTON}
                aria-label={tool.label}
                title={tool.label}
              >
                <tool.icon className="h-5 w-5" aria-hidden="true" />
              </button>
            ))}
          </div>

          <AccountControl />
        </header>

        <main id="main" className="relative min-h-0 flex-1 overflow-y-auto">
          <Outlet />

          {/* The layer panel is a globe tool; other routes get the full canvas. */}
          {sidebarOpen && location.pathname === '/globe' && (
            <LayerPanel isOpen={true} onClose={() => setSidebarOpen(false)} />
          )}

          {activeModal === 'layers' && <LayerPanel isOpen={true} onClose={closeModal} />}
          {activeModal === 'ai-chat' && <AIChatModal isOpen={true} onClose={closeModal} />}
          {activeModal === 'share' && <ShareModal isOpen={true} onClose={closeModal} />}
          {activeModal === 'export' && <ExportModal isOpen={true} onClose={closeModal} />}
          {activeModal === 'scenario-builder' && <ScenarioBuilderModal isOpen={true} onClose={closeModal} />}
          {activeModal === 'change-detection' && <ChangeDetectionModal isOpen={true} onClose={closeModal} />}
          {activeModal === 'forecasting' && <ForecastingModal isOpen={true} onClose={closeModal} />}
          {activeModal === 'settings' && <SettingsModal isOpen={true} onClose={closeModal} />}
          {activeModal === 'help' && <HelpModal isOpen={true} onClose={closeModal} />}
        </main>

        {/* Mobile primary navigation */}
        <nav aria-label="Primary" className="shrink-0 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden">
          <div className="grid grid-cols-5">
            {NAV_ITEMS.slice(0, 5).map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/globe'}
                className={({ isActive }) =>
                  `flex flex-col items-center gap-0.5 px-1 py-2 text-2xs font-medium transition-colors ${
                    isActive ? 'text-brand-300' : 'text-ink-faint hover:text-ink-muted'
                  }`
                }
              >
                <item.icon className="h-5 w-5" aria-hidden="true" />
                <span className="w-full truncate text-center">{item.short}</span>
              </NavLink>
            ))}
          </div>
        </nav>
      </div>
    </div>
  );
}
