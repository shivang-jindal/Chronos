import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Download, Satellite, Search } from 'lucide-react';

async function apiPost<T>(path: string, body: unknown): Promise<T> {
  const response = await fetch(`/api/v1${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body)
  });
  if (!response.ok) {
    const data = (await response.json().catch(() => ({}))) as { error?: { message?: string } };
    throw new Error(data.error?.message ?? `Request failed (${response.status})`);
  }
  return response.json() as Promise<T>;
}

function downloadJson(filename: string, data: unknown) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

type SceneSearch = {
  query: { collection: string; bbox: number[]; datetime: string; limit: number };
  searchedAt: string;
  matched: number | null;
  returned: number;
  items: Array<{
    id: string;
    collection: string;
    datetime: string | null;
    cloudCoverPercent: number | null;
    platform: string | null;
    instruments: string[];
    bbox: number[] | null;
    assets: Array<{ key: string; title: string; type: string | null; roles: string[]; href: string | null }>;
    itemLinks: Array<{ rel: string; href: string }>;
  }>;
  source: { name: string; url: string; docs: string };
  note: string;
};

function StatCard({
  label,
  value,
  hint,
  icon
}: {
  label: string;
  value: string | number;
  hint: string;
  icon?: React.ReactNode;
}) {
  return (
    <div className="card p-4">
      <div className="flex items-center justify-between text-xs text-ink-muted">
        <span>{label}</span>
        {icon}
      </div>
      <p className="mt-2 truncate font-mono text-xl text-ink">{value}</p>
      <p className="mt-1 text-xs text-ink-faint">{hint}</p>
    </div>
  );
}

export function SceneSearchPage() {
  const [collection, setCollection] = useState('sentinel-2-l2a');
  const [minLon, setMinLon] = useState('-122.6');
  const [minLat, setMinLat] = useState('37.6');
  const [maxLon, setMaxLon] = useState('-122.2');
  const [maxLat, setMaxLat] = useState('37.9');
  const [from, setFrom] = useState('2024-01-01');
  const [to, setTo] = useState('2024-12-31');
  const [limit, setLimit] = useState('10');
  const [focusId, setFocusId] = useState('');

  const search = useMutation({
    mutationFn: () =>
      apiPost<SceneSearch>('/scenes/search', {
        collection,
        bbox: [Number(minLon), Number(minLat), Number(maxLon), Number(maxLat)],
        datetime: `${from}T00:00:00Z/${to}T23:59:59Z`,
        limit: Number(limit)
      })
  });

  const result = search.data;
  const focus = result?.items.find((item) => item.id === focusId) ?? result?.items[0];
  const project = result?.query.bbox;
  const sceneBox = focus?.bbox;
  const footprint =
    sceneBox && project
      ? {
          x: Math.max(0, Math.min(100, ((sceneBox[0]! - project[0]!) / (project[2]! - project[0]!)) * 100)),
          y: Math.max(0, Math.min(100, (1 - (sceneBox[3]! - project[1]!) / (project[3]! - project[1]!)) * 100)),
          w: Math.max(1, Math.min(100, ((sceneBox[2]! - sceneBox[0]!) / (project[2]! - project[0]!)) * 100)),
          h: Math.max(1, Math.min(100, ((sceneBox[3]! - sceneBox[1]!) / (project[3]! - project[1]!)) * 100))
        }
      : null;

  const areaInvalid = Number(minLon) >= Number(maxLon) || Number(minLat) >= Number(maxLat);
  const dateInvalid = Boolean(from && to && from > to);

  return (
    <div className="page page-stack">
      <header>
        <p className="eyebrow">
          <Satellite className="h-3.5 w-3.5" aria-hidden="true" />
          Temporal observatory
        </p>
        <h1 className="page-title mt-1">Find the moment Earth was seen</h1>
        <p className="page-subtitle">
          Search real satellite catalog records by time and place. Compare capture moments, inspect scene footprints,
          and follow each result back to its source.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {['Landsat archive', 'Sentinel-2 multispectral', 'STAC provenance'].map((tag) => (
            <span key={tag} className="chip">
              {tag}
            </span>
          ))}
        </div>
      </header>

      <section className="card p-5" aria-labelledby="search-heading">
        <h2 id="search-heading" className="section-title">
          Search criteria
        </h2>
        <p className="mt-1 text-xs text-ink-muted">
          Searches return at most 20 records. Use a small area and date range for a focused result set.
        </p>

        <form
          className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
          onSubmit={(event) => {
            event.preventDefault();
            search.mutate();
          }}
        >
          <div className="sm:col-span-2">
            <label htmlFor="scene-collection" className="label">
              Collection
            </label>
            <select
              id="scene-collection"
              className="input"
              value={collection}
              onChange={(event) => setCollection(event.target.value)}
            >
              <option value="sentinel-2-l2a">Sentinel-2 Level-2A</option>
              <option value="landsat-c2-l2">Landsat Collection 2 Level-2</option>
            </select>
          </div>

          <div>
            <label htmlFor="scene-from" className="label">
              Start date
            </label>
            <input
              id="scene-from"
              className="input"
              type="date"
              required
              value={from}
              onChange={(event) => setFrom(event.target.value)}
              aria-invalid={dateInvalid}
            />
          </div>
          <div>
            <label htmlFor="scene-to" className="label">
              End date
            </label>
            <input
              id="scene-to"
              className="input"
              type="date"
              required
              value={to}
              onChange={(event) => setTo(event.target.value)}
              aria-invalid={dateInvalid}
            />
          </div>
          {dateInvalid && (
            <p className="field-error sm:col-span-2 xl:col-span-4" role="alert">
              The start date must come before the end date.
            </p>
          )}

          <div>
            <label htmlFor="scene-west" className="label">
              West longitude
            </label>
            <input
              id="scene-west"
              className="input"
              type="number"
              step="any"
              min={-180}
              max={180}
              required
              value={minLon}
              onChange={(event) => setMinLon(event.target.value)}
              aria-invalid={areaInvalid}
            />
          </div>
          <div>
            <label htmlFor="scene-south" className="label">
              South latitude
            </label>
            <input
              id="scene-south"
              className="input"
              type="number"
              step="any"
              min={-90}
              max={90}
              required
              value={minLat}
              onChange={(event) => setMinLat(event.target.value)}
              aria-invalid={areaInvalid}
            />
          </div>
          <div>
            <label htmlFor="scene-east" className="label">
              East longitude
            </label>
            <input
              id="scene-east"
              className="input"
              type="number"
              step="any"
              min={-180}
              max={180}
              required
              value={maxLon}
              onChange={(event) => setMaxLon(event.target.value)}
              aria-invalid={areaInvalid}
            />
          </div>
          <div>
            <label htmlFor="scene-north" className="label">
              North latitude
            </label>
            <input
              id="scene-north"
              className="input"
              type="number"
              step="any"
              min={-90}
              max={90}
              required
              value={maxLat}
              onChange={(event) => setMaxLat(event.target.value)}
              aria-invalid={areaInvalid}
            />
          </div>
          {areaInvalid && (
            <p className="field-error sm:col-span-2 xl:col-span-4" role="alert">
              West must be less than east, and south must be less than north.
            </p>
          )}

          <div>
            <label htmlFor="scene-limit" className="label">
              Maximum scenes
            </label>
            <select id="scene-limit" className="input" value={limit} onChange={(event) => setLimit(event.target.value)}>
              {[5, 10, 20].map((count) => (
                <option key={count} value={count}>
                  {count}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              className="btn btn-primary w-full"
              disabled={search.isPending || areaInvalid || dateInvalid}
              title={
                areaInvalid
                  ? 'Fix the bounding box first'
                  : dateInvalid
                    ? 'Fix the date range first'
                    : undefined
              }
            >
              <Search className="h-4 w-4" aria-hidden="true" />
              {search.isPending ? 'Searching catalog…' : 'Search scenes'}
            </button>
          </div>
        </form>
      </section>

      {search.isError && (
        <div role="alert" className="alert alert-danger flex-wrap items-center justify-between">
          <span>{(search.error as Error).message}</span>
          <button type="button" className="btn ml-3" onClick={() => search.mutate()}>
            Retry
          </button>
        </div>
      )}

      {result ? (
        <>
          <div className="grid gap-3 md:grid-cols-3">
            <StatCard
              label="Scenes returned"
              value={result.returned}
              hint={`Search time ${new Date(result.searchedAt).toLocaleString()}`}
              icon={<Satellite className="h-4 w-4" aria-hidden="true" />}
            />
            <StatCard
              label="Provider matched"
              value={result.matched?.toLocaleString() ?? 'Not supplied'}
              hint="Catalog match estimate"
            />
            <StatCard label="Collection" value={result.query.collection} hint="Microsoft Planetary Computer" />
          </div>

          <section className="card p-5" aria-labelledby="scene-metadata-heading">
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 id="scene-metadata-heading" className="section-title">
                  Scene metadata
                </h2>
                <p className="mt-1 text-xs text-ink-muted">
                  Each item is metadata from the STAC provider, not an image preview.
                </p>
              </div>
              <button
                type="button"
                className="btn text-xs"
                onClick={() =>
                  downloadJson(`scenes-${result.query.collection}-${result.searchedAt.slice(0, 10)}.json`, result)
                }
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Export metadata JSON
              </button>
            </div>

            <p className="alert alert-warning mb-4">
              {result.note} Asset access may require a signed URL and provider access is subject to throttling.
            </p>

            {result.items.length ? (
              <div className="grid gap-4 xl:grid-cols-[0.72fr_1.28fr]">
                <div className="space-y-2" role="list" aria-label="Scenes">
                  {result.items.map((item, index) => (
                    <button
                      type="button"
                      key={`${item.collection}:${item.id}`}
                      onClick={() => setFocusId(item.id)}
                      aria-pressed={focus?.id === item.id}
                      className={`w-full rounded-xl border p-3 text-left transition-colors ${
                        focus?.id === item.id
                          ? 'border-brand-400/50 bg-brand-500/10'
                          : 'border-line bg-surface-sunken hover:bg-white/5'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-line bg-surface-raised font-mono text-xs text-brand-200">
                          {String(index + 1).padStart(2, '0')}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-mono text-xs font-semibold text-ink">{item.id}</span>
                          <span className="mt-1 block text-2xs text-ink-muted">
                            {item.datetime ? new Date(item.datetime).toLocaleString() : 'Time unavailable'}
                          </span>
                        </span>
                        <span className="text-2xs tabular-nums text-brand-200">
                          {item.cloudCoverPercent === null ? '—' : `${item.cloudCoverPercent.toFixed(0)}%`}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>

                {focus ? (
                  <article className="overflow-hidden rounded-2xl border border-line">
                    <div className="relative min-h-56 overflow-hidden border-b border-line bg-surface-sunken p-5">
                      <div className="grid-lines absolute inset-0 opacity-70" aria-hidden="true" />
                      <div
                        className="absolute inset-0"
                        aria-hidden="true"
                        style={{
                          background:
                            'radial-gradient(ellipse at 50% 55%, color-mix(in oklab, var(--color-brand-600) 22%, transparent), transparent 65%)'
                        }}
                      />
                      <div className="relative flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-2xs uppercase tracking-[0.18em] text-brand-300">Scene footprint locator</p>
                          <p className="mt-1 max-w-xl break-all font-mono text-xs text-ink">{focus.id}</p>
                        </div>
                        <span className="chip shrink-0 bg-surface/80">{focus.platform ?? focus.collection}</span>
                      </div>

                      {footprint ? (
                        <div className="absolute inset-10 border border-dashed border-brand-200/25">
                          <span className="absolute -left-1 -top-5 text-2xs text-brand-200/70">
                            N {Number(project?.[3]).toFixed(2)}°
                          </span>
                          <span className="absolute -bottom-5 -left-1 text-2xs text-brand-200/70">
                            W {Number(project?.[0]).toFixed(2)}°
                          </span>
                          <span className="absolute -bottom-5 -right-1 text-2xs text-brand-200/70">
                            E {Number(project?.[2]).toFixed(2)}°
                          </span>
                          <div
                            className="absolute rounded-sm border-2 border-brand-300 bg-brand-500/20"
                            style={{
                              left: `${footprint.x}%`,
                              top: `${footprint.y}%`,
                              width: `${footprint.w}%`,
                              height: `${footprint.h}%`
                            }}
                          >
                            <span className="absolute -top-5 left-0 whitespace-nowrap font-mono text-2xs text-brand-200">
                              scene extent
                            </span>
                          </div>
                        </div>
                      ) : (
                        <p className="absolute bottom-5 left-5 text-xs text-warning">
                          Provider supplied no scene footprint.
                        </p>
                      )}
                    </div>

                    <div className="grid gap-4 p-4 md:grid-cols-2">
                      <div>
                        <p className="text-2xs uppercase tracking-wider text-ink-faint">Capture moment</p>
                        <p className="mt-1 text-sm text-ink">
                          {focus.datetime ? new Date(focus.datetime).toLocaleString() : 'Unavailable'}
                        </p>
                        <p className="mt-3 text-2xs uppercase tracking-wider text-ink-faint">Instrument</p>
                        <p className="mt-1 text-xs text-ink-muted">{focus.instruments.join(', ') || 'Not reported'}</p>
                      </div>
                      <div>
                        <p className="text-2xs uppercase tracking-wider text-ink-faint">Catalog assets</p>
                        <div className="mt-1 flex flex-wrap gap-1.5">
                          {focus.assets.map((asset) => (
                            <span
                              key={asset.key}
                              title={`${asset.type ?? 'asset'} · ${asset.roles.join(', ')}`}
                              className="rounded-md border border-line bg-surface-raised px-2 py-1 font-mono text-2xs text-ink-muted"
                            >
                              {asset.key}
                            </span>
                          ))}
                        </div>
                        <p className="mt-3 text-xs text-ink-muted">
                          {focus.cloudCoverPercent === null
                            ? 'No cloud cover reported'
                            : `Reported cloud cover: ${focus.cloudCoverPercent.toFixed(1)}%`}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-3 border-t border-line px-4 py-3">
                      {focus.itemLinks.map((link, index) => (
                        <a
                          key={`${link.rel}-${link.href}-${index}`}
                          className="text-xs text-brand-300 underline"
                          href={link.href}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Open STAC {link.rel}
                        </a>
                      ))}
                      {focus.assets
                        .filter((asset) => asset.href)
                        .slice(0, 2)
                        .map((asset) => (
                          <a
                            key={asset.key}
                            className="text-xs text-success underline"
                            href={asset.href!}
                            target="_blank"
                            rel="noreferrer"
                          >
                            Open asset · {asset.key}
                          </a>
                        ))}
                    </div>
                  </article>
                ) : null}
              </div>
            ) : (
              <p className="py-8 text-center text-sm text-ink-muted">
                No scenes matched these criteria. Try a wider date range or area.
              </p>
            )}

            <a
              className="mt-4 inline-block text-xs text-brand-300 underline"
              href={result.source.docs}
              target="_blank"
              rel="noreferrer"
            >
              {result.source.name} documentation
            </a>
          </section>
        </>
      ) : (
        <div className="card flex min-h-[220px] flex-col items-center justify-center p-8 text-center">
          <Satellite className="h-9 w-9 text-ink-faint" aria-hidden="true" />
          <h2 className="mt-3 text-base font-semibold text-ink">No search yet</h2>
          <p className="mt-1 max-w-md text-sm text-ink-muted">
            Choose a collection, date range, and bounding box to query the real catalog.
          </p>
        </div>
      )}

      <section className="card p-5" aria-labelledby="other-tools-heading">
        <h2 id="other-tools-heading" className="section-title">
          About the other Chronos tools
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-ink-muted">
          The change detection, forecasting, globe overlays, and scenario pages currently use generated illustrative
          outputs. They do not analyze satellite pixels or provide operational forecasts. Use scene discovery here to
          identify source data; raster processing and validated scientific analysis remain future work.
        </p>
      </section>
    </div>
  );
}
