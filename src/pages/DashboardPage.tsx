import { ArrowRight, BrainCircuit } from 'lucide-react';
import type { Incident } from '../../shared/types';
import type { DashboardData } from '../lib/api';
import { formatShortDate, severityTextClass, statusTextClass } from '../lib/formatters';

interface DashboardPageProps {
  data: DashboardData | null;
  loading: boolean;
  error: string | null;
  onNavigateNewIncident: () => void;
  onNavigateMemoryCenter: () => void;
  onOpenIncident: (incident: Incident) => void;
  onOpenSetup: () => void;
}

export function DashboardPage({
  data,
  loading,
  error,
  onNavigateNewIncident,
  onNavigateMemoryCenter,
  onOpenIncident,
  onOpenSetup,
}: DashboardPageProps) {
  if (loading && !data) {
    return (
      <div className="space-y-6">
        <div className="h-36 animate-pulse rounded-xl border border-slate-200 bg-white" />
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="h-24 animate-pulse rounded-xl border border-slate-200 bg-white" />
          <div className="h-24 animate-pulse rounded-xl border border-slate-200 bg-white" />
          <div className="h-24 animate-pulse rounded-xl border border-slate-200 bg-white" />
        </div>
        <div className="h-64 animate-pulse rounded-xl border border-slate-200 bg-white" />
      </div>
    );
  }

  const integrations = data?.integrations;
  const needsSetup =
    integrations && (!integrations.groq.configured || !integrations.hindsight.connected);

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      )}

      {/* Welcome Section */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div className="max-w-2xl">
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl text-balance">
              Welcome to ResolveIQ
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 sm:text-base">
              Investigate incidents faster with AI that remembers past solutions.
            </p>
          </div>
          <div className="shrink-0">
            <button
              type="button"
              onClick={onNavigateNewIncident}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-700 whitespace-nowrap shrink-0"
            >
              Investigate New Incident
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {needsSetup && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 text-xs text-slate-600">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span>
                Groq AI:{' '}
                <strong className={integrations.groq.configured ? 'text-emerald-700' : 'text-amber-700'}>
                  {integrations.groq.configured ? 'Ready' : 'API Key Required'}
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Hindsight Memory:{' '}
                <strong
                  className={
                    integrations.hindsight.connected
                      ? 'text-emerald-700'
                      : integrations.hindsight.configured
                        ? 'text-red-700'
                        : 'text-amber-700'
                  }
                >
                  {integrations.hindsight.connected
                    ? 'Connected'
                    : integrations.hindsight.configured
                      ? 'Unreachable'
                      : 'API Key Required'}
                </strong>
              </span>
            </div>
            <button
              type="button"
              onClick={onOpenSetup}
              className="font-medium text-blue-600 hover:text-blue-800 hover:underline whitespace-nowrap"
            >
              View Setup Requirements
            </button>
          </div>
        )}
      </section>

      {/* Three Summary Cards */}
      <section className="grid gap-4 sm:grid-cols-3" aria-label="Incident summary">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Total Incidents</div>
          <div className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {data?.totalIncidents ?? 0}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Active Incidents</div>
          <div className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {data?.activeIncidents ?? 0}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Resolved Incidents</div>
          <div className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {data?.resolvedIncidents ?? 0}
          </div>
        </div>
      </section>

      {/* Recent Incidents Table */}
      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 className="text-base font-semibold text-slate-900">Recent Incidents</h2>
          <span className="text-xs text-slate-500 tabular-nums">
            {data?.recentIncidents.length ?? 0} shown
          </span>
        </div>

        {!data || data.recentIncidents.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-slate-900">No incidents recorded yet</p>
            <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-slate-500">
              Submit your first incident to run Hindsight memory recall and Groq root-cause
              analysis.
            </p>
            <button
              type="button"
              onClick={onNavigateNewIncident}
              className="mt-4 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Investigate New Incident
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="px-6 py-3">Incident Title</th>
                  <th className="px-4 py-3">Severity</th>
                  <th className="px-4 py-3">Affected Service</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-6 py-3 text-right">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.recentIncidents.map((inc) => (
                  <tr
                    key={inc.id}
                    tabIndex={0}
                    onClick={() => onOpenIncident(inc)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onOpenIncident(inc);
                      }
                    }}
                    className="cursor-pointer transition-colors hover:bg-slate-50 focus-visible:bg-slate-50 focus-visible:outline-2 focus-visible:outline-blue-600"
                  >
                    <td className="px-6 py-3.5 font-medium text-slate-900">
                      <div className="max-w-md truncate">{inc.title}</div>
                    </td>
                    <td className={`px-4 py-3.5 text-xs ${severityTextClass(inc.severity)}`}>
                      {inc.severity}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-600">{inc.affectedService}</td>
                    <td className={`px-4 py-3.5 text-xs ${statusTextClass(inc.status)}`}>
                      {inc.status}
                    </td>
                    <td className="px-6 py-3.5 text-right text-xs text-slate-500 tabular-nums whitespace-nowrap">
                      {formatShortDate(inc.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Memory Intelligence Section */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3.5">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-blue-600">
              <BrainCircuit className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Memory Intelligence</h2>
              <p className="mt-1 max-w-2xl text-sm leading-relaxed text-slate-600">
                ResolveIQ remembers previous incidents, learns from verified resolutions, and uses
                past experience to recommend solutions for similar problems.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onNavigateMemoryCenter}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            Open Memory Center
          </button>
        </div>
      </section>
    </div>
  );
}
