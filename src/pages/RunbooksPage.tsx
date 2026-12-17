import { useEffect, useState, type FormEvent } from 'react';
import { Edit3, Plus, Trash2, X } from 'lucide-react';
import type { Incident, IncidentCategory, Runbook } from '../../shared/types';
import { createRunbook, deleteRunbook, updateRunbook } from '../lib/api';
import { formatShortDate } from '../lib/formatters';

interface RunbooksPageProps {
  runbooks: Runbook[];
  incidents: Incident[];
  selectedRunbookId: string | null;
  onSelectRunbook: (id: string | null) => void;
  onRunbookSaved: (runbook: Runbook) => void;
  onRunbookDeleted: (id: string) => void;
  onOpenIncident: (incidentId: string) => void;
}

const CATEGORIES: IncidentCategory[] = [
  'Server',
  'Database',
  'API',
  'Network',
  'Application',
  'Other',
];

export function RunbooksPage({
  runbooks,
  incidents,
  selectedRunbookId,
  onSelectRunbook,
  onRunbookSaved,
  onRunbookDeleted,
  onOpenIncident,
}: RunbooksPageProps) {
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<IncidentCategory>('Database');
  const [description, setDescription] = useState('');
  const [investigationText, setInvestigationText] = useState('');
  const [resolutionText, setResolutionText] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pageError, setPageError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const activeRunbook =
    runbooks.find((r) => r.id === selectedRunbookId) ?? runbooks[0] ?? null;

  useEffect(() => {
    if (!selectedRunbookId && runbooks.length > 0) {
      onSelectRunbook(runbooks[0].id);
    }
  }, [selectedRunbookId, runbooks, onSelectRunbook]);

  function openNewModal() {
    setEditingId(null);
    setTitle('');
    setCategory('Database');
    setDescription('');
    setInvestigationText('');
    setResolutionText('');
    setError(null);
    setEditorOpen(true);
  }

  function openEditModal(rb: Runbook) {
    setEditingId(rb.id);
    setTitle(rb.title);
    setCategory(rb.category);
    setDescription(rb.description);
    setInvestigationText(rb.investigationSteps.join('\n'));
    setResolutionText(rb.resolutionSteps.join('\n'));
    setError(null);
    setEditorOpen(true);
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!title.trim() || !description.trim()) {
      setError('Runbook title and description are required.');
      return;
    }

    const investigationSteps = investigationText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    const resolutionSteps = resolutionText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        category,
        description: description.trim(),
        investigationSteps,
        resolutionSteps,
      };
      const res = editingId
        ? await updateRunbook(editingId, payload)
        : await createRunbook(payload);

      onRunbookSaved(res.runbook);
      onSelectRunbook(res.runbook.id);
      setEditorOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save runbook.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    setPageError(null);
    try {
      await deleteRunbook(id);
      onRunbookDeleted(id);
      setConfirmDeleteId(null);
      if (selectedRunbookId === id) {
        onSelectRunbook(null);
      }
    } catch (err) {
      setPageError(err instanceof Error ? err.message : 'Failed to delete runbook.');
    }
  }

  const incidentMap = new Map(incidents.map((inc) => [inc.id, inc]));

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-6 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">Runbooks</h1>
          <p className="mt-1 text-sm text-slate-600">
            Standardized investigation and resolution procedures. Only runbooks stored here are
            referenced during AI analysis.
          </p>
        </div>
        <button
          type="button"
          onClick={openNewModal}
          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          Add Runbook
        </button>
      </div>

      {pageError && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">
          {pageError}
        </div>
      )}

      {runbooks.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-12 text-center">
          <p className="text-sm font-medium text-slate-900">No runbooks created yet</p>
          <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-slate-500">
            Add operational runbooks so engineers have step-by-step procedures and Groq can reference
            verified team playbooks during incident investigations.
          </p>
          <button
            type="button"
            onClick={openNewModal}
            className="mt-4 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700"
          >
            Create First Runbook
          </button>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left list */}
          <div className="rounded-xl border border-slate-200 bg-white lg:col-span-4">
            <div className="border-b border-slate-200 px-4 py-3 text-xs font-medium text-slate-500">
              Available Runbooks ({runbooks.length})
            </div>
            <div className="divide-y divide-slate-100">
              {runbooks.map((rb) => {
                const isSelected = activeRunbook?.id === rb.id;
                return (
                  <button
                    key={rb.id}
                    type="button"
                    onClick={() => onSelectRunbook(rb.id)}
                    className={`w-full px-4 py-3.5 text-left transition-colors ${
                      isSelected ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div
                      className={`text-sm font-medium ${
                        isSelected ? 'text-blue-700' : 'text-slate-900'
                      }`}
                    >
                      {rb.title}
                    </div>
                    <div className="mt-1 flex items-center gap-2 text-xs text-slate-500">
                      <span>{rb.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {rb.investigationSteps.length + rb.resolutionSteps.length} steps
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right detail */}
          {activeRunbook && (
            <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-8">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span className="font-mono">{activeRunbook.id}</span>
                    <span aria-hidden="true">·</span>
                    <span>{activeRunbook.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      Updated {formatShortDate(activeRunbook.updatedAt)}
                    </span>
                  </div>
                  <h2 className="mt-1 text-lg font-semibold text-slate-900">
                    {activeRunbook.title}
                  </h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                    {activeRunbook.description}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEditModal(activeRunbook)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Edit
                  </button>
                  {confirmDeleteId === activeRunbook.id ? (
                    <>
                      <button
                        type="button"
                        onClick={() => handleDelete(activeRunbook.id)}
                        className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700 whitespace-nowrap"
                      >
                        Confirm Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 whitespace-nowrap"
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(activeRunbook.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 whitespace-nowrap"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </button>
                  )}
                </div>
              </div>

              <div className="mt-5 grid gap-6 md:grid-cols-2">
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Investigation Steps
                  </h3>
                  {activeRunbook.investigationSteps.length === 0 ? (
                    <p className="mt-2 text-xs text-slate-500">No investigation steps recorded.</p>
                  ) : (
                    <ol className="mt-3 space-y-2.5 text-sm text-slate-700">
                      {activeRunbook.investigationSteps.map((step, i) => (
                        <li key={i} className="flex items-start gap-2.5">
                          <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded bg-slate-100 font-mono text-xs font-medium text-slate-700 tabular-nums">
                            {i + 1}
                          </span>
                          <span className="leading-relaxed">{step}</span>
                        </li>
                      ))}
                    </ol>
                  )}
                </div>

                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Resolution Steps
                  </h3>
                  {activeRunbook.resolutionSteps.length === 0 ? (
                    <p className="mt-2 text-xs text-slate-500">No resolution steps recorded.</p>
                  ) : (
                    <ol className="mt-3 space-y-2.5 text-sm text-slate-700">
                      {activeRunbook.resolutionSteps.map((step, i) => (
                        <li key={i} className="flex items-start gap-2.5">
                          <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded bg-blue-50 font-mono text-xs font-medium text-blue-700 tabular-nums">
                            {i + 1}
                          </span>
                          <span className="leading-relaxed">{step}</span>
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
              </div>

              <div className="mt-6 border-t border-slate-100 pt-4">
                <h3 className="text-xs font-medium text-slate-500">Related Incidents</h3>
                {activeRunbook.relatedIncidentIds.length === 0 ? (
                  <p className="mt-1.5 text-xs text-slate-500">
                    No incidents have referenced this runbook in a post-mortem yet.
                  </p>
                ) : (
                  <div className="mt-2 flex flex-wrap gap-3">
                    {activeRunbook.relatedIncidentIds.map((incId) => {
                      const inc = incidentMap.get(incId);
                      return (
                        <button
                          key={incId}
                          type="button"
                          onClick={() => onOpenIncident(incId)}
                          className="text-xs font-medium text-blue-600 hover:text-blue-800 hover:underline"
                        >
                          {inc ? `${inc.id} — ${inc.title}` : incId}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Create / Edit Runbook Modal */}
      {editorOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="rb-modal-title"
        >
          <div className="flex max-h-[90vh] w-full max-w-xl flex-col rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h2 id="rb-modal-title" className="text-base font-semibold text-slate-900">
                {editingId ? 'Edit Runbook' : 'Add New Runbook'}
              </h2>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                aria-label="Close runbook modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="flex-1 space-y-4 overflow-y-auto p-6 text-sm">
              {error && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                  {error}
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-xs font-medium text-slate-700">
                    Runbook Title <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g., PostgreSQL Connection Pool Exhaustion"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700">
                    Problem Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as IncidentCategory)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  Description <span className="text-red-600">*</span>
                </label>
                <textarea
                  rows={2}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="When to apply this runbook and expected impact."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  Investigation Steps (one per line)
                </label>
                <textarea
                  rows={4}
                  value={investigationText}
                  onChange={(e) => setInvestigationText(e.target.value)}
                  placeholder={'Check active DB connection count\nInspect connection wait queue metrics\nReview recent traffic or deployment changes'}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  Resolution Steps (one per line)
                </label>
                <textarea
                  rows={4}
                  value={resolutionText}
                  onChange={(e) => setResolutionText(e.target.value)}
                  placeholder={'Increase pool max_connections within DB capacity limits\nVerify idle timeout settings\nConfirm HTTP 503 error rate drops to zero'}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setEditorOpen(false)}
                  className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Create Runbook'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
