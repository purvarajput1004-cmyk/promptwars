import { Building2, Clock, Layers, Search, Wrench } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { AnalyticsSummary, RecurrenceCluster } from '../types/grievance';
import { RiskScoreBadge } from './Badges';

interface ExplorerViewProps {
  analytics: AnalyticsSummary;
  onSelectCluster: (cluster: RecurrenceCluster) => void;
  onResetFilters: () => void;
}

export function ExplorerView({
  analytics,
  onSelectCluster,
  onResetFilters,
}: ExplorerViewProps) {
  const { clusters, wardDepartmentMatrix, contractorConcentration, assetConcentration } =
    analytics;

  if (clusters.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center">
        <Search className="w-10 h-10 text-slate-400 mx-auto mb-3" />
        <h2 className="text-lg font-semibold text-slate-900">No Clusters Available</h2>
        <p className="text-sm text-slate-600 mt-1">
          Clear or broaden your active filters to explore ward, contractor, and asset patterns.
        </p>
        <button
          type="button"
          onClick={onResetFilters}
          className="mt-4 px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 cursor-pointer"
        >
          Reset Filters
        </button>
      </div>
    );
  }

  // Build pivot data for Ward x Department heatmap
  const wards = Array.from(new Set(wardDepartmentMatrix.map((c) => c.ward))).sort();
  const departments = Array.from(new Set(wardDepartmentMatrix.map((c) => c.department))).sort();
  const cellLookup = new Map(
    wardDepartmentMatrix.map((cell) => [`${cell.ward}::${cell.department}`, cell])
  );

  const topContractors = contractorConcentration.slice(0, 8);

  return (
    <div className="space-y-6">
      {/* Ward x Department Recurrence Heatmap */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <Layers className="w-4 h-4 text-indigo-600" />
              Ward &times; Department Recurrence Matrix
            </h3>
            <p className="text-xs text-slate-500">
              Repeat complaint intensity across municipal wards and departments (repeat rate % and repeat volume)
            </p>
          </div>
          <div className="flex items-center gap-3 text-[11px] text-slate-600">
            <span className="inline-flex items-center gap-1">
              <span className="w-3 h-3 rounded bg-emerald-100 border border-emerald-300" /> &lt;25%
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-3 h-3 rounded bg-amber-100 border border-amber-300" /> 25–49%
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-3 h-3 rounded bg-rose-100 border border-rose-300" /> &ge;50%
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50">
                <th className="py-2.5 px-3 text-left font-semibold text-slate-600">Ward</th>
                {departments.map((dept) => (
                  <th key={dept} className="py-2.5 px-3 text-center font-semibold text-slate-600">
                    {dept}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {wards.map((ward) => (
                <tr key={ward}>
                  <td className="py-2.5 px-3 font-medium text-slate-800 whitespace-nowrap">
                    {ward}
                  </td>
                  {departments.map((dept) => {
                    const cell = cellLookup.get(`${ward}::${dept}`);
                    if (!cell) {
                      return (
                        <td key={dept} className="py-2.5 px-3 text-center text-slate-300">
                          —
                        </td>
                      );
                    }
                    const tone =
                      cell.repeatRatePct >= 50
                        ? 'bg-rose-50 text-rose-800 border-rose-200'
                        : cell.repeatRatePct >= 25
                          ? 'bg-amber-50 text-amber-800 border-amber-200'
                          : 'bg-emerald-50 text-emerald-800 border-emerald-200';
                    return (
                      <td key={dept} className="py-2 px-2 text-center">
                        <div className={`rounded-lg border px-2 py-1.5 ${tone}`}>
                          <div className="font-mono font-bold">{cell.repeatRatePct}%</div>
                          <div className="text-[10px] opacity-85">
                            {cell.repeatCount}/{cell.total} repeat
                          </div>
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Contractor & Asset Concentration */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
          <div className="mb-4">
            <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <Building2 className="w-4 h-4 text-indigo-600" />
              Contractor Reopen &amp; SLA Breach Concentration
            </h3>
            <p className="text-xs text-slate-500">
              Identifies vendor-linked execution failures vs. random citizen demand
            </p>
          </div>
          {topContractors.length > 0 ? (
            <div className="h-[300px] w-full min-w-0">
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={topContractors} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="contractorId" tick={{ fontSize: 12, fill: '#64748b' }} />
                  <YAxis tick={{ fontSize: 12, fill: '#64748b' }} unit="%" domain={[0, 100]} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#ffffff',
                      borderColor: '#e2e8f0',
                      borderRadius: '0.75rem',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar
                    dataKey="reopenRatePct"
                    name="Reopen Rate (%)"
                    fill="#e11d48"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="slaBreachPct"
                    name="SLA Breach (%)"
                    fill="#f59e0b"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-[300px] flex items-center justify-center text-sm text-slate-500">
              No contractor telemetry available.
            </div>
          )}
        </div>

        {/* Repeat Asset Concentration */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col">
          <div className="mb-3">
            <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <Wrench className="w-4 h-4 text-indigo-600" />
              High-Frequency Failing Assets &amp; Routes
            </h3>
            <p className="text-xs text-slate-500">
              Physical assets or service routes driving multiple repeat complaints
            </p>
          </div>
          <div className="overflow-x-auto flex-1">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 uppercase">
                  <th className="py-2 px-3">Asset / Route ID</th>
                  <th className="py-2 px-3">Department</th>
                  <th className="py-2 px-3 text-right">Repeat / Total</th>
                  <th className="py-2 px-3 text-right">MTBR</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {assetConcentration.slice(0, 7).map((asset) => (
                  <tr key={`${asset.assetOrLocationId}-${asset.ward}`} className="hover:bg-slate-50">
                    <td className="py-2.5 px-3">
                      <div className="font-mono font-semibold text-slate-900">
                        {asset.assetOrLocationId}
                      </div>
                      <div className="text-[11px] text-slate-500">{asset.ward}</div>
                    </td>
                    <td className="py-2.5 px-3 text-slate-700">{asset.department}</td>
                    <td className="py-2.5 px-3 text-right font-mono">
                      <span className="text-rose-700 font-semibold">{asset.repeatTickets}</span>
                      <span className="text-slate-400"> / {asset.totalTickets}</span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-slate-600">
                      {asset.meanTimeBetweenDays !== null ? (
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3 text-slate-400" />
                          {asset.meanTimeBetweenDays}d
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* All Detected Clusters */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              All Detected Pattern Clusters ({clusters.length})
            </h3>
            <p className="text-xs text-slate-500">
              Click any cluster to inspect individual grievances, reopen loops, and signal breakdown
            </p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">Score</th>
                <th className="py-3 px-4">Category &amp; Location</th>
                <th className="py-3 px-4">Top Contractor</th>
                <th className="py-3 px-4 text-right">30d Burst</th>
                <th className="py-3 px-4 text-right">Repeat Citizens</th>
                <th className="py-3 px-4 text-right">SLA Breach</th>
                <th className="py-3 px-4 text-right">Tickets</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {clusters.slice(0, 20).map((c) => (
                <tr
                  key={c.id}
                  onClick={() => onSelectCluster(c)}
                  className="hover:bg-indigo-50/40 transition-colors cursor-pointer"
                >
                  <td className="py-3 px-4 whitespace-nowrap">
                    <RiskScoreBadge score={c.recurrenceScore} isChronic={c.isChronic} />
                  </td>
                  <td className="py-3 px-4">
                    <div className="font-medium text-slate-900">{c.category}</div>
                    <div className="text-xs text-slate-500">
                      {c.department} &middot; {c.ward} &middot;{' '}
                      <span className="font-mono">{c.assetOrLocationId}</span>
                    </div>
                  </td>
                  <td className="py-3 px-4 font-mono text-xs text-slate-700">
                    {c.topContractorId} ({c.topContractorSharePct}%)
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-xs">
                    <span
                      className={
                        c.burstDeltaPct > 15
                          ? 'text-rose-700 font-semibold'
                          : c.burstDeltaPct < 0
                            ? 'text-emerald-700'
                            : 'text-slate-600'
                      }
                    >
                      {c.burstDeltaPct > 0 ? `+${c.burstDeltaPct}%` : `${c.burstDeltaPct}%`}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-xs text-slate-700">
                    {c.repeatComplainantPct}%
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-xs text-amber-700">
                    {c.slaBreachRatePct}%
                  </td>
                  <td className="py-3 px-4 text-right font-mono font-semibold text-slate-900">
                    {c.totalComplaints}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
