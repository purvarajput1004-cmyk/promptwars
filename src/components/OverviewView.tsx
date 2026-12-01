import {
  Activity,
  AlertOctagon,
  ArrowRight,
  CheckCircle2,
  Repeat,
  ShieldCheck,
  TrendingDown,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { AnalyticsSummary, AppView, RecurrenceCluster } from '../types/grievance';
import { RiskScoreBadge } from './Badges';

interface OverviewViewProps {
  analytics: AnalyticsSummary;
  onSelectCluster: (cluster: RecurrenceCluster) => void;
  onNavigate: (view: AppView) => void;
  onResetFilters: () => void;
}

export function OverviewView({
  analytics,
  onSelectCluster,
  onNavigate,
  onResetFilters,
}: OverviewViewProps) {
  const { metrics, trendSeries, clusters } = analytics;
  const topClusters = clusters.slice(0, 8);

  if (metrics.totalComplaints === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center">
        <Activity className="w-10 h-10 text-slate-400 mx-auto mb-3" />
        <h2 className="text-lg font-semibold text-slate-900">No Grievances Match Current Filters</h2>
        <p className="text-sm text-slate-600 mt-1">
          Adjust the date range, department, zone, or search query to inspect recurrence analytics.
        </p>
        <button
          type="button"
          onClick={onResetFilters}
          className="mt-4 px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 cursor-pointer"
        >
          Reset All Filters
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Prevention vs Speed Banner */}
      <div className="bg-gradient-to-r from-indigo-950 via-slate-900 to-indigo-900 text-white rounded-2xl p-5 shadow-sm border border-indigo-800/60 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-300 bg-emerald-950/60 border border-emerald-500/30 px-2.5 py-1 rounded-full mb-2">
            <ShieldCheck className="w-3.5 h-3.5" />
            Prevention Command Center
          </div>
          <h2 className="text-lg font-semibold text-white">
            Targeting Systemic Recurrence, Not Just Ticket Closure Speed
          </h2>
          <p className="text-sm text-slate-300 mt-1 max-w-3xl">
            Average ticket closure is <span className="font-mono text-white font-semibold">{metrics.avgResolutionHours}h</span>, yet{' '}
            <span className="font-mono text-rose-300 font-semibold">{metrics.repeatComplaintRatePct}%</span> of incoming grievances are repeat or reopened failures across{' '}
            <span className="font-mono text-amber-300 font-semibold">{metrics.chronicHotspotsCount}</span> chronic service-delivery hotspots.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('workbench')}
          className="shrink-0 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm transition-colors cursor-pointer"
        >
          Open Root-Cause Workbench
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {/* 5 Core Prevention KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Repeat Complaint Rate</span>
            <Repeat className="w-4 h-4 text-rose-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 font-mono">
              {metrics.repeatComplaintRatePct}%
            </span>
            <span className="text-xs text-rose-600 font-medium">
              {metrics.repeatOrReopenedCount} / {metrics.totalComplaints}
            </span>
          </div>
          <p className="mt-1.5 text-xs text-slate-500">
            Reopened ({metrics.reopenRatePct}%) or recurring within 30d
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Chronic Hotspots Active</span>
            <AlertOctagon className="w-4 h-4 text-amber-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 font-mono">
              {metrics.chronicHotspotsCount}
            </span>
            <span className="text-xs text-amber-700 font-medium">assets / routes</span>
          </div>
          <p className="mt-1.5 text-xs text-slate-500">
            Clusters with &ge;4 complaints or &ge;25% reopen rate
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Preventable Volume</span>
            <Activity className="w-4 h-4 text-indigo-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 font-mono">
              {metrics.preventableComplaintsIdentified}
            </span>
            <span className="text-xs text-indigo-600 font-medium">repeat tickets</span>
          </div>
          <p className="mt-1.5 text-xs text-slate-500">
            Concentrated inside diagnosed chronic clusters
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Est. Quarterly Avoided</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-emerald-700 font-mono">
              ~{metrics.estimatedQuarterlyAvoided}
            </span>
            <span className="text-xs text-emerald-600 font-medium">complaints / qtr</span>
          </div>
          <p className="mt-1.5 text-xs text-slate-500">
            If primary preventive SOPs are deployed
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Post-Intervention Drop</span>
            <TrendingDown className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 font-mono">
              {metrics.postInterventionDropPct}%
            </span>
            <span className="text-xs text-emerald-600 font-medium">verified drop</span>
          </div>
          <p className="mt-1.5 text-xs text-slate-500">
            Measured repeat-rate drop on tracked fixes
          </p>
        </div>
      </div>

      {/* Trend Chart: New vs Repeat Complaints */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              First-Time vs. Repeat &amp; Reopened Complaints Over Time
            </h3>
            <p className="text-xs text-slate-500">
              Isolating recurring failure volume from fresh citizen issues across selected timeframe
            </p>
          </div>
          <span className="text-xs font-medium text-slate-500 bg-slate-100 px-2.5 py-1 rounded-md">
            {trendSeries.length} periods analyzed
          </span>
        </div>
        {trendSeries.length > 0 ? (
          <div className="h-[300px] w-full min-w-0">
            <ResponsiveContainer width="100%" height={300}>
              <AreaChart data={trendSeries} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="gradNew" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="gradRepeat" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#e11d48" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#e11d48" stopOpacity={0.04} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="period" tick={{ fontSize: 12, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 12, fill: '#64748b' }} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#ffffff',
                    borderColor: '#e2e8f0',
                    borderRadius: '0.75rem',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Area
                  type="monotone"
                  dataKey="newComplaints"
                  name="First-Time Complaints"
                  stackId="1"
                  stroke="#6366f1"
                  strokeWidth={2}
                  fill="url(#gradNew)"
                />
                <Area
                  type="monotone"
                  dataKey="repeatComplaints"
                  name="Repeat / Reopened Complaints"
                  stackId="1"
                  stroke="#e11d48"
                  strokeWidth={2}
                  fill="url(#gradRepeat)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="h-[300px] flex items-center justify-center text-sm text-slate-500">
            Insufficient time-series points for current selection.
          </div>
        )}
      </div>

      {/* Top Emerging & Chronic Recurrence Clusters */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Top Chronic &amp; Emerging Recurrence Clusters
            </h3>
            <p className="text-xs text-slate-500">
              Ranked by Recurrence Risk Score. Click any row to inspect root-cause evidence and underlying tickets.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('explorer')}
            className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 inline-flex items-center gap-1 cursor-pointer"
          >
            Explore All Clusters
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">Risk</th>
                <th className="py-3 px-4">Department &amp; Ward</th>
                <th className="py-3 px-4">Asset / Route</th>
                <th className="py-3 px-4">Likely Root Cause</th>
                <th className="py-3 px-4 text-right">Volume</th>
                <th className="py-3 px-4 text-right">Repeat %</th>
                <th className="py-3 px-4 text-right">Reopen %</th>
                <th className="py-3 px-4 text-right">MTBR</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {topClusters.map((c) => (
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
                      {c.department} &middot; {c.ward}
                    </div>
                  </td>
                  <td className="py-3 px-4 font-mono text-xs text-slate-700 whitespace-nowrap">
                    {c.assetOrLocationId}
                  </td>
                  <td className="py-3 px-4">
                    <div className="text-xs font-medium text-slate-800 max-w-xs truncate">
                      {c.diagnosis.title}
                    </div>
                    <div className="text-[11px] text-indigo-600 font-medium">
                      {c.diagnosis.confidence}% signal confidence
                    </div>
                  </td>
                  <td className="py-3 px-4 text-right font-mono font-semibold text-slate-900">
                    {c.totalComplaints}
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-rose-700 font-medium">
                    {c.repeatSharePct}%
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-amber-700">
                    {c.reopenRatePct}%
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-xs text-slate-600 whitespace-nowrap">
                    {c.meanTimeBetweenRecurrenceDays !== null
                      ? `${c.meanTimeBetweenRecurrenceDays}d`
                      : '—'}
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
