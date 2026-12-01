import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  Compass,
  Cpu,
  Database,
  FilterX,
  LayoutDashboard,
  Menu,
  Search,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import { ClusterDrawer } from './components/ClusterDrawer';
import { DeployModal } from './components/DeployModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ExplorerView } from './components/ExplorerView';
import { OverviewView } from './components/OverviewView';
import { TrackerView } from './components/TrackerView';
import { UploadModal } from './components/UploadModal';
import { WorkbenchView } from './components/WorkbenchView';
import {
  createInitialSeedInterventions,
  generateSeedGrievances,
} from './data/seedGrievances';
import type {
  AppView,
  DateRangeFilter,
  GlobalFilters,
  GrievanceRecord,
  InterventionStatus,
  PreventiveIntervention,
  RecurrenceCluster,
} from './types/grievance';
import { computeAnalytics, filterGrievances } from './utils/analyticsEngine';

const DEFAULT_FILTERS: GlobalFilters = {
  dateRange: '180d',
  department: 'All',
  zone: 'All',
  ward: 'All',
  searchQuery: '',
};

const NAV_ITEMS: ReadonlyArray<{
  id: AppView;
  label: string;
  subtitle: string;
  icon: typeof LayoutDashboard;
}> = [
  {
    id: 'overview',
    label: 'Executive Overview',
    subtitle: 'Prevention command center',
    icon: LayoutDashboard,
  },
  {
    id: 'explorer',
    label: 'Pattern Explorer',
    subtitle: 'Ward, contractor & asset map',
    icon: Compass,
  },
  {
    id: 'workbench',
    label: 'Root-Cause Workbench',
    subtitle: 'Diagnostics & preventive SOPs',
    icon: Cpu,
  },
  {
    id: 'tracker',
    label: 'Intervention Tracker',
    subtitle: 'Deployment & before/after impact',
    icon: ClipboardCheck,
  },
];

