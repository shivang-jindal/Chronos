import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';

import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';
import { createLogger } from '../src/logger.js';
import { AuthService } from '../src/services/auth.service.js';
import { AuthStore } from '../src/store/authStore.js';

let directory: string;
let dataFile: string;
let authFile: string;
let cookie: string;

function buildApp() {
  const config = loadConfig({
    NODE_ENV: 'test',
    LOG_LEVEL: 'silent',
    PORT: '4100',
    SOURCE_MODE: 'embedded',
    DATA_FILE: dataFile,
    AUTH_FILE: authFile,
    AUTH_RATE_LIMIT_MAX: '1000'
  } as NodeJS.ProcessEnv);
  return createApp({ config, logger: createLogger(config) });
}

const app = () => buildApp();

/** Saved work requires a session; this adds the test account's cookie. */
function api() {
  const instance = app();
  return {
    get: (path: string) => request(instance).get(path).set('Cookie', cookie),
    post: (path: string) => request(instance).post(path).set('Cookie', cookie),
    patch: (path: string) => request(instance).patch(path).set('Cookie', cookie),
    delete: (path: string) => request(instance).delete(path).set('Cookie', cookie)
  };
}

const projectBody = {
  name: 'Amazon frontier watch',
  config: {
    layer: 'landsat_annual',
    startDate: '2019-01-01',
    endDate: '2024-12-31',
    bbox: { west: -62, south: -6, east: -58, north: -2 },
    algorithm: 'ccdc',
    confidenceThreshold: 0.6,
    minAreaHa: 0.5,
    outputFormat: 'geojson'
  }
};

beforeAll(async () => {
  directory = await mkdtemp(join(tmpdir(), 'chronos-workspace-'));
  dataFile = join(directory, 'workspace.json');
  authFile = join(directory, 'auth.json');
  const store = new AuthStore(authFile);
  const user = await store.upsertUser({ email: 'workspace-test@example.com', displayName: 'Workspace Test' });
  const session = await new AuthService(store, 1).createSession(user.id);
  cookie = `chronos_session=${session.token}`;
});

afterAll(async () => {
  await rm(directory, { recursive: true, force: true });
});

