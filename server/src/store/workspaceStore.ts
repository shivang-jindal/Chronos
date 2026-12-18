/**
 * Durable workspace storage.
 *
 * The five Gods-Eye apps are single-tenant analysis tools, so the default
 * persistence target is a JSON document on disk rather than a database: it
 * needs no service, no native build, and no migration step to clone and run.
 * Writes are atomic (temp file + rename) and serialised, so a crash mid-write
 * cannot truncate the workspace.
 *
 * Swap this class for a Postgres-backed implementation without touching the
 * routes: they only depend on the method surface below.
 */

import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

export interface StoreProject<C> {
  id: string;
  kind: string;
  name: string;
  config: C;
  /** Account that created the project. Null for projects saved before sign-in existed. */
  ownerId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface StoreRun<O> {
  id: string;
  projectId: string;
  kind: string;
  createdAt: string;
  durationMs: number;
  provider: string;
  source: 'live' | 'embedded' | 'cache';
  summary: string;
  note: string | null;
  output: O;
}

/** A pinned base/compare pair of runs, saved under a project with a name. */
export interface StoreComparison {
  id: string;
  projectId: string;
  name: string;
  baseRunId: string;
  compareRunId: string;
  note: string | null;
  createdAt: string;
}

interface Snapshot<C, O> {
  version: 1;
  projects: StoreProject<C>[];
  runs: StoreRun<O>[];
  comparisons: StoreComparison[];
}

export interface ProjectSummary<C> extends StoreProject<C> {
  runCount: number;
  lastRunAt: string | null;
}

/** Keep the on-disk document bounded so it cannot grow without limit. */
const MAX_PROJECTS = 200;
const MAX_RUNS_PER_PROJECT = 50;
const MAX_RUNS = 2000;
const MAX_COMPARISONS_PER_PROJECT = 100;

function emptySnapshot<C, O>(): Snapshot<C, O> {
  return { version: 1, projects: [], runs: [], comparisons: [] };
}

export class WorkspaceStore<C, O> {
  private snapshot: Snapshot<C, O> = emptySnapshot<C, O>();
  private loading: Promise<void> | null = null;
  private writing: Promise<void> = Promise.resolve();

  constructor(private readonly file: string) {}

  private async readOnce(): Promise<void> {
    try {
      const raw = await readFile(this.file, 'utf8');
      const parsed = JSON.parse(raw) as Partial<Snapshot<C, O>>;
      if (!Array.isArray(parsed.projects) || !Array.isArray(parsed.runs)) return;
      // `comparisons` arrived later; older workspace files simply lack it.
      this.snapshot = {
        version: 1,
        projects: parsed.projects,
        runs: parsed.runs,
        comparisons: Array.isArray(parsed.comparisons) ? parsed.comparisons : []
      };
    } catch {
      // A missing or corrupt file is treated as an empty workspace: the tool
      // stays usable instead of failing the whole API at boot.
      this.snapshot = emptySnapshot<C, O>();
    }
  }

  private ready(): Promise<void> {
    this.loading ??= this.readOnce();
    return this.loading;
  }

  private persist(): Promise<void> {
    const body = JSON.stringify(this.snapshot, null, 2);
    this.writing = this.writing
      .then(async () => {
        await mkdir(dirname(this.file), { recursive: true });
        const temp = `${this.file}.tmp`;
        await writeFile(temp, body, 'utf8');
        await rename(temp, this.file);
      })
      .catch(() => {
        // Keep serving from memory; the next write retries.
      });
    return this.writing;
  }

  private decorate(project: StoreProject<C>): ProjectSummary<C> {
    const runs = this.snapshot.runs.filter((run) => run.projectId === project.id);
    const last = runs.reduce<string | null>((latest, run) => {
      if (!latest) return run.createdAt;
      return run.createdAt > latest ? run.createdAt : latest;
    }, null);
    return { ...project, runCount: runs.length, lastRunAt: last };
  }

