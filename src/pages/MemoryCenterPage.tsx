import { useEffect, useState, type FormEvent } from 'react';
import { BrainCircuit, Loader2, RefreshCw, Search, Sparkles } from 'lucide-react';
import type { HindsightReflectResult, RecalledMemoryItem } from '../../shared/types';
import {
  fetchMemoryCenter,
  runHindsightReflect,
  searchHindsightRecall,
  type MemoryCenterData,
} from '../lib/api';
import { formatDateTime } from '../lib/formatters';

interface MemoryCenterPageProps {
  onOpenSetup: () => void;
}

export function MemoryCenterPage({ onOpenSetup }: MemoryCenterPageProps) {
  const [memoryData, setMemoryData] = useState<MemoryCenterData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [recallQuery, setRecallQuery] = useState('');
  const [recalling, setRecalling] = useState(false);
  const [recallResults, setRecallResults] = useState<RecalledMemoryItem[] | null>(null);
  const [recallMessage, setRecallMessage] = useState<string | null>(null);

  const [reflectPrompt, setReflectPrompt] = useState('');
  const [reflecting, setReflecting] = useState(false);
  const [reflection, setReflection] = useState<HindsightReflectResult | null>(null);
  const [reflectError, setReflectError] = useState<string | null>(null);
  const [memoryFilter, setMemoryFilter] = useState('');

  async function loadMemories(q?: string) {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchMemoryCenter(q);
      setMemoryData(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load Hindsight Memory Center.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadMemories();
  }, []);

  async function handleRecallSearch(e: FormEvent) {
    e.preventDefault();
    if (!recallQuery.trim()) return;
    setRecalling(true);
    setRecallMessage(null);
    try {
      const res = await searchHindsightRecall(recallQuery.trim());
      setRecallResults(res.memories);
      setRecallMessage(res.message);
    } catch (err) {
      setRecallMessage(err instanceof Error ? err.message : 'Recall search failed.');
    } finally {
      setRecalling(false);
    }
  }

  async function handleReflect(e?: FormEvent) {
    e?.preventDefault();
    setReflecting(true);
    setReflectError(null);
    try {
      const res = await runHindsightReflect(reflectPrompt.trim() || undefined);
      if (!res.configured || !res.connected) {
        setReflectError(res.message || 'Hindsight is not connected.');
        setReflection(null);
      } else if (res.reflection) {
        setReflection(res.reflection);
      }
    } catch (err) {
      setReflectError(err instanceof Error ? err.message : 'Hindsight reflect failed.');
    } finally {
      setReflecting(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-slate-900">Memory Center</h1>
            <p className="mt-1 text-sm text-slate-600">
              Live persistent memory stored in Vectorize Hindsight. Verified post-mortems persist
              across sessions and server restarts.
            </p>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => loadMemories(memoryFilter)}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh Memory Bank
            </button>
          </div>
        </div>

        {/* Truthful Hindsight status & knowledge distinction */}
        <div className="mt-5 grid gap-4 border-t border-slate-100 pt-5 md:grid-cols-3">
          <div className="text-xs">
            <div className="font-medium text-slate-500">Hindsight Bank Status</div>
            <div className="mt-1 font-medium text-slate-900">
              {loading ? (
                'Checking Hindsight...'
              ) : memoryData?.connected ? (
                <span className="text-emerald-700">
                  Connected · Bank <code className="font-mono">{memoryData.bankId}</code>
                </span>
              ) : (
                <span className="text-amber-700">
                  {memoryData?.configured ? 'Configured but Unreachable' : 'Not Configured'}
                </span>
              )}
            </div>
            {!loading && !memoryData?.connected && (
              <button
                type="button"
                onClick={onOpenSetup}
                className="mt-1 font-medium text-blue-600 hover:underline"
              >
                Configure HINDSIGHT_API_KEY
              </button>
            )}
          </div>

          <div className="text-xs">
            <div className="font-medium text-slate-500">Verified Knowledge Boundary</div>
            <p className="mt-1 leading-relaxed text-slate-600">
              Only engineer-confirmed post-mortems are retained via Hindsight <code className="font-mono">retain()</code>.
              AI hypotheses remain unverified and are excluded.
            </p>
          </div>

          <div className="text-xs">
            <div className="font-medium text-slate-500">Retained Memory Units</div>
            <div className="mt-1 text-lg font-semibold text-slate-900 tabular-nums">
              {memoryData?.connected ? memoryData.total : '—'}
            </div>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      )}

      {!loading && memoryData && !memoryData.connected && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-6 text-sm text-slate-800">
          <h2 className="font-semibold text-slate-900">Hindsight Integration Setup Required</h2>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-700">
            {memoryData.message ||
              'Set HINDSIGHT_API_KEY (and HINDSIGHT_BASE_URL if self-hosted) in your server environment secrets to inspect stored memories, run Recall, and synthesize patterns with Reflect.'}
          </p>
          <button
            type="button"
            onClick={onOpenSetup}
            className="mt-3 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800"
          >
            View Required Environment Variables
          </button>
        </div>
      )}

      {/* Hindsight Recall Tester */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="text-base font-semibold text-slate-900">Recall — Search Incident Memories</h2>
        <p className="mt-1 text-xs text-slate-600">
          Query Hindsight using semantic, keyword, entity, and temporal retrieval (TEMPR) to test
          what past knowledge matches an error signature.
        </p>

        <form onSubmit={handleRecallSearch} className="mt-4 flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={recallQuery}
              onChange={(e) => setRecallQuery(e.target.value)}
              placeholder="e.g., HTTP 503 database connection pool timeout User Service"
              className="w-full rounded-lg border border-slate-300 py-2 pr-3 pl-9 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={recalling || !recallQuery.trim()}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            {recalling ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />}
            Run Hindsight Recall
          </button>
        </form>

        {recallMessage && (
          <p className="mt-3 text-xs text-slate-600">{recallMessage}</p>
        )}

        {recallResults && recallResults.length > 0 && (
          <div className="mt-4 divide-y divide-slate-200 rounded-lg border border-slate-200">
            {recallResults.map((mem) => (
              <div key={mem.id} className="p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-900">
                    {mem.previousIncidentTitle || 'Recalled Memory'}
                  </span>
                  <span className="text-xs text-slate-500">
                    {mem.verified ? (
                      <span className="font-medium text-emerald-700">Verified Knowledge</span>
                    ) : (
                      'Historical Memory'
                    )}
                    {typeof mem.score === 'number' && (
                      <span className="ml-2 font-mono tabular-nums">
                        Score {mem.score.toFixed(2)}
                      </span>
                    )}
                  </span>
                </div>
                {mem.confirmedRootCause && (
                  <p className="mt-1.5 text-xs text-slate-700">
                    <strong>Confirmed Root Cause:</strong> {mem.confirmedRootCause}
                  </p>
                )}
                {mem.resolutionWorked && (
                  <p className="mt-1 text-xs text-slate-700">
                    <strong>Verified Resolution:</strong> {mem.resolutionWorked}
                  </p>
                )}
                {!mem.confirmedRootCause && !mem.resolutionWorked && (
                  <p className="mt-1.5 whitespace-pre-line text-xs text-slate-700">{mem.text}</p>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Hindsight Reflect — Recurring Patterns */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Reflect — Identify Recurring Patterns
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Uses Hindsight <code className="font-mono">reflect()</code> to synthesize recurring
              failures, common root causes, and effective fixes across retained incidents.
            </p>
          </div>
        </div>

        <form onSubmit={handleReflect} className="mt-4 flex flex-col gap-3 sm:flex-row">
          <input
            type="text"
            value={reflectPrompt}
            onChange={(e) => setReflectPrompt(e.target.value)}
            placeholder="Optional focus (default: identify recurring issues, common configuration problems, and proven resolutions)"
            className="flex-1 rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
          />
          <button
            type="submit"
            disabled={reflecting}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            {reflecting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <BrainCircuit className="h-3.5 w-3.5 text-blue-600" />
            )}
            {reflecting ? 'Reflecting...' : 'Run Hindsight Reflect'}
          </button>
        </form>

        {reflectError && (
          <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
            {reflectError}
          </div>
        )}

        {reflection && (
          <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-4">
            <div className="mb-2 flex items-center justify-between text-xs text-slate-500">
              <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                <Sparkles className="h-3.5 w-3.5 text-blue-600" />
                Synthesized Pattern Analysis (Hindsight Reflect)
              </span>
              <span className="tabular-nums">
                Based on {reflection.basedOnCount} memory unit(s)
              </span>
            </div>
            <div className="whitespace-pre-line text-sm leading-relaxed text-slate-800">
              {reflection.text}
            </div>
          </div>
        )}
      </section>

      {/* Stored Memory Units */}
      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-col justify-between gap-3 border-b border-slate-200 px-6 py-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Stored Incident Memories in Hindsight
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
              {memoryData?.items.length ?? 0} memory unit(s) loaded from bank{' '}
              <code className="font-mono">{memoryData?.bankId ?? 'resolveiq-incidents'}</code>
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              loadMemories(memoryFilter);
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              value={memoryFilter}
              onChange={(e) => setMemoryFilter(e.target.value)}
              placeholder="Filter stored memories..."
              aria-label="Filter stored memories"
              className="w-48 rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none sm:w-56"
            />
            <button
              type="submit"
              disabled={loading}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              Filter
            </button>
            {memoryFilter && (
              <button
                type="button"
                onClick={() => {
                  setMemoryFilter('');
                  loadMemories('');
                }}
                className="text-xs font-medium text-blue-600 hover:underline whitespace-nowrap"
              >
                Clear
              </button>
            )}
          </form>
        </div>

        {loading ? (
          <div className="p-6 text-xs text-slate-500">Loading stored Hindsight memories...</div>
        ) : !memoryData || memoryData.items.length === 0 ? (
          <div className="px-6 py-10 text-center">
            <p className="text-sm font-medium text-slate-900">
              {memoryData?.connected
                ? memoryFilter
                  ? 'No stored memories match that filter'
                  : 'No memories stored in this Hindsight bank yet'
                : 'Connect Hindsight to inspect stored memories'}
            </p>
            <p className="mx-auto mt-1 max-w-md text-xs text-slate-500">
              Resolve an incident and click &ldquo;Save Verified Resolution to Memory&rdquo; in its
              post-mortem to retain verified operational knowledge.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {memoryData.items.map((unit) => (
              <div key={unit.id} className="p-6">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-mono text-slate-700">{unit.id}</span>
                    {unit.metadata?.incident_title && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-medium text-slate-800">
                          {unit.metadata.incident_title}
                        </span>
                      </>
                    )}
                    {unit.type && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="capitalize">{unit.type}</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span className={unit.verified ? 'font-medium text-emerald-700' : 'text-slate-600'}>
                      {unit.verified ? 'Verified Knowledge' : 'Unverified / Extracted Fact'}
                    </span>
                  </div>
                  {unit.date && (
                    <span className="text-xs text-slate-500 tabular-nums">
                      {formatDateTime(unit.date)}
                    </span>
                  )}
                </div>

                {unit.context && (
                  <div className="mt-1.5 text-xs font-medium text-slate-600">{unit.context}</div>
                )}

                <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-800">
                  {unit.text}
                </p>

                {(unit.metadata?.confirmed_root_cause || unit.metadata?.actual_resolution) && (
                  <div className="mt-3 grid gap-3 border-t border-slate-100 pt-3 text-xs sm:grid-cols-2">
                    {unit.metadata.confirmed_root_cause && (
                      <div>
                        <span className="font-medium text-slate-500">Confirmed Root Cause: </span>
                        <span className="text-slate-800">{unit.metadata.confirmed_root_cause}</span>
                      </div>
                    )}
                    {unit.metadata.actual_resolution && (
                      <div>
                        <span className="font-medium text-slate-500">Verified Resolution: </span>
                        <span className="text-slate-800">{unit.metadata.actual_resolution}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
