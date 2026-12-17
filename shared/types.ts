export type Environment = 'Development' | 'Testing' | 'Production';
export type Severity = 'Low' | 'Medium' | 'High' | 'Critical';
export type IncidentCategory = 'Server' | 'Database' | 'API' | 'Network' | 'Application' | 'Other';
export type IncidentStatus = 'Open' | 'Investigating' | 'Resolved';

export interface PossibleRootCause {
  hypothesis: string;
  likelihood: 'High' | 'Medium' | 'Low';
  reasoning: string;
  verified: false;
}

export interface RecalledMemoryItem {
  id: string;
  text: string;
  type?: string | null;
  context?: string | null;
  occurredAt?: string | null;
  score?: number | null;
  incidentId?: string;
  previousIncidentTitle?: string;
  confirmedRootCause?: string;
  resolutionWorked?: string;
  lessonsLearned?: string;
  runbookUsed?: string;
  affectedService?: string;
  severity?: string;
  verified: boolean;
}

export interface RecommendedSolution {
  title: string;
  description: string;
  source: 'current_incident' | 'hindsight_memory' | 'runbook';
  runbookId?: string;
  runbookTitle?: string;
  requiresEngineerReview: true;
}

export interface InvestigationReport {
  generatedAt: string;
  model: string;
  incidentSummary: string;
  possibleRootCauses: PossibleRootCause[];
  similarPastIncidents: RecalledMemoryItem[];
  recommendedInvestigationSteps: string[];
  recommendedSolutions: RecommendedSolution[];
  memoryContribution: string;
  hindsightRecallStatus: 'matched' | 'no_matches' | 'not_configured' | 'error';
  hindsightRecallMessage?: string;
}

export interface PostMortem {
  id: string;
  incidentId: string;
  incidentTitle: string;
  affectedService: string;
  environment: Environment;
  severity: Severity;
  confirmedRootCause: string;
  investigationPerformed: string;
  actualResolution: string;
  resolutionWorked: boolean;
  lessonsLearned: string;
  runbookUsed: string;
  savedToHindsight: boolean;
  hindsightBankId?: string;
  hindsightRetainedAt?: string;
  hindsightError?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Incident {
  id: string;
  title: string;
  description: string;
  errorLogs: string;
  affectedService: string;
  environment: Environment;
  severity: Severity;
  category: IncidentCategory;
  additionalNotes: string;
  status: IncidentStatus;
  createdAt: string;
  updatedAt: string;
  investigation?: InvestigationReport;
  postMortem?: PostMortem;
}

export interface Runbook {
  id: string;
  title: string;
  category: IncidentCategory;
  description: string;
  investigationSteps: string[];
  resolutionSteps: string[];
  relatedIncidentIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface IntegrationStatus {
  groq: {
    configured: boolean;
    model: string;
    message: string;
  };
  hindsight: {
    configured: boolean;
    connected: boolean;
    baseUrl: string;
    bankId: string;
    version?: string;
    message: string;
  };
  database: {
    provider: 'mongodb' | 'local_file';
    connected: boolean;
    message: string;
  };
}

export interface HindsightMemoryUnit {
  id: string;
  text: string;
  context?: string;
  date?: string;
  type?: string;
  tags?: string[];
  entities?: string[];
  documentId?: string;
  metadata?: Record<string, string>;
  verified: boolean;
}

export interface HindsightReflectResult {
  text: string;
  basedOnCount: number;
  basedOnMemories: Array<{
    id: string;
    text: string;
    type?: string;
    context?: string;
  }>;
}
