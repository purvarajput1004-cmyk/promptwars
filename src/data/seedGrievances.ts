import type { GrievanceRecord, GrievanceStatus, PreventiveIntervention } from '../types/grievance';
import { buildInterventionId } from '../utils/analyticsEngine';

const REFERENCE_TIMESTAMP = Date.parse('2026-12-01T12:00:00Z');
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Deterministic pseudo-random generator (Mulberry32) so seed analytics
 * never flicker or change across reloads.
 */
function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function isoDaysAgo(daysAgo: number, hourOffset = 9): string {
  const date = new Date(REFERENCE_TIMESTAMP - daysAgo * DAY_MS);
  date.setUTCHours(hourOffset, 15, 0, 0);
  return date.toISOString();
}

function addHoursIso(isoDate: string, hours: number): string {
  const ms = Date.parse(isoDate) + hours * 3600 * 1000;
  return new Date(Math.min(ms, REFERENCE_TIMESTAMP - 3600 * 1000)).toISOString();
}

function pick<T>(rng: () => number, items: readonly T[]): T {
  const idx = Math.floor(rng() * items.length);
  return items[Math.min(idx, items.length - 1)];
}

interface PatternSpec {
  count: number;
  department: string;
  ward: string;
  zone: string;
  assetOrLocationId: string;
  contractorPool: readonly string[];
  category: string;
  descriptions: readonly string[];
  slaHours: number;
  reopenProb: number;
  maxReopens: number;
  slaBreachProb: number;
  rainfallRange?: readonly [number, number];
  daySpacing: readonly number[];
  recentBias?: boolean;
  complainantPoolSize: number;
  mondayTuesdayBias?: boolean;
  billingCycleBias?: boolean;
}

