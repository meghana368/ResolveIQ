import crypto from 'node:crypto';
import { Router, type Request, type Response } from 'express';
import type {
  Environment,
  Incident,
  IncidentCategory,
  IncidentStatus,
  PostMortem,
  Runbook,
  Severity,
} from '../shared/types';
import { analyzeIncidentWithGroq, checkGroqHealth } from './groqService';
import {
  checkHindsightHealth,
  listStoredMemories,
  recallSimilarIncidents,
  reflectOnIncidents,
  retainVerifiedResolution,
} from './hindsightService';
import {
  deleteRunbook,
  getIncidentById,
  getRunbookById,
  getStorageStatus,
  listIncidents,
  listPostMortems,
  listRunbooks,
  saveIncident,
  saveRunbook,
} from './storage';

const VALID_ENVIRONMENTS: readonly Environment[] = ['Development', 'Testing', 'Production'];
const VALID_SEVERITIES: readonly Severity[] = ['Low', 'Medium', 'High', 'Critical'];
const VALID_CATEGORIES: readonly IncidentCategory[] = [
  'Server',
  'Database',
  'API',
  'Network',
  'Application',
  'Other',
];
const VALID_STATUSES: readonly IncidentStatus[] = ['Open', 'Investigating', 'Resolved'];

function cleanString(value: unknown, maxLen = 10000): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function cleanStringArray(value: unknown, maxItems = 50): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => cleanString(item, 1000))
    .filter(Boolean)
    .slice(0, maxItems);
}

function validateIncidentInput(body: Record<string, unknown>) {
  const title = cleanString(body.title, 200);
  const description = cleanString(body.description, 5000);
  const errorLogs = cleanString(body.errorLogs, 20000);
  const affectedService = cleanString(body.affectedService, 150);
  const additionalNotes = cleanString(body.additionalNotes, 4000);

  const environment = VALID_ENVIRONMENTS.includes(body.environment as Environment)
    ? (body.environment as Environment)
    : null;
  const severity = VALID_SEVERITIES.includes(body.severity as Severity)
    ? (body.severity as Severity)
    : null;
  const category = VALID_CATEGORIES.includes(body.category as IncidentCategory)
    ? (body.category as IncidentCategory)
    : null;

  const errors: string[] = [];
  if (!title) errors.push('Incident title is required.');
  if (!description) errors.push('Incident description is required.');
  if (!affectedService) errors.push('Affected service is required.');
  if (!environment) errors.push('Valid environment (Development, Testing, Production) is required.');
  if (!severity) errors.push('Valid severity (Low, Medium, High, Critical) is required.');
  if (!category) errors.push('Valid category is required.');

  return {
    errors,
    data:
      errors.length === 0 && environment && severity && category
        ? {
            title,
            description,
            errorLogs,
            affectedService,
            environment,
            severity,
            category,
            additionalNotes,
          }
        : null,
  };
}

