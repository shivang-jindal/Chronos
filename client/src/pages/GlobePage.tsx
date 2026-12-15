import { Globe } from '../components/Globe';
import { useChronosStore } from '../store/chronosStore';

export function GlobePage() {
  const { temporal, visualizationStyle } = useChronosStore();

  return (
    <div className="relative flex h-full w-full items-center justify-center overflow-hidden">
      <div className="grid-lines absolute inset-0 opacity-60" aria-hidden="true" />
      <div
        className="absolute inset-0"
        aria-hidden="true"
        style={{
          background:
            'radial-gradient(ellipse at center, color-mix(in oklab, var(--color-brand-700) 30%, transparent), transparent 65%)'
        }}
      />

      <div className="relative h-[min(78vh,680px)] w-[min(78vh,680px)] max-w-[92vw]">
        <Globe />
      </div>

      <div className="card pointer-events-none absolute left-3 top-3 max-w-[15rem] px-3.5 py-3 md:left-4 md:top-4">
        <p className="text-2xs font-semibold uppercase tracking-[0.14em] text-ink-faint">Temporal view</p>
        <p className="mt-0.5 text-2xl font-semibold tabular-nums text-ink">{temporal.currentYear}</p>
        <p className="mt-0.5 text-xs text-ink-faint">
          {temporal.startYear}–{temporal.endYear} · {visualizationStyle} style
        </p>
      </div>

      <div className="card absolute bottom-3 right-3 max-w-[17rem] px-3.5 py-3 text-xs text-ink-muted md:bottom-4 md:right-4">
        <p className="font-medium text-ink">Drag to rotate · Scroll to zoom</p>
        <p className="mt-1 text-ink-faint">
          Satellite layers stream on demand once a data source is connected. Markers show example regions of interest.
        </p>
      </div>
    </div>
  );
}
