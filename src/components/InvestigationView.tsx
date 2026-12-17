import { useState } from 'react';
import { ArrowLeft, BookOpen, CheckCircle2, FileText, RefreshCw } from 'lucide-react';
import type { Incident, IncidentStatus, Runbook } from '../../shared/types';
import { reinvestigateIncident, updateIncidentStatus } from '../lib/api';
import { formatDateTime, severityTextClass, statusTextClass } from '../lib/formatters';
import { PostMortemModal } from './PostMortemModal';

interface InvestigationViewProps {
  incident: Incident;
  runbooks: Runbook[];
  onBack?: () => void;
  onIncidentUpdated: (updated: Incident) => void;
  onOpenRunbook?: (runbookId: string) => void;
}

export function InvestigationView({
  incident,
  runbooks,
  onBack,
  onIncidentUpdated,
  onOpenRunbook,
}: InvestigationViewProps) {
  const [pmOpen, setPmOpen] = useState(false);
  const [reinvestigating, setReinvestigating] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const report = incident.investigation;

  async function handleStatusChange(nextStatus: IncidentStatus) {
    setUpdatingStatus(true);
    setBanner(null);
    try {
      const res = await updateIncidentStatus(incident.id, nextStatus);
      onIncidentUpdated(res.incident);
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to update status.',
      });
    } finally {
      setUpdatingStatus(false);
    }
  }

  async function handleReinvestigate() {
    setReinvestigating(true);
    setBanner(null);
    try {
      const res = await reinvestigateIncident(incident.id);
      onIncidentUpdated(res.incident);
      setBanner({
        type: 'success',
        text: 'Investigation refreshed using latest Hindsight memories and Groq analysis.',
      });
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to re-run investigation.',
      });
    } finally {
      setReinvestigating(false);
    }
  }

  return (
    <div className="space-y-6">
      {onBack && (
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Incident History
        </button>
      )}

      {banner && (
        <div
          className={`rounded-lg border px-4 py-3 text-sm ${
            banner.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-red-200 bg-red-50 text-red-900'
          }`}
        >
          {banner.text}
        </div>
      )}

      {/* Incident Header Card */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500">
              <span className="font-mono font-medium text-slate-700">{incident.id}</span>
              <span aria-hidden="true">·</span>
              <span>{incident.affectedService}</span>
              <span aria-hidden="true">·</span>
              <span>{incident.environment}</span>
              <span aria-hidden="true">·</span>
              <span>{incident.category}</span>
              <span aria-hidden="true">·</span>
              <span className={severityTextClass(incident.severity)}>
                {incident.severity} Severity
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{formatDateTime(incident.createdAt)}</span>
            </div>

            <h1 className="text-xl font-semibold tracking-tight text-slate-900 text-balance">
              {incident.title}
            </h1>
            <p className="max-w-3xl text-sm leading-relaxed text-slate-600">
              {incident.description}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <label className="sr-only" htmlFor="incident-status-select">
              Incident Status
            </label>
            <select
              id="incident-status-select"
              disabled={updatingStatus}
              value={incident.status}
              onChange={(e) => handleStatusChange(e.target.value as IncidentStatus)}
              className={`rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs focus:border-blue-600 focus:outline-none ${statusTextClass(
                incident.status
              )}`}
            >
              <option value="Open">Status: Open</option>
              <option value="Investigating">Status: Investigating</option>
              <option value="Resolved">Status: Resolved</option>
            </select>

            <button
              type="button"
              disabled={reinvestigating}
              onClick={handleReinvestigate}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${reinvestigating ? 'animate-spin' : ''}`} />
              {reinvestigating ? 'Analyzing...' : 'Re-run Investigation'}
            </button>

            <button
              type="button"
              onClick={() => setPmOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 whitespace-nowrap shrink-0"
            >
              <FileText className="h-3.5 w-3.5" />
              {incident.postMortem ? 'Edit Post-Mortem' : 'Create Post-Mortem'}
            </button>
          </div>
        </div>

        {(incident.errorLogs || incident.additionalNotes) && (
          <div className="mt-5 grid gap-4 border-t border-slate-100 pt-5 lg:grid-cols-2">
            {incident.errorLogs && (
              <div>
                <div className="mb-1.5 text-xs font-medium text-slate-500">Submitted Error Logs</div>
                <pre className="max-h-40 overflow-auto rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs leading-relaxed text-slate-800">
                  {incident.errorLogs}
                </pre>
              </div>
            )}
            {incident.additionalNotes && (
              <div>
                <div className="mb-1.5 text-xs font-medium text-slate-500">Additional Notes</div>
                <p className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs leading-relaxed text-slate-700">
                  {incident.additionalNotes}
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Engineer-Verified Post-Mortem Banner (if exists) */}
      {incident.postMortem && (
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Engineer-Confirmed Post-Mortem ({incident.postMortem.id})
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Recorded {formatDateTime(incident.postMortem.updatedAt)} · Outcome:{' '}
                <span
                  className={
                    incident.postMortem.resolutionWorked
                      ? 'font-medium text-emerald-700'
                      : 'font-medium text-red-700'
                  }
                >
                  {incident.postMortem.resolutionWorked
                    ? 'Resolution Verified Successful'
                    : 'Resolution Did Not Fully Resolve'}
                </span>
              </p>
            </div>

            <div className="text-xs">
              {incident.postMortem.savedToHindsight ? (
                <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700">
                  <CheckCircle2 className="h-4 w-4" />
                  Retained in Hindsight ({incident.postMortem.hindsightBankId})
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => setPmOpen(true)}
                  className="font-medium text-amber-700 underline underline-offset-4 hover:text-amber-900"
                >
                  Not yet retained to Hindsight — Open to Save to Memory
                </button>
              )}
            </div>
          </div>

          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <div>
              <div className="text-xs font-medium text-slate-500">Confirmed Root Cause</div>
              <p className="mt-1 text-sm leading-relaxed text-slate-900">
                {incident.postMortem.confirmedRootCause}
              </p>
            </div>
            <div>
              <div className="text-xs font-medium text-slate-500">Verified Resolution</div>
              <p className="mt-1 text-sm leading-relaxed text-slate-900">
                {incident.postMortem.actualResolution}
              </p>
            </div>
            <div>
              <div className="text-xs font-medium text-slate-500">Investigation Performed</div>
              <p className="mt-1 text-sm leading-relaxed text-slate-700">
                {incident.postMortem.investigationPerformed}
              </p>
            </div>
            <div>
              <div className="text-xs font-medium text-slate-500">Lessons Learned</div>
              <p className="mt-1 text-sm leading-relaxed text-slate-700">
                {incident.postMortem.lessonsLearned}
              </p>
            </div>
          </div>

          {incident.postMortem.runbookUsed && (
            <div className="mt-4 border-t border-slate-100 pt-3 text-xs text-slate-600">
              Runbook Used: <span className="font-medium text-slate-900">{incident.postMortem.runbookUsed}</span>
            </div>
          )}
        </div>
      )}

      {/* AI Investigation Report Sections A - F */}
      {!report ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
          <h2 className="text-base font-semibold text-slate-900">
            AI Investigation Report Not Generated Yet
          </h2>
          <p className="mx-auto mt-1.5 max-w-lg text-sm text-slate-600">
            Ensure GROQ_API_KEY is configured on the server, then run the investigation to recall
            Hindsight memories and analyze this incident.
          </p>
          <button
            type="button"
            disabled={reinvestigating}
            onClick={handleReinvestigate}
            className="mt-4 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {reinvestigating ? 'Running Investigation...' : 'Run AI Investigation Now'}
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {/* A. Incident Summary */}
          <section className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-base font-semibold text-slate-900">
                A. Incident Summary
              </h2>
              <span className="font-mono text-xs text-slate-500">
                Model: {report.model} · {formatDateTime(report.generatedAt)}
              </span>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-slate-700">
              {report.incidentSummary}
            </p>
          </section>

          {/* B. Possible Root Causes */}
          <section className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-base font-semibold text-slate-900">
                B. Possible Root Causes
              </h2>
              <span className="text-xs font-medium text-amber-700">
                AI-Generated Hypotheses (Not Confirmed Facts)
              </span>
            </div>

            {report.possibleRootCauses.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">No root cause hypotheses returned.</p>
            ) : (
              <div className="mt-4 divide-y divide-slate-100">
                {report.possibleRootCauses.map((cause, idx) => (
                  <div key={idx} className="py-3.5 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="text-sm font-medium text-slate-900">
                        {idx + 1}. {cause.hypothesis}
                      </h3>
                      <span className="text-xs font-medium text-slate-500">
                        Likelihood: {cause.likelihood} · Unverified Hypothesis
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                      {cause.reasoning}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* C. Similar Past Incidents (Hindsight Recall) */}
          <section className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-base font-semibold text-slate-900">
                C. Similar Past Incidents
              </h2>
              <span className="text-xs text-slate-500">
                Retrieved from Hindsight Memory
              </span>
            </div>

            {report.similarPastIncidents.length === 0 ? (
              <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
                {report.hindsightRecallStatus === 'not_configured' ||
                report.hindsightRecallStatus === 'error'
                  ? report.hindsightRecallMessage
                  : 'No similar past incidents were retrieved from Hindsight memory for this issue.'}
              </div>
            ) : (
              <div className="mt-4 divide-y divide-slate-200">
                {report.similarPastIncidents.map((mem) => (
                  <div key={mem.id} className="py-4 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="text-sm font-semibold text-slate-900">
                        {mem.previousIncidentTitle || 'Recalled Historical Incident'}
                      </h3>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        {mem.affectedService && <span>{mem.affectedService}</span>}
                        {mem.affectedService && <span aria-hidden="true">·</span>}
                        {mem.type && (
                          <>
                            <span className="capitalize">{mem.type} memory</span>
                            <span aria-hidden="true">·</span>
                          </>
                        )}
                        <span className={mem.verified ? 'font-medium text-emerald-700' : 'text-slate-500'}>
                          {mem.verified ? 'Engineer-Verified Memory' : 'Historical Context'}
                        </span>
                        {typeof mem.score === 'number' && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              Score {mem.score.toFixed(2)}
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="mt-2.5 grid gap-3 sm:grid-cols-2">
                      {mem.confirmedRootCause && (
                        <div>
                          <div className="text-xs font-medium text-slate-500">
                            Confirmed Root Cause
                          </div>
                          <p className="mt-0.5 text-sm text-slate-800">{mem.confirmedRootCause}</p>
                        </div>
                      )}
                      {mem.resolutionWorked && (
                        <div>
                          <div className="text-xs font-medium text-slate-500">
                            Resolution That Worked
                          </div>
                          <p className="mt-0.5 text-sm text-slate-800">{mem.resolutionWorked}</p>
                        </div>
                      )}
                      {mem.lessonsLearned && (
                        <div className="sm:col-span-2">
                          <div className="text-xs font-medium text-slate-500">Lessons Learned</div>
                          <p className="mt-0.5 text-sm text-slate-700">{mem.lessonsLearned}</p>
                        </div>
                      )}
                      {!mem.confirmedRootCause && !mem.resolutionWorked && (
                        <div className="sm:col-span-2">
                          <div className="text-xs font-medium text-slate-500">Recalled Memory Fact</div>
                          <p className="mt-0.5 whitespace-pre-line text-sm text-slate-700">
                            {mem.text}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* D. Recommended Investigation Steps */}
          <section className="rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="text-base font-semibold text-slate-900">
              D. Recommended Investigation Steps
            </h2>
            {report.recommendedInvestigationSteps.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">No investigation steps provided.</p>
            ) : (
              <ol className="mt-3 space-y-2.5 text-sm text-slate-700">
                {report.recommendedInvestigationSteps.map((step, idx) => (
                  <li key={idx} className="flex items-start gap-3">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-slate-100 font-mono text-xs font-medium text-slate-700 tabular-nums">
                      {idx + 1}
                    </span>
                    <span className="leading-relaxed">{step}</span>
                  </li>
                ))}
              </ol>
            )}
          </section>

          {/* E. Recommended Solutions */}
          <section className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-base font-semibold text-slate-900">
                E. Recommended Solutions
              </h2>
              <span className="text-xs text-slate-500">
                Advisory Only — Engineer Review Required Before Execution
              </span>
            </div>

            {report.recommendedSolutions.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">No solutions provided.</p>
            ) : (
              <div className="mt-4 divide-y divide-slate-100">
                {report.recommendedSolutions.map((sol, idx) => (
                  <div key={idx} className="py-3.5 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="text-sm font-semibold text-slate-900">{sol.title}</h3>
                      <span className="text-xs font-medium text-blue-700">
                        {sol.source === 'hindsight_memory'
                          ? 'Informed by Hindsight Memory'
                          : sol.source === 'runbook'
                            ? 'Matched Application Runbook'
                            : 'Current Incident Analysis'}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                      {sol.description}
                    </p>
                    {sol.runbookId && sol.runbookTitle && (
                      <div className="mt-2">
                        <button
                          type="button"
                          onClick={() => onOpenRunbook?.(sol.runbookId!)}
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 hover:text-blue-800 hover:underline"
                        >
                          <BookOpen className="h-3.5 w-3.5" />
                          View Runbook: {sol.runbookTitle}
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* F. Memory Contribution */}
          <section className="rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="text-base font-semibold text-slate-900">
              F. Memory Contribution
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-700">
              {report.memoryContribution}
            </p>
          </section>
        </div>
      )}

      <PostMortemModal
        open={pmOpen}
        incident={incident}
        runbooks={runbooks}
        onClose={() => setPmOpen(false)}
        onSaved={(updatedIncident, feedback) => {
          onIncidentUpdated(updatedIncident);
          setBanner({
            type: feedback.ok ? 'success' : 'error',
            text: feedback.message,
          });
        }}
      />
    </div>
  );
}