const CHRONIC_PATTERNS: readonly PatternSpec[] = [
  {
    count: 28,
    department: 'Sanitation & Drainage',
    ward: 'Ward 12 - Basin Market',
    zone: 'South Zone',
    assetOrLocationId: 'DRAIN-W12-CULVERT04',
    contractorPool: ['CTR-04', 'CTR-04', 'CTR-04', 'CTR-01'],
    category: 'Stormwater Waterlogging',
    descriptions: [
      'Knee-deep rainwater logging at Basin Market junction within 30 mins of shower; grate cleared last week blocked again.',
      'Stormwater backflow flooding shopfronts near Culvert 04 after moderate rainfall.',
      'Drain inlet choked with silt again; crew only removed surface plastic 9 days ago.',
      'Persistent stagnant drainage water outside Primary School Gate after evening rain.',
    ],
    slaHours: 24,
    reopenProb: 0.64,
    maxReopens: 3,
    slaBreachProb: 0.45,
    rainfallRange: [24, 78],
    daySpacing: [3, 6, 9, 14, 18, 22, 27, 32, 39, 44, 51, 58, 66, 74, 82, 91, 99, 108, 118, 126, 134, 141, 148, 155, 162, 168, 173, 177],
    recentBias: true,
    complainantPoolSize: 9,
  },
  {
    count: 24,
    department: 'Electricity',
    ward: 'Ward 04 - Industrial North',
    zone: 'North Zone',
    assetOrLocationId: 'XFMR-F04-NORTH',
    contractorPool: ['CTR-06', 'CTR-06', 'CTR-03'],
    category: 'Repeated Feeder / Transformer Trip',
    descriptions: [
      'Feeder F-04 tripped for the 4th time this month during 7 PM–10 PM peak load.',
      'Low voltage and frequent phase drop on Transformer F-04 affecting residential blocks B & C.',
      'Transformer fuse blew again 48 hours after temporary splice repair.',
      'Unscheduled outage on Feeder F-04; voltage fluctuations damaging appliances.',
    ],
    slaHours: 12,
    reopenProb: 0.52,
    maxReopens: 2,
    slaBreachProb: 0.58,
    daySpacing: [2, 5, 11, 16, 21, 26, 33, 41, 48, 56, 63, 72, 81, 89, 97, 105, 114, 123, 132, 140, 149, 158, 167, 175],
    recentBias: true,
    complainantPoolSize: 8,
  },
  {
    count: 25,
    department: 'Sanitation & Drainage',
    ward: 'Ward 07 - East Transit',
    zone: 'East Zone',
    assetOrLocationId: 'ROUTE-E07-COLLECTION',
    contractorPool: ['CTR-02', 'CTR-02', 'CTR-02', 'CTR-02', 'CTR-05'],
    category: 'Missed Door-to-Door Waste Collection',
    descriptions: [
      'Garbage collection truck skipped Lane 4-8 on Monday morning route for third consecutive week.',
      'Overflowing secondary bin at East Transit Sector 2; Contractor CTR-02 failed scheduled pickup.',
      'Waste uncollected since Monday despite ticket marked resolved yesterday.',
      'Tuesday morning sweep & pickup missed; commercial waste accumulating near bus stand.',
    ],
    slaHours: 24,
    reopenProb: 0.44,
    maxReopens: 2,
    slaBreachProb: 0.76,
    daySpacing: [1, 7, 8, 14, 15, 21, 22, 28, 35, 42, 49, 56, 63, 70, 77, 84, 91, 98, 105, 112, 126, 140, 154, 168, 175],
    complainantPoolSize: 10,
    mondayTuesdayBias: true,
  },
  {
    count: 22,
    department: 'Billing & Citizen Services',
    ward: 'Ward 09 - Central Plaza',
    zone: 'Central Zone',
    assetOrLocationId: 'BILL-SYNC-BATCH-W09',
    contractorPool: ['CTR-07', 'CTR-07', 'CTR-07'],
    category: 'Duplicate / Inflated Meter-Sync Billing',
    descriptions: [
      'Water bill generated twice for October cycle after smart-meter sync update.',
      'Arrears from already-paid September invoice reappeared on November billing statement.',
      'Meter reading shows 18 kL but portal invoice billed 180 kL due to decimal sync error.',
      'Reopened billing dispute: credit adjustment promised last cycle did not reflect in current bill.',
    ],
    slaHours: 48,
    reopenProb: 0.59,
    maxReopens: 3,
    slaBreachProb: 0.36,
    daySpacing: [2, 4, 30, 32, 34, 60, 62, 64, 90, 92, 94, 120, 122, 124, 150, 151, 153, 174, 176, 177, 178, 179],
    complainantPoolSize: 7,
    billingCycleBias: true,
  },
  {
    count: 23,
    department: 'Roads & Streetlights',
    ward: 'Ward 15 - Arterial Ring',
    zone: 'South Zone',
    assetOrLocationId: 'ROAD-R09-SEG3',
    contractorPool: ['CTR-05', 'CTR-05', 'CTR-01'],
    category: 'Pothole & Surface Patch Failure',
    descriptions: [
      'Cold-patch asphalt applied 12 days ago washed out; deep pothole reopened at R-09 Bus Bay.',
      'Same crater near Ring Road Segment 3 patched thrice since August without base compaction.',
      'Loose gravel and resurfaced depression causing two-wheeler skids near R-09 Flyover ramp.',
      'Reopened road repair ticket: temporary gravel fill displaced within 1 week of heavy traffic.',
    ],
    slaHours: 48,
    reopenProb: 0.74,
    maxReopens: 3,
    slaBreachProb: 0.25,
    rainfallRange: [5, 34],
    daySpacing: [4, 10, 17, 24, 31, 38, 46, 55, 62, 71, 79, 88, 96, 104, 112, 121, 129, 137, 145, 153, 161, 169, 176],
    complainantPoolSize: 9,
  },
  {
    count: 21,
    department: 'Water Supply',
    ward: 'Ward 18 - West Ridge',
    zone: 'West Zone',
    assetOrLocationId: 'PIPE-MAIN-W18-TAIL',
    contractorPool: ['CTR-03', 'CTR-03', 'CTR-08'],
    category: 'Tail-End Low Water Pressure',
    descriptions: [
      'Zero supply pressure on upper lanes of West Ridge between 6 AM and 8 AM daily.',
      'Air-locked main line and valve leakage reducing morning supply to 15 minutes.',
      'Tail-end households receiving turbid low-pressure water after zone valve rotation.',
      'Repeated complaint: booster valve adjustment lasted only 3 days before pressure dropped again.',
    ],
    slaHours: 24,
    reopenProb: 0.48,
    maxReopens: 2,
    slaBreachProb: 0.62,
    daySpacing: [3, 9, 15, 22, 29, 36, 44, 52, 60, 68, 76, 85, 93, 102, 111, 120, 129, 138, 147, 160, 172],
    complainantPoolSize: 7,
  },
];

