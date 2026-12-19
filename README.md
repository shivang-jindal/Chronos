# Chronos

> **Earth observation workbench for discovering satellite scenes and organizing reproducible change briefs.**

[![CI](https://github.com/shivang-jindal/Chronos/actions/workflows/ci.yml/badge.svg)](https://github.com/shivang-jindal/Chronos/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-blue)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-18-61dafb)](https://react.dev/)
[![Express](https://img.shields.io/badge/Express-4-lightgrey)](https://expressjs.com/)
[![Vite](https://img.shields.io/badge/Vite-6-646cff)](https://vite.dev/)

---

## What it is

Chronos is a temporal Earth observation workbench. Every satellite layer is a
function of time: move the timeline and the planet changes underneath you.
Ask the assistant what comes next and get a deterministic, reproducible
forecast with confidence bounds — not a black box.

The repository is a complete open-source product:

- **Client** — React 18, Vite 6, TypeScript, Tailwind v4, React Router, TanStack Query
- **Server** — Express 4, Zod-validated API, structured logging, security middleware
- **Shared** — one Zod schema/constant source of truth for both runtime and types

The analysis engine is written as pure functions (`server/src/domain/engine.ts`)
so identical requests always produce identical results. That makes every
endpoint cacheable, auditable, and testable; production deployments swap the
internals for tiled raster / ML inference services without changing contracts.

---

## Current implementation and limits

The implemented live-data workflow searches Microsoft Planetary Computer's STAC API for Landsat Collection 2 Level-2 and Sentinel-2 Level-2A scene metadata by bounding box and date. It returns a bounded metadata page that can be exported as JSON. It does not retrieve raster pixels, create imagery previews, run validated change detection, or forecast environmental outcomes. The globe layers, change detection, forecasting, and scenario outputs elsewhere in this repository are deterministic illustrative models. The older Data Explorer collection catalogue also contains illustrative catalogue entries and should not be treated as live inventory.

The workbench at `/workbench` saves named project configurations on the local machine and stores a brief per run, with CSV, JSON, GeoJSON, and printable HTML exports. Its counts, areas, and confidence split come from the same deterministic illustrative model used by `/change-detection`: they are reproducible for a saved configuration but are not derived from satellite pixels and are not validated change detection. Every export labels that modeling basis. The natural-event section reads NASA EONET open events (embedded snapshot by default, live when `SOURCE_MODE=live`) and only reports whether those events overlap the project area; it is a cross-check, not a detection source. Projects can be exported and imported as a `gods-eye/1` envelope to hand an area of interest to another app in the league.

Some sections below describe the original product vision and aspirational capabilities. They are not a claim that those functions are implemented. See [SPEC.md](SPEC.md) for the vision and this section for present behavior.

## Features

### Temporal globe
1. **4D timeline** — scrub 1984 → 2050 at year, quarter, month, week, or day resolution.
2. **Animation controls** — play, pause, reverse, and speed from 0.25× to 10×.
3. **Comparison mode** — pin two years and compare them side by side.
4. **Layer catalogue** — Landsat, Sentinel-2, Planet NICFI, night lights, urban extents, water, glaciers, coastlines, cropland, sea ice, fire, precipitation, temperature. Each temporal layer carries its archive start year, so the layer panel marks layers with no data at the selected year instead of pretending pixels exist.
5. **Visualization styles** — natural, false colour, NDVI/EVI/SAVI, NDWI/MNDWI, NDBI, NBR/dNBR, NDSI, thermal, night lights, and false-colour composites.
6. **Opacity and per-layer toggles** — build a custom stack without losing state.
7. **Shareable views** — encode camera, time, and layers into a URL-safe token.
8. **Embed mode** — copy an iframe snippet for any saved view.

### Change detection
9. **Five algorithms** — CCDC, LandTrendr, BFAST, dynamic world, and classic differencing.
10. **Typed change events** — deforestation, urbanization, water change, glacier retreat, coastal erosion, fire, agriculture expansion, and more.
11. **Confidence thresholds and minimum area filters** — no noise polygons.
12. **Per-type and per-confidence summaries** — counts and hectare totals for reporting.

### Forecasting
13. **Horizon forecasts** — 1–50 years with lower/upper confidence bounds.
14. **Multiple models** — Earthformer, Prithvi, ConvLSTM, U-Net, random forest, and linear trend, with scenario conditioning.
15. **Ensemble metadata** — confidence level, ensemble size, and processing time reported with every result.

### Scenarios
16. **SSP pathways and policy levers** — carbon pricing, protected areas, reforestation, irrigation efficiency, and urban density.
17. **Per-layer scenario outputs** — one asset descriptor per requested layer at the horizon year.
18. **Region and base-year control** — evaluate any bbox back to 1984.

### Assistant and workflow
19. **Intent-aware AI assistant** — maps natural language to globe actions (add layer, set style, run analysis, create scenario, fly to).
20. **Deterministic, offline-first core** — no external keys required to run, test, or demo the product; connect real providers through configuration.

---

### Workbench: saved work and real deliverables

The workbench is the product's centre of gravity, not a demo panel:

- **Projects** — a named area, window, detector, confidence threshold, and minimum area, stored server-side in `server/.data/workspace.json`. Projects can be renamed and reconfigured after the fact; their run history stays attached.
- **Stored runs** — every execution keeps its result, duration, source mode, and optional note, so the brief survives a reload and can be compared later.
- **Run comparison** — diff any two stored runs of a project: signed deltas for changes, area, confidence split, and each change type, with both absolute sides kept.
- **Anomaly highlighting** — each comparison also flags what deserves a second look: change types that appeared or vanished, areas that moved by half their base, and a shift in the high-confidence share, ranked by severity with the numbers behind every flag.
- **Pinned comparison views** — save a named base/compare pair (with an optional note) under its project, reload it later, and delete it when it is stale. Pins survive restarts with the workspace file and disappear when either run is pruned.
- **Exports** — CSV, JSON, GeoJSON (event centroids as point features), a self-contained printable HTML brief, and a `gods-eye/1` envelope for the other four league apps. Every stored run is exportable individually, not just the latest.
- **Shareable scenario links** — encode a full change-detection configuration (area, window, algorithm, threshold, change types) into a URL with a human-readable summary; opening the link shows the summary and restores the parameters on request.
- **Provenance** — each brief records the provider, whether it was `live`, `embedded`, or `cache`, and the exact generation time.
- **Live or embedded data** — `SOURCE_MODE=live` queries NASA EONET open events with a 5 s timeout and 10-minute TTL; the committed embedded snapshot keeps clones, CI, and offline machines deterministic.
- **Interop** — a native Chronos envelope round-trips exactly; an envelope from a sibling app is narrowed to the area-of-interest hint it carries.

```bash
# Optional: query the live NASA EONET feed instead of the embedded snapshot.
SOURCE_MODE=live npm run dev
```

The JSON store is intentional: it needs no service, no native module, and no
migration step, while the route layer only depends on the store's method
surface, so a Postgres implementation can drop in later.

---

## Quick start

Prerequisites: **Node 20.11+**, **npm 10+**.

```bash
git clone https://github.com/shivang-jindal/Chronos.git
cd Chronos
npm install
npm run dev
```

- Web: <http://localhost:5173>
- API: <http://localhost:4000/health>

Copy `.env.example` to `.env` to change ports, CORS origins, or logging.

### Sign-in and saved work

Google is the only sign-in method: the browser obtains a Firebase ID token
from a Google popup, and the API verifies it against Google's published keys
(signature, audience, issuer, `google.com` provider, verified email) before
creating or linking an account. Sessions are opaque random tokens in an
HTTP-only cookie; only their SHA-256 hashes are stored.

This is a public analysis tool, so **the tools are not gated**. Globe,
forecasting, scenario building, scene search and the assistant work
anonymously. Only saved work - the workbench and the change-detection page
that writes projects - requires an account, and each project and its runs
belong to the account that created them: another account gets a 404, never a
peek. Accounts and sessions live in `server/.data/auth.json` next to the
workspace file (override with `AUTH_FILE`), which keeps the repo's
no-database architecture intact.

Configure the Firebase project id on the API (`FIREBASE_PROJECT_ID`) and the
public web config for the client (`VITE_FIREBASE_*`). Without them the Google
button is disabled with an honest note instead of failing after a click.

---

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | API + web with prefixed output |
| `npm run dev:server` | API only (tsx watch) |
| `npm run dev:client` | Vite dev server only |
| `npm run typecheck` | Shared build, then server and client type-checks |
| `npm run lint` | ESLint over the whole workspace |
| `npm test` | Vitest unit + integration suite |
| `npm run build` | Production build for shared, server, and client |
| `npm run verify` | The full gate: typecheck → lint → test → build |
| `npm run smoke` | Post-deployment smoke test against a running API |

---

## API

All endpoints are under `/api/v1` and validate input with Zod.

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/health` | Liveness/uptime probe |
| `GET` | `/api/v1/version` | Service name and API version |
| `GET` | `/api/v1/capabilities` | Layers, styles, formats, models |
| `GET` | `/api/v1/layers` | Temporal layer catalogue |
| `GET` | `/api/v1/layers/coverage?year=YYYY` | Which layers have data in that year (1984–2050) |
| `POST` | `/api/v1/change-detection` | Run a change-detection analysis |
| `POST` | `/api/v1/forecasting` | Generate a horizon forecast |
| `POST` | `/api/v1/scenarios` | Evaluate a policy scenario |
| `POST` | `/api/v1/share-links` | Encode a shareable view |
| `GET` | `/api/v1/share-links/:token` | Decode a shareable view |
| `POST` | `/api/v1/scenario-links` | Encode a scenario configuration with its summary |
| `GET` | `/api/v1/scenario-links/:token` | Decode a scenario link |
| `POST` | `/api/v1/ai/chat` | Assistant reply + globe actions |
| `GET` | `/api/v1/workspace` | Projects, runs, and source status |
| `GET` | `/api/v1/sources` | Data provider status |
| `POST` | `/api/v1/sources/refresh` | Refresh the live provider (or re-affirm the snapshot) |
| `GET` | `/api/v1/projects` | List saved projects |
| `POST` | `/api/v1/projects` | Save a named project |
| `GET/PATCH/DELETE` | `/api/v1/projects/:id` | Read, rename, reconfigure, or delete |
| `POST` | `/api/v1/projects/:id/runs` | Run the project into a stored brief |
| `GET` | `/api/v1/projects/:id/runs` | Run history |
| `GET` | `/api/v1/runs/:id` | One stored run |
| `GET` | `/api/v1/runs/:id/compare?to=<runId>` | Diff two runs of the same project, with anomalies |
| `GET` | `/api/v1/projects/:id/comparisons` | Saved comparison views for a project |
| `POST` | `/api/v1/projects/:id/comparisons` | Pin a named base/compare pair |
| `DELETE` | `/api/v1/projects/:id/comparisons/:comparisonId` | Remove a pinned comparison |
| `GET` | `/api/v1/projects/:id/export?format=csv\|json\|geojson` | Download the latest brief |
| `GET` | `/api/v1/runs/:id/export?format=csv\|json\|geojson` | Download one stored run |
| `GET` | `/api/v1/runs/:id/brief` | Printable HTML brief for one run |
| `GET` | `/api/v1/projects/:id/brief` | Printable HTML brief |
| `GET` | `/api/v1/projects/:id/envelope` | Portable `gods-eye/1` envelope |
| `POST` | `/api/v1/league/import` | Import an envelope from any league app |
| `POST` | `/api/v1/auth/google` | Exchange a Firebase ID token for a session cookie |
| `GET` | `/api/v1/auth/session` | Current account, or `401` when signed out |
| `GET` | `/api/v1/auth/me` | Current account (requires a session) |
| `POST` | `/api/v1/auth/logout` | Revoke the session |

Saved-work routes (`/workspace`, `/projects`, `/runs`, `/league/import`) require
a session; source status stays public.

Validation failures return `400` with a machine-readable `issues` array.
Unknown routes return a structured `404`. Unexpected failures never leak
internals — the client sees `INTERNAL_ERROR` and the server logs the details.

---

## Architecture

```
Chronos/
├── client/                 # React 18 + Vite 6 + Tailwind v4
│   └── src/
│       ├── components/     # shell, timeline, layers, modals, globe
│       ├── pages/          # globe, change detection, forecasting, scenarios, AI, data, settings
│       └── store/          # Zustand store (persisted view state)
├── server/
│   └── src/
│       ├── domain/engine.ts  # deterministic analysis + assistant
│   ├── domain/workbench.ts # stored change brief
│   ├── providers/          # live feed + embedded snapshot
│   ├── store/              # atomic JSON persistence
│       ├── http/             # routes and middleware
│       └── app.ts            # testable Express factory
├── shared/                 # Zod schemas, constants, derived types
└── scripts/                # dev launcher, verify pipeline, smoke test
```

The server exports `createApp({ config, logger })` so integration tests exercise
the real middleware stack without binding a port.

---

## Testing

80 tests cover the deterministic engine, validation, error handling, workspace
persistence, project editing, run comparison and anomaly detection, pinned
comparison views, scenario links, per-run and GeoJSON exports, league
envelopes, and every public endpoint:

```bash
npm test
```

Tests use Vitest and Supertest against the real Express app with rate limiting
disabled for the `test` environment.

---

## Contributing

Issues and pull requests are welcome — see [CONTRIBUTING.md](CONTRIBUTING.md) and
the [Code of Conduct](CODE_OF_CONDUCT.md). Security reports go through
[SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE) © 2026 Shivang Jindal

## Firebase

- **Project:** `nexhub-github` (all Nex sites share this project).
- **Hosting site:** https://chronos-nex.web.app
- **Web app:** none registered for this site; reuse the shared web config below.
- **Web config (public by design - the apiKey is not a secret):**
  ```js
  { apiKey: "AIzaSyARiystwHlevMcBQQRtmhn6ABlLz72Dzos", authDomain: "nexhub-github.firebaseapp.com",
    projectId: "nexhub-github", storageBucket: "nexhub-github.firebasestorage.app", messagingSenderId: "558198861790" }
  ```
- **Deploy:** `npm run build`, then `firebase deploy --only hosting:chronos-nex --project nexhub-github`
  (requires `{ "hosting": { "site": "chronos-nex", "public": "client/dist" } }` in `firebase.json`).
- **Authorized domains:** Firebase console -> Authentication -> Settings -> Authorized domains -> add `chronos-nex.web.app`.
- **Project quota:** new Firebase projects cannot be created (the org is at its 9-project limit), so new products get another Hosting site inside an existing project.
