import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  BookOpen,
  BrainCircuit,
  ClipboardCheck,
  History,
  LayoutDashboard,
  Menu,
  PlusCircle,
  Settings2,
  X,
} from 'lucide-react';
import type { Incident, IntegrationStatus, PostMortem, Runbook } from '../shared/types';
import { IntegrationSetupModal } from './components/IntegrationSetupModal';
import {
  fetchDashboard,
  fetchIncidents,
  fetchIntegrationsStatus,
  fetchPostMortems,
  fetchRunbooks,
  type DashboardData,
} from './lib/api';
import { DashboardPage } from './pages/DashboardPage';
import { IncidentHistoryPage } from './pages/IncidentHistoryPage';
import { MemoryCenterPage } from './pages/MemoryCenterPage';
import { NewIncidentPage } from './pages/NewIncidentPage';
import { PostMortemsPage } from './pages/PostMortemsPage';
import { RunbooksPage } from './pages/RunbooksPage';

type NavPage =
  | 'dashboard'
  | 'new-incident'
  | 'history'
  | 'runbooks'
  | 'memory'
  | 'post-mortems';

const NAV_ITEMS: Array<{ id: NavPage; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'new-incident', label: 'New Incident', icon: PlusCircle },
  { id: 'history', label: 'Incident History', icon: History },
  { id: 'runbooks', label: 'Runbooks', icon: BookOpen },
  { id: 'memory', label: 'Memory Center', icon: BrainCircuit },
  { id: 'post-mortems', label: 'Post-Mortems', icon: ClipboardCheck },
];

const PAGE_TITLES: Record<NavPage, string> = {
  dashboard: 'Dashboard',
  'new-incident': 'New Incident',
  history: 'Incident History',
  runbooks: 'Runbooks',
  memory: 'Memory Center',
  'post-mortems': 'Post-Mortems',
};