const BASELINE_SPECS = [
  {
    department: 'Water Supply',
    ward: 'Ward 02 - Civic Center',
    zone: 'Central Zone',
    assetOrLocationId: 'VALVE-W02-09',
    category: 'Minor Pipe Leak',
    slaHours: 24,
    descriptions: ['Service line joint seepage near Lane 2 meter box.', 'Public tap washer worn out at Civic Park.'],
  },
  {
    department: 'Roads & Streetlights',
    ward: 'Ward 06 - Lakeview',
    zone: 'North Zone',
    assetOrLocationId: 'POLE-L06-112',
    category: 'LED Streetlight Outage',
    slaHours: 36,
    descriptions: ['Single LED luminaire flickering near Lakeview Cross.', 'Timer switch misalignment on Pole 112.'],
  },
  {
    department: 'Electricity',
    ward: 'Ward 11 - Old Town',
    zone: 'Central Zone',
    assetOrLocationId: 'DIST-W11-08',
    category: 'Service Drop Cable Fault',
    slaHours: 16,
    descriptions: ['Tree branch grazed overhead service cable.', 'Meter terminal loose connection reported.'],
  },
  {
    department: 'Sanitation & Drainage',
    ward: 'Ward 03 - Green Park',
    zone: 'East Zone',
    assetOrLocationId: 'BIN-W03-19',
    category: 'Bin Replacement Request',
    slaHours: 48,
    descriptions: ['Damaged litter bin lid near Park Gate 2.', 'Request for extra community compost bin.'],
  },
  {
    department: 'Billing & Citizen Services',
    ward: 'Ward 14 - Tech Corridor',
    zone: 'West Zone',
    assetOrLocationId: 'PORTAL-KYC-W14',
    category: 'Name Transfer / KYC Update',
    slaHours: 72,
    descriptions: ['Property tax ownership name update pending verification.', 'SMS receipt alert not delivered for online payment.'],
  },
  {
    department: 'Roads & Streetlights',
    ward: 'Ward 08 - Harbor View',
    zone: 'East Zone',
    assetOrLocationId: 'POLE-H08-FEEDER2',
    category: 'Streetlight Feeder Outage',
    slaHours: 24,
    descriptions: ['Automated contactor upgraded under preventive program; isolated single pole check.'],
  },
] as const;

