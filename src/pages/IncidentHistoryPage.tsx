import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import type { Incident, Runbook } from '../../shared/types';
import { InvestigationView } from '../components/InvestigationView';
import { formatShortDate, severityTextClass, statusTextClass } from '../lib/formatters';

interface IncidentHistoryPageProps {
  incidents: Incident[];
  runbooks: Runbook[];
  selectedIncidentId: string | null;
  onSelectIncident: (id: string | null) => void;
  onIncidentUpdated: (incident: Incident) => void;
  onNavigateNewIncident: () => void;
  onOpenRunbook: (runbookId: string) => void;
}

export function IncidentHistoryPage({
  incidents,
  runbooks,
  selectedIncidentId,
  onSelectIncident,
  onIncidentUpdated,
  onNavigateNewIncident,
  onOpenRunbook,
}: IncidentHistoryPageProps) {
  const [query, setQuery] = useState('');
  const [severityFilter, setSeverityFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [serviceFilter, setServiceFilter] = useState('All');

  const services = useMemo(
    () => Array.from(new Set(incidents.map((i) => i.affectedService))).sort(),
    [incidents]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return incidents.filter((inc) => {
      if (severityFilter !== 'All' && inc.severity !== severityFilter) return false;
      if (statusFilter !== 'All' && inc.status !== statusFilter) return false;
      if (serviceFilter !== 'All' && inc.affectedService !== serviceFilter) return false;
      if (q) {
        const hay = [
          inc.id,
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
  }, [incidents, query, severityFilter, statusFilter, serviceFilter]);

  const selectedIncident = selectedIncidentId
    ? incidents.find((i) => i.id === selectedIncidentId) ?? null
    : null;

  if (selectedIncident) {
    return (
      <InvestigationView
        incident={selectedIncident}
        runbooks={runbooks}
        onBack={() => onSelectIncident(null)}
        onIncidentUpdated={onIncidentUpdated}
        onOpenRunbook={onOpenRunbook}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-slate-900">
              Incident History
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Search past incidents, filter by service or severity, and open full AI investigation
              reports.
            </p>
          </div>
          <button
            type="button"
            onClick={onNavigateNewIncident}
            className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 whitespace-nowrap shrink-0"
          >
            Investigate New Incident
          </button>
        </div>

        {/* Filters */}
        <div className="mt-5 grid gap-3 border-t border-slate-100 pt-5 md:grid-cols-4">
          <div className="relative md:col-span-1">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search title, logs, root cause..."
              aria-label="Search incidents"
              className="w-full rounded-lg border border-slate-300 py-2 pr-3 pl-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <select
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
            aria-label="Filter by severity"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-blue-600 focus:outline-none"
          >
            <option value="All">All Severities</option>
            <option value="Critical">Critical</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by status"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-blue-600 focus:outline-none"
          >
            <option value="All">All Statuses</option>
            <option value="Open">Open</option>
            <option value="Investigating">Investigating</option>
            <option value="Resolved">Resolved</option>
          </select>

          <select
            value={serviceFilter}
            onChange={(e) => setServiceFilter(e.target.value)}
            aria-label="Filter by service"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:border-blue-600 focus:outline-none"
          >
            <option value="All">All Services</option>
            {services.map((svc) => (
              <option key={svc} value={svc}>
                {svc}
              </option>
            ))}
          </select>
        </div>

        {(query ||
          severityFilter !== 'All' ||
          statusFilter !== 'All' ||
          serviceFilter !== 'All') && (
          <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
            <span className="tabular-nums">
              Showing {filtered.length} of {incidents.length} incident(s)
            </span>
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setSeverityFilter('All');
                setStatusFilter('All');
                setServiceFilter('All');
              }}
              className="font-medium text-blue-600 hover:text-blue-800 hover:underline"
            >
              Reset Filters
            </button>
          </div>
        )}
      </div>

      {/* Table */}
      <div className="rounded-xl border border-slate-200 bg-white">
        {filtered.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-slate-900">
              {incidents.length === 0
                ? 'No incidents recorded yet'
                : 'No incidents match your active filters'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {incidents.length === 0
                ? 'Submit a new incident to begin building searchable incident history.'
                : 'Try clearing the search term or switching filters to All.'}
            </p>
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
                  <th className="px-4 py-3">Confirmed Root Cause</th>
                  <th className="px-6 py-3 text-right">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((inc) => (
                  <tr
                    key={inc.id}
                    tabIndex={0}
                    onClick={() => onSelectIncident(inc.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectIncident(inc.id);
                      }
                    }}
                    className="cursor-pointer transition-colors hover:bg-slate-50 focus-visible:bg-slate-50 focus-visible:outline-2 focus-visible:outline-blue-600"
                  >
                    <td className="px-6 py-3.5">
                      <div className="font-medium text-slate-900">{inc.title}</div>
                      <div className="mt-0.5 font-mono text-xs text-slate-400">
                        {inc.id} · {inc.environment}
                      </div>
                    </td>
                    <td className={`px-4 py-3.5 text-xs ${severityTextClass(inc.severity)}`}>
                      {inc.severity}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-700">{inc.affectedService}</td>
                    <td className={`px-4 py-3.5 text-xs ${statusTextClass(inc.status)}`}>
                      {inc.status}
                    </td>
                    <td className="max-w-xs px-4 py-3.5 text-xs text-slate-600">
                      <div className="truncate">
                        {inc.postMortem?.confirmedRootCause || 'Pending confirmation'}
                      </div>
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
      </div>
    </div>
  );
}
