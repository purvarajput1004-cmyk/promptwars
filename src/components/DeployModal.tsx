import { useEffect, useState, type FormEvent } from 'react';
import { Play, X } from 'lucide-react';
import type { InterventionStatus, PreventiveIntervention } from '../types/grievance';

interface DeployModalProps {
  intervention: PreventiveIntervention | null;
  onClose: () => void;
  onConfirmDeploy: (
    intervention: PreventiveIntervention,
    assignment: {
      assignedOfficer: string;
      targetDate: string;
      status: InterventionStatus;
      notes: string;
    }
  ) => void;
}

export function DeployModal({
  intervention,
  onClose,
  onConfirmDeploy,
}: DeployModalProps) {
  const [assignedOfficer, setAssignedOfficer] = useState('');
  const [targetDate, setTargetDate] = useState('2026-12-22');
  const [status, setStatus] = useState<InterventionStatus>('Assigned');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (intervention) {
      setAssignedOfficer(intervention.recommendedOwner);
      setTargetDate(intervention.targetDate || '2026-12-22');
      setStatus('Assigned');
      setNotes('');
    }
  }, [intervention]);

  if (!intervention) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onConfirmDeploy(intervention, {
      assignedOfficer: assignedOfficer.trim() || intervention.recommendedOwner,
      targetDate,
      status,
      notes: notes.trim(),
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="Deploy Preventive Intervention"
    >
      <form
        onSubmit={handleSubmit}
        className="bg-white border border-slate-200 rounded-2xl shadow-xl max-w-lg w-full overflow-hidden"
      >
        <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Deploy Preventive Intervention
            </h2>
            <p className="text-xs text-slate-500">
              {intervention.department} &middot; {intervention.ward}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close deploy modal"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/70 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div className="bg-indigo-50/60 border border-indigo-200 rounded-xl p-3.5">
            <div className="text-xs font-semibold text-slate-900">{intervention.title}</div>
            <div className="text-[11px] text-indigo-800 mt-1">
              Projected impact: -{intervention.projectedReductionPct}% repeat rate (~
              {intervention.estimatedQuarterlyPrevented} complaints avoided/qtr)
            </div>
          </div>

          <div>
            <label
              htmlFor="deploy-officer"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Responsible Department Officer
            </label>
            <input
              id="deploy-officer"
              type="text"
              required
              value={assignedOfficer}
              onChange={(e) => setAssignedOfficer(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="deploy-date"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Target Completion Date
              </label>
              <input
                id="deploy-date"
                type="date"
                required
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label
                htmlFor="deploy-status"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Initial Status
              </label>
              <select
                id="deploy-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as InterventionStatus)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="Assigned">Assigned</option>
                <option value="In Progress">In Progress</option>
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="deploy-notes"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Execution Notes / Field Directive
            </label>
            <textarea
              id="deploy-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g., Prioritized ahead of next week's forecast; coordinate with ward supervisor."
              className="w-full rounded-xl border border-slate-300 p-3 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-200/70 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" />
            Confirm &amp; Track
          </button>
        </div>
      </form>
    </div>
  );
}
