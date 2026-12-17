import { HindsightClient } from '@vectorize-io/hindsight-client';
import type {
  HindsightMemoryUnit,
  HindsightReflectResult,
  Incident,
  PostMortem,
  RecalledMemoryItem,
} from '../shared/types';

const DEFAULT_HINDSIGHT_BASE_URL = 'https://api.hindsight.vectorize.io';
const DEFAULT_HINDSIGHT_BANK_ID = 'resolveiq-incidents';

function cleanEnv(val?: string): string {
  const trimmed = (val ?? '').trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

export function getHindsightConfig() {
  const rawBase = cleanEnv(process.env.HINDSIGHT_BASE_URL);
  const baseUrl = (rawBase || DEFAULT_HINDSIGHT_BASE_URL).replace(/\/+$/, '');
  const apiKey = cleanEnv(process.env.HINDSIGHT_API_KEY);
  const bankId = cleanEnv(process.env.HINDSIGHT_BANK_ID) || DEFAULT_HINDSIGHT_BANK_ID;
  const isCloud =
    baseUrl.includes('hindsight.vectorize.io') || baseUrl.includes('api.hindsight.ai');
  const configured = isCloud ? Boolean(apiKey) : Boolean(rawBase);

  return {
    baseUrl,
    apiKey,
    bankId,
    isCloud,
    configured,
  };
}

function createHindsightClient(): HindsightClient | null {
  const cfg = getHindsightConfig();
  if (!cfg.configured) {
    return null;
  }
  return new HindsightClient({
    baseUrl: cfg.baseUrl,
    ...(cfg.apiKey ? { apiKey: cfg.apiKey } : {}),
  });
}

let bankInitializedFor: string | null = null;

async function ensureBank(client: HindsightClient, bankId: string): Promise<void> {
  if (bankInitializedFor === bankId) {
    return;
  }
  try {
    await client.createBank(bankId, {
      name: 'ResolveIQ Incident Memory',
      reflectMission:
        'Synthesize verified incident root causes, recurring infrastructure failure modes, and proven DevOps resolutions across historical production incidents.',
      retainMission:
        'Preserve factual incident records: affected service, environment, severity, error signatures, engineer-confirmed root cause, investigation steps, verified resolution, runbook used, and lessons learned.',
      enableObservations: true,
      enableTextSearch: true,
      enableGraphRetrieval: true,
    });
    bankInitializedFor = bankId;
  } catch (err) {
    // Bank may already exist or server may have bank config API disabled; proceed to operations.
    console.warn('[ResolveIQ Hindsight] createBank skipped/warning:', err instanceof Error ? err.message : String(err));
    bankInitializedFor = bankId;
  }
}

export async function checkHindsightHealth(): Promise<{
  configured: boolean;
  connected: boolean;
  baseUrl: string;
  bankId: string;
  version?: string;
  message: string;
}> {
  const cfg = getHindsightConfig();
  if (!cfg.configured) {
    return {
      configured: false,
      connected: false,
      baseUrl: cfg.baseUrl,
      bankId: cfg.bankId,
      message:
        'Hindsight is not configured. Set HINDSIGHT_API_KEY (and optionally HINDSIGHT_BASE_URL and HINDSIGHT_BANK_ID) in server environment secrets.',
    };
  }

  const client = createHindsightClient();
  if (!client) {
    return {
      configured: false,
      connected: false,
      baseUrl: cfg.baseUrl,
      bankId: cfg.bankId,
      message: 'Unable to initialize Hindsight client.',
    };
  }

  try {
    const versionInfo = await client.getVersion();
    return {
      configured: true,
      connected: true,
      baseUrl: cfg.baseUrl,
      bankId: cfg.bankId,
      version: versionInfo.api_version,
      message: `Connected to Hindsight API v${versionInfo.api_version} (Bank: ${cfg.bankId}).`,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to reach Hindsight API';
    return {
      configured: true,
      connected: false,
      baseUrl: cfg.baseUrl,
      bankId: cfg.bankId,
      message: `Hindsight configured but unreachable: ${msg}`,
    };
  }
}

export async function retainVerifiedResolution(
  incident: Incident,
  postMortem: PostMortem
): Promise<{
  success: boolean;
  bankId: string;
  itemsCount?: number;
  error?: string;
}> {
  const cfg = getHindsightConfig();
  const client = createHindsightClient();
  if (!client) {
    return {
      success: false,
      bankId: cfg.bankId,
      error:
        'Hindsight is not configured. Set HINDSIGHT_API_KEY (and HINDSIGHT_BASE_URL if self-hosted) in server environment secrets to retain verified memories.',
    };
  }

  try {
    await ensureBank(client, cfg.bankId);

    const content = [
      `VERIFIED INCIDENT POST-MORTEM`,
      `Incident ID: ${incident.id}`,
      `Incident Title: ${incident.title}`,
      `Affected Service: ${incident.affectedService}`,
      `Environment: ${incident.environment}`,
      `Severity: ${incident.severity}`,
      `Category: ${incident.category}`,
      `Occurred At: ${incident.createdAt}`,
      `Incident Description: ${incident.description}`,
      incident.errorLogs ? `Error Logs:\n${incident.errorLogs}` : '',
      `Confirmed Root Cause (Engineer-Verified): ${postMortem.confirmedRootCause}`,
      `Investigation Performed: ${postMortem.investigationPerformed}`,
      `Verified Resolution: ${postMortem.actualResolution}`,
      `Resolution Worked: ${postMortem.resolutionWorked ? 'Yes - Verified Successful' : 'No - Did Not Resolve'}`,
      postMortem.runbookUsed ? `Runbook Used: ${postMortem.runbookUsed}` : 'Runbook Used: None',
      `Lessons Learned: ${postMortem.lessonsLearned}`,
    ]
      .filter(Boolean)
      .join('\n');

    const serviceTag = `service:${incident.affectedService.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
    const categoryTag = `category:${incident.category.toLowerCase()}`;
    const severityTag = `severity:${incident.severity.toLowerCase()}`;

    const retainResult = await client.retain(cfg.bankId, content, {
      timestamp: new Date(incident.createdAt),
      context: `Engineer-confirmed incident resolution and post-mortem for ${incident.affectedService} (${incident.environment}, ${incident.severity}): ${incident.title}`,
      documentId: `incident-${incident.id}`,
      updateMode: 'replace',
      async: false,
      tags: ['verified_resolution', serviceTag, categoryTag, severityTag],
      metadata: {
        record_type: 'verified_post_mortem',
        verified: 'true',
        incident_id: incident.id,
        incident_title: incident.title,
        affected_service: incident.affectedService,
        environment: incident.environment,
        severity: incident.severity,
        category: incident.category,
        confirmed_root_cause: postMortem.confirmedRootCause,
        actual_resolution: postMortem.actualResolution,
        resolution_worked: String(postMortem.resolutionWorked),
        runbook_used: postMortem.runbookUsed || 'None',
        lessons_learned: postMortem.lessonsLearned,
      },
    });

    if (!retainResult.success) {
      return {
        success: false,
        bankId: retainResult.bank_id || cfg.bankId,
        error: 'Hindsight did not confirm a successful retain operation.',
      };
    }

    return {
      success: true,
      bankId: retainResult.bank_id || cfg.bankId,
      itemsCount: retainResult.items_count,
    };
  } catch (err) {
    return {
      success: false,
      bankId: cfg.bankId,
      error: err instanceof Error ? err.message : 'Hindsight retain request failed',
    };
  }
}

function parseFieldFromText(text: string, label: string): string | undefined {
  const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`^${escaped}:\\s*(.+)$`, 'im');
  const match = text.match(regex);
  return match?.[1]?.trim();
}

export async function recallSimilarIncidents(
  queryInput: {
    title: string;
    description: string;
    errorLogs: string;
    affectedService: string;
    category: string;
  },
  limit = 6
): Promise<{
  status: 'matched' | 'no_matches' | 'not_configured' | 'error';
  memories: RecalledMemoryItem[];
  message: string;
}> {
  const cfg = getHindsightConfig();
  const client = createHindsightClient();
  if (!client) {
    return {
      status: 'not_configured',
      memories: [],
      message:
        'Hindsight is not configured. Set HINDSIGHT_API_KEY in server environment secrets to enable historical incident recall.',
    };
  }

  try {
    await ensureBank(client, cfg.bankId);

    const query = [
      `Incident: ${queryInput.title}`,
      `Service: ${queryInput.affectedService}`,
      `Category: ${queryInput.category}`,
      `Description: ${queryInput.description}`,
      queryInput.errorLogs ? `Error Logs: ${queryInput.errorLogs.slice(0, 600)}` : '',
    ]
      .filter(Boolean)
      .join(' | ');

    const recallResponse = await client.recall(cfg.bankId, query, {
      budget: 'mid',
      maxTokens: 2500,
      includeEntities: true,
    });

    const results = (recallResponse.results || []).slice(0, limit);

    if (results.length === 0) {
      return {
        status: 'no_matches',
        memories: [],
        message: 'No relevant past incidents found in Hindsight memory.',
      };
    }

    const mapped: RecalledMemoryItem[] = results.map((item) => {
      const meta = item.metadata ?? {};
      const text = item.text || '';
      const isVerified =
        meta.verified === 'true' ||
        meta.record_type === 'verified_post_mortem' ||
        Boolean(item.tags?.includes('verified_resolution'));

      return {
        id: item.id,
        text,
        type: item.type ?? null,
        context: item.context ?? null,
        occurredAt: item.occurred_start ?? item.mentioned_at ?? null,
        score: item.scores?.final ?? null,
        incidentId: meta.incident_id || parseFieldFromText(text, 'Incident ID'),
        previousIncidentTitle:
          meta.incident_title ||
          parseFieldFromText(text, 'Incident Title') ||
          item.context ||
          'Historical Memory Fact',
        confirmedRootCause:
          meta.confirmed_root_cause ||
          parseFieldFromText(text, 'Confirmed Root Cause (Engineer-Verified)'),
        resolutionWorked:
          meta.actual_resolution || parseFieldFromText(text, 'Verified Resolution'),
        lessonsLearned:
          meta.lessons_learned || parseFieldFromText(text, 'Lessons Learned'),
        runbookUsed: meta.runbook_used || parseFieldFromText(text, 'Runbook Used'),
        affectedService:
          meta.affected_service || parseFieldFromText(text, 'Affected Service'),
        severity: meta.severity || parseFieldFromText(text, 'Severity'),
        verified: isVerified,
      };
    });

    return {
      status: 'matched',
      memories: mapped,
      message: `Retrieved ${mapped.length} relevant memory unit(s) from Hindsight bank "${cfg.bankId}".`,
    };
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : 'Hindsight recall failed';
    return {
      status: 'error',
      memories: [],
      message: `Hindsight recall error: ${errMsg}`,
    };
  }
}

export async function listStoredMemories(options?: {
  limit?: number;
  offset?: number;
  q?: string;
}): Promise<{
  configured: boolean;
  connected: boolean;
  bankId: string;
  total: number;
  items: HindsightMemoryUnit[];
  message?: string;
}> {
  const cfg = getHindsightConfig();
  const client = createHindsightClient();
  if (!client) {
    return {
      configured: false,
      connected: false,
      bankId: cfg.bankId,
      total: 0,
      items: [],
      message:
        'Hindsight is not configured. Set HINDSIGHT_API_KEY (and HINDSIGHT_BASE_URL if self-hosted) in server environment secrets.',
    };
  }

  try {
    await ensureBank(client, cfg.bankId);
    const listRes = await client.listMemories(cfg.bankId, {
      limit: options?.limit ?? 50,
      offset: options?.offset ?? 0,
      q: options?.q?.trim() || undefined,
    });

    const items: HindsightMemoryUnit[] = (listRes.items || []).map((unit) => {
      const raw = unit as unknown as Record<string, unknown>;
      const metadata = (raw.metadata as Record<string, string> | undefined) ?? undefined;
      const tags = Array.isArray(raw.tags) ? (raw.tags as string[]) : undefined;
      const entities = Array.isArray(raw.entities) ? (raw.entities as string[]) : undefined;
      const text = unit.text || '';
      const verified =
        metadata?.verified === 'true' ||
        metadata?.record_type === 'verified_post_mortem' ||
        Boolean(tags?.includes('verified_resolution')) ||
        text.includes('Confirmed Root Cause');

      return {
        id: unit.id,
        text,
        context: unit.context,
        date: unit.date,
        type:
          typeof raw.fact_type === 'string'
            ? raw.fact_type
            : typeof raw.type === 'string'
              ? raw.type
              : undefined,
        tags,
        entities,
        documentId: typeof raw.document_id === 'string' ? raw.document_id : undefined,
        metadata,
        verified,
      };
    });

    return {
      configured: true,
      connected: true,
      bankId: cfg.bankId,
      total: listRes.total ?? items.length,
      items,
    };
  } catch (err) {
    return {
      configured: true,
      connected: false,
      bankId: cfg.bankId,
      total: 0,
      items: [],
      message: err instanceof Error ? err.message : 'Failed to list memories from Hindsight',
    };
  }
}

export async function reflectOnIncidents(query?: string): Promise<{
  configured: boolean;
  connected: boolean;
  bankId: string;
  reflection?: HindsightReflectResult;
  message?: string;
}> {
  const cfg = getHindsightConfig();
  const client = createHindsightClient();
  if (!client) {
    return {
      configured: false,
      connected: false,
      bankId: cfg.bankId,
      message:
        'Hindsight is not configured. Set HINDSIGHT_API_KEY in server environment secrets to run Reflect.',
    };
  }

  try {
    await ensureBank(client, cfg.bankId);
    const promptQuery =
      query?.trim() ||
      'Analyze all retained incidents and post-mortems. Identify recurring failure patterns, frequently affected services, common root causes, configuration pitfalls, and which resolution approaches worked reliably.';

    const reflectRes = await client.reflect(cfg.bankId, promptQuery, {
      budget: 'mid',
      includeFacts: true,
    });

    const basedOnMemories: HindsightReflectResult['basedOnMemories'] = [];
    if (reflectRes.based_on?.memories) {
      for (const m of reflectRes.based_on.memories) {
        basedOnMemories.push({
          id: m.id ?? '',
          text: m.text ?? '',
          type: m.type ?? undefined,
          context: m.context ?? undefined,
        });
      }
    }

    return {
      configured: true,
      connected: true,
      bankId: cfg.bankId,
      reflection: {
        text: reflectRes.text,
        basedOnCount: basedOnMemories.length,
        basedOnMemories,
      },
    };
  } catch (err) {
    return {
      configured: true,
      connected: false,
      bankId: cfg.bankId,
      message: err instanceof Error ? err.message : 'Hindsight reflect operation failed',
    };
  }
}