function RootCauseApp() {
  const [grievances, setGrievances] = useState<GrievanceRecord[]>(() =>
    generateSeedGrievances()
  );
  const [isCustomDataset, setIsCustomDataset] = useState(false);
  const [datasetSourceLabel, setDatasetSourceLabel] = useState('Municipal 6-Month Seed');
  const [deployedInterventions, setDeployedInterventions] = useState<PreventiveIntervention[]>(
    () => createInitialSeedInterventions()
  );

  const [activeView, setActiveView] = useState<AppView>('overview');
  const [filters, setFilters] = useState<GlobalFilters>(DEFAULT_FILTERS);
  const [selectedClusterId, setSelectedClusterId] = useState<string | null>(null);
  const [deployTarget, setDeployTarget] = useState<PreventiveIntervention | null>(null);
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 4000);
  };

  // Available filter options from current dataset
  const filterOptions = useMemo(() => {
    const depts = Array.from(new Set(grievances.map((g) => g.department))).sort();
    const zones = Array.from(new Set(grievances.map((g) => g.zone))).sort();
    const wards = Array.from(
      new Set(
        grievances
          .filter((g) => filters.zone === 'All' || g.zone === filters.zone)
          .map((g) => g.ward)
      )
    ).sort();
    return { depts, zones, wards };
  }, [grievances, filters.zone]);

  const filteredGrievances = useMemo(
    () => filterGrievances(grievances, filters),
    [grievances, filters]
  );

  const analytics = useMemo(
    () => computeAnalytics(filteredGrievances, deployedInterventions),
    [filteredGrievances, deployedInterventions]
  );

  const selectedCluster: RecurrenceCluster | null = useMemo(() => {
    if (!selectedClusterId) return null;
    return analytics.clusters.find((c) => c.id === selectedClusterId) ?? null;
  }, [analytics.clusters, selectedClusterId]);

  const deployedIds = useMemo(
    () => new Set(deployedInterventions.map((i) => i.id)),
    [deployedInterventions]
  );

  const hasActiveFilters =
    filters.dateRange !== '180d' ||
    filters.department !== 'All' ||
    filters.zone !== 'All' ||
    filters.ward !== 'All' ||
    filters.searchQuery.trim() !== '';

  const resetFilters = () => {
    setFilters(DEFAULT_FILTERS);
  };

  const handleImportRecords = (records: GrievanceRecord[], sourceName: string) => {
    setGrievances(records);
    setIsCustomDataset(true);
    setDatasetSourceLabel(sourceName);
    setFilters(DEFAULT_FILTERS);
    setSelectedClusterId(null);
    showToast(`Imported ${records.length} grievance records from ${sourceName}`);
  };

  const handleResetToSample = () => {
    setGrievances(generateSeedGrievances());
    setDeployedInterventions(createInitialSeedInterventions());
    setIsCustomDataset(false);
    setDatasetSourceLabel('Municipal 6-Month Seed');
    setFilters(DEFAULT_FILTERS);
    setSelectedClusterId(null);
    showToast('Restored built-in municipal sample dataset');
  };

  const handleConfirmDeploy = (
    intervention: PreventiveIntervention,
    assignment: {
      assignedOfficer: string;
      targetDate: string;
      status: InterventionStatus;
      notes: string;
    }
  ) => {
    const deployed: PreventiveIntervention = {
      ...intervention,
      assignedOfficer: assignment.assignedOfficer,
      targetDate: assignment.targetDate,
      status: assignment.status,
      notes: assignment.notes,
      deployedAt: new Date().toISOString(),
    };

    setDeployedInterventions((prev) => {
      const exists = prev.some((p) => p.id === deployed.id);
      if (exists) {
        return prev.map((p) => (p.id === deployed.id ? deployed : p));
      }
      return [deployed, ...prev];
    });
    setDeployTarget(null);
    showToast(`Deployed preventive intervention to ${assignment.assignedOfficer}`);
  };

  const handleUpdateIntervention = (
    id: string,
    patch: Partial<
      Pick<
        PreventiveIntervention,
        'status' | 'assignedOfficer' | 'notes' | 'afterRepeatRatePct' | 'targetDate'
      >
    >
  ) => {
    setDeployedInterventions((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
    );
  };

  const handleSelectNav = (view: AppView) => {
    setActiveView(view);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-68 bg-slate-950 text-slate-200 border-r border-slate-800 shrink-0 no-print">
        <div className="px-5 py-5 border-b border-slate-800 flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-indigo-500 text-white flex items-center justify-center shadow-sm">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <div className="text-sm font-bold tracking-tight text-white">RootCause Gov</div>
            <div className="text-[11px] text-slate-400">Preventive Grievance Analytics</div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1" aria-label="Primary Navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectNav(item.id)}
                className={`w-full text-left px-3.5 py-2.5 rounded-xl flex items-start gap-3 transition-colors cursor-pointer ${
                  active
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-300 hover:bg-slate-900 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 mt-0.5 shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold flex items-center justify-between gap-2">
                    <span>{item.label}</span>
                    {item.id === 'tracker' && (
                      <span
                        className={`font-mono text-[10px] px-1.5 py-0.2 rounded-full ${
                          active
                            ? 'bg-indigo-500 text-white'
                            : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        {deployedInterventions.length}
                      </span>
                    )}
                  </div>
                  <div
                    className={`text-[11px] truncate ${
                      active ? 'text-indigo-100' : 'text-slate-400'
                    }`}
                  >
                    {item.subtitle}
                  </div>
                </div>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800 space-y-2.5">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 space-y-1">
            <div className="text-[11px] font-medium text-slate-400 flex items-center gap-1.5">
              <Database className="w-3.5 h-3.5 text-emerald-400" />
              Active Dataset
            </div>
            <div className="text-xs font-semibold text-white truncate">{datasetSourceLabel}</div>
            <div className="text-[11px] text-slate-400 font-mono">
              {filteredGrievances.length} / {grievances.length} records in view
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIsUploadOpen(true)}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white border border-slate-700 transition-colors cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            Upload CSV / JSON Data
          </button>
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex bg-slate-900/50">
          <div className="w-72 bg-slate-950 text-slate-200 h-full p-4 flex flex-col">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="w-5 h-5 text-indigo-400" />
                <span className="text-sm font-bold text-white">RootCause Gov</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="p-1 rounded-lg text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 py-4 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectNav(item.id)}
                    className={`w-full text-left px-3 py-2.5 rounded-xl flex items-center gap-3 text-xs font-semibold cursor-pointer ${
                      active ? 'bg-indigo-600 text-white' : 'text-slate-300 hover:bg-slate-900'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                setIsUploadOpen(true);
              }}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-slate-800 text-xs font-semibold text-white cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              Upload CSV / JSON
            </button>
          </div>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Global Filter Bar */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 px-4 lg:px-6 py-3 no-print">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 lg:hidden">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open navigation menu"
                className="p-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <Menu className="w-4 h-4" />
              </button>
              <span className="text-sm font-bold text-slate-900">RootCause Gov</span>
            </div>

            <div className="flex flex-wrap items-center gap-2 flex-1">
              {/* Date Range */}
              <select
                aria-label="Date range filter"
                value={filters.dateRange}
                onChange={(e) =>
                  setFilters((f) => ({ ...f, dateRange: e.target.value as DateRangeFilter }))
                }
                className="text-xs font-medium border border-slate-200 rounded-lg px-2.5 py-2 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="30d">Last 30 Days</option>
                <option value="90d">Last 90 Days</option>
                <option value="180d">Last 180 Days</option>
                <option value="all">All Time</option>
              </select>

              {/* Department */}
              <select
                aria-label="Department filter"
                value={filters.department}
                onChange={(e) => setFilters((f) => ({ ...f, department: e.target.value }))}
                className="text-xs font-medium border border-slate-200 rounded-lg px-2.5 py-2 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="All">All Departments</option>
                {filterOptions.depts.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>

              {/* Zone */}
              <select
                aria-label="Zone filter"
                value={filters.zone}
                onChange={(e) =>
                  setFilters((f) => ({ ...f, zone: e.target.value, ward: 'All' }))
                }
                className="text-xs font-medium border border-slate-200 rounded-lg px-2.5 py-2 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="All">All Zones</option>
                {filterOptions.zones.map((z) => (
                  <option key={z} value={z}>
                    {z}
                  </option>
                ))}
              </select>

              {/* Ward */}
              <select
                aria-label="Ward filter"
                value={filters.ward}
                onChange={(e) => setFilters((f) => ({ ...f, ward: e.target.value }))}
                className="text-xs font-medium border border-slate-200 rounded-lg px-2.5 py-2 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="All">All Wards</option>
                {filterOptions.wards.map((w) => (
                  <option key={w} value={w}>
                    {w}
                  </option>
                ))}
              </select>

              {/* Search */}
              <div className="relative flex-1 min-w-[180px] max-w-xs">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  aria-label="Search assets, contractors, categories"
                  value={filters.searchQuery}
                  onChange={(e) => setFilters((f) => ({ ...f, searchQuery: e.target.value }))}
                  placeholder="Search asset, contractor, issue..."
                  className="w-full pl-8 pr-3 py-2 text-xs border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 cursor-pointer"
                >
                  <FilterX className="w-3.5 h-3.5" />
                  Reset
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setIsUploadOpen(true)}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5 text-indigo-600" />
              Upload Data
            </button>
          </div>
        </header>

        {/* Active View Content */}
        <main className="flex-1 p-4 lg:p-6 max-w-[1600px] w-full mx-auto">
          {activeView === 'overview' && (
            <OverviewView
              analytics={analytics}
              onSelectCluster={(cluster) => setSelectedClusterId(cluster.id)}
              onNavigate={setActiveView}
              onResetFilters={resetFilters}
            />
          )}

          {activeView === 'explorer' && (
            <ExplorerView
              analytics={analytics}
              onSelectCluster={(cluster) => setSelectedClusterId(cluster.id)}
              onResetFilters={resetFilters}
            />
          )}

          {activeView === 'workbench' && (
            <WorkbenchView
              analytics={analytics}
              deployedInterventions={deployedInterventions}
              onSelectCluster={(cluster) => setSelectedClusterId(cluster.id)}
              onOpenDeployModal={(intervention) => setDeployTarget(intervention)}
              onResetFilters={resetFilters}
            />
          )}

          {activeView === 'tracker' && (
            <TrackerView
              deployedInterventions={deployedInterventions}
              recommendedInterventions={analytics.allRecommendedInterventions}
              onDeployRecommended={(intervention) => setDeployTarget(intervention)}
              onUpdateIntervention={handleUpdateIntervention}
            />
          )}
        </main>
      </div>

      {/* Overlays */}
      <ClusterDrawer
        cluster={selectedCluster}
        deployedIds={deployedIds}
        onClose={() => setSelectedClusterId(null)}
        onDeployIntervention={(intervention) => setDeployTarget(intervention)}
      />

      <DeployModal
        intervention={deployTarget}
        onClose={() => setDeployTarget(null)}
        onConfirmDeploy={handleConfirmDeploy}
      />

      <UploadModal
        isOpen={isUploadOpen}
        isCustomDataset={isCustomDataset}
        currentCount={grievances.length}
        onClose={() => setIsUploadOpen(false)}
        onImportRecords={handleImportRecords}
        onResetToSample={handleResetToSample}
      />

      {/* Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white px-4 py-3 rounded-xl shadow-lg border border-slate-700 flex items-center gap-2.5 text-xs font-medium no-print"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <RootCauseApp />
    </ErrorBoundary>
  );
}
