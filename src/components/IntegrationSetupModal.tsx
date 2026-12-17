import { X } from 'lucide-react';
import type { IntegrationStatus } from '../../shared/types';

interface IntegrationSetupModalProps {
  open: boolean;
  onClose: () => void;
  status: IntegrationStatus | null;
  onRefresh: () => void;
}

export function IntegrationSetupModal({
  open,
  onClose,
  status,
  onRefresh,
}: IntegrationSetupModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="integration-modal-title"
    >
      <div className="w-full max-w-2xl rounded-xl border border-slate-200 bg-white shadow-lg">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 id="integration-modal-title" className="text-base font-semibold text-slate-900">
            Service Configuration & Environment Setup
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-blue-600"
            aria-label="Close configuration dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-5 p-6 text-sm text-slate-700">
          <p className="leading-relaxed text-slate-600">
            ResolveIQ keeps all API credentials strictly on the server. Configure the environment
            variables below in your platform Secrets panel or server <code className="font-mono text-xs text-slate-900">.env</code> file, then refresh status.
          </p>

          <div className="divide-y divide-slate-200 rounded-lg border border-slate-200">
            <div className="p-4">
              <div className="flex items-center justify-between gap-4">
                <span className="font-medium text-slate-900">Groq LLM API</span>
                <span
                  className={`text-xs font-medium ${
                    status?.groq.configured ? 'text-emerald-700' : 'text-amber-700'
                  }`}
                >
                  {status?.groq.configured ? 'Configured' : 'Configuration Required'}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-600">
                {status?.groq.message || 'Checking Groq configuration...'}
              </p>
              <div className="mt-2 font-mono text-xs text-slate-700">
                GROQ_API_KEY · GROQ_MODEL (default: llama-3.3-70b-versatile)
              </div>
            </div>

            <div className="p-4">
              <div className="flex items-center justify-between gap-4">
                <span className="font-medium text-slate-900">Hindsight Persistent Memory</span>
                <span
                  className={`text-xs font-medium ${
                    status?.hindsight.connected
                      ? 'text-emerald-700'
                      : status?.hindsight.configured
                        ? 'text-red-700'
                        : 'text-amber-700'
                  }`}
                >
                  {status?.hindsight.connected
                    ? 'Connected'
                    : status?.hindsight.configured
                      ? 'Unreachable'
                      : 'Configuration Required'}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-600">
                {status?.hindsight.message || 'Checking Hindsight connectivity...'}
              </p>
              <div className="mt-2 font-mono text-xs text-slate-700">
                HINDSIGHT_API_KEY · HINDSIGHT_BASE_URL · HINDSIGHT_BANK_ID
              </div>
            </div>

            <div className="p-4">
              <div className="flex items-center justify-between gap-4">
                <span className="font-medium text-slate-900">Structured Incident Store</span>
                <span className="text-xs font-medium text-emerald-700">
                  {status?.database.provider === 'mongodb' && status.database.connected
                    ? 'MongoDB Connected'
                    : 'Server JSON Store Active'}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-600">
                {status?.database.message || 'Checking database persistence...'}
              </p>
              <div className="mt-2 font-mono text-xs text-slate-700">
                MONGODB_URI (optional) · MONGODB_DB_NAME
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-slate-200 px-6 py-4">
          <button
            type="button"
            onClick={onRefresh}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            Re-check Connections
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 whitespace-nowrap shrink-0"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
