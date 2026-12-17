import { CheckCircle2, Clock } from 'lucide-react';
import type { PostMortem } from '../../shared/types';
import { formatDateTime, severityTextClass } from '../lib/formatters';

interface PostMortemsPageProps {
  postMortems: PostMortem[];
  onOpenIncident: (incidentId: string) => void;
}

export function PostMortemsPage({ postMortems, onOpenIncident }: PostMortemsPageProps) {
  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">Post-Mortems</h1>
        <p className="mt-1 text-sm text-slate-600">
          Engineer-confirmed root causes, actual resolutions, and lessons learned that feed
          ResolveIQ&apos;s persistent Hindsight memory.
        </p>
      </div>

      {postMortems.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-12 text-center">
          <p className="text-sm font-medium text-slate-900">No post-mortems recorded yet</p>
          <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-slate-500">
            Open an incident from Incident History and click &ldquo;Create Post-Mortem&rdquo; to
            confirm the root cause and retain the verified resolution to Hindsight.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {postMortems.map((pm) => (
            <article key={pm.id} className="rounded-xl border border-slate-200 bg-white p-6">
              <div className="flex flex-col justify-between gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-start">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-mono font-medium text-slate-700">{pm.id}</span>
                    <span aria-hidden="true">·</span>
                    <span>{pm.affectedService}</span>
                    <span aria-hidden="true">·</span>
                    <span>{pm.environment}</span>
                    <span aria-hidden="true">·</span>
                    <span className={severityTextClass(pm.severity)}>{pm.severity}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{formatDateTime(pm.updatedAt)}</span>
                  </div>
                  <h2 className="mt-1 text-base font-semibold text-slate-900">
                    {pm.incidentTitle}
                  </h2>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  {pm.savedToHindsight ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                      <CheckCircle2 className="h-4 w-4" />
                      Retained in Hindsight
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700">
                      <Clock className="h-4 w-4" />
                      Not Retained Yet
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => onOpenIncident(pm.incidentId)}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                  >
                    Open Incident
                  </button>
                </div>
              </div>

              <div className="mt-4 grid gap-4 md:grid-cols-2">
                <div>
                  <div className="text-xs font-medium text-slate-500">Confirmed Root Cause</div>
                  <p className="mt-1 text-sm text-slate-900">{pm.confirmedRootCause}</p>
                </div>
                <div>
                  <div className="text-xs font-medium text-slate-500">
                    Actual Resolution ({pm.resolutionWorked ? 'Worked' : 'Did Not Resolve'})
                  </div>
                  <p className="mt-1 text-sm text-slate-900">{pm.actualResolution}</p>
                </div>
                <div>
                  <div className="text-xs font-medium text-slate-500">Investigation Performed</div>
                  <p className="mt-1 text-sm text-slate-700">{pm.investigationPerformed}</p>
                </div>
                <div>
                  <div className="text-xs font-medium text-slate-500">Lessons Learned</div>
                  <p className="mt-1 text-sm text-slate-700">{pm.lessonsLearned}</p>
                </div>
              </div>

              {pm.runbookUsed && (
                <div className="mt-4 border-t border-slate-100 pt-3 text-xs text-slate-600">
                  Runbook Used: <span className="font-medium text-slate-900">{pm.runbookUsed}</span>
                </div>
              )}

              {pm.hindsightError && !pm.savedToHindsight && (
                <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                  Last Hindsight Retain error: {pm.hindsightError}
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
