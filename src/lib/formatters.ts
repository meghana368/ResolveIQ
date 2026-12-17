import type { IncidentStatus, Severity } from '../../shared/types';

export function formatDateTime(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatShortDate(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function severityTextClass(severity: Severity): string {
  switch (severity) {
    case 'Critical':
      return 'text-red-700 font-semibold';
    case 'High':
      return 'text-amber-700 font-semibold';
    case 'Medium':
      return 'text-blue-700 font-medium';
    case 'Low':
      return 'text-slate-600 font-medium';
  }
}

export function statusTextClass(status: IncidentStatus): string {
  switch (status) {
    case 'Resolved':
      return 'text-emerald-700 font-medium';
    case 'Investigating':
      return 'text-blue-700 font-medium';
    case 'Open':
      return 'text-amber-700 font-medium';
  }
}
