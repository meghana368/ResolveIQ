import Groq from 'groq-sdk';
import type {
  Incident,
  InvestigationReport,
  PossibleRootCause,
  RecalledMemoryItem,
  RecommendedSolution,
  Runbook,
} from '../shared/types';

const DEFAULT_GROQ_MODEL = 'llama-3.3-70b-versatile';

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

export function getGroqConfig() {
  const apiKey = cleanEnv(process.env.GROQ_API_KEY);
  const model = cleanEnv(process.env.GROQ_MODEL) || DEFAULT_GROQ_MODEL;
  return {
    configured: Boolean(apiKey),
    apiKey,
    model,
  };
}

export function checkGroqHealth(): {
  configured: boolean;
  model: string;
  message: string;
} {
  const cfg = getGroqConfig();
  if (!cfg.configured) {
    return {
      configured: false,
      model: cfg.model,
      message:
        'Groq API is not configured. Set GROQ_API_KEY in server environment secrets (obtain from https://console.groq.com/).',
    };
  }
  return {
    configured: true,
    model: cfg.model,
    message: `Groq API configured using model ${cfg.model}.`,
  };
}

interface GroqInvestigationPayload {
  incidentSummary: string;
  possibleRootCauses: Array<{
    hypothesis: string;
    likelihood: 'High' | 'Medium' | 'Low';
    reasoning: string;
  }>;
  recommendedInvestigationSteps: string[];
  recommendedSolutions: Array<{
    title: string;
    description: string;
    source: 'current_incident' | 'hindsight_memory' | 'runbook';
    runbookId?: string | null;
    runbookTitle?: string | null;
  }>;
  memoryContribution: string;
}

