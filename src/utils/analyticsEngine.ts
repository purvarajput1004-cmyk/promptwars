import type {
  AnalyticsSummary,
  AssetConcentration,
  ContractorConcentration,
  GlobalFilters,
  GrievanceRecord,
  OperationalSignals,
  PreventiveIntervention,
  RecurrenceCluster,
  RootCauseCode,
  RootCauseDiagnosis,
  TrendPoint,
  WardDepartmentCell,
} from '../types/grievance';

const DAY_MS = 24 * 60 * 60 * 1000;

function hashString(input: string): string {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36).toUpperCase().padStart(7, '0');
}

export function buildInterventionId(clusterId: string, suffix: string): string {
  return `REC-${hashString(clusterId)}-${suffix}`;
}

function safePct(numerator: number, denominator: number): number {
  if (denominator <= 0 || !Number.isFinite(numerator) || !Number.isFinite(denominator)) {
    return 0;
  }
  return Math.round((numerator / denominator) * 100);
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function getDatasetAnchorTime(records: readonly GrievanceRecord[]): number {
  let maxMs = 0;
  for (const r of records) {
    const ms = Date.parse(r.createdAt);
    if (Number.isFinite(ms) && ms > maxMs) {
      maxMs = ms;
    }
  }
  return maxMs > 0 ? maxMs : Date.now();
}

export function filterGrievances(
  records: readonly GrievanceRecord[],
  filters: GlobalFilters
): GrievanceRecord[] {
  const anchorMs = getDatasetAnchorTime(records);
  const cutoffMs =
    filters.dateRange === '30d'
      ? anchorMs - 30 * DAY_MS
      : filters.dateRange === '90d'
        ? anchorMs - 90 * DAY_MS
        : filters.dateRange === '180d'
          ? anchorMs - 180 * DAY_MS
          : 0;

  const q = filters.searchQuery.trim().toLowerCase();

  return records.filter((r) => {
    const createdMs = Date.parse(r.createdAt);
    if (cutoffMs > 0 && Number.isFinite(createdMs) && createdMs < cutoffMs) {
      return false;
    }
    if (filters.department !== 'All' && r.department !== filters.department) {
      return false;
    }
    if (filters.zone !== 'All' && r.zone !== filters.zone) {
      return false;
    }
    if (filters.ward !== 'All' && r.ward !== filters.ward) {
      return false;
    }
    if (q.length > 0) {
      const hay = `${r.id} ${r.department} ${r.ward} ${r.zone} ${r.assetOrLocationId} ${r.contractorId} ${r.category} ${r.description}`.toLowerCase();
      if (!hay.includes(q)) {
        return false;
      }
    }
    return true;
  });
}

function isRepeatTicket(
  ticket: GrievanceRecord,
  indexInClusterSortedAsc: number,
  prevTicketTimeMs: number | null,
  seenComplainants: Set<string>
): boolean {
  if (ticket.reopenedCount > 0 || ticket.status === 'Reopened') {
    return true;
  }
  if (seenComplainants.has(ticket.complainantHash)) {
    return true;
  }
  const currentMs = Date.parse(ticket.createdAt);
  if (
    indexInClusterSortedAsc > 0 &&
    prevTicketTimeMs !== null &&
    Number.isFinite(currentMs) &&
    currentMs - prevTicketTimeMs <= 30 * DAY_MS
  ) {
    return true;
  }
  return false;
}

function diagnoseRootCause(
  clusterTickets: readonly GrievanceRecord[],
  signals: OperationalSignals,
  topContractorId: string,
  meanDays: number | null
): RootCauseDiagnosis {
  const first = clusterTickets[0];
  const deptLower = first.department.toLowerCase();
  const catLower = first.category.toLowerCase();
  const textBlob = clusterTickets.map((t) => `${t.category} ${t.description}`.toLowerCase()).join(' ');

  // Compute temporal & resolution signals
  let monTueCount = 0;
  let billingWindowCount = 0;
  let fastClosureThenReopenCount = 0;
  let reopenedCount = 0;

  for (const t of clusterTickets) {
    const d = new Date(t.createdAt);
    const dow = d.getUTCDay();
    if (dow === 1 || dow === 2) monTueCount++;
    if (d.getUTCDate() <= 5) billingWindowCount++;
    if (t.reopenedCount > 0 || t.status === 'Reopened') {
      reopenedCount++;
      if (t.resolvedHours !== null && t.resolvedHours <= t.slaHours * 0.65) {
        fastClosureThenReopenCount++;
      }
    }
  }

  const total = clusterTickets.length;
  const monTuePct = safePct(monTueCount, total);
  const billingWindowPct = safePct(billingWindowCount, total);
  const quickReopenPct = safePct(fastClosureThenReopenCount, Math.max(1, reopenedCount));

  // Score candidate root causes with domain + operational signal weighting
  const isDrainage =
    textBlob.includes('drain') ||
    textBlob.includes('silt') ||
    textBlob.includes('waterlogging') ||
    textBlob.includes('culvert') ||
    textBlob.includes('stormwater');
  const isWastePickup =
    textBlob.includes('waste') ||
    textBlob.includes('garbage') ||
    textBlob.includes('pickup') ||
    textBlob.includes('collection') ||
    textBlob.includes('bin');
  const isRoadPatch =
    textBlob.includes('pothole') ||
    textBlob.includes('patch') ||
    textBlob.includes('asphalt') ||
    textBlob.includes('gravel') ||
    textBlob.includes('resurfac');
  const isElectricalOrPipeAsset =
    deptLower.includes('electric') ||
    textBlob.includes('transformer') ||
    textBlob.includes('feeder') ||
    textBlob.includes('streetlight') ||
    textBlob.includes('leak') ||
    textBlob.includes('pipe');
  const isBilling =
    deptLower.includes('billing') ||
    textBlob.includes('meter') ||
    textBlob.includes('duplicate') ||
    textBlob.includes('invoice') ||
    textBlob.includes('bill');
  const isPressureOrCapacity =
    textBlob.includes('pressure') ||
    textBlob.includes('tail-end') ||
    textBlob.includes('valve') ||
    textBlob.includes('shortage');

  const scores: Record<RootCauseCode, number> = {
    PREVENTIVE_MAINTENANCE_DEFICIT:
      (isDrainage ? 42 : 0) +
      (signals.weatherCorrelationPct >= 45 && !isRoadPatch ? 32 : 8) +
      Math.round(signals.reopenRatePct * 0.25),

    CONTRACTOR_SLA_FAILURE:
      (isWastePickup ? 34 : 0) +
      (signals.contractorConcentrationPct >= 65 ? 28 : 8) +
      Math.round(signals.slaBreachRatePct * 0.4) +
      (monTuePct >= 50 ? 22 : 0),

    SUPERFICIAL_PATCH_REPAIR:
      (isRoadPatch ? 46 : 0) +
      (signals.reopenRatePct >= 45 ? 28 : 6) +
      (quickReopenPct >= 45 ? 24 : 5),

    PROCESS_SYNC_DEFECT:
      (isBilling ? 48 : 0) +
      (billingWindowPct >= 50 ? 32 : 4) +
      Math.round(signals.repeatComplainantRatePct * 0.25),

    AGING_INFRASTRUCTURE:
      (isElectricalOrPipeAsset && !isPressureOrCapacity ? 44 : 6) +
      (meanDays !== null && meanDays <= 14 ? 22 : 8) +
      Math.round(signals.reopenRatePct * 0.3),

    CAPACITY_BOTTLENECK:
      (isPressureOrCapacity ? 46 : 4) +
      Math.round(signals.slaBreachRatePct * 0.25) +
      Math.round(signals.repeatComplainantRatePct * 0.2),
  };

  let bestCode: RootCauseCode = 'PREVENTIVE_MAINTENANCE_DEFICIT';
  let bestScore = -1;
  for (const [code, score] of Object.entries(scores) as [RootCauseCode, number][]) {
    if (score > bestScore) {
      bestScore = score;
      bestCode = code;
    }
  }

  const confidence = clamp(Math.round(52 + bestScore * 0.44), 58, 96);
  const evidence: string[] = [];

  if (signals.reopenRatePct > 0) {
    evidence.push(
      `${signals.reopenRatePct}% of tickets at ${first.assetOrLocationId} were reopened after initial closure.`
    );
  }
  if (signals.weatherCorrelationPct >= 35) {
    evidence.push(
      `${signals.weatherCorrelationPct}% of complaints occurred during/within 48h of rainfall >= 20 mm.`
    );
  }
  if (signals.contractorConcentrationPct >= 60) {
    evidence.push(
      `Contractor ${topContractorId} accounts for ${signals.contractorConcentrationPct}% of tickets in this cluster (SLA breach rate: ${signals.slaBreachRatePct}%).`
    );
  }
  if (billingWindowPct >= 55) {
    evidence.push(
      `${billingWindowPct}% of complaints spike between days 1–5 of the month right after billing batch runs.`
    );
  }
  if (monTuePct >= 55 && bestCode === 'CONTRACTOR_SLA_FAILURE') {
    evidence.push(
      `${monTuePct}% of missed-service complaints cluster on Mondays and Tuesdays, pointing to shift/fleet dispatch gaps.`
    );
  }
  if (quickReopenPct >= 45 && bestCode === 'SUPERFICIAL_PATCH_REPAIR') {
    evidence.push(
      `${quickReopenPct}% of reopened tickets were originally closed fast (<65% SLA) with temporary patch materials.`
    );
  }
  if (meanDays !== null) {
    evidence.push(
      `Average recurrence interval is ${meanDays.toFixed(1)} days across ${total} recorded complaints.`
    );
  }

  const titles: Record<RootCauseCode, { title: string; summary: string }> = {
    PREVENTIVE_MAINTENANCE_DEFICIT: {
      title: 'Preventive Desilting & Pre-Event Maintenance Deficit',
      summary: `Field crews are clearing surface symptoms at ${first.assetOrLocationId} reactively without upstream silt/debris removal before peak load.`,
    },
    CONTRACTOR_SLA_FAILURE: {
      title: `Recurring Vendor SLA & Route Compliance Failure (${topContractorId})`,
      summary: `Service breakdowns concentrate around ${topContractorId} on predictable weekday schedules, indicating missed dispatches rather than random demand spikes.`,
    },
    SUPERFICIAL_PATCH_REPAIR: {
      title: 'Superficial Cold-Patch Repair Without Base Compaction',
      summary: `Tickets in ${catLower} are being closed quickly using temporary fills that degrade within days under traffic or moisture.`,
    },
    PROCESS_SYNC_DEFECT: {
      title: 'Automated Batch-Sync & Idempotency Defect in Billing Pipeline',
      summary: `Monthly meter-sync runs generate repeatable duplicate or decimal-shifted charges, forcing the same citizens to reopen disputes every cycle.`,
    },
    AGING_INFRASTRUCTURE: {
      title: 'Overloaded / Degraded Network Asset Beyond Rated Capacity',
      summary: `Asset ${first.assetOrLocationId} experiences frequent cyclic trips and short mean time between failures under peak load.`,
    },
    CAPACITY_BOTTLENECK: {
      title: 'Zone Hydraulic / Load Balancing Bottleneck at Tail-End',
      summary: `Downstream residents experience chronic shortages due to upstream valve scheduling or air-lock/pressure drop in ${first.ward}.`,
    },
  };

  return {
    code: bestCode,
    title: titles[bestCode].title,
    summary: titles[bestCode].summary,
    confidence,
    evidence: evidence.slice(0, 4),
    signals,
  };
}

function buildRecommendedInterventions(
  clusterId: string,
  first: GrievanceRecord,
  diagnosis: RootCauseDiagnosis,
  totalComplaints: number,
  repeatSharePct: number,
  topContractorId: string
): PreventiveIntervention[] {
  const clusterLabel = `${first.ward.split(' - ')[0]} · ${first.category}`;
  const quarterlyProjected = Math.max(4, Math.round(totalComplaints * 0.55));
  const baseDept = first.department;

  const templates: Record<
    RootCauseCode,
    Array<{
      suffix: string;
      title: string;
      description: string;
      sopSteps: string[];
      owner: string;
      effort: 'Low' | 'Medium' | 'High';
      timeline: string;
      reductionPct: number;
    }>
  > = {
    PREVENTIVE_MAINTENANCE_DEFICIT: [
      {
        suffix: 'A',
        title: `Pre-Monsoon Hydro-Jetting & Silt Trap Installation at ${first.assetOrLocationId}`,
        description:
          'Replace reactive grate clearing with scheduled mechanical culvert desilting and upstream silt traps ahead of rainfall alerts.',
        sopSteps: [
          `Deploy vacuum desilting unit to full length of ${first.assetOrLocationId}`,
          'Install removable mesh silt-catchers at 3 upstream inlet chambers',
          'Trigger mandatory inspection 48h prior to IMD >20mm rain forecast',
        ],
        owner: `Zonal Executive Engineer (${baseDept})`,
        effort: 'Medium',
        timeline: '14 days',
        reductionPct: 76,
      },
      {
        suffix: 'B',
        title: 'Photo-Verified Closure Gate Requiring Culvert Flow Test',
        description:
          'Prevent premature ticket closures by requiring geo-tagged post-desilting culvert flow verification before marking resolved.',
        sopSteps: [
          'Update field app closure checklist for Stormwater Waterlogging',
          'Require upstream + downstream chamber photo verification',
          'Auto-escalate any location reopened twice in 45 days to Zonal Engineer',
        ],
        owner: 'Ward Sanitation Inspector',
        effort: 'Low',
        timeline: '7 days',
        reductionPct: 48,
      },
    ],
    CONTRACTOR_SLA_FAILURE: [
      {
        suffix: 'A',
        title: `GPS Route-Adherence Audit & Penalty Trigger for ${topContractorId}`,
        description:
          'Link contractor milestone payouts directly to Monday–Tuesday GPS route completion logs and geofenced bin clearance scans.',
        sopSteps: [
          `Audit last 60 days of ${topContractorId} vehicle GPS pings in ${first.ward}`,
          'Issue cure notice with automatic SLA deduction for skipped weekday lanes',
          'Deploy backup municipal reserve vehicle for Monday morning peak load',
        ],
        owner: 'Solid Waste Fleet & Vendor Compliance Officer',
        effort: 'Low',
        timeline: '10 days',
        reductionPct: 78,
      },
      {
        suffix: 'B',
        title: 'Rebalance Monday/Tuesday Collection Fleet Allocation',
        description:
          'Add an early-morning split shift on post-weekend routes where commercial + household waste volume exceeds single-truck capacity.',
        sopSteps: [
          'Measure Monday route tonnage vs truck payload in East Transit lanes',
          'Split high-density market lanes into dedicated 06:00 AM pre-sweep',
        ],
        owner: 'Zonal Sanitation Superintendent',
        effort: 'Medium',
        timeline: '21 days',
        reductionPct: 62,
      },
    ],
    SUPERFICIAL_PATCH_REPAIR: [
      {
        suffix: 'A',
        title: `Permanent Hot-Mix Milling & Sub-Base Compaction at ${first.assetOrLocationId}`,
        description:
          'Ban temporary cold-patch fills on arterial bus bays; schedule a single overnight structural milling and hot-mix resurfacing.',
        sopSteps: [
          `Mill 120mm damaged wearing course along ${first.assetOrLocationId}`,
          'Inspect and compact wet-mix macadam sub-base with tack coat',
          'Apply dense bituminous hot-mix and enforce 4-hour curing window',
        ],
        owner: 'Executive Engineer (Roads & Bridges)',
        effort: 'High',
        timeline: '21 days',
        reductionPct: 84,
      },
      {
        suffix: 'B',
        title: '30-Day Warranty Holdback on Road Patch Work Orders',
        description:
          'Hold 25% of contractor repair billing in escrow for 30 days; auto-forfeit if the same GPS coordinates reopen within warranty.',
        sopSteps: [
          'Tag pothole repairs with 15-meter GPS radius warranty lock',
          'Auto-assign warranty rework at contractor cost upon repeat grievance',
        ],
        owner: 'Chief Vigilance & Quality Control Officer',
        effort: 'Low',
        timeline: '7 days',
        reductionPct: 55,
      },
    ],
    PROCESS_SYNC_DEFECT: [
      {
        suffix: 'A',
        title: 'Enforce Billing Cycle Idempotency & Automated >3x Outlier Quarantine',
        description:
          'Eliminate duplicate and decimal-shifted invoices at the source ETL job before SMS/portal dispatch to citizens.',
        sopSteps: [
          'Add unique database constraint on (consumer_id, billing_cycle)',
          'Quarantine bills >2.5x rolling 6-month average for 24h pre-dispatch audit',
          'Batch-credit affected Ward 09 accounts proactively without ticket filing',
        ],
        owner: 'Deputy Commissioner (Revenue & IT)',
        effort: 'Low',
        timeline: '10 days',
        reductionPct: 88,
      },
      {
        suffix: 'B',
        title: 'Proactive SMS Adjustment Alert Before Citizen Escalation',
        description:
          'Automatically notify consumers when a sync anomaly is caught and auto-reversed, eliminating repeat follow-up grievances.',
        sopSteps: [
          'Configure automated correction SMS template in citizen portal',
          'Close parent batch anomalies with verified ledger reconciliation receipt',
        ],
        owner: 'Citizen Billing Grievance Nodal Officer',
        effort: 'Low',
        timeline: '14 days',
        reductionPct: 60,
      },
    ],
    AGING_INFRASTRUCTURE: [
      {
        suffix: 'A',
        title: `Load Shedding Split & Preventive Transformer Overhaul on ${first.assetOrLocationId}`,
        description:
          'Shift 30% of evening commercial load to adjacent feeder and replace degraded HV bushings/oil seals on Transformer F-04.',
        sopSteps: [
          `Conduct thermographic hotspot scan on ${first.assetOrLocationId} during 8 PM peak`,
          'Transfer 2 industrial spur lines to adjacent under-utilized feeder',
          'Schedule 4-hour planned maintenance window for bushing & relay replacement',
        ],
        owner: 'Superintending Engineer (Distribution)',
        effort: 'High',
        timeline: '28 days',
        reductionPct: 82,
      },
      {
        suffix: 'B',
        title: 'Proactive Outage ETA SMS Broadcast to Feeder Consumers',
        description:
          'Push instant automated feeder-restoration ETAs during planned switching so citizens do not file duplicate outage tickets.',
        sopSteps: [
          'Link SCADA feeder trip webhook to ward consumer SMS alert list',
          'Send restoration ETA within 5 minutes of breaker trip',
        ],
        owner: 'Grid Control Room Duty Officer',
        effort: 'Low',
        timeline: '10 days',
        reductionPct: 45,
      },
    ],
    CAPACITY_BOTTLENECK: [
      {
        suffix: 'A',
        title: `Install Automated Air-Release Valves & Rebalance Sluice Timing (${first.ward})`,
        description:
          'Eliminate air-locks and tail-end pressure starvation by installing dual air-release valves and staggering upstream draw.',
        sopSteps: [
          `Install 2 automatic air-release valves along ${first.assetOrLocationId}`,
          'Calibrate zone sluice opening 30 mins earlier for high-elevation lanes',
          'Log tail-end pressure gauges daily at 7:00 AM for 21 days',
        ],
        owner: 'Assistant Engineer (Water Distribution)',
        effort: 'Medium',
        timeline: '21 days',
        reductionPct: 72,
      },
      {
        suffix: 'B',
        title: 'Acoustic Leak Detection Sweep on Tail-End Distribution Main',
        description:
          'Identify hidden underground joint losses causing pressure drop before morning supply hours.',
        sopSteps: [
          'Run night-time acoustic correlator scan across 1.8 km main line',
          'Repair top 3 subsurface joint leaks identified',
        ],
        owner: 'Leakage Control Unit Lead',
        effort: 'Medium',
        timeline: '14 days',
        reductionPct: 54,
      },
    ],
  };

  return templates[diagnosis.code].map((tpl) => ({
    id: buildInterventionId(clusterId, tpl.suffix),
    clusterId,
    clusterLabel,
    department: baseDept,
    ward: first.ward,
    rootCauseCode: diagnosis.code,
    rootCauseTitle: diagnosis.title,
    title: tpl.title,
    description: tpl.description,
    sopSteps: tpl.sopSteps,
    recommendedOwner: tpl.owner,
    assignedOfficer: '',
    effortTier: tpl.effort,
    targetTimeline: tpl.timeline,
    targetDate: '2026-12-22',
    projectedReductionPct: tpl.reductionPct,
    estimatedQuarterlyPrevented: Math.max(2, Math.round(quarterlyProjected * (tpl.reductionPct / 100))),
    status: 'Recommended',
    notes: '',
    deployedAt: null,
    beforeRepeatRatePct: repeatSharePct,
    afterRepeatRatePct: null,
  }));
}

function buildTrendSeries(records: readonly GrievanceRecord[]): TrendPoint[] {
  if (records.length === 0) return [];

  // Sort ascending for accurate repeat detection across timeline
  const sorted = [...records].sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
  const firstMs = Date.parse(sorted[0].createdAt);
  const lastMs = Date.parse(sorted[sorted.length - 1].createdAt);
  const spanDays = Number.isFinite(lastMs - firstMs) ? (lastMs - firstMs) / DAY_MS : 0;
  const useWeekly = spanDays <= 75;

  const seenAssetTimes = new Map<string, number>();
  const seenComplainants = new Map<string, Set<string>>();
  const buckets = new Map<string, { newCount: number; repeatCount: number }>();

  for (const r of sorted) {
    const key = `${r.department}::${r.ward}::${r.assetOrLocationId}`;
    const compSet = seenComplainants.get(key) ?? new Set<string>();
    const prevMs = seenAssetTimes.get(key) ?? null;
    const currentMs = Date.parse(r.createdAt);

    const repeat =
      r.reopenedCount > 0 ||
      r.status === 'Reopened' ||
      compSet.has(r.complainantHash) ||
      (prevMs !== null && Number.isFinite(currentMs) && currentMs - prevMs <= 30 * DAY_MS);

    if (Number.isFinite(currentMs)) {
      seenAssetTimes.set(key, currentMs);
    }
    compSet.add(r.complainantHash);
    seenComplainants.set(key, compSet);

    const d = new Date(r.createdAt);
    let bucketKey: string;
    if (useWeekly) {
      const day = d.getUTCDay();
      const diffToMonday = (day + 6) % 7;
      const weekStart = new Date(d.getTime() - diffToMonday * DAY_MS);
      bucketKey = weekStart.toISOString().slice(0, 10);
    } else {
      bucketKey = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
    }

    const bucket = buckets.get(bucketKey) ?? { newCount: 0, repeatCount: 0 };
    if (repeat) {
      bucket.repeatCount++;
    } else {
      bucket.newCount++;
    }
    buckets.set(bucketKey, bucket);
  }

  return Array.from(buckets.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([period, val]) => {
      const total = val.newCount + val.repeatCount;
      return {
        period,
        newComplaints: val.newCount,
        repeatComplaints: val.repeatCount,
        totalComplaints: total,
        repeatRatePct: safePct(val.repeatCount, total),
      };
    });
}

export function computeAnalytics(
  records: readonly GrievanceRecord[],
  activeInterventions: readonly PreventiveIntervention[]
): AnalyticsSummary {
  const anchorMs = getDatasetAnchorTime(records);
  const recentCutoffMs = anchorMs - 30 * DAY_MS;
  const priorCutoffMs = anchorMs - 60 * DAY_MS;

  // Group into clusters by (department, ward, assetOrLocationId)
  const clusterMap = new Map<string, GrievanceRecord[]>();
  for (const r of records) {
    const assetKey = r.assetOrLocationId.trim() || r.category.trim() || 'General';
    const clusterId = `${r.department}::${r.ward}::${assetKey}`;
    const arr = clusterMap.get(clusterId) ?? [];
    arr.push(r);
    clusterMap.set(clusterId, arr);
  }

  const clusters: RecurrenceCluster[] = [];
  let totalRepeatOrReopened = 0;
  let totalReopenedTickets = 0;
  let totalResolvedHours = 0;
  let resolvedCount = 0;

  for (const [clusterId, rawTickets] of clusterMap.entries()) {
    const sortedAsc = [...rawTickets].sort(
      (a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt)
    );
    const first = sortedAsc[0];
    const totalComplaints = sortedAsc.length;

    let repeatOrReopenedCount = 0;
    let reopenedTicketCount = 0;
    let slaBreachCount = 0;
    let rainfallEventCount = 0;
    let recent30dCount = 0;
    let prior30dCount = 0;

    const seenComplainants = new Set<string>();
    const complainantCounts = new Map<string, number>();
    const contractorCounts = new Map<string, number>();
    const categoryCounts = new Map<string, number>();

    let prevMs: number | null = null;
    const interArrivalDays: number[] = [];

    for (let i = 0; i < sortedAsc.length; i++) {
      const t = sortedAsc[i];
      const ms = Date.parse(t.createdAt);

      if (t.reopenedCount > 0 || t.status === 'Reopened') {
        reopenedTicketCount++;
        totalReopenedTickets++;
      }

      if (isRepeatTicket(t, i, prevMs, seenComplainants)) {
        repeatOrReopenedCount++;
        totalRepeatOrReopened++;
      }

      if (prevMs !== null && Number.isFinite(ms)) {
        const diffDays = (ms - prevMs) / DAY_MS;
        if (diffDays >= 0) {
          interArrivalDays.push(diffDays);
        }
      }
      if (Number.isFinite(ms)) {
        prevMs = ms;
        if (ms >= recentCutoffMs) recent30dCount++;
        else if (ms >= priorCutoffMs) prior30dCount++;
      }

      seenComplainants.add(t.complainantHash);
      complainantCounts.set(t.complainantHash, (complainantCounts.get(t.complainantHash) ?? 0) + 1);
      contractorCounts.set(t.contractorId, (contractorCounts.get(t.contractorId) ?? 0) + 1);
      categoryCounts.set(t.category, (categoryCounts.get(t.category) ?? 0) + 1);

      if (t.resolvedHours !== null) {
        totalResolvedHours += t.resolvedHours;
        resolvedCount++;
        if (t.resolvedHours > t.slaHours) {
          slaBreachCount++;
        }
      } else if (Number.isFinite(ms) && (anchorMs - ms) / 3600000 > t.slaHours) {
        slaBreachCount++;
      }

      if ((t.rainfallMm ?? 0) >= 20) {
        rainfallEventCount++;
      }
    }

    const repeatSharePct = safePct(repeatOrReopenedCount, totalComplaints);
    const reopenRatePct = safePct(reopenedTicketCount, totalComplaints);
    const slaBreachRatePct = safePct(slaBreachCount, totalComplaints);
    const weatherCorrelationPct = safePct(rainfallEventCount, totalComplaints);

    let repeatComplainantCount = 0;
    for (const c of complainantCounts.values()) {
      if (c > 1) repeatComplainantCount++;
    }
    const uniqueComplainants = complainantCounts.size;
    const repeatComplainantPct = safePct(repeatComplainantCount, uniqueComplainants);

    let topContractorId = 'N/A';
    let topContractorCount = 0;
    for (const [cid, count] of contractorCounts.entries()) {
      if (count > topContractorCount) {
        topContractorCount = count;
        topContractorId = cid;
      }
    }
    const topContractorSharePct = safePct(topContractorCount, totalComplaints);

    let topCategory = first.category;
    let topCatCount = 0;
    for (const [cat, count] of categoryCounts.entries()) {
      if (count > topCatCount) {
        topCatCount = count;
        topCategory = cat;
      }
    }

    const meanTimeBetweenRecurrenceDays =
      interArrivalDays.length > 0
        ? Math.round(
            (interArrivalDays.reduce((acc, d) => acc + d, 0) / interArrivalDays.length) * 10
          ) / 10
        : null;

    const burstDeltaPct =
      prior30dCount === 0
        ? recent30dCount > 0
          ? 100
          : 0
        : Math.round(((recent30dCount - prior30dCount) / prior30dCount) * 100);

    const freqFactor =
      meanTimeBetweenRecurrenceDays !== null
        ? clamp(20 - meanTimeBetweenRecurrenceDays * 0.6, 0, 20)
        : 0;
    const recurrenceScore = clamp(
      Math.round(
        Math.min(30, totalComplaints * 1.4) +
          repeatSharePct * 0.32 +
          reopenRatePct * 0.25 +
          freqFactor
      ),
      5,
      99
    );

    const isChronic =
      totalComplaints >= 4 || reopenRatePct >= 25 || (totalComplaints >= 3 && repeatSharePct >= 45);

    const signals: OperationalSignals = {
      reopenRatePct,
      contractorConcentrationPct: topContractorSharePct,
      slaBreachRatePct,
      weatherCorrelationPct,
      repeatComplainantRatePct: repeatComplainantPct,
    };

    const diagnosis = diagnoseRootCause(
      sortedAsc,
      signals,
      topContractorId,
      meanTimeBetweenRecurrenceDays
    );

    const recommendedInterventions = isChronic
      ? buildRecommendedInterventions(
          clusterId,
          { ...first, category: topCategory },
          diagnosis,
          totalComplaints,
          repeatSharePct,
          topContractorId
        )
      : [];

    clusters.push({
      id: clusterId,
      department: first.department,
      ward: first.ward,
      zone: first.zone,
      assetOrLocationId: first.assetOrLocationId,
      category: topCategory,
      totalComplaints,
      repeatOrReopenedCount,
      repeatSharePct,
      reopenRatePct,
      uniqueComplainants,
      repeatComplainantPct,
      meanTimeBetweenRecurrenceDays,
      recent30dCount,
      prior30dCount,
      burstDeltaPct,
      slaBreachRatePct,
      topContractorId,
      topContractorSharePct,
      recurrenceScore,
      isChronic,
      diagnosis,
      recommendedInterventions,
      grievances: [...sortedAsc].reverse(),
    });
  }

  clusters.sort((a, b) => b.recurrenceScore - a.recurrenceScore || b.totalComplaints - a.totalComplaints);

  const chronicClusters = clusters.filter((c) => c.isChronic);
  const preventableComplaintsIdentified = chronicClusters.reduce(
    (sum, c) => sum + c.repeatOrReopenedCount,
    0
  );

  // Deduplicate top interventions (primary per chronic cluster) for summary estimate
  const allRecommendedInterventions = chronicClusters.flatMap((c) => c.recommendedInterventions);
  const estimatedQuarterlyAvoided = chronicClusters.reduce((sum, c) => {
    const topRec = c.recommendedInterventions[0];
    return sum + (topRec ? topRec.estimatedQuarterlyPrevented : 0);
  }, 0);

  // Compute post-intervention drop across tracked interventions with afterRepeatRatePct
  const measuredInterventions = activeInterventions.filter(
    (i) => i.afterRepeatRatePct !== null && i.beforeRepeatRatePct > 0
  );
  let postInterventionDropPct = 0;
  if (measuredInterventions.length > 0) {
    const totalBefore = measuredInterventions.reduce((s, i) => s + i.beforeRepeatRatePct, 0);
    const totalAfter = measuredInterventions.reduce((s, i) => s + (i.afterRepeatRatePct ?? 0), 0);
    postInterventionDropPct = Math.max(0, safePct(totalBefore - totalAfter, totalBefore));
  }

  // Ward x Department Matrix
  const cellMap = new Map<string, WardDepartmentCell>();
  for (const c of clusters) {
    const key = `${c.ward}::${c.department}`;
    const existing = cellMap.get(key) ?? {
      ward: c.ward,
      zone: c.zone,
      department: c.department,
      total: 0,
      repeatCount: 0,
      repeatRatePct: 0,
      chronicClusters: 0,
    };
    existing.total += c.totalComplaints;
    existing.repeatCount += c.repeatOrReopenedCount;
    if (c.isChronic) existing.chronicClusters++;
    existing.repeatRatePct = safePct(existing.repeatCount, existing.total);
    cellMap.set(key, existing);
  }
  const wardDepartmentMatrix = Array.from(cellMap.values()).sort(
    (a, b) => b.repeatCount - a.repeatCount
  );

  // Contractor Concentration
  const contractorMap = new Map<
    string,
    {
      deptCounts: Map<string, number>;
      wardCounts: Map<string, number>;
      total: number;
      reopened: number;
      breached: number;
    }
  >();
  for (const r of records) {
    const entry = contractorMap.get(r.contractorId) ?? {
      deptCounts: new Map<string, number>(),
      wardCounts: new Map<string, number>(),
      total: 0,
      reopened: 0,
      breached: 0,
    };
    entry.total++;
    if (r.reopenedCount > 0 || r.status === 'Reopened') entry.reopened++;
    if (r.resolvedHours !== null && r.resolvedHours > r.slaHours) entry.breached++;
    entry.deptCounts.set(r.department, (entry.deptCounts.get(r.department) ?? 0) + 1);
    entry.wardCounts.set(r.ward, (entry.wardCounts.get(r.ward) ?? 0) + 1);
    contractorMap.set(r.contractorId, entry);
  }
  const contractorConcentration: ContractorConcentration[] = Array.from(contractorMap.entries())
    .map(([contractorId, v]) => {
      let topDept = 'Mixed';
      let topDeptCount = 0;
      for (const [d, c] of v.deptCounts.entries()) {
        if (c > topDeptCount) {
          topDeptCount = c;
          topDept = d;
        }
      }
      let topWard = 'Mixed';
      let topWardCount = 0;
      for (const [w, c] of v.wardCounts.entries()) {
        if (c > topWardCount) {
          topWardCount = c;
          topWard = w;
        }
      }
      return {
        contractorId,
        department: topDept,
        totalTickets: v.total,
        reopenedTickets: v.reopened,
        reopenRatePct: safePct(v.reopened, v.total),
        slaBreachPct: safePct(v.breached, v.total),
        primaryWard: topWard,
      };
    })
    .sort((a, b) => b.reopenRatePct - a.reopenRatePct || b.totalTickets - a.totalTickets);

  // Asset Concentration
  const assetConcentration: AssetConcentration[] = clusters
    .slice(0, 10)
    .map((c) => ({
      assetOrLocationId: c.assetOrLocationId,
      department: c.department,
      ward: c.ward,
      totalTickets: c.totalComplaints,
      repeatTickets: c.repeatOrReopenedCount,
      meanTimeBetweenDays: c.meanTimeBetweenRecurrenceDays,
      topCategory: c.category,
    }));

  return {
    metrics: {
      totalComplaints: records.length,
      repeatOrReopenedCount: totalRepeatOrReopened,
      repeatComplaintRatePct: safePct(totalRepeatOrReopened, records.length),
      reopenRatePct: safePct(totalReopenedTickets, records.length),
      chronicHotspotsCount: chronicClusters.length,
      preventableComplaintsIdentified,
      estimatedQuarterlyAvoided,
      avgResolutionHours:
        resolvedCount > 0 ? Math.round((totalResolvedHours / resolvedCount) * 10) / 10 : 0,
      postInterventionDropPct,
    },
    clusters,
    trendSeries: buildTrendSeries(records),
    wardDepartmentMatrix,
    contractorConcentration,
    assetConcentration,
    allRecommendedInterventions,
  };
}
