/**
 * Auth routes and route protection.
 *
 * Google is the only credential, so these tests drive the HTTP surface with
 * locally signed Firebase tokens: the session cookie round-trip, the 401s on
 * protected routes, and the rule that saved projects are per account while
 * the analysis tools stay public.
 */

import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';

import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';
import { createLogger } from '../src/logger.js';
import { createGoogleTokenFixture, type GoogleTokenFixture } from './googleTokenFixture.js';

const PROJECT_ID = 'nexhub-github-test';

const projectBody = {
  name: 'Owned frontier watch',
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

let directory: string;
let app: Express;
let fixture: GoogleTokenFixture;
let sequence = 0;

beforeAll(async () => {
  directory = await mkdtemp(join(tmpdir(), 'chronos-auth-routes-'));
  fixture = await createGoogleTokenFixture(PROJECT_ID);
  vi.stubGlobal('fetch', fixture.jwksFetch());
  const config = loadConfig({
    NODE_ENV: 'test',
    LOG_LEVEL: 'silent',
    FIREBASE_PROJECT_ID: PROJECT_ID,
    SESSION_COOKIE_NAME: 'chronos_test',
    AUTH_FILE: join(directory, 'auth.json'),
    DATA_FILE: join(directory, 'workspace.json'),
    AUTH_RATE_LIMIT_MAX: '1000'
  } as NodeJS.ProcessEnv);
  app = createApp({ config, logger: createLogger(config) });
});

afterAll(async () => {
  await rm(directory, { recursive: true, force: true });
  vi.unstubAllGlobals();
});

function uniqueEmail(label: string): string {
  sequence += 1;
  return `${label}-${sequence}@example.com`;
}

async function signInAs(email: string) {
  const agent = request.agent(app);
  const response = await agent
    .post('/api/v1/auth/google')
    .send({ idToken: await fixture.signToken({ email, subject: `subject-${email}` }) });
  expect(response.status).toBe(200);
  return agent;
}

describe('public surface', () => {
  it('keeps the analysis tools public', async () => {
    await request(app).get('/health').expect(200);
    await request(app).get('/api/v1/sources').expect(200);
  });

  it('rejects anonymous calls for account and saved data', async () => {
    await request(app).get('/api/v1/auth/session').expect(401);
    await request(app).get('/api/v1/auth/me').expect(401);
    await request(app).get('/api/v1/workspace').expect(401);
    await request(app).get('/api/v1/projects').expect(401);
    await request(app).post('/api/v1/projects').send(projectBody).expect(401);
  });
});

describe('Google sign-in', () => {
  it('rejects a token that is not a Google sign-in', async () => {
    const response = await request(app)
      .post('/api/v1/auth/google')
      .send({ idToken: await fixture.signToken({ provider: 'password' }) });
    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('rejects a token for another project', async () => {
    await request(app)
      .post('/api/v1/auth/google')
      .send({ idToken: await fixture.signToken({ audience: 'someone-else' }) })
      .expect(401);
  });

  it('rejects an unverified email', async () => {
    await request(app)
      .post('/api/v1/auth/google')
      .send({ idToken: await fixture.signToken({ emailVerified: false }) })
      .expect(401);
  });

  it('rejects a malformed request body', async () => {
    const response = await request(app).post('/api/v1/auth/google').send({ idToken: 'short' });
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('issues a session cookie and exposes the caller', async () => {
    const email = uniqueEmail('owner');
    const agent = await signInAs(email);

    const session = await agent.get('/api/v1/auth/session').expect(200);
    expect(session.body.user.email).toBe(email);

    const me = await agent.get('/api/v1/auth/me').expect(200);
    expect(me.body.user.email).toBe(email);
  });

  it('rejects a forged session cookie', async () => {
    await request(app).get('/api/v1/auth/session').set('Cookie', 'chronos_test=forged-token').expect(401);
  });

  it('revokes the session on sign-out', async () => {
    const agent = await signInAs(uniqueEmail('leaver'));
    await agent.post('/api/v1/auth/logout').expect(204);
    await agent.get('/api/v1/auth/session').expect(401);
  });
});

describe('saved data ownership', () => {
  it('shows a project only to the account that created it', async () => {
    const alice = await signInAs(uniqueEmail('alice'));
    const bob = await signInAs(uniqueEmail('bob'));

    const created = await alice.post('/api/v1/projects').send(projectBody).expect(201);
    const projectId = created.body.id as string;

    const aliceList = await alice.get('/api/v1/projects').expect(200);
    expect(aliceList.body.projects.map((project: { id: string }) => project.id)).toContain(projectId);

    const bobList = await bob.get('/api/v1/projects').expect(200);
    expect(bobList.body.projects.map((project: { id: string }) => project.id)).not.toContain(projectId);

    // A foreign project is reported as missing, never as forbidden.
    await bob.get(`/api/v1/projects/${projectId}`).expect(404);
    await bob.patch(`/api/v1/projects/${projectId}`).send({ name: 'Taken' }).expect(404);
    await bob.delete(`/api/v1/projects/${projectId}`).expect(404);
    await bob.post(`/api/v1/projects/${projectId}/runs`).send({}).expect(404);
    await bob.get(`/api/v1/projects/${projectId}/export?format=json`).expect(404);

    // The owner can run the project and read the resulting brief.
    const run = await alice.post(`/api/v1/projects/${projectId}/runs`).send({}).expect(201);
    await alice.get(`/api/v1/runs/${run.body.run.id}`).expect(200);
  });
});