export function generateSeedGrievances(): GrievanceRecord[] {
  const rng = createSeededRng(20261201);
  const records: GrievanceRecord[] = [];
  let seq = 1001;

  for (const pattern of CHRONIC_PATTERNS) {
    for (let i = 0; i < pattern.count; i++) {
      const daysAgo = pattern.daySpacing[i % pattern.daySpacing.length];
      let dateObj = new Date(REFERENCE_TIMESTAMP - daysAgo * DAY_MS);

      if (pattern.mondayTuesdayBias) {
        // Shift date to Monday (1) or Tuesday (2)
        const dow = dateObj.getUTCDay();
        const targetDow = i % 2 === 0 ? 1 : 2;
        const delta = dow - targetDow;
        dateObj = new Date(dateObj.getTime() - delta * DAY_MS);
      }

      if (pattern.billingCycleBias) {
        dateObj.setUTCDate((i % 5) + 1);
      }

      const hourOffset = 7 + Math.floor(rng() * 13);
      dateObj.setUTCHours(hourOffset, Math.floor(rng() * 55), 0, 0);
      const createdAt = new Date(Math.min(dateObj.getTime(), REFERENCE_TIMESTAMP - 2 * 3600 * 1000)).toISOString();

      const isReopened = rng() < pattern.reopenProb;
      const reopenedCount = isReopened ? 1 + Math.floor(rng() * pattern.maxReopens) : 0;
      const breachesSla = rng() < pattern.slaBreachProb;
      const resolvedHours =
        daysAgo <= 2 && rng() < 0.45
          ? null
          : Math.round(
              breachesSla
                ? pattern.slaHours * (1.2 + rng() * 1.4)
                : pattern.slaHours * (0.35 + rng() * 0.55)
            );

      const status: GrievanceStatus =
        resolvedHours === null
          ? isReopened
            ? 'Reopened'
            : rng() < 0.5
              ? 'Open'
              : 'In Progress'
          : isReopened && daysAgo < 14
            ? 'Reopened'
            : 'Resolved';

      const closedAt = resolvedHours !== null ? addHoursIso(createdAt, resolvedHours) : null;
      const complainantIdx = (i % pattern.complainantPoolSize) + 1;
      const complainantHash = `CIT-${pattern.ward.slice(5, 7).trim()}-${String(complainantIdx).padStart(3, '0')}`;

      const rainfallMm = pattern.rainfallRange
        ? Math.round(pattern.rainfallRange[0] + rng() * (pattern.rainfallRange[1] - pattern.rainfallRange[0]))
        : Math.round(rng() * 8);

      records.push({
        id: `GRV-${seq++}`,
        createdAt,
        closedAt,
        reopenedCount,
        department: pattern.department,
        ward: pattern.ward,
        zone: pattern.zone,
        assetOrLocationId: pattern.assetOrLocationId,
        contractorId: pick(rng, pattern.contractorPool),
        category: pattern.category,
        description: pattern.descriptions[i % pattern.descriptions.length],
        complainantHash,
        slaHours: pattern.slaHours,
        resolvedHours,
        status,
        rainfallMm,
      });
    }
  }

  // Add 87 baseline non-chronic complaints across departments & wards
  const baselineContractors = ['CTR-01', 'CTR-03', 'CTR-04', 'CTR-05', 'CTR-06', 'CTR-08'];
  for (let i = 0; i < 87; i++) {
    const spec = BASELINE_SPECS[i % BASELINE_SPECS.length];
    const daysAgo = 1 + Math.floor(rng() * 176);
    const createdAt = isoDaysAgo(daysAgo, 8 + Math.floor(rng() * 11));
    const isReopened = rng() < 0.08;
    const reopenedCount = isReopened ? 1 : 0;
    const resolvedHours =
      daysAgo <= 2 && rng() < 0.35
        ? null
        : Math.round(spec.slaHours * (0.25 + rng() * 0.72));
    const status: GrievanceStatus =
      resolvedHours === null ? (rng() < 0.5 ? 'Open' : 'In Progress') : 'Resolved';

      records.push({
      id: `GRV-${seq++}`,
      createdAt,
      closedAt: resolvedHours !== null ? addHoursIso(createdAt, resolvedHours) : null,
      reopenedCount,
      department: spec.department,
      ward: spec.ward,
      zone: spec.zone,
      assetOrLocationId: `${spec.assetOrLocationId}-${seq}`,
      contractorId: pick(rng, baselineContractors),
      category: spec.category,
      description: spec.descriptions[i % spec.descriptions.length],
      complainantHash: `CIT-BASE-${String(i + 101).padStart(3, '0')}`,
      slaHours: spec.slaHours,
      resolvedHours,
      status,
      rainfallMm: Math.round(rng() * 10),
    });
  }

  // Sort newest first
  records.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  return records;
}