export async function analyzeIncidentWithGroq(params: {
  incident: Incident;
  recalledMemories: RecalledMemoryItem[];
  hindsightStatus: 'matched' | 'no_matches' | 'not_configured' | 'error';
  hindsightMessage: string;
  runbooks: Runbook[];
}): Promise<InvestigationReport> {
  const cfg = getGroqConfig();
  if (!cfg.configured) {
    throw new Error(
      'GROQ_API_KEY is not configured. Please add GROQ_API_KEY to your server environment secrets to run AI incident analysis.'
    );
  }

  const groq = new Groq({ apiKey: cfg.apiKey });

  const { incident, recalledMemories, hindsightStatus, hindsightMessage, runbooks } = params;

  const memoriesSection =
    recalledMemories.length > 0
      ? JSON.stringify(
          recalledMemories.map((m) => ({
            id: m.id,
            previousIncidentTitle: m.previousIncidentTitle,
            affectedService: m.affectedService,
            severity: m.severity,
            confirmedRootCause: m.confirmedRootCause,
            resolutionWorked: m.resolutionWorked,
            lessonsLearned: m.lessonsLearned,
            runbookUsed: m.runbookUsed,
            verified: m.verified,
            rawFactText: m.text,
          })),
          null,
          2
        )
      : 'NONE (No historical memories were retrieved from Hindsight.)';

  const runbooksSection =
    runbooks.length > 0
      ? JSON.stringify(
          runbooks.map((rb) => ({
            id: rb.id,
            title: rb.title,
            category: rb.category,
            description: rb.description,
            investigationSteps: rb.investigationSteps,
            resolutionSteps: rb.resolutionSteps,
          })),
          null,
          2
        )
      : 'NONE (No runbooks exist in the application yet.)';

  const systemPrompt = `You are ResolveIQ, a senior Site Reliability Engineering (SRE) and incident response AI agent.

Strict rules you MUST follow:
1. Clearly distinguish between:
   - Current incident facts (what the engineer submitted)
   - Retrieved historical memories from Hindsight (past verified incidents)
   - AI-generated hypotheses (possible root causes — NEVER present hypotheses as confirmed facts)
   - Recommended actions for human engineers to review and execute
2. NEVER invent past incidents or claim a past resolution worked unless it is explicitly present in the Retrieved Hindsight Memories below.
3. If Retrieved Hindsight Memories is NONE, state clearly in memoryContribution: "No relevant past incidents found. Recommendations are based on the current incident information."
4. If Retrieved Hindsight Memories has relevant verified records, prioritize those proven approaches in your recommendations and explicitly explain in memoryContribution which previous incident and verified resolution informed your analysis—while noting that engineers must still verify before applying to production.
5. NEVER recommend a runbook that is not in the Available Runbooks list below. Only populate runbookId and runbookTitle when matching an exact runbook from Available Runbooks.
6. NEVER claim ResolveIQ has automatically modified production or executed fixes. All recommendations are advisory for engineers to review and execute.
7. Respond ONLY with valid JSON matching the exact schema requested.`;

  const userPrompt = `Analyze the following production/technical incident and return a JSON object with this exact structure:
{
  "incidentSummary": "Plain-language summary of what is happening based on current incident facts.",
  "possibleRootCauses": [
    {
      "hypothesis": "Concise root cause hypothesis",
      "likelihood": "High" | "Medium" | "Low",
      "reasoning": "Technical reasoning referencing error logs or symptoms"
    }
  ],
  "recommendedInvestigationSteps": [
    "Step 1 description",
    "Step 2 description"
  ],
  "recommendedSolutions": [
    {
      "title": "Actionable solution title",
      "description": "Detailed safe remediation guidance for engineer review",
      "source": "hindsight_memory" | "runbook" | "current_incident",
      "runbookId": "exact runbook id if matching an available runbook, otherwise null",
      "runbookTitle": "exact runbook title if matching an available runbook, otherwise null"
    }
  ],
  "memoryContribution": "Explanation of whether Hindsight found relevant past experience and how it influenced recommendations."
}

--- CURRENT INCIDENT DETAILS ---
Title: ${incident.title}
Affected Service: ${incident.affectedService}
Environment: ${incident.environment}
Severity: ${incident.severity}
Category: ${incident.category}
Description: ${incident.description}
Error Logs:
${incident.errorLogs || '(None provided)'}
Additional Notes:
${incident.additionalNotes || '(None provided)'}

--- HINDSIGHT MEMORY RECALL STATUS ---
Status: ${hindsightStatus}
Details: ${hindsightMessage}

--- RETRIEVED HINDSIGHT MEMORIES ---
${memoriesSection}

--- AVAILABLE APPLICATION RUNBOOKS ---
${runbooksSection}`;

  const completion = await groq.chat.completions.create({
    model: cfg.model,
    temperature: 0.2,
    response_format: { type: 'json_object' },
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
  });

  const rawContent = completion.choices[0]?.message?.content;
  if (!rawContent) {
    throw new Error('Groq returned an empty response.');
  }

  let parsed: GroqInvestigationPayload;
  try {
    parsed = JSON.parse(rawContent) as GroqInvestigationPayload;
  } catch {
    throw new Error('Groq returned malformed JSON during incident analysis.');
  }

  // Validate runbook references against actual runbooks in storage
  const runbookById = new Map(runbooks.map((rb) => [rb.id, rb]));

  const possibleRootCauses: PossibleRootCause[] = Array.isArray(parsed.possibleRootCauses)
    ? parsed.possibleRootCauses.map((rc) => ({
        hypothesis: String(rc.hypothesis || 'Unspecified hypothesis'),
        likelihood:
          rc.likelihood === 'High' || rc.likelihood === 'Medium' || rc.likelihood === 'Low'
            ? rc.likelihood
            : 'Medium',
        reasoning: String(rc.reasoning || ''),
        verified: false,
      }))
    : [];

  const recommendedInvestigationSteps: string[] = Array.isArray(parsed.recommendedInvestigationSteps)
    ? parsed.recommendedInvestigationSteps.map((s) => String(s)).filter(Boolean)
    : [];

  const recommendedSolutions: RecommendedSolution[] = Array.isArray(parsed.recommendedSolutions)
    ? parsed.recommendedSolutions.map((sol) => {
        const matchedRunbook = sol.runbookId ? runbookById.get(String(sol.runbookId)) : undefined;
        const validSource =
          sol.source === 'hindsight_memory' && recalledMemories.length > 0
            ? 'hindsight_memory'
            : sol.source === 'runbook' && matchedRunbook
              ? 'runbook'
              : matchedRunbook
                ? 'runbook'
                : 'current_incident';

        return {
          title: String(sol.title || 'Recommended Remediation'),
          description: String(sol.description || ''),
          source: validSource,
          ...(matchedRunbook
            ? { runbookId: matchedRunbook.id, runbookTitle: matchedRunbook.title }
            : {}),
          requiresEngineerReview: true,
        };
      })
    : [];

  let memoryContribution = String(parsed.memoryContribution || '').trim();
  if (recalledMemories.length === 0) {
    if (hindsightStatus === 'not_configured' || hindsightStatus === 'error') {
      memoryContribution = `No relevant past incidents found. Recommendations are based on the current incident information. (${hindsightMessage})`;
    } else {
      memoryContribution =
        'No relevant past incidents found. Recommendations are based on the current incident information.';
    }
  } else if (!memoryContribution) {
    memoryContribution = `Hindsight retrieved ${recalledMemories.length} historical memory record(s) that informed the investigation hypotheses and remediation steps.`;
  }

  return {
    generatedAt: new Date().toISOString(),
    model: cfg.model,
    incidentSummary: String(parsed.incidentSummary || incident.description),
    possibleRootCauses,
    similarPastIncidents: recalledMemories,
    recommendedInvestigationSteps,
    recommendedSolutions,
    memoryContribution,
    hindsightRecallStatus: hindsightStatus,
    hindsightRecallMessage: hindsightMessage,
  };
}
