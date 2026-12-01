import { AlertTriangle, Calendar, Clock, ShieldAlert, X } from 'lucide-react';
import type { PreventiveIntervention, RecurrenceCluster } from '../types/grievance';
import { RiskScoreBadge } from './Badges';

interface ClusterDrawerProps {
  cluster: RecurrenceCluster | null;
  deployedIds: ReadonlySet<string>;
  onClose: () => void;
  onDeployIntervention: (intervention: PreventiveIntervention) => void;
}

export function ClusterDrawer({
  cluster,
  deployedIds,
  onClose,
  onDeployIntervention,
}: ClusterDrawerProps) {
  if (!cluster) return null;

  const topRec = cluster.recommendedInterventions[0];
  const isTopDeployed = topRec ? deployedIds.has(topRec.id) : false;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="Cluster Evidence Drawer"
    >
      <div className="w-full max-w-2xl bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col">
        {/* Drawer Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-4 bg-slate-50">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <RiskScoreBadge score={cluster.recurrenceScore} isChronic={cluster.isChronic} />
              <span className="font-mono text-xs bg-white border border-slate-200 px-2 py-0.5 rounded text-slate-700">
                {cluster.assetOrLocationId}
              </span>
            </div>
            <h2 className="text-lg font-semibold text-slate-900">{cluster.category}</h2>
            <p className="text-xs text-slate-500">
              {cluster.department} &middot; {cluster.ward} ({cluster.zone})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-200/70 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Metrics Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
              <div className="text-[11px] text-slate-500">Total Tickets</div>
              <div className="text-lg font-bold font-mono text-slate-900">
                {cluster.totalComplaints}
              </div>
            </div>
            <div className="bg-rose-50/70 border border-rose-200 rounded-xl p-3">
              <div className="text-[11px] text-rose-700">Repeat Share</div>
              <div className="text-lg font-bold font-mono text-rose-700">
                {cluster.repeatSharePct}%
              </div>
            </div>
            <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-3">
              <div className="text-[11px] text-amber-800">Reopen Rate</div>
              <div className="text-lg font-bold font-mono text-amber-800">
                {cluster.reopenRatePct}%
              </div>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
              <div className="text-[11px] text-slate-500">Mean Recurrence</div>
              <div className="text-lg font-bold font-mono text-slate-900">
                {cluster.meanTimeBetweenRecurrenceDays !== null
                  ? `${cluster.meanTimeBetweenRecurrenceDays}d`
                  : '—'}
              </div>
            </div>
          </div>

          {/* Root Cause Summary */}
          <div className="bg-indigo-50/60 border border-indigo-200 rounded-xl p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-indigo-800 flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4" />
                Diagnosed Service-Delivery Root Cause
              </span>
              <span className="text-xs font-semibold text-indigo-700 bg-white px-2.5 py-0.5 rounded-full border border-indigo-200">
                {cluster.diagnosis.confidence}% confidence
              </span>
            </div>
            <h3 className="text-sm font-semibold text-slate-900">
              {cluster.diagnosis.title}
            </h3>
            <p className="text-xs text-slate-700 leading-relaxed">
              {cluster.diagnosis.summary}
            </p>
            <ul className="space-y-1 pt-1">
              {cluster.diagnosis.evidence.map((ev, idx) => (
                <li key={idx} className="text-xs text-slate-700 flex items-start gap-2">
                  <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-indigo-600 shrink-0" />
                  <span>{ev}</span>
                </li>
              ))}
            </ul>

            {topRec && (
              <div className="pt-2 border-t border-indigo-200/70 flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs text-slate-700">
                  Top fix: <strong className="text-slate-900">{topRec.title}</strong>
                </div>
                {isTopDeployed ? (
                  <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg">
                    Intervention Deployed
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => onDeployIntervention(topRec)}
                    className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    Deploy Recommended Fix
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Underlying Grievances Timeline */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">
              Underlying Grievance Evidence Log ({cluster.grievances.length})
            </h3>
            <div className="space-y-2.5">
              {cluster.grievances.map((g) => {
                const isBreached = g.resolvedHours !== null && g.resolvedHours > g.slaHours;
                return (
                  <div
                    key={g.id}
                    className="border border-slate-200 rounded-xl p-3.5 bg-white space-y-1.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-semibold text-slate-900">{g.id}</span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${
                            g.status === 'Reopened'
                              ? 'bg-rose-50 text-rose-700 border border-rose-200'
                              : g.status === 'Resolved'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-amber-50 text-amber-700 border border-amber-200'
                          }`}
                        >
                          {g.status}
                        </span>
                        {g.reopenedCount > 0 && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-700">
                            <AlertTriangle className="w-3 h-3" />
                            Reopened {g.reopenedCount}x
                          </span>
                        )}
                      </div>
                      <span className="font-mono text-slate-500 flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        {g.createdAt.slice(0, 10)}
                      </span>
                    </div>

                    <p className="text-xs text-slate-700">{g.description}</p>

                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 pt-1">
                      <span>
                        Contractor: <strong className="font-mono text-slate-700">{g.contractorId}</strong>
                      </span>
                      <span>
                        Citizen: <strong className="font-mono text-slate-700">{g.complainantHash}</strong>
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {g.resolvedHours !== null ? (
                          <span className={isBreached ? 'text-rose-700 font-semibold' : ''}>
                            Resolved in {g.resolvedHours}h (SLA {g.slaHours}h)
                          </span>
                        ) : (
                          `Pending (SLA ${g.slaHours}h)`
                        )}
                      </span>
                      {(g.rainfallMm ?? 0) >= 20 && (
                        <span className="text-indigo-700 font-medium">
                          Rain: {g.rainfallMm}mm
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
