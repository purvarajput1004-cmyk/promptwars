import {
  AlertCircle,
  CheckCircle2,
  Cpu,
  Eye,
  Play,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import type {
  AnalyticsSummary,
  PreventiveIntervention,
  RecurrenceCluster,
} from '../types/grievance';
import { EffortBadge, InterventionStatusBadge, RiskScoreBadge } from './Badges';

interface WorkbenchViewProps {
  analytics: AnalyticsSummary;
  deployedInterventions: readonly PreventiveIntervention[];
  onSelectCluster: (cluster: RecurrenceCluster) => void;
  onOpenDeployModal: (intervention: PreventiveIntervention) => void;
  onResetFilters: () => void;
}

export function WorkbenchView({
  analytics,
  deployedInterventions,
  onSelectCluster,
  onOpenDeployModal,
  onResetFilters,
}: WorkbenchViewProps) {
  const chronicClusters = analytics.clusters.filter((c) => c.isChronic);
  const deployedById = new Map(deployedInterventions.map((item) => [item.id, item]));

  if (chronicClusters.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center">
        <Cpu className="w-10 h-10 text-slate-400 mx-auto mb-3" />
        <h2 className="text-lg font-semibold text-slate-900">
          No Chronic Clusters in Current Selection
        </h2>
        <p className="text-sm text-slate-600 mt-1">
          Broaden the department, ward, or date filter to review root-cause diagnostics and preventive SOPs.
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

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-indigo-600" />
            Root-Cause Diagnostics &amp; Preventive Intervention Workbench
          </h2>
          <p className="text-xs text-slate-500">
            Showing {chronicClusters.length} chronic recurrence hotspots with operational evidence and deployable preventive SOPs.
          </p>
        </div>
        <span className="text-xs font-medium text-indigo-700 bg-indigo-50 border border-indigo-200 px-3 py-1 rounded-full self-start sm:self-auto">
          {deployedInterventions.length} active interventions tracked
        </span>
      </div>

      {chronicClusters.map((cluster) => (
        <div
          key={cluster.id}
          className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden"
        >
          {/* Card Header */}
          <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <RiskScoreBadge score={cluster.recurrenceScore} isChronic={cluster.isChronic} />
              <h3 className="text-sm font-semibold text-slate-900">{cluster.category}</h3>
              <span className="text-xs text-slate-500">
                {cluster.department} &middot; {cluster.ward}
              </span>
              <span className="font-mono text-xs bg-white border border-slate-200 px-2 py-0.5 rounded text-slate-700">
                {cluster.assetOrLocationId}
              </span>
            </div>
            <button
              type="button"
              onClick={() => onSelectCluster(cluster)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:text-indigo-700 cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              Inspect {cluster.totalComplaints} Tickets
            </button>
          </div>

          {/* 3-Column Diagnostic Flow */}
          <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
            {/* Column 1: Detected Pattern */}
            <div className="lg:col-span-3 p-4 space-y-3">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 text-rose-500" />
                1. Detected Pattern
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="bg-slate-50 rounded-lg p-2.5 border border-slate-100">
                  <div className="text-[11px] text-slate-500">Repeat Share</div>
                  <div className="text-base font-bold font-mono text-rose-700">
                    {cluster.repeatSharePct}%
                  </div>
                </div>
                <div className="bg-slate-50 rounded-lg p-2.5 border border-slate-100">
                  <div className="text-[11px] text-slate-500">Reopen Rate</div>
                  <div className="text-base font-bold font-mono text-amber-700">
                    {cluster.reopenRatePct}%
                  </div>
                </div>
                <div className="bg-slate-50 rounded-lg p-2.5 border border-slate-100">
                  <div className="text-[11px] text-slate-500">Mean Interval</div>
                  <div className="text-sm font-bold font-mono text-slate-900">
                    {cluster.meanTimeBetweenRecurrenceDays !== null
                      ? `${cluster.meanTimeBetweenRecurrenceDays} days`
                      : '—'}
                  </div>
                </div>
                <div className="bg-slate-50 rounded-lg p-2.5 border border-slate-100">
                  <div className="text-[11px] text-slate-500">30d Burst</div>
                  <div className="text-sm font-bold font-mono text-slate-900">
                    {cluster.burstDeltaPct > 0
                      ? `+${cluster.burstDeltaPct}%`
                      : `${cluster.burstDeltaPct}%`}
                  </div>
                </div>
              </div>
              <div className="text-xs text-slate-600">
                Primary contractor:{' '}
                <span className="font-mono font-semibold text-slate-800">
                  {cluster.topContractorId}
                </span>{' '}
                ({cluster.topContractorSharePct}% of cluster)
              </div>
            </div>

            {/* Column 2: Diagnosed Root Cause */}
            <div className="lg:col-span-4 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                  <ShieldAlert className="w-3.5 h-3.5 text-amber-600" />
                  2. Likely Root Cause
                </div>
                <span className="text-[11px] font-semibold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-full">
                  {cluster.diagnosis.confidence}% confidence
                </span>
              </div>
              <div>
                <h4 className="text-sm font-semibold text-slate-900">
                  {cluster.diagnosis.title}
                </h4>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  {cluster.diagnosis.summary}
                </p>
              </div>
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold text-slate-500 uppercase">
                  Supporting Operational Evidence
                </div>
                <ul className="space-y-1">
                  {cluster.diagnosis.evidence.map((ev, idx) => (
                    <li key={idx} className="text-xs text-slate-700 flex items-start gap-1.5">
                      <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-indigo-500 shrink-0" />
                      <span>{ev}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Column 3: Recommended Preventive Interventions */}
            <div className="lg:col-span-5 p-4 space-y-3 bg-slate-50/40">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                3. Recommended Preventive Interventions
              </div>

              <div className="space-y-3">
                {cluster.recommendedInterventions.map((rec) => {
                  const tracked = deployedById.get(rec.id);
                  return (
                    <div
                      key={rec.id}
                      className="bg-white border border-slate-200 rounded-xl p-3.5 space-y-2.5 shadow-2xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <h5 className="text-xs font-semibold text-slate-900 leading-snug">
                          {rec.title}
                        </h5>
                        {tracked ? (
                          <InterventionStatusBadge status={tracked.status} />
                        ) : (
                          <EffortBadge tier={rec.effortTier} />
                        )}
                      </div>

                      <p className="text-xs text-slate-600">{rec.description}</p>

                      <div className="bg-slate-50 rounded-lg p-2 border border-slate-100">
                        <div className="text-[10px] font-semibold uppercase text-slate-500 mb-1">
                          Preventive SOP Steps
                        </div>
                        <ol className="list-decimal list-inside space-y-0.5 text-[11px] text-slate-700">
                          {rec.sopSteps.map((step, i) => (
                            <li key={i}>{step}</li>
                          ))}
                        </ol>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100">
                        <div className="text-[11px] text-slate-600">
                          Est.{' '}
                          <span className="font-mono font-bold text-emerald-700">
                            -{rec.projectedReductionPct}%
                          </span>{' '}
                          repeat rate (~{rec.estimatedQuarterlyPrevented}/qtr avoided) &middot;{' '}
                          <span className="text-slate-500">{rec.targetTimeline}</span>
                        </div>
                        {tracked ? (
                          <span className="text-[11px] font-medium text-indigo-700">
                            Assigned: {tracked.assignedOfficer || tracked.recommendedOwner}
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onOpenDeployModal(rec)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-colors cursor-pointer"
                          >
                            <Play className="w-3 h-3" />
                            Deploy Intervention
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
