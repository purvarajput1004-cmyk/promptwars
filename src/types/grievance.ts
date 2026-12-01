export type GrievanceStatus = 'Open' | 'Resolved' | 'Reopened' | 'In Progress';

export interface GrievanceRecord {
  id: string;
  createdAt: string;
  closedAt: string | null;
  reopenedCount: number;
  department: string;
  ward: string;
  zone: string;
  assetOrLocationId: string;
  contractorId: string;
  category: string;
  description: string;
  complainantHash: string;
  slaHours: number;
  resolvedHours: number | null;
  status: GrievanceStatus;
  rainfallMm?: number;
}

export type RootCauseCode =
  | 'PREVENTIVE_MAINTENANCE_DEFICIT'
  | 'CONTRACTOR_SLA_FAILURE'
  | 'AGING_INFRASTRUCTURE'
  | 'PROCESS_SYNC_DEFECT'
  | 'SUPERFICIAL_PATCH_REPAIR'
  | 'CAPACITY_BOTTLENECK';

export interface OperationalSignals {
  reopenRatePct: number;
  contractorConcentrationPct: number;
  slaBreachRatePct: number;
  weatherCorrelationPct: number;
  repeatComplainantRatePct: number;
}

export interface RootCauseDiagnosis {
  code: RootCauseCode;
  title: string;
  summary: string;
  confidence: number;
  evidence: string[];
  signals: OperationalSignals;
}

export type EffortTier = 'Low' | 'Medium' | 'High';

export type InterventionStatus =
  | 'Recommended'
  | 'Assigned'
  | 'In Progress'
  | 'Verified Impact';

export interface PreventiveIntervention {
  id: string;
  clusterId: string;
  clusterLabel: string;
  department: string;
  ward: string;
  rootCauseCode: RootCauseCode;
  rootCauseTitle: string;
  title: string;
  description: string;
  sopSteps: string[];
  recommendedOwner: string;
  assignedOfficer: string;
  effortTier: EffortTier;
  targetTimeline: string;
  targetDate: string;
  projectedReductionPct: number;
  estimatedQuarterlyPrevented: number;
  status: InterventionStatus;
  notes: string;
  deployedAt: string | null;
  beforeRepeatRatePct: number;
  afterRepeatRatePct: number | null;
}

export interface RecurrenceCluster {
  id: string;
  department: string;
  ward: string;
  zone: string;
  assetOrLocationId: string;
  category: string;
  totalComplaints: number;
  repeatOrReopenedCount: number;
  repeatSharePct: number;
  reopenRatePct: number;
  uniqueComplainants: number;
  repeatComplainantPct: number;
  meanTimeBetweenRecurrenceDays: number | null;
  recent30dCount: number;
  prior30dCount: number;
  burstDeltaPct: number;
  slaBreachRatePct: number;
  topContractorId: string;
  topContractorSharePct: number;
  recurrenceScore: number;
  isChronic: boolean;
  diagnosis: RootCauseDiagnosis;
  recommendedInterventions: PreventiveIntervention[];
  grievances: GrievanceRecord[];
}

export interface TrendPoint {
  period: string;
  newComplaints: number;
  repeatComplaints: number;
  totalComplaints: number;
  repeatRatePct: number;
}

export interface WardDepartmentCell {
  ward: string;
  zone: string;
  department: string;
  total: number;
  repeatCount: number;
  repeatRatePct: number;
  chronicClusters: number;
}

export interface ContractorConcentration {
  contractorId: string;
  department: string;
  totalTickets: number;
  reopenedTickets: number;
  reopenRatePct: number;
  slaBreachPct: number;
  primaryWard: string;
}

export interface AssetConcentration {
  assetOrLocationId: string;
  department: string;
  ward: string;
  totalTickets: number;
  repeatTickets: number;
  meanTimeBetweenDays: number | null;
  topCategory: string;
}

export interface OverviewMetrics {
  totalComplaints: number;
  repeatOrReopenedCount: number;
  repeatComplaintRatePct: number;
  reopenRatePct: number;
  chronicHotspotsCount: number;
  preventableComplaintsIdentified: number;
  estimatedQuarterlyAvoided: number;
  avgResolutionHours: number;
  postInterventionDropPct: number;
}

export interface AnalyticsSummary {
  metrics: OverviewMetrics;
  clusters: RecurrenceCluster[];
  trendSeries: TrendPoint[];
  wardDepartmentMatrix: WardDepartmentCell[];
  contractorConcentration: ContractorConcentration[];
  assetConcentration: AssetConcentration[];
  allRecommendedInterventions: PreventiveIntervention[];
}

export type DateRangeFilter = '30d' | '90d' | '180d' | 'all';

export interface GlobalFilters {
  dateRange: DateRangeFilter;
  department: string;
  zone: string;
  ward: string;
  searchQuery: string;
}

export type AppView =
  | 'overview'
  | 'explorer'
  | 'workbench'
  | 'tracker';
