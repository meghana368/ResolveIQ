import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { Incident, Runbook } from '../../shared/types';
import { savePostMortem } from '../lib/api';

interface PostMortemModalProps {
  open: boolean;
  incident: Incident;
  runbooks: Runbook[];
  onClose: () => void;
  onSaved: (updatedIncident: Incident, feedback: { ok: boolean; message: string }) => void;
}

export function PostMortemModal({
  open,
  incident,
  runbooks,
  onClose,
  onSaved,
}: PostMortemModalProps) {
  const existing = incident.postMortem;

  const [confirmedRootCause, setConfirmedRootCause] = useState('');
  const [investigationPerformed, setInvestigationPerformed] = useState('');
  const [actualResolution, setActualResolution] = useState('');
  const [resolutionWorked, setResolutionWorked] = useState(true);
  const [lessonsLearned, setLessonsLearned] = useState('');
  const [runbookUsed, setRunbookUsed] = useState('');
  const [submitting, setSubmitting] = useState<'draft' | 'retain' | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setConfirmedRootCause(existing?.confirmedRootCause || '');
      setInvestigationPerformed(
        existing?.investigationPerformed ||
          (incident.investigation?.recommendedInvestigationSteps?.length
            ? incident.investigation.recommendedInvestigationSteps.join('\n')
            : '')
      );
      setActualResolution(existing?.actualResolution || '');
      setResolutionWorked(existing?.resolutionWorked ?? true);
      setLessonsLearned(existing?.lessonsLearned || '');
      setRunbookUsed(existing?.runbookUsed || '');
      setError(null);
      setSubmitting(null);
    }
  }, [open, incident, existing]);

  if (!open) return null;

  async function handleSubmit(retainToMemory: boolean) {
    setError(null);
    if (
      !confirmedRootCause.trim() ||
      !investigationPerformed.trim() ||
      !actualResolution.trim() ||
      !lessonsLearned.trim()
    ) {
      setError(
        'Please complete Confirmed Root Cause, Investigation Performed, Actual Resolution, and Lessons Learned.'
      );
      return;
    }

    setSubmitting(retainToMemory ? 'retain' : 'draft');
    try {
      const result = await savePostMortem(incident.id, {
        confirmedRootCause: confirmedRootCause.trim(),
        investigationPerformed: investigationPerformed.trim(),
        actualResolution: actualResolution.trim(),
        resolutionWorked,
        lessonsLearned: lessonsLearned.trim(),
        runbookUsed: runbookUsed.trim(),
        retainToMemory,
      });

      if (retainToMemory) {
        if (result.hindsightRetain.success) {
          onSaved(result.incident, {
            ok: true,
            message: `Post-mortem saved and verified resolution retained in Hindsight bank "${result.hindsightRetain.bankId}".`,
          });
          onClose();
        } else {
          onSaved(result.incident, {
            ok: false,
            message: `Post-mortem saved locally, but Hindsight Retain failed: ${
              result.hindsightRetain.error || 'Unknown Hindsight error'
            }`,
          });
          setError(
            `Post-mortem was saved, but Hindsight could not confirm memory retention: ${
              result.hindsightRetain.error || 'Hindsight Retain failed.'
            }`
          );
        }
      } else {
        onSaved(result.incident, {
          ok: true,
          message: 'Post-mortem draft saved. Retain it to Hindsight when verified.',
        });
        onClose();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save post-mortem.');
    } finally {
      setSubmitting(null);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pm-modal-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 id="pm-modal-title" className="text-base font-semibold text-slate-900">
              {existing ? 'Update Post-Mortem' : 'Create Post-Mortem'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {incident.id} · {incident.title} · {incident.affectedService}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            aria-label="Close post-mortem dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-6 text-sm">
          <div className="rounded-lg border border-blue-200 bg-blue-50/70 px-4 py-3 text-xs text-slate-700">
            Only engineer-confirmed facts entered below are stored as verified knowledge in
            Hindsight. AI-generated hypotheses are never saved as confirmed root causes.
          </div>

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">
              {error}
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">
              Confirmed Root Cause <span className="text-red-600">*</span>
            </label>
            <textarea
              rows={3}
              value={confirmedRootCause}
              onChange={(e) => setConfirmedRootCause(e.target.value)}
              placeholder="Example: The database connection pool limit (max 20) was insufficient for peak User Service concurrency."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">
              Investigation Performed <span className="text-red-600">*</span>
            </label>
            <textarea
              rows={3}
              value={investigationPerformed}
              onChange={(e) => setInvestigationPerformed(e.target.value)}
              placeholder="Describe the metrics, logs, and queries engineers inspected to confirm the root cause."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">
              Actual Resolution <span className="text-red-600">*</span>
            </label>
            <textarea
              rows={3}
              value={actualResolution}
              onChange={(e) => setActualResolution(e.target.value)}
              placeholder="Example: Adjusted connection pool configuration to max 80 connections with idle timeout tuning and verified database requests succeeded."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                Did the Resolution Work?
              </label>
              <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 p-1">
                <button
                  type="button"
                  onClick={() => setResolutionWorked(true)}
                  className={`flex-1 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    resolutionWorked
                      ? 'bg-white text-emerald-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Yes, Resolved
                </button>
                <button
                  type="button"
                  onClick={() => setResolutionWorked(false)}
                  className={`flex-1 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    !resolutionWorked
                      ? 'bg-white text-red-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  No, Persisted
                </button>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                Runbook Used (Optional)
              </label>
              <select
                value={runbookUsed}
                onChange={(e) => setRunbookUsed(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                <option value="">None / Ad-hoc procedure</option>
                {runbooks.map((rb) => (
                  <option key={rb.id} value={rb.title}>
                    {rb.title} ({rb.category})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">
              Lessons Learned <span className="text-red-600">*</span>
            </label>
            <textarea
              rows={2}
              value={lessonsLearned}
              onChange={(e) => setLessonsLearned(e.target.value)}
              placeholder="Preventive monitoring alerts, capacity thresholds, or architectural follow-ups."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-200 px-6 py-4">
          <button
            type="button"
            disabled={submitting !== null}
            onClick={onClose}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={submitting !== null}
            onClick={() => handleSubmit(false)}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            {submitting === 'draft' ? 'Saving Draft...' : 'Save Draft Only'}
          </button>
          <button
            type="button"
            disabled={submitting !== null}
            onClick={() => handleSubmit(true)}
            className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            {submitting === 'retain'
              ? 'Retaining to Hindsight...'
              : 'Save Verified Resolution to Memory'}
          </button>
        </div>
      </div>
    </div>
  );
}