export function createApiRouter(): Router {
  const router = Router();

  router.get('/health', async (_req: Request, res: Response) => {
    const [hindsight, database] = await Promise.all([checkHindsightHealth(), getStorageStatus()]);
    const groq = checkGroqHealth();
    res.json({ ok: true, groq, hindsight, database });
  });

  router.get('/integrations/status', async (_req: Request, res: Response) => {
    const [hindsight, database] = await Promise.all([checkHindsightHealth(), getStorageStatus()]);
    const groq = checkGroqHealth();
    res.json({ groq, hindsight, database });
  });

  router.get('/dashboard', async (_req: Request, res: Response) => {
    try {
      const [incidents, runbooks, hindsight, database] = await Promise.all([
        listIncidents(),
        listRunbooks(),
        checkHindsightHealth(),
        getStorageStatus(),
      ]);
      const groq = checkGroqHealth();

      const totalIncidents = incidents.length;
      const resolvedIncidents = incidents.filter((i) => i.status === 'Resolved').length;
      const activeIncidents = incidents.filter((i) => i.status !== 'Resolved').length;
      const recentIncidents = incidents.slice(0, 8);

      res.json({
        totalIncidents,
        activeIncidents,
        resolvedIncidents,
        runbooksCount: runbooks.length,
        recentIncidents,
        integrations: { groq, hindsight, database },
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to load dashboard summary.',
      });
    }
  });

  router.get('/incidents', async (req: Request, res: Response) => {
    try {
      const incidents = await listIncidents();
      const q = cleanString(req.query.q, 200).toLowerCase();
      const severity = cleanString(req.query.severity, 30);
      const status = cleanString(req.query.status, 30);
      const service = cleanString(req.query.service, 150).toLowerCase();

      const filtered = incidents.filter((inc) => {
        if (severity && severity !== 'All' && inc.severity !== severity) return false;
        if (status && status !== 'All' && inc.status !== status) return false;
        if (service && service !== 'all' && inc.affectedService.toLowerCase() !== service) {
          return false;
        }
        if (q) {
          const hay = [
            inc.title,
            inc.description,
            inc.affectedService,
            inc.errorLogs,
            inc.postMortem?.confirmedRootCause || '',
          ]
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });

      const services = Array.from(new Set(incidents.map((i) => i.affectedService))).sort();

      res.json({ incidents: filtered, services });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to fetch incidents.',
      });
    }
  });

  router.get('/incidents/:id', async (req: Request, res: Response) => {
    try {
      const incident = await getIncidentById(String(req.params.id));
      if (!incident) {
        res.status(404).json({ error: 'Incident not found.' });
        return;
      }
      res.json({ incident });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to fetch incident.',
      });
    }
  });

  router.post('/incidents', async (req: Request, res: Response) => {
    const parsed = validateIncidentInput((req.body ?? {}) as Record<string, unknown>);
    if (parsed.errors.length > 0 || !parsed.data) {
      res.status(400).json({ error: parsed.errors.join(' ') });
      return;
    }

    const now = new Date().toISOString();
    const incident: Incident = {
      id: `INC-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
      ...parsed.data,
      status: 'Open',
      createdAt: now,
      updatedAt: now,
    };

    try {
      await saveIncident(incident);
      res.status(201).json({ incident });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to save incident.',
      });
    }
  });

  router.post('/incidents/investigate', async (req: Request, res: Response) => {
    const parsed = validateIncidentInput((req.body ?? {}) as Record<string, unknown>);
    if (parsed.errors.length > 0 || !parsed.data) {
      res.status(400).json({ error: parsed.errors.join(' ') });
      return;
    }

    const now = new Date().toISOString();
    const incident: Incident = {
      id: `INC-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
      ...parsed.data,
      status: 'Investigating',
      createdAt: now,
      updatedAt: now,
    };

    try {
      await saveIncident(incident);

      const [recallResult, runbooks] = await Promise.all([
        recallSimilarIncidents({
          title: incident.title,
          description: incident.description,
          errorLogs: incident.errorLogs,
          affectedService: incident.affectedService,
          category: incident.category,
        }),
        listRunbooks(),
      ]);

      const groqHealth = checkGroqHealth();
      if (!groqHealth.configured) {
        incident.status = 'Open';
        incident.updatedAt = new Date().toISOString();
        await saveIncident(incident);
        res.status(503).json({
          error: groqHealth.message,
          code: 'GROQ_NOT_CONFIGURED',
          incident,
          hindsightRecall: recallResult,
        });
        return;
      }

      const report = await analyzeIncidentWithGroq({
        incident,
        recalledMemories: recallResult.memories,
        hindsightStatus: recallResult.status,
        hindsightMessage: recallResult.message,
        runbooks,
      });

      incident.investigation = report;
      incident.updatedAt = new Date().toISOString();
      await saveIncident(incident);

      res.status(201).json({
        incident,
        hindsightRecall: recallResult,
      });
    } catch (err) {
      incident.status = 'Open';
      incident.updatedAt = new Date().toISOString();
      await saveIncident(incident).catch(() => {});
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Incident investigation failed.',
        incident,
      });
    }
  });

  router.post('/incidents/:id/reinvestigate', async (req: Request, res: Response) => {
    try {
      const incident = await getIncidentById(String(req.params.id));
      if (!incident) {
        res.status(404).json({ error: 'Incident not found.' });
        return;
      }

      const groqHealth = checkGroqHealth();
      if (!groqHealth.configured) {
        res.status(503).json({ error: groqHealth.message, code: 'GROQ_NOT_CONFIGURED' });
        return;
      }

      const [recallResult, runbooks] = await Promise.all([
        recallSimilarIncidents({
          title: incident.title,
          description: incident.description,
          errorLogs: incident.errorLogs,
          affectedService: incident.affectedService,
          category: incident.category,
        }),
        listRunbooks(),
      ]);

      const report = await analyzeIncidentWithGroq({
        incident,
        recalledMemories: recallResult.memories,
        hindsightStatus: recallResult.status,
        hindsightMessage: recallResult.message,
        runbooks,
      });

      incident.investigation = report;
      if (incident.status === 'Open') {
        incident.status = 'Investigating';
      }
      incident.updatedAt = new Date().toISOString();
      await saveIncident(incident);

      res.json({ incident, hindsightRecall: recallResult });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Re-investigation failed.',
      });
    }
  });

  router.patch('/incidents/:id/status', async (req: Request, res: Response) => {
    try {
      const incident = await getIncidentById(String(req.params.id));
      if (!incident) {
        res.status(404).json({ error: 'Incident not found.' });
        return;
      }

      const nextStatus = (req.body as Record<string, unknown>)?.status;
      if (!VALID_STATUSES.includes(nextStatus as IncidentStatus)) {
        res.status(400).json({ error: 'Invalid status. Use Open, Investigating, or Resolved.' });
        return;
      }

      incident.status = nextStatus as IncidentStatus;
      incident.updatedAt = new Date().toISOString();
      await saveIncident(incident);
      res.json({ incident });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to update status.',
      });
    }
  });

  router.post('/incidents/:id/post-mortem', async (req: Request, res: Response) => {
    try {
      const incident = await getIncidentById(String(req.params.id));
      if (!incident) {
        res.status(404).json({ error: 'Incident not found.' });
        return;
      }

      const body = (req.body ?? {}) as Record<string, unknown>;
      const confirmedRootCause = cleanString(body.confirmedRootCause, 4000);
      const investigationPerformed = cleanString(body.investigationPerformed, 5000);
      const actualResolution = cleanString(body.actualResolution, 5000);
      const lessonsLearned = cleanString(body.lessonsLearned, 4000);
      const runbookUsed = cleanString(body.runbookUsed, 200);
      const resolutionWorked = Boolean(body.resolutionWorked);
      const retainToMemory = Boolean(body.retainToMemory);

      const errors: string[] = [];
      if (!confirmedRootCause) errors.push('Confirmed root cause is required.');
      if (!actualResolution) errors.push('Actual resolution is required.');
      if (!investigationPerformed) errors.push('Investigation performed is required.');
      if (!lessonsLearned) errors.push('Lessons learned is required.');
      if (errors.length > 0) {
        res.status(400).json({ error: errors.join(' ') });
        return;
      }

      const now = new Date().toISOString();
      const postMortem: PostMortem = {
        id: incident.postMortem?.id || `PM-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
        incidentId: incident.id,
        incidentTitle: incident.title,
        affectedService: incident.affectedService,
        environment: incident.environment,
        severity: incident.severity,
        confirmedRootCause,
        investigationPerformed,
        actualResolution,
        resolutionWorked,
        lessonsLearned,
        runbookUsed,
        savedToHindsight: incident.postMortem?.savedToHindsight ?? false,
        hindsightBankId: incident.postMortem?.hindsightBankId,
        hindsightRetainedAt: incident.postMortem?.hindsightRetainedAt,
        createdAt: incident.postMortem?.createdAt || now,
        updatedAt: now,
      };

      let hindsightRetainResult: {
        attempted: boolean;
        success: boolean;
        bankId?: string;
        error?: string;
      } = { attempted: false, success: false };

      if (retainToMemory) {
        const resRetain = await retainVerifiedResolution(incident, postMortem);
        hindsightRetainResult = {
          attempted: true,
          success: resRetain.success,
          bankId: resRetain.bankId,
          error: resRetain.error,
        };

        if (resRetain.success) {
          postMortem.savedToHindsight = true;
          postMortem.hindsightBankId = resRetain.bankId;
          postMortem.hindsightRetainedAt = new Date().toISOString();
          delete postMortem.hindsightError;
        } else {
          postMortem.savedToHindsight = false;
          postMortem.hindsightError = resRetain.error;
        }
      }

      incident.postMortem = postMortem;
      if (resolutionWorked) {
        incident.status = 'Resolved';
      }
      incident.updatedAt = now;
      await saveIncident(incident);

      // Link incident to matching runbook if one was selected
      if (runbookUsed) {
        const allRunbooks = await listRunbooks();
        const matchingRb = allRunbooks.find(
          (rb) => rb.id === runbookUsed || rb.title.toLowerCase() === runbookUsed.toLowerCase()
        );
        if (matchingRb && !matchingRb.relatedIncidentIds.includes(incident.id)) {
          matchingRb.relatedIncidentIds.push(incident.id);
          matchingRb.updatedAt = now;
          await saveRunbook(matchingRb);
        }
      }

      res.json({
        incident,
        postMortem,
        hindsightRetain: hindsightRetainResult,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to save post-mortem.',
      });
    }
  });

  router.get('/post-mortems', async (_req: Request, res: Response) => {
    try {
      const postMortems = await listPostMortems();
      res.json({ postMortems });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to load post-mortems.',
      });
    }
  });

  // Runbooks CRUD
  router.get('/runbooks', async (_req: Request, res: Response) => {
    try {
      const runbooks = await listRunbooks();
      res.json({ runbooks });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to load runbooks.',
      });
    }
  });

  router.post('/runbooks', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const title = cleanString(body.title, 200);
    const description = cleanString(body.description, 3000);
    const category = VALID_CATEGORIES.includes(body.category as IncidentCategory)
      ? (body.category as IncidentCategory)
      : null;
    const investigationSteps = cleanStringArray(body.investigationSteps);
    const resolutionSteps = cleanStringArray(body.resolutionSteps);
    const relatedIncidentIds = cleanStringArray(body.relatedIncidentIds);

    if (!title || !description || !category) {
      res.status(400).json({ error: 'Runbook title, category, and description are required.' });
      return;
    }

    const now = new Date().toISOString();
    const runbook: Runbook = {
      id: `RB-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
      title,
      category,
      description,
      investigationSteps,
      resolutionSteps,
      relatedIncidentIds,
      createdAt: now,
      updatedAt: now,
    };

    try {
      await saveRunbook(runbook);
      res.status(201).json({ runbook });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to create runbook.',
      });
    }
  });

  router.put('/runbooks/:id', async (req: Request, res: Response) => {
    try {
      const existing = await getRunbookById(String(req.params.id));
      if (!existing) {
        res.status(404).json({ error: 'Runbook not found.' });
        return;
      }

      const body = (req.body ?? {}) as Record<string, unknown>;
      const title = cleanString(body.title, 200);
      const description = cleanString(body.description, 3000);
      const category = VALID_CATEGORIES.includes(body.category as IncidentCategory)
        ? (body.category as IncidentCategory)
        : existing.category;

      if (!title || !description) {
        res.status(400).json({ error: 'Runbook title and description are required.' });
        return;
      }

      const updated: Runbook = {
        ...existing,
        title,
        category,
        description,
        investigationSteps: cleanStringArray(body.investigationSteps),
        resolutionSteps: cleanStringArray(body.resolutionSteps),
        relatedIncidentIds: Array.isArray(body.relatedIncidentIds)
          ? cleanStringArray(body.relatedIncidentIds)
          : existing.relatedIncidentIds,
        updatedAt: new Date().toISOString(),
      };

      await saveRunbook(updated);
      res.json({ runbook: updated });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to update runbook.',
      });
    }
  });

  router.delete('/runbooks/:id', async (req: Request, res: Response) => {
    try {
      const deleted = await deleteRunbook(String(req.params.id));
      if (!deleted) {
        res.status(404).json({ error: 'Runbook not found.' });
        return;
      }
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to delete runbook.',
      });
    }
  });

  // Hindsight Memory Center endpoints
  router.get('/memory', async (req: Request, res: Response) => {
    try {
      const q = cleanString(req.query.q, 200);
      const limit = Math.min(Math.max(Number(req.query.limit) || 50, 1), 100);
      const offset = Math.max(Number(req.query.offset) || 0, 0);

      const [memoryState, postMortems] = await Promise.all([
        listStoredMemories({ limit, offset, q }),
        listPostMortems(),
      ]);

      res.json({
        ...memoryState,
        localPostMortemCount: postMortems.length,
        retainedPostMortemCount: postMortems.filter((pm) => pm.savedToHindsight).length,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to fetch Hindsight memories.',
      });
    }
  });

  router.post('/memory/recall', async (req: Request, res: Response) => {
    const query = cleanString((req.body as Record<string, unknown>)?.query, 500);
    if (!query) {
      res.status(400).json({ error: 'Search query is required.' });
      return;
    }

    const result = await recallSimilarIncidents({
      title: query,
      description: query,
      errorLogs: '',
      affectedService: '',
      category: '',
    });

    res.json(result);
  });

  router.post('/memory/reflect', async (req: Request, res: Response) => {
    const query = cleanString((req.body as Record<string, unknown>)?.query, 1000);
    const result = await reflectOnIncidents(query);
    res.json(result);
  });

  return router;
}
