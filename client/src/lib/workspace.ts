import type {
  ChangeBriefRun,
  LeagueEnvelope,
  RunComparison,
  SavedComparison,
  SavedComparisonInput,
  SourceStatus,
  WorkspaceProject,
  WorkspaceSnapshot
} from '@chronos/shared';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    credentials: 'include',
    ...init,
    headers: { 'content-type': 'application/json', ...(init?.headers ?? {}) }
  });

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const body = (await response.json()) as { error?: { message?: string } };
      if (body.error?.message) message = body.error.message;
    } catch {
      // Keep the status-based message when the body is not JSON.
    }
    throw new Error(message);
  }

  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

export const workspaceApi = {
  snapshot: () => request<WorkspaceSnapshot>('/api/v1/workspace'),

  refreshSources: () => request<{ sources: SourceStatus[] }>('/api/v1/sources/refresh', { method: 'POST' }),

  createProject: (body: { name: string; config: WorkspaceProject['config'] }) =>
    request<WorkspaceProject>('/api/v1/projects', { method: 'POST', body: JSON.stringify(body) }),

  runProject: (id: string, note?: string) =>
    request<{ run: ChangeBriefRun; project: WorkspaceProject }>(`/api/v1/projects/${id}/runs`, {
      method: 'POST',
      body: JSON.stringify({ note })
    }),

  updateProject: (id: string, patch: { name?: string; config?: WorkspaceProject['config'] }) =>
    request<WorkspaceProject>(`/api/v1/projects/${id}`, { method: 'PATCH', body: JSON.stringify(patch) }),

  deleteProject: (id: string) => request<void>(`/api/v1/projects/${id}`, { method: 'DELETE' }),

  compareRuns: (id: string, to: string) =>
    request<RunComparison>(`/api/v1/runs/${id}/compare?to=${encodeURIComponent(to)}`),

  saveComparison: (projectId: string, body: SavedComparisonInput) =>
    request<SavedComparison>(`/api/v1/projects/${projectId}/comparisons`, {
      method: 'POST',
      body: JSON.stringify(body)
    }),

  deleteComparison: (projectId: string, comparisonId: string) =>
    request<void>(`/api/v1/projects/${projectId}/comparisons/${comparisonId}`, { method: 'DELETE' }),

  envelope: (id: string) => request<LeagueEnvelope>(`/api/v1/projects/${id}/envelope`),

  importEnvelope: (envelope: LeagueEnvelope) =>
    request<{ project: WorkspaceProject; matched: 'native' | 'hint' }>('/api/v1/league/import', {
      method: 'POST',
      body: JSON.stringify(envelope)
    })
};

export type BriefExportFormat = 'csv' | 'json' | 'geojson';

export function exportUrl(projectId: string, format: BriefExportFormat): string {
  return `/api/v1/projects/${projectId}/export?format=${format}`;
}

export function briefUrl(projectId: string): string {
  return `/api/v1/projects/${projectId}/brief`;
}

export function runExportUrl(runId: string, format: BriefExportFormat): string {
  return `/api/v1/runs/${runId}/export?format=${format}`;
}

export function runBriefUrl(runId: string): string {
  return `/api/v1/runs/${runId}/brief`;
}

export function downloadJson(fileName: string, value: unknown): void {
  const blob = new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  URL.revokeObjectURL(url);
}
