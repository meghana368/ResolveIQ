import { useState, type FormEvent } from 'react';
import { Loader2, Search } from 'lucide-react';
import type {
  Environment,
  Incident,
  IncidentCategory,
  Runbook,
  Severity,
} from '../../shared/types';
import { investigateIncident } from '../lib/api';
import { InvestigationView } from '../components/InvestigationView';

interface NewIncidentPageProps {
  runbooks: Runbook[];
  onIncidentCreated: (incident: Incident) => void;
  onIncidentUpdated: (incident: Incident) => void;
  onOpenRunbook: (runbookId: string) => void;
  onOpenSetup: () => void;
}

export function NewIncidentPage({
  runbooks,
  onIncidentCreated,
  onIncidentUpdated,
  onOpenRunbook,
  onOpenSetup,
}: NewIncidentPageProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [errorLogs, setErrorLogs] = useState('');
  const [affectedService, setAffectedService] = useState('');
  const [environment, setEnvironment] = useState<Environment>('Production');
  const [severity, setSeverity] = useState<Severity>('High');
  const [category, setCategory] = useState<IncidentCategory>('Database');
  const [additionalNotes, setAdditionalNotes] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedWithoutAi, setSavedWithoutAi] = useState<Incident | null>(null);
  const [investigatedIncident, setInvestigatedIncident] = useState<Incident | null>(null);

  function fillDemoStep1() {
    setTitle('Database Connection Pool Exhaustion');
    setDescription(
      'The application is experiencing database connection timeouts because the connection pool may be exhausted.'
    );
    setErrorLogs('HTTP 503 – Database connection timeout.');
    setAffectedService('User Service');
    setEnvironment('Production');
    setSeverity('High');
    setCategory('Database');
    setAdditionalNotes(
      'Demo data: First incident in the ResolveIQ learning workflow. Latency spiked during peak traffic.'
    );
    setError(null);
  }

  function fillDemoStep3() {
    setTitle('User Service Database Timeout');
    setDescription('User requests are failing because database connections are timing out.');
    setErrorLogs('HTTP 503 – Database connection timeout.');
    setAffectedService('User Service');
    setEnvironment('Production');
    setSeverity('High');
    setCategory('Database');
    setAdditionalNotes(
      'Demo data: Follow-up incident submitted to verify Hindsight Recall of the earlier resolved incident.'
    );
    setError(null);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSavedWithoutAi(null);

    if (!title.trim() || !description.trim() || !affectedService.trim()) {
      setError('Incident Title, Incident Description, and Affected Service are required.');
      return;
    }

    setLoading(true);
    try {
      const result = await investigateIncident({
        title: title.trim(),
        description: description.trim(),
        errorLogs: errorLogs.trim(),
        affectedService: affectedService.trim(),
        environment,
        severity,
        category,
        additionalNotes: additionalNotes.trim(),
      });

      onIncidentCreated(result.incident);
      setInvestigatedIncident(result.incident);
    } catch (err) {
      const apiErr = err as Error & {
        code?: string;
        payload?: { incident?: Incident };
      };
      if (apiErr.payload?.incident) {
        onIncidentCreated(apiErr.payload.incident);
        setSavedWithoutAi(apiErr.payload.incident);
      }
      setError(apiErr.message || 'Failed to investigate incident.');
    } finally {
      setLoading(false);
    }
  }

  if (investigatedIncident) {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-6 py-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Investigation Complete</h2>
            <p className="text-xs text-slate-500">
              Review the AI-generated hypotheses, retrieved Hindsight memories, and recommended
              actions below.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setInvestigatedIncident(null);
              setTitle('');
              setDescription('');
              setErrorLogs('');
              setAffectedService('');
              setAdditionalNotes('');
            }}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            Submit Another Incident
          </button>
        </div>

        <InvestigationView
          incident={investigatedIncident}
          runbooks={runbooks}
          onIncidentUpdated={(updated) => {
            setInvestigatedIncident(updated);
            onIncidentUpdated(updated);
          }}
          onOpenRunbook={onOpenRunbook}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-5 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-slate-900">
              Submit Technical Incident
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              ResolveIQ recalls similar historical incidents from Hindsight and analyzes logs with
              Groq AI.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={fillDemoStep1}
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap"
            >
              Demo Fill: Pool Exhaustion
            </button>
            <button
              type="button"
              onClick={fillDemoStep3}
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap"
            >
              Demo Fill: DB Timeout
            </button>
          </div>
        </div>

        {error && (
          <div className="mt-5 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-900">
            <div className="font-medium">Unable to Complete AI Investigation</div>
            <p className="mt-1 text-xs leading-relaxed text-red-800">{error}</p>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onOpenSetup}
                className="rounded-md border border-red-300 bg-white px-3 py-1.5 text-xs font-medium text-red-800 hover:bg-red-50"
              >
                Check Server Configuration
              </button>
              {savedWithoutAi && (
                <button
                  type="button"
                  onClick={() => setInvestigatedIncident(savedWithoutAi)}
                  className="text-xs font-medium text-red-800 underline underline-offset-4"
                >
                  View Saved Incident Record ({savedWithoutAi.id})
                </button>
              )}
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="inc-title" className="mb-1.5 block text-xs font-medium text-slate-700">
                Incident Title <span className="text-red-600">*</span>
              </label>
              <input
                id="inc-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Database Connection Pool Exhaustion"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="inc-desc" className="mb-1.5 block text-xs font-medium text-slate-700">
                Incident Description <span className="text-red-600">*</span>
              </label>
              <textarea
                id="inc-desc"
                rows={3}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe symptoms, user impact, and when the issue started..."
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="inc-logs" className="mb-1.5 block text-xs font-medium text-slate-700">
                Error Logs
              </label>
              <textarea
                id="inc-logs"
                rows={4}
                value={errorLogs}
                onChange={(e) => setErrorLogs(e.target.value)}
                placeholder="Paste stack traces, HTTP 500/503 responses, or database error logs..."
                className="w-full rounded-lg border border-slate-300 bg-slate-50/50 px-3.5 py-2 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="inc-service" className="mb-1.5 block text-xs font-medium text-slate-700">
                Affected Service <span className="text-red-600">*</span>
              </label>
              <input
                id="inc-service"
                type="text"
                required
                value={affectedService}
                onChange={(e) => setAffectedService(e.target.value)}
                placeholder="e.g., User Service"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="inc-env" className="mb-1.5 block text-xs font-medium text-slate-700">
                Environment
              </label>
              <select
                id="inc-env"
                value={environment}
                onChange={(e) => setEnvironment(e.target.value as Environment)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                <option value="Production">Production</option>
                <option value="Testing">Testing</option>
                <option value="Development">Development</option>
              </select>
            </div>

            <div>
              <label htmlFor="inc-sev" className="mb-1.5 block text-xs font-medium text-slate-700">
                Severity
              </label>
              <select
                id="inc-sev"
                value={severity}
                onChange={(e) => setSeverity(e.target.value as Severity)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
                <option value="Critical">Critical</option>
              </select>
            </div>

            <div>
              <label htmlFor="inc-cat" className="mb-1.5 block text-xs font-medium text-slate-700">
                Category
              </label>
              <select
                id="inc-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as IncidentCategory)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                <option value="Server">Server</option>
                <option value="Database">Database</option>
                <option value="API">API</option>
                <option value="Network">Network</option>
                <option value="Application">Application</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="inc-notes" className="mb-1.5 block text-xs font-medium text-slate-700">
                Additional Notes
              </label>
              <textarea
                id="inc-notes"
                rows={2}
                value={additionalNotes}
                onChange={(e) => setAdditionalNotes(e.target.value)}
                placeholder="Recent deployments, config changes, or observed metrics..."
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-col items-start justify-between gap-4 border-t border-slate-100 pt-5 sm:flex-row sm:items-center">
            <p className="text-xs text-slate-500">
              {loading
                ? 'Running Hindsight memory recall and Groq LLM incident analysis...'
                : 'Recommendations are advisory and require engineer verification.'}
            </p>

            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-6 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Investigating Incident...
                </>
              ) : (
                <>
                  <Search className="h-4 w-4" />
                  Investigate Incident
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