  /**
   * Finds a project, optionally scoped to its owner. A project owned by
   * someone else resolves as missing, never as forbidden, so the API cannot be
   * used to probe for the existence of foreign ids.
   */
  private findProject(id: string, ownerId?: string): StoreProject<C> | null {
    const project = this.snapshot.projects.find((candidate) => candidate.id === id);
    if (!project || (ownerId !== undefined && project.ownerId !== ownerId)) return null;
    return project;
  }

  private ownsProject(projectId: string, ownerId?: string): boolean {
    return this.findProject(projectId, ownerId) !== null;
  }

  async listProjects(ownerId?: string): Promise<ProjectSummary<C>[]> {
    await this.ready();
    return this.snapshot.projects
      .filter((project) => ownerId === undefined || project.ownerId === ownerId)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .map((project) => this.decorate(project));
  }

  async getProject(id: string, ownerId?: string): Promise<ProjectSummary<C> | null> {
    await this.ready();
    const project = this.findProject(id, ownerId);
    return project ? this.decorate(project) : null;
  }

  async createProject(kind: string, name: string, config: C, ownerId?: string): Promise<ProjectSummary<C>> {
    await this.ready();
    const now = new Date().toISOString();
    const project: StoreProject<C> = {
      id: randomUUID(),
      kind,
      name,
      config,
      ownerId: ownerId ?? null,
      createdAt: now,
      updatedAt: now
    };

    this.snapshot.projects.unshift(project);
    if (this.snapshot.projects.length > MAX_PROJECTS) {
      const dropped = this.snapshot.projects.splice(MAX_PROJECTS);
      const droppedIds = new Set(dropped.map((item) => item.id));
      this.snapshot.runs = this.snapshot.runs.filter((run) => !droppedIds.has(run.projectId));
      this.snapshot.comparisons = this.snapshot.comparisons.filter((item) => !droppedIds.has(item.projectId));
    }

    await this.persist();
    return this.decorate(project);
  }

  async updateProject(
    id: string,
    patch: { name?: string; config?: C },
    ownerId?: string
  ): Promise<ProjectSummary<C> | null> {
    await this.ready();
    const project = this.findProject(id, ownerId);
    if (!project) return null;

    if (patch.name !== undefined) project.name = patch.name;
    if (patch.config !== undefined) project.config = patch.config;
    project.updatedAt = new Date().toISOString();

    await this.persist();
    return this.decorate(project);
  }

  async deleteProject(id: string, ownerId?: string): Promise<boolean> {
    await this.ready();
    if (!this.findProject(id, ownerId)) return false;
    this.snapshot.projects = this.snapshot.projects.filter((project) => project.id !== id);
    this.snapshot.runs = this.snapshot.runs.filter((run) => run.projectId !== id);
    this.snapshot.comparisons = this.snapshot.comparisons.filter((item) => item.projectId !== id);
    await this.persist();
    return true;
  }