export default function App() {
  const [activePage, setActivePage] = useState<NavPage>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [setupModalOpen, setSetupModalOpen] = useState(false);

  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [runbooks, setRunbooks] = useState<Runbook[]>([]);
  const [postMortems, setPostMortems] = useState<PostMortem[]>([]);
  const [integrations, setIntegrations] = useState<IntegrationStatus | null>(null);

  const [loadingInitial, setLoadingInitial] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [selectedIncidentId, setSelectedIncidentId] = useState<string | null>(null);
  const [selectedRunbookId, setSelectedRunbookId] = useState<string | null>(null);

  const refreshAll = useCallback(async () => {
    setLoadingInitial(true);
    setLoadError(null);
    try {
      const [dashRes, incRes, rbRes, pmRes] = await Promise.all([
        fetchDashboard(),
        fetchIncidents(),
        fetchRunbooks(),
        fetchPostMortems(),
      ]);
      setDashboard(dashRes);
      setIntegrations(dashRes.integrations);
      setIncidents(incRes.incidents);
      setRunbooks(rbRes.runbooks);
      setPostMortems(pmRes.postMortems);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Failed to load workspace data.');
    } finally {
      setLoadingInitial(false);
    }
  }, []);

  const refreshIntegrations = useCallback(async () => {
    try {
      const status = await fetchIntegrationsStatus();
      setIntegrations(status);
      setDashboard((prev) => (prev ? { ...prev, integrations: status } : prev));
    } catch {
      // Ignore transient refresh failures
    }
  }, []);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  function navigateTo(page: NavPage) {
    setActivePage(page);
    setMobileMenuOpen(false);
    if (page !== 'history') {
      setSelectedIncidentId(null);
    }
  }

  function handleOpenIncident(incidentId: string) {
    setSelectedIncidentId(incidentId);
    setActivePage('history');
    setMobileMenuOpen(false);
  }

  function handleOpenRunbook(runbookId: string) {
    setSelectedRunbookId(runbookId);
    setActivePage('runbooks');
    setMobileMenuOpen(false);
  }

  function handleIncidentCreated(incident: Incident) {
    setIncidents((prev) => [incident, ...prev.filter((i) => i.id !== incident.id)]);
    refreshAll();
  }

  function handleIncidentUpdated(updated: Incident) {
    setIncidents((prev) => prev.map((i) => (i.id === updated.id ? updated : i)));
    refreshAll();
  }

  function handleRunbookSaved(saved: Runbook) {
    setRunbooks((prev) => {
      const exists = prev.some((r) => r.id === saved.id);
      return exists ? prev.map((r) => (r.id === saved.id ? saved : r)) : [saved, ...prev];
    });
  }

  function handleRunbookDeleted(id: string) {
    setRunbooks((prev) => prev.filter((r) => r.id !== id));
  }

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {/* Mobile Sidebar Overlay */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-slate-200 bg-white transition-transform duration-150 lg:static lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-6">
          <button
            type="button"
            onClick={() => navigateTo('dashboard')}
            className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-600 text-white">
              <Activity className="h-4 w-4" />
            </span>
            <span className="font-display text-lg font-bold tracking-tight text-slate-900">
              ResolveIQ
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden"
            aria-label="Close navigation menu"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 p-4" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTo(item.id)}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-blue-50 text-blue-700'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-blue-600' : 'text-slate-400'}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-4">
          <button
            type="button"
            onClick={() => setSetupModalOpen(true)}
            className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap"
          >
            <span className="inline-flex items-center gap-2">
              <Settings2 className="h-4 w-4 text-slate-400" />
              Service Configuration
            </span>
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="flex items-center gap-2 text-sm text-slate-500 truncate">
              <span className="hidden sm:inline">ResolveIQ</span>
              <span className="hidden sm:inline" aria-hidden="true">
                /
              </span>
              <span className="font-medium text-slate-900 truncate">
                {PAGE_TITLES[activePage]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {activePage !== 'new-incident' && (
              <button
                type="button"
                onClick={() => navigateTo('new-incident')}
                className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-blue-700 whitespace-nowrap shrink-0"
              >
                Investigate New Incident
              </button>
            )}
          </div>
        </header>

        {/* Page Content */}
        <main className="mx-auto w-full max-w-6xl flex-1 p-6 lg:p-8">
          {activePage === 'dashboard' && (
            <DashboardPage
              data={dashboard}
              loading={loadingInitial}
              error={loadError}
              onNavigateNewIncident={() => navigateTo('new-incident')}
              onNavigateMemoryCenter={() => navigateTo('memory')}
              onOpenIncident={(inc) => handleOpenIncident(inc.id)}
              onOpenSetup={() => setSetupModalOpen(true)}
            />
          )}

          {activePage === 'new-incident' && (
            <NewIncidentPage
              runbooks={runbooks}
              onIncidentCreated={handleIncidentCreated}
              onIncidentUpdated={handleIncidentUpdated}
              onOpenRunbook={handleOpenRunbook}
              onOpenSetup={() => setSetupModalOpen(true)}
            />
          )}

          {activePage === 'history' && (
            <IncidentHistoryPage
              incidents={incidents}
              runbooks={runbooks}
              selectedIncidentId={selectedIncidentId}
              onSelectIncident={setSelectedIncidentId}
              onIncidentUpdated={handleIncidentUpdated}
              onNavigateNewIncident={() => navigateTo('new-incident')}
              onOpenRunbook={handleOpenRunbook}
            />
          )}

          {activePage === 'runbooks' && (
            <RunbooksPage
              runbooks={runbooks}
              incidents={incidents}
              selectedRunbookId={selectedRunbookId}
              onSelectRunbook={setSelectedRunbookId}
              onRunbookSaved={handleRunbookSaved}
              onRunbookDeleted={handleRunbookDeleted}
              onOpenIncident={handleOpenIncident}
            />
          )}

          {activePage === 'memory' && (
            <MemoryCenterPage onOpenSetup={() => setSetupModalOpen(true)} />
          )}

          {activePage === 'post-mortems' && (
            <PostMortemsPage
              postMortems={postMortems}
              onOpenIncident={handleOpenIncident}
            />
          )}
        </main>
      </div>

      <IntegrationSetupModal
        open={setupModalOpen}
        onClose={() => setSetupModalOpen(false)}
        status={integrations}
        onRefresh={refreshIntegrations}
      />
    </div>
  );
}