describe('workspace', () => {
  let projectId = '';
  let runId = '';

  it('starts from an honest, offline-first state', async () => {
    // The simulator's public endpoints stay open; saved work does not.
    await request(app()).get('/api/v1/sources').expect(200);
    await request(app()).get('/api/v1/workspace').expect(401);

    const response = await api().get('/api/v1/workspace').expect(200);
    expect(response.body.projects).toEqual([]);
    expect(response.body.runs).toEqual([]);
    expect(response.body.sources[0]).toMatchObject({
      id: 'nasa-eonet',
      mode: 'embedded',
      configuredMode: 'embedded',
      recordCount: 7
    });
    expect(response.body.sources[0].note).toContain('SOURCE_MODE=live');
  });

  it('saves a named project', async () => {
    const response = await api().post('/api/v1/projects').send(projectBody).expect(201);
    expect(response.body.name).toBe('Amazon frontier watch');
    expect(response.body.kind).toBe('chronos');
    expect(response.body.runCount).toBe(0);
    projectId = response.body.id;
  });

  it('runs the project into a stored change brief', async () => {
    const response = await api()
      .post(`/api/v1/projects/${projectId}/runs`)
      .send({ note: 'First pass' })
      .expect(201);

    const { run } = response.body;
    expect(run.projectId).toBe(projectId);
    expect(run.note).toBe('First pass');
    expect(run.source).toBe('embedded');
    expect(run.output.totalChanges).toBeGreaterThan(0);
    expect(run.output.events.length).toBeGreaterThan(0);
    expect(run.output.headline).toContain('% high confidence');
    expect(response.body.project.runCount).toBe(1);
    runId = run.id;
  });

  it('survives a new app instance reading the same file', async () => {
    const response = await api().get('/api/v1/workspace').expect(200);
    expect(response.body.projects).toHaveLength(1);
    expect(response.body.projects[0].runCount).toBe(1);
    expect(response.body.runs).toHaveLength(1);
    expect(response.body.runs[0].id).toBe(runId);
  });

  it('exports the stored run as CSV and JSON', async () => {
    const csv = await api().get(`/api/v1/projects/${projectId}/export?format=csv`).expect(200);
    expect(csv.headers['content-type']).toContain('text/csv');
    expect(csv.text).toContain('event_id,change_type,area_ha,confidence');
    expect(csv.text).toContain('Amazon frontier watch');

    const json = await api().get(`/api/v1/projects/${projectId}/export?format=json`).expect(200);
    expect(json.body.format).toBe('chronos-brief/1');
    expect(json.body.output.events.length).toBeGreaterThan(0);
    expect(json.body.project).toBe('Amazon frontier watch');
  });

  it('exports the stored run as GeoJSON point features', async () => {
    const response = await api()
      .get(`/api/v1/projects/${projectId}/export?format=geojson`)
      .expect(200);
    expect(response.headers['content-type']).toContain('application/geo+json');
    const body = JSON.parse(response.text) as {
      type: string;
      features: { geometry: { type: string; coordinates: number[] }; properties: Record<string, unknown> }[];
    };
    expect(body.type).toBe('FeatureCollection');
    expect(body.features.length).toBeGreaterThan(0);
    expect(body.features[0]?.geometry.type).toBe('Point');
    expect(body.features[0]?.geometry.coordinates).toHaveLength(2);
    expect(body.features[0]?.properties.change_type).toBeTruthy();
    expect(body.features[0]?.properties.area_ha).toBeGreaterThan(0);
  });

  it('exports any stored run by id', async () => {
    const geojson = await api().get(`/api/v1/runs/${runId}/export?format=geojson`).expect(200);
    const body = JSON.parse(geojson.text) as { run: string; features: unknown[] };
    expect(body.run).toBe(runId);
    expect(body.features.length).toBeGreaterThan(0);

    const json = await api().get(`/api/v1/runs/${runId}/export?format=json`).expect(200);
    expect(json.body.run).toBe(runId);
    expect(json.body.outputBasis).toBe('illustrative-deterministic-model');

    const csv = await api().get(`/api/v1/runs/${runId}/export?format=csv`).expect(200);
    expect(csv.text).toContain('event_id,change_type,area_ha,confidence');

    const brief = await api().get(`/api/v1/runs/${runId}/brief`).expect(200);
    expect(brief.text).toContain('Chronos change brief');

    await api().get('/api/v1/runs/nope/export').expect(404);
    await api().get(`/api/v1/runs/${runId}/export?format=kml`).expect(400);
  });

  it('renders a printable brief', async () => {
    const response = await api().get(`/api/v1/projects/${projectId}/brief`).expect(200);
    expect(response.headers['content-type']).toContain('text/html');
    expect(response.text).toContain('Amazon frontier watch');
    expect(response.text).toContain('Chronos change brief');
    expect(response.text).toContain('Method and provenance');
    expect(response.text).not.toContain('<script');
  });

  it('exchanges a league envelope and imports it back', async () => {
    const envelope = await api().get(`/api/v1/projects/${projectId}/envelope`).expect(200);
    expect(envelope.body).toMatchObject({ format: 'gods-eye/1', kind: 'chronos' });

    const imported = await api()
      .post('/api/v1/league/import')
      .send(envelope.body)
      .expect(201);
    expect(imported.body.matched).toBe('native');
    expect(imported.body.project.config.bbox).toEqual(projectBody.config.bbox);
  });

  it('narrows a sibling envelope to the area of interest it carries', async () => {
    const imported = await api()
      .post('/api/v1/league/import')
      .send({
        format: 'gods-eye/1',
        kind: 'biosphere',
        name: 'Atlantic forest corridor',
        createdAt: new Date().toISOString(),
        payload: {
          app: 'BioSphere',
          version: '1.1.0',
          config: { region: 'latin america' },
          hint: { label: 'Atlantic forest corridor', bbox: { west: -45, south: -25, east: -38, north: -18 } }
        }
      })
      .expect(201);

    expect(imported.body.matched).toBe('hint');
    expect(imported.body.project.config.bbox).toEqual({ west: -45, south: -25, east: -38, north: -18 });
  });

  it('refuses to export a project that has never run', async () => {
    const created = await api()
      .post('/api/v1/projects')
      .send({ ...projectBody, name: 'No runs yet' })
      .expect(201);

    const response = await api().get(`/api/v1/projects/${created.body.id}/export`).expect(409);
    expect(response.body.error.code).toBe('NO_RUN');
  });

  it('returns structured 404s for unknown work', async () => {
    await api().get('/api/v1/projects/nope').expect(404);
    await api().get('/api/v1/runs/nope').expect(404);
  });

  it('deletes a project together with its runs', async () => {
    await api().delete(`/api/v1/projects/${projectId}`).expect(204);
    await api().get(`/api/v1/runs/${runId}`).expect(404);
    const response = await api().get('/api/v1/workspace').expect(200);
    expect(response.body.projects.map((project: { name: string }) => project.name)).not.toContain(
      'Amazon frontier watch'
    );
  });
});

