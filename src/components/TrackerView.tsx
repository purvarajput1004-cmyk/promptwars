import { useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  Download,
  Kanban,
  Printer,
  Table2,
  TrendingDown,
} from 'lucide-react';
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
import type {
  InterventionStatus,
  PreventiveIntervention,
} from '../types/grievance';
import { exportInterventionsCsv, triggerFileDownload } from '../utils/dataParser';
import { EffortBadge, InterventionStatusBadge } from './Badges';

interface TrackerViewProps {
  deployedInterventions: readonly PreventiveIntervention[];
  recommendedInterventions: readonly PreventiveIntervention[];
  onDeployRecommended: (intervention: PreventiveIntervention) => void;
  onUpdateIntervention: (
    id: string,
    patch: Partial<
      Pick<PreventiveIntervention, 'status' | 'assignedOfficer' | 'notes' | 'afterRepeatRatePct' | 'targetDate'>
    >
  ) => void;
}

const STATUS_COLUMNS: readonly InterventionStatus[] = [
  'Recommended',
  'Assigned',
  'In Progress',
  'Verified Impact',
];

export function TrackerView({
  deployedInterventions,
  recommendedInterventions,
  onDeployRecommended,
  onUpdateIntervention,
}: TrackerViewProps) {
  const [layoutMode, setLayoutMode] = useState<'board' | 'table'>('board');

  const deployedIds = new Set(deployedInterventions.map((d) => d.id));
  const pendingRecommended = recommendedInterventions
    .filter((r) => !deployedIds.has(r.id))
    .slice(0, 6);

  const allItems: PreventiveIntervention[] = [...deployedInterventions, ...pendingRecommended];

  // Before vs After Repeat Rate chart data for active/verified interventions
  const impactChartData = deployedInterventions.map((item) => {
    const projectedAfter = Math.max(
      2,
      Math.round(item.beforeRepeatRatePct * (1 - item.projectedReductionPct / 100))
    );
    return {
      name:
        item.ward.split(' - ')[0] +
        ' (' +
        item.department.split(' ')[0] +
        ')',
      beforeRate: item.beforeRepeatRatePct,
      afterRate: item.afterRepeatRatePct ?? projectedAfter,
      isMeasured: item.afterRepeatRatePct !== null,
    };
  });

  const handleStatusChange = (item: PreventiveIntervention, nextStatus: InterventionStatus) => {
    const defaultAfter =
      nextStatus === 'Verified Impact' && item.afterRepeatRatePct === null
        ? Math.max(
            3,
            Math.round(item.beforeRepeatRatePct * (1 - item.projectedReductionPct / 100))
          )
        : item.afterRepeatRatePct;

    onUpdateIntervention(item.id, {
      status: nextStatus,
      afterRepeatRatePct: defaultAfter,
    });
  };

  const handleExportCsv = () => {
    const csv = exportInterventionsCsv(allItems);
    triggerFileDownload(csv, 'rootcause-gov-action-brief.csv');
  };

  return (
    <div className="space-y-6">
      {/* Header + Actions */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
            <ClipboardCheck className="w-4 h-4 text-indigo-600" />
            Preventive Intervention Impact Tracker
          </h2>
          <p className="text-xs text-slate-500">
            Track officer ownership, field execution status, and verified Before vs. After repeat-complaint drops.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 no-print">
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            <button
              type="button"
              onClick={() => setLayoutMode('board')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                layoutMode === 'board'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Kanban className="w-3.5 h-3.5" />
              Kanban Board
            </button>
            <button
              type="button"
              onClick={() => setLayoutMode('table')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                layoutMode === 'table'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Table2 className="w-3.5 h-3.5" />
              Status Table
            </button>
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export Action Brief (CSV)
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Print Summary
          </button>
        </div>
      </div>

      {/* Before vs After Repeat Rate Chart */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <TrendingDown className="w-4 h-4 text-emerald-600" />
              Before vs. After Repeat Complaint Rate (%)
            </h3>
            <p className="text-xs text-slate-500">
              Comparing baseline cluster repeat share against measured post-intervention (or target) repeat rate
            </p>
          </div>
          <span className="text-xs text-slate-500">
            {deployedInterventions.length} deployed interventions
          </span>
        </div>

        {impactChartData.length > 0 ? (
          <div className="h-[280px] w-full min-w-0">
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={impactChartData} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#64748b' }} />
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
                  dataKey="beforeRate"
                  name="Baseline Repeat Rate (%)"
                  fill="#f43f5e"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="afterRate"
                  name="Post-Intervention / Target (%)"
                  fill="#10b981"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="h-[220px] flex items-center justify-center text-sm text-slate-500">
            Deploy an intervention from the Workbench or Recommended column to track repeat-rate reduction.
          </div>
        )}
      </div>

      {/* Kanban or Status Table */}
      {layoutMode === 'board' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {STATUS_COLUMNS.map((status) => {
            const colItems = allItems.filter((item) => item.status === status);
            return (
              <div
                key={status}
                className="bg-slate-100/80 border border-slate-200 rounded-2xl p-3 flex flex-col gap-3 min-h-[340px]"
              >
                <div className="flex items-center justify-between px-1">
                  <InterventionStatusBadge status={status} />
                  <span className="text-xs font-mono font-semibold text-slate-600">
                    {colItems.length}
                  </span>
                </div>

                <div className="space-y-3 flex-1">
                  {colItems.length === 0 ? (
                    <div className="border border-dashed border-slate-300 rounded-xl p-6 text-center text-xs text-slate-400">
                      No interventions in {status}
                    </div>
                  ) : (
                    colItems.map((item) => {
                      const isDeployed = deployedIds.has(item.id);
                      return (
                        <div
                          key={item.id}
                          className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-2xs space-y-2.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-semibold text-indigo-700">
                              {item.department}
                            </span>
                            <EffortBadge tier={item.effortTier} />
                          </div>
                          <h4 className="text-xs font-semibold text-slate-900 leading-snug">
                            {item.title}
                          </h4>
                          <div className="text-[11px] text-slate-500">{item.ward}</div>

                          <div className="flex items-center justify-between text-[11px] bg-slate-50 rounded-lg px-2.5 py-1.5 border border-slate-100">
                            <span className="text-slate-600">
                              Baseline: <strong className="font-mono text-rose-700">{item.beforeRepeatRatePct}%</strong>
                            </span>
                            {item.afterRepeatRatePct !== null ? (
                              <span className="text-emerald-700 font-semibold font-mono">
                                After: {item.afterRepeatRatePct}%
                              </span>
                            ) : (
                              <span className="text-emerald-700 font-medium">
                                Target: -{item.projectedReductionPct}%
                              </span>
                            )}
                          </div>

                          {isDeployed ? (
                            <div className="space-y-2 pt-1 border-t border-slate-100 no-print">
                              <div className="text-[11px] text-slate-600">
                                Officer:{' '}
                                <span className="font-medium text-slate-900">
                                  {item.assignedOfficer || item.recommendedOwner}
                                </span>
                              </div>
                              {item.notes && (
                                <p className="text-[11px] text-slate-500 italic line-clamp-2">
                                  &ldquo;{item.notes}&rdquo;
                                </p>
                              )}
                              <div className="flex items-center gap-2">
                                <label className="sr-only" htmlFor={`status-${item.id}`}>
                                  Update status for {item.title}
                                </label>
                                <select
                                  id={`status-${item.id}`}
                                  value={item.status}
                                  onChange={(e) =>
                                    handleStatusChange(
                                      item,
                                      e.target.value as InterventionStatus
                                    )
                                  }
                                  className="w-full text-xs border border-slate-200 rounded-lg px-2 py-1.5 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                                >
                                  <option value="Assigned">Assigned</option>
                                  <option value="In Progress">In Progress</option>
                                  <option value="Verified Impact">Verified Impact</option>
                                </select>
                              </div>
                              {item.status === 'Verified Impact' && (
                                <div className="flex items-center justify-between gap-2 text-[11px]">
                                  <label
                                    htmlFor={`after-${item.id}`}
                                    className="text-slate-600 font-medium"
                                  >
                                    Observed Repeat %:
                                  </label>
                                  <input
                                    id={`after-${item.id}`}
                                    type="number"
                                    min={0}
                                    max={100}
                                    value={item.afterRepeatRatePct ?? 0}
                                    onChange={(e) => {
                                      const val = Math.max(
                                        0,
                                        Math.min(100, Number(e.target.value) || 0)
                                      );
                                      onUpdateIntervention(item.id, {
                                        afterRepeatRatePct: val,
                                      });
                                    }}
                                    className="w-16 font-mono text-xs border border-slate-200 rounded px-2 py-1 text-right"
                                  />
                                </div>
                              )}
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onDeployRecommended(item)}
                              className="w-full py-1.5 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-colors cursor-pointer no-print"
                            >
                              Assign &amp; Deploy
                            </button>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Preventive Action &amp; Department</th>
                  <th className="py-3 px-4">Owner / Officer</th>
                  <th className="py-3 px-4 text-right">Baseline %</th>
                  <th className="py-3 px-4 text-right">After / Target</th>
                  <th className="py-3 px-4">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {allItems.map((item) => {
                  const isDeployed = deployedIds.has(item.id);
                  return (
                    <tr key={item.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 whitespace-nowrap">
                        <InterventionStatusBadge status={item.status} />
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900">{item.title}</div>
                        <div className="text-xs text-slate-500">
                          {item.department} &middot; {item.ward}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700">
                        {item.assignedOfficer || item.recommendedOwner}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-rose-700">
                        {item.beforeRepeatRatePct}%
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-emerald-700 font-semibold">
                        {item.afterRepeatRatePct !== null ? (
                          <span className="inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            {item.afterRepeatRatePct}%
                          </span>
                        ) : (
                          `-${item.projectedReductionPct}% proj.`
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap no-print">
                        {isDeployed ? (
                          <select
                            aria-label={`Change status for ${item.title}`}
                            value={item.status}
                            onChange={(e) =>
                              handleStatusChange(item, e.target.value as InterventionStatus)
                            }
                            className="text-xs border border-slate-200 rounded-lg px-2 py-1 bg-white"
                          >
                            <option value="Assigned">Assigned</option>
                            <option value="In Progress">In Progress</option>
                            <option value="Verified Impact">Verified Impact</option>
                          </select>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onDeployRecommended(item)}
                            className="px-3 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer"
                          >
                            Assign
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