export function createInitialSeedInterventions(): PreventiveIntervention[] {
  return [
    {
      id: 'INT-SEED-001',
      clusterId: 'Roads & Streetlights::Ward 08 - Harbor View::POLE-H08-FEEDER2',
      clusterLabel: 'Harbor View Streetlight Feeder Tripping',
      department: 'Roads & Streetlights',
      ward: 'Ward 08 - Harbor View',
      rootCauseCode: 'AGING_INFRASTRUCTURE',
      rootCauseTitle: 'Aging Feeder Contactor & Timer Drift',
      title: 'Replace Mechanical Timer Relays with Astronomical Smart Contactors',
      description:
        'Completed city-pilot replacement of corroded mechanical streetlight timers along Harbor View Feeder 2 to eliminate recurring dusk outage spikes.',
      sopSteps: [
        'Audit 14 feeder junction cabinets on Harbor View coastal stretch',
        'Install IP65-rated astronomical relay contactors with surge arrestors',
        'Run 14-day voltage stability telemetry verification',
      ],
      recommendedOwner: 'Electrical Maintenance Executive Engineer',
      assignedOfficer: 'Er. Meera Deshmukh',
      effortTier: 'Medium',
      targetTimeline: 'Completed in 21 days',
      targetDate: '2026-10-15',
      projectedReductionPct: 75,
      estimatedQuarterlyPrevented: 18,
      status: 'Verified Impact',
      notes: 'Zero feeder outages recorded across 45 days post-cutover; repeat complaints dropped from 41% to 6%.',
      deployedAt: '2026-09-24T10:00:00Z',
      beforeRepeatRatePct: 41,
      afterRepeatRatePct: 6,
    },
    {
      id: buildInterventionId(
        'Water Supply::Ward 18 - West Ridge::PIPE-MAIN-W18-TAIL',
        'A'
      ),
      clusterId: 'Water Supply::Ward 18 - West Ridge::PIPE-MAIN-W18-TAIL',
      clusterLabel: 'West Ridge Tail-End Pressure Drop',
      department: 'Water Supply',
      ward: 'Ward 18 - West Ridge',
      rootCauseCode: 'CAPACITY_BOTTLENECK',
      rootCauseTitle: 'Hydraulic Pressure Loss & Air-Valve Leakage',
      title: 'Install Automated Air-Release Valves & Rebalance Zone Sluice Timing',
      description:
        'Field crew installing dual air-release valves on the West Ridge rising main and shifting upstream industrial draw schedules by 45 minutes.',
      sopSteps: [
        'Pressure-log 6 tail-end hydrants during 5:30–8:30 AM peak window',
        'Replace 2 seized air-release valves at West Ridge Ridge-Top junction',
        'Lock calibrated sluice-valve schedule with digital telemetry alerts',
      ],
      recommendedOwner: 'Assistant Engineer (Water Distribution)',
      assignedOfficer: 'Er. Rajesh Kulkarni',
      effortTier: 'Medium',
      targetTimeline: '3 weeks',
      targetDate: '2026-12-18',
      projectedReductionPct: 68,
      estimatedQuarterlyPrevented: 16,
      status: 'In Progress',
      notes: 'Valve hardware procured; night shut-down scheduled for Saturday 01:00–04:00.',
      deployedAt: '2026-11-18T09:30:00Z',
      beforeRepeatRatePct: 52,
      afterRepeatRatePct: 24,
    },
    {
      id: buildInterventionId(
        'Billing & Citizen Services::Ward 09 - Central Plaza::BILL-SYNC-BATCH-W09',
        'A'
      ),
      clusterId: 'Billing & Citizen Services::Ward 09 - Central Plaza::BILL-SYNC-BATCH-W09',
      clusterLabel: 'Central Plaza Duplicate Meter-Sync Billing',
      department: 'Billing & Citizen Services',
      ward: 'Ward 09 - Central Plaza',
      rootCauseCode: 'PROCESS_SYNC_DEFECT',
      rootCauseTitle: 'Idempotency Failure in Monthly Meter-Sync Batch Job',
      title: 'Add Idempotency Keys & Pre-Dispatch Anomaly Hold on Billing Batch',
      description:
        'Assigned to Revenue IT cell to enforce unique cycle-consumer keys and auto-quarantine invoices exceeding 3× 6-month rolling average.',
      sopSteps: [
        'Patch billing ETL script to enforce (consumer_id, billing_cycle) unique constraint',
        'Add automated pre-dispatch check holding >3x outlier invoices for review',
        'Auto-reverse confirmed duplicate charges without requiring citizen re-application',
      ],
      recommendedOwner: 'Deputy Commissioner (Revenue & IT)',
      assignedOfficer: 'Ananya Nair (Revenue Systems)',
      effortTier: 'Low',
      targetTimeline: '10 days',
      targetDate: '2026-12-10',
      projectedReductionPct: 88,
      estimatedQuarterlyPrevented: 24,
      status: 'Assigned',
      notes: 'Staging patch under QA validation ahead of December billing run.',
      deployedAt: '2026-11-26T14:00:00Z',
      beforeRepeatRatePct: 64,
      afterRepeatRatePct: null,
    },
  ];
}