describe('project editing and run comparison', () => {
  let projectId = '';
  let firstRunId = '';
  let secondRunId = '';

  it('creates a project and its first run', async () => {
    const created = await api().post('/api/v1/projects').send(projectBody).expect(201);
    projectId = created.body.id;

    const run = await api().post(`/api/v1/projects/${projectId}/runs`).send({}).expect(201);
    firstRunId = run.body.run.id;
  });

  it('updates the name and configuration through PATCH', async () => {
    const response = await api()
      .patch(`/api/v1/projects/${projectId}`)
      .send({
        name: 'Amazon frontier watch (tightened)',
        config: { ...projectBody.config, confidenceThreshold: 0.85, minAreaHa: 2 }
      })
      .expect(200);

    expect(response.body.name).toBe('Amazon frontier watch (tightened)');
    expect(response.body.config.confidenceThreshold).toBe(0.85);
    expect(response.body.config.minAreaHa).toBe(2);
    expect(response.body.runCount).toBe(1);
  });

  it('rejects an empty patch and unknown projects', async () => {
    const empty = await api().patch(`/api/v1/projects/${projectId}`).send({}).expect(400);
    expect(empty.body.error.code).toBe('VALIDATION_ERROR');
    await api().patch('/api/v1/projects/nope').send({ name: 'x' }).expect(404);
  });

  it('runs the tightened configuration into a second brief', async () => {
    const response = await api()
      .post(`/api/v1/projects/${projectId}/runs`)
      .send({ note: 'After tightening' })
      .expect(201);
    secondRunId = response.body.run.id;
    expect(response.body.run.note).toBe('After tightening');
    expect(response.body.project.runCount).toBe(2);
  });

  it('compares two stored runs with signed deltas', async () => {
    const response = await api()
      .get(`/api/v1/runs/${secondRunId}/compare?to=${firstRunId}`)
      .expect(200);

    expect(response.body.projectId).toBe(projectId);
    expect(response.body.projectName).toBe('Amazon frontier watch (tightened)');
    expect(response.body.base.id).toBe(secondRunId);
    expect(response.body.compare.id).toBe(firstRunId);
    expect(response.body.delta.totalChanges).toBe(
      response.body.compare.totalChanges - response.body.base.totalChanges
    );
    expect(response.body.delta.totalAreaHa).toBeCloseTo(
      response.body.compare.totalAreaHa - response.body.base.totalAreaHa,
      2
    );
    expect(response.body.delta.highConfidence).toBe(
      response.body.compare.confidence.high - response.body.base.confidence.high
    );
    for (const row of response.body.byType) {
      expect(row.deltaCount).toBe(row.compareCount - row.baseCount);
      expect(row.deltaAreaHa).toBeCloseTo(row.compareAreaHa - row.baseAreaHa, 2);
    }
  });

  it('requires a target and refuses cross-project comparisons', async () => {
    await api().get(`/api/v1/runs/${firstRunId}/compare`).expect(400);
    await api().get(`/api/v1/runs/${firstRunId}/compare?to=nope`).expect(404);

    const other = await api()
      .post('/api/v1/projects')
      .send({ ...projectBody, name: 'Other project' })
      .expect(201);
    const otherRun = await api().post(`/api/v1/projects/${other.body.id}/runs`).send({}).expect(201);

    const response = await api()
      .get(`/api/v1/runs/${firstRunId}/compare?to=${otherRun.body.run.id}`)
      .expect(400);
    expect(response.body.error.code).toBe('CROSS_PROJECT');

    await api().delete(`/api/v1/projects/${other.body.id}`).expect(204);
  });
});

