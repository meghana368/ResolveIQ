import type {
  Environment,
  HindsightMemoryUnit,
  HindsightReflectResult,
  Incident,
  IncidentCategory,
  IncidentStatus,
  IntegrationStatus,
  PostMortem,
  RecalledMemoryItem,
  Runbook,
  Severity,
} from '../../shared/types';

async function requestJson<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers ?? {}),
    },
  });

  const data = (await res.json().catch(() => ({}))) as T & {
    error?: string;
    code?: string;
  };

  if (!res.ok) {
    const err = new Error(data.error || `Request failed with status ${res.status}`) as Error & {
      status?: number;
      code?: string;
      payload?: unknown;
    };
    err.status = res.status;
    err.code = data.code;
    err.payload = data;
    throw err;
  }

  return data;
}

export interface DashboardData {
  totalIncidents: number;
  activeIncidents: number;
  resolvedIncidents: number;
  runbooksCount: number;
  recentIncidents: Incident[];
  integrations: IntegrationStatus;
}

export async function fetchDashboard(): Promise<DashboardData> {
  return requestJson<DashboardData>('/api/dashboard');
}

export async function fetchIntegrationsStatus(): Promise<IntegrationStatus> {
  return requestJson<IntegrationStatus>('/api/integrations/status');
}

export async function fetchIncidents(filters?: {
  q?: string;
  severity?: string;
  status?: string;
  service?: string;
}): Promise<{ incidents: Incident[]; services: string[] }> {
  const params = new URLSearchParams();
  if (filters?.q) params.set('q', filters.q);
  if (filters?.severity && filters.severity !== 'All') params.set('severity', filters.severity);
  if (filters?.status && filters.status !== 'All') params.set('status', filters.status);
  if (filters?.service && filters.service !== 'All') params.set('service', filters.service);
  const qs = params.toString();
  return requestJson<{ incidents: Incident[]; services: string[] }>(
    `/api/incidents${qs ? `?${qs}` : ''}`
  );
}

export async function fetchIncident(id: string): Promise<{ incident: Incident }> {
  return requestJson<{ incident: Incident }>(`/api/incidents/${encodeURIComponent(id)}`);
}

export interface CreateIncidentPayload {
  title: string;
  description: string;
  errorLogs: string;
  affectedService: string;
  environment: Environment;
  severity: Severity;
  category: IncidentCategory;
  additionalNotes: string;
}

export interface HindsightRecallResponse {
  status: 'matched' | 'no_matches' | 'not_configured' | 'error';
  memories: RecalledMemoryItem[];
  message: string;
}

export async function investigateIncident(payload: CreateIncidentPayload): Promise<{
  incident: Incident;
  hindsightRecall: HindsightRecallResponse;
}> {
  return requestJson('/api/incidents/investigate', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function reinvestigateIncident(id: string): Promise<{
  incident: Incident;
  hindsightRecall: HindsightRecallResponse;
}> {
  return requestJson(`/api/incidents/${encodeURIComponent(id)}/reinvestigate`, {
    method: 'POST',
  });
}

export async function updateIncidentStatus(
  id: string,
  status: IncidentStatus
): Promise<{ incident: Incident }> {
  return requestJson(`/api/incidents/${encodeURIComponent(id)}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export interface PostMortemPayload {
  confirmedRootCause: string;
  investigationPerformed: string;
  actualResolution: string;
  resolutionWorked: boolean;
  lessonsLearned: string;
  runbookUsed: string;
  retainToMemory: boolean;
}

export async function savePostMortem(
  incidentId: string,
  payload: PostMortemPayload
): Promise<{
  incident: Incident;
  postMortem: PostMortem;
  hindsightRetain: {
    attempted: boolean;
    success: boolean;
    bankId?: string;
    error?: string;
  };
}> {
  return requestJson(`/api/incidents/${encodeURIComponent(incidentId)}/post-mortem`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function fetchPostMortems(): Promise<{ postMortems: PostMortem[] }> {
  return requestJson('/api/post-mortems');
}

export async function fetchRunbooks(): Promise<{ runbooks: Runbook[] }> {
  return requestJson('/api/runbooks');
}

export interface RunbookPayload {
  title: string;
  category: IncidentCategory;
  description: string;
  investigationSteps: string[];
  resolutionSteps: string[];
}

export async function createRunbook(payload: RunbookPayload): Promise<{ runbook: Runbook }> {
  return requestJson('/api/runbooks', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateRunbook(
  id: string,
  payload: RunbookPayload
): Promise<{ runbook: Runbook }> {
  return requestJson(`/api/runbooks/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export async function deleteRunbook(id: string): Promise<{ ok: boolean }> {
  return requestJson(`/api/runbooks/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export interface MemoryCenterData {
  configured: boolean;
  connected: boolean;
  bankId: string;
  total: number;
  items: HindsightMemoryUnit[];
  message?: string;
  localPostMortemCount: number;
  retainedPostMortemCount: number;
}

export async function fetchMemoryCenter(q?: string): Promise<MemoryCenterData> {
  const params = new URLSearchParams();
  if (q?.trim()) params.set('q', q.trim());
  const qs = params.toString();
  return requestJson(`/api/memory${qs ? `?${qs}` : ''}`);
}

export async function searchHindsightRecall(query: string): Promise<HindsightRecallResponse> {
  return requestJson('/api/memory/recall', {
    method: 'POST',
    body: JSON.stringify({ query }),
  });
}

export async function runHindsightReflect(query?: string): Promise<{
  configured: boolean;
  connected: boolean;
  bankId: string;
  reflection?: HindsightReflectResult;
  message?: string;
}> {
  return requestJson('/api/memory/reflect', {
    method: 'POST',
    body: JSON.stringify({ query: query || '' }),
  });
}
