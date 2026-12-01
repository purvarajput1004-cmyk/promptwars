import type { EffortTier, InterventionStatus } from '../types/grievance';

const EFFORT_STYLES: Record<EffortTier, string> = {
  Low: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Medium: 'bg-amber-50 text-amber-700 border-amber-200',
  High: 'bg-rose-50 text-rose-700 border-rose-200',
};

const STATUS_STYLES: Record<InterventionStatus, string> = {
  Recommended: 'bg-slate-100 text-slate-700 border-slate-200',
  Assigned: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  'In Progress': 'bg-amber-50 text-amber-800 border-amber-200',
  'Verified Impact': 'bg-emerald-50 text-emerald-700 border-emerald-200',
};

export function EffortBadge({ tier }: { tier: EffortTier }) {
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border ${EFFORT_STYLES[tier]}`}
    >
      {tier} Effort
    </span>
  );
}

export function InterventionStatusBadge({ status }: { status: InterventionStatus }) {
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${STATUS_STYLES[status]}`}
    >
      {status}
    </span>
  );
}

export function RiskScoreBadge({ score, isChronic }: { score: number; isChronic: boolean }) {
  const style =
    score >= 75
      ? 'bg-rose-50 text-rose-700 border-rose-200'
      : score >= 50
        ? 'bg-amber-50 text-amber-800 border-amber-200'
        : 'bg-slate-100 text-slate-700 border-slate-200';

  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${style}`}>
      <span className="font-mono">{score}</span>
      {isChronic && <span className="text-[10px] uppercase tracking-wider">Chronic</span>}
    </span>
  );
}