describe('saved comparison views', () => {
  let projectId = '';
  let baseRunId = '';
  let compareRunId = '';
  let savedId = '';

  it('creates a project with two runs', async () => {
    const created = await api()
      .post('/api/v1/projects')
      .send({ ...projectBody, name: 'Pinned comparisons' })
      .expect(201);
    projectId = created.body.id;

    const base = await api().post(`/api/v1/projects/${projectId}/runs`).send({ note: 'baseline' }).expect(201);
    baseRunId = base.body.run.id;

    await api()
      .patch(`/api/v1/projects/${projectId}`)
      .send({ config: { ...projectBody.config, confidenceThreshold: 0.85, minAreaHa: 2 } })
      .expect(200);
    const compare = await api().post(`/api/v1/projects/${projectId}/runs`).send({ note: 'tightened' }).expect(201);
    compareRunId = compare.body.run.id;
  });

  it('pins a named comparison and lists it', async () => {
    const created = await api()
      .post(`/api/v1/projects/${projectId}/comparisons`)
      .send({ name: 'Before vs after tightening', baseRunId, compareRunId, note: 'Watch the deforestation row.' })
      .expect(201);
    savedId = created.body.id;

    expect(created.body.projectId).toBe(projectId);
    expect(created.body.note).toBe('Watch the deforestation row.');

    const listed = await api().get(`/api/v1/projects/${projectId}/comparisons`).expect(200);
    expect(listed.body.comparisons).toHaveLength(1);
    expect(listed.body.comparisons[0].name).toBe('Before vs after tightening');
  });

  it('rejects same-run, unknown-run, and invalid pins', async () => {
    const same = await api()
      .post(`/api/v1/projects/${projectId}/comparisons`)
      .send({ name: 'Same run', baseRunId, compareRunId: baseRunId })
      .expect(400);
    expect(same.body.error.code).toBe('SAME_RUN');

    await api()
      .post(`/api/v1/projects/${projectId}/comparisons`)
      .send({ name: '', baseRunId, compareRunId })
      .expect(400);

    await api()
      .post(`/api/v1/projects/${projectId}/comparisons`)
      .send({ name: 'Ghost run', baseRunId: 'nope', compareRunId })
      .expect(404);
  });

  it('appears in the workspace snapshot', async () => {
    const response = await api().get('/api/v1/workspace').expect(200);
    expect(response.body.comparisons.some((item: { id: string }) => item.id === savedId)).toBe(true);
  });

  it('deletes a pinned comparison', async () => {
    await api().delete(`/api/v1/projects/${projectId}/comparisons/${savedId}`).expect(204);
    await api().delete(`/api/v1/projects/${projectId}/comparisons/${savedId}`).expect(404);

    const listed = await api().get(`/api/v1/projects/${projectId}/comparisons`).expect(200);
    expect(listed.body.comparisons).toHaveLength(0);

    await api().delete(`/api/v1/projects/${projectId}`).expect(204);
  });
});