  async listRuns(projectId?: string, ownerId?: string): Promise<StoreRun<O>[]> {
    await this.ready();
    const owned = ownerId === undefined
      ? null
      : new Set(this.snapshot.projects.filter((project) => project.ownerId === ownerId).map((project) => project.id));
    const runs = this.snapshot.runs.filter(
      (run) => (projectId ? run.projectId === projectId : true) && (owned ? owned.has(run.projectId) : true)
    );
    return runs.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async getRun(id: string, ownerId?: string): Promise<StoreRun<O> | null> {
    await this.ready();
    const run = this.snapshot.runs.find((candidate) => candidate.id === id);
    if (!run || !this.ownsProject(run.projectId, ownerId)) return null;
    return run;
  }

  async addRun(run: Omit<StoreRun<O>, 'id'>, ownerId?: string): Promise<StoreRun<O>> {
    await this.ready();
    if (!this.ownsProject(run.projectId, ownerId)) {
      throw Object.assign(new Error('Project not found'), { statusCode: 404, code: 'NOT_FOUND' });
    }
    const record: StoreRun<O> = { id: randomUUID(), ...run };
    this.snapshot.runs.unshift(record);

    const removed = new Set<string>();
    const forProject = this.snapshot.runs.filter((candidate) => candidate.projectId === run.projectId);
    if (forProject.length > MAX_RUNS_PER_PROJECT) {
      const stale = forProject.slice(MAX_RUNS_PER_PROJECT);
      for (const item of stale) removed.add(item.id);
      this.snapshot.runs = this.snapshot.runs.filter((candidate) => !removed.has(candidate.id));
    }
    if (this.snapshot.runs.length > MAX_RUNS) {
      for (const item of this.snapshot.runs.slice(MAX_RUNS)) removed.add(item.id);
      this.snapshot.runs = this.snapshot.runs.slice(0, MAX_RUNS);
    }
    if (removed.size > 0) {
      // A pinned comparison whose runs were pruned would be a dead link.
      this.snapshot.comparisons = this.snapshot.comparisons.filter(
        (item) => !removed.has(item.baseRunId) && !removed.has(item.compareRunId)
      );
    }

    const project = this.snapshot.projects.find((candidate) => candidate.id === run.projectId);
    if (project) project.updatedAt = new Date().toISOString();

    await this.persist();
    return record;
  }

  async listAllComparisons(ownerId?: string): Promise<StoreComparison[]> {
    await this.ready();
    const owned =
      ownerId === undefined
        ? null
        : new Set(this.snapshot.projects.filter((project) => project.ownerId === ownerId).map((project) => project.id));
    return this.snapshot.comparisons
      .filter((item) => (owned ? owned.has(item.projectId) : true))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async listComparisons(projectId: string, ownerId?: string): Promise<StoreComparison[]> {
    await this.ready();
    if (!this.ownsProject(projectId, ownerId)) {
      throw Object.assign(new Error('Project not found'), { statusCode: 404, code: 'NOT_FOUND' });
    }
    return this.snapshot.comparisons
      .filter((item) => item.projectId === projectId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async createComparison(
    projectId: string,
    input: { name: string; baseRunId: string; compareRunId: string; note?: string },
    ownerId?: string
  ): Promise<StoreComparison> {
    await this.ready();
    if (!this.ownsProject(projectId, ownerId)) {
      throw Object.assign(new Error('Project not found'), { statusCode: 404, code: 'NOT_FOUND' });
    }
    if (input.baseRunId === input.compareRunId) {
      throw Object.assign(new Error('A comparison needs two different runs'), {
        statusCode: 400,
        code: 'SAME_RUN'
      });
    }
    const inProject = (runId: string) =>
      this.snapshot.runs.some((run) => run.id === runId && run.projectId === projectId);
    if (!inProject(input.baseRunId) || !inProject(input.compareRunId)) {
      throw Object.assign(new Error('Both runs must exist in this project'), {
        statusCode: 404,
        code: 'RUN_NOT_FOUND'
      });
    }
    if (this.snapshot.comparisons.filter((item) => item.projectId === projectId).length >= MAX_COMPARISONS_PER_PROJECT) {
      throw Object.assign(new Error('This project has reached its saved-comparison limit'), {
        statusCode: 409,
        code: 'COMPARISON_LIMIT_REACHED'
      });
    }

    const record: StoreComparison = {
      id: randomUUID(),
      projectId,
      name: input.name,
      baseRunId: input.baseRunId,
      compareRunId: input.compareRunId,
      note: input.note ?? null,
      createdAt: new Date().toISOString()
    };
    this.snapshot.comparisons.unshift(record);
    await this.persist();
    return record;
  }

  async deleteComparison(projectId: string, comparisonId: string, ownerId?: string): Promise<boolean> {
    await this.ready();
    if (!this.ownsProject(projectId, ownerId)) {
      throw Object.assign(new Error('Project not found'), { statusCode: 404, code: 'NOT_FOUND' });
    }
    const index = this.snapshot.comparisons.findIndex(
      (item) => item.id === comparisonId && item.projectId === projectId
    );
    if (index < 0) return false;
    this.snapshot.comparisons.splice(index, 1);
    await this.persist();
    return true;
  }
}
