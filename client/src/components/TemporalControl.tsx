import { useEffect, useState } from 'react';
import { Pause, Play, RotateCcw, SkipBack, SkipForward } from 'lucide-react';
import { TEMPORAL_RESOLUTIONS, VISUALIZATION_STYLES, VISUALIZATION_STYLE_METADATA } from '@chronos/shared';
import { useChronosStore } from '../store/chronosStore';

const MIN_YEAR = 1984;
const MAX_YEAR = 2050;

function YearInput({
  id,
  label,
  value,
  min,
  max,
  onCommit,
  className = ''
}: {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  onCommit: (year: number) => void;
  className?: string;
}) {
  const [draft, setDraft] = useState(String(value));

  useEffect(() => {
    setDraft(String(value));
  }, [value]);

  const commit = () => {
    const parsed = Number.parseInt(draft, 10);
    if (Number.isFinite(parsed) && parsed >= min && parsed <= max) {
      onCommit(parsed);
    } else {
      setDraft(String(value));
    }
  };

  return (
    <input
      id={id}
      type="number"
      inputMode="numeric"
      min={min}
      max={max}
      value={draft}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === 'Enter') event.currentTarget.blur();
      }}
      className={`input px-2 py-1.5 text-center font-mono ${className}`}
      aria-label={label}
    />
  );
}

export function TemporalControl() {
  const {
    temporal,
    visualizationStyle,
    setCurrentYear,
    setTimeRange,
    setResolution,
    setPlaying,
    setSpeed,
    setDirection,
    setVisualizationStyle
  } = useChronosStore();

  const { currentYear, startYear, endYear, resolution, playing, speed, direction } = temporal;
  const step = direction === 'forward' ? 1 : -1;

  // Advance the timeline while playing, honouring speed and direction.
  useEffect(() => {
    if (!playing) return;
    const interval = window.setInterval(() => {
      const state = useChronosStore.getState().temporal;
      const next = state.currentYear + (state.direction === 'forward' ? 1 : -1);
      if (next > state.endYear || next < state.startYear) {
        setPlaying(false);
        setCurrentYear(next > state.endYear ? state.endYear : state.startYear);
        return;
      }
      setCurrentYear(next);
    }, 800 / speed);
    return () => window.clearInterval(interval);
  }, [playing, speed, setCurrentYear, setPlaying]);

  const stepOnce = () => {
    setCurrentYear(Math.min(endYear, Math.max(startYear, currentYear + step)));
  };

  return (
    <div className="flex min-w-0 items-center gap-2" role="group" aria-label="Temporal controls">
      <div className="flex shrink-0 items-center gap-1.5">
        <YearInput
          id="year-input"
          label="Current year"
          value={currentYear}
          min={MIN_YEAR}
          max={MAX_YEAR}
          onCommit={setCurrentYear}
          className="w-[4.5rem]"
        />
        <select
          value={resolution}
          onChange={(event) => setResolution(event.target.value as typeof resolution)}
          className="input w-auto px-2 py-1.5"
          aria-label="Temporal resolution"
        >
          {TEMPORAL_RESOLUTIONS.map((option) => (
            <option key={option} value={option}>
              {option.charAt(0).toUpperCase() + option.slice(1)}
            </option>
          ))}
        </select>
      </div>

      <div className="hidden shrink-0 items-center gap-1 border-l border-line pl-2 sm:flex">
        <YearInput
          id="start-year"
          label="Start year"
          value={startYear}
          min={MIN_YEAR}
          max={endYear}
          onCommit={(year) => setTimeRange({ start: year, end: Math.max(year, endYear) })}
          className="w-16"
        />
        <span className="text-ink-faint" aria-hidden="true">
          –
        </span>
        <YearInput
          id="end-year"
          label="End year"
          value={endYear}
          min={startYear}
          max={MAX_YEAR}
          onCommit={(year) => setTimeRange({ start: Math.min(startYear, year), end: year })}
          className="w-16"
        />
      </div>

      <div className="hidden shrink-0 border-l border-line pl-2 md:block">
        <select
          value={visualizationStyle}
          onChange={(event) => setVisualizationStyle(event.target.value)}
          className="input w-auto px-2 py-1.5"
          aria-label="Visualization style"
        >
          {VISUALIZATION_STYLES.map((style) => (
            <option key={style} value={style}>
              {VISUALIZATION_STYLE_METADATA[style as keyof typeof VISUALIZATION_STYLE_METADATA]?.label || style}
            </option>
          ))}
        </select>
      </div>

      <div className="flex shrink-0 items-center gap-0.5 border-l border-line pl-2">
        <button
          type="button"
          onClick={() => {
            setDirection('backward');
            setPlaying(true);
          }}
          className="rounded-lg p-1.5 text-ink-muted transition-colors hover:bg-white/5 hover:text-ink"
          aria-label="Play backward"
          title="Play backward"
        >
          <SkipBack className="h-4 w-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => setPlaying(!playing)}
          className={`rounded-lg p-1.5 transition-colors ${
            playing ? 'bg-brand-500/15 text-brand-200' : 'text-ink-muted hover:bg-white/5 hover:text-ink'
          }`}
          aria-label={playing ? 'Pause timeline' : 'Play timeline'}
          aria-pressed={playing}
          title={playing ? 'Pause' : 'Play'}
        >
          {playing ? <Pause className="h-4 w-4" aria-hidden="true" /> : <Play className="h-4 w-4" aria-hidden="true" />}
        </button>
        <button
          type="button"
          onClick={stepOnce}
          className="rounded-lg p-1.5 text-ink-muted transition-colors hover:bg-white/5 hover:text-ink"
          aria-label={direction === 'forward' ? 'Step forward one year' : 'Step backward one year'}
          title={direction === 'forward' ? 'Step forward' : 'Step backward'}
        >
          <SkipForward className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="hidden shrink-0 items-center gap-1 border-l border-line pl-2 lg:flex">
        <label htmlFor="animation-speed" className="sr-only">
          Animation speed
        </label>
        <select
          id="animation-speed"
          value={speed}
          onChange={(event) => setSpeed(Number(event.target.value))}
          className="input w-auto px-2 py-1.5"
        >
          {[0.25, 0.5, 1, 2, 5, 10].map((option) => (
            <option key={option} value={option}>
              {option}×
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => {
            setPlaying(false);
            setTimeRange({ start: MIN_YEAR, end: 2024 });
            setCurrentYear(2024);
          }}
          className="rounded-lg p-1.5 text-ink-muted transition-colors hover:bg-white/5 hover:text-ink"
          aria-label="Reset timeline to 1984–2024"
          title="Reset timeline"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
