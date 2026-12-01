import type { GrievanceRecord, GrievanceStatus, PreventiveIntervention } from '../types/grievance';

export interface ParseResult {
  records: GrievanceRecord[];
  errors: string[];
  warnings: string[];
}

const VALID_STATUSES: ReadonlySet<string> = new Set([
  'Open',
  'Resolved',
  'Reopened',
  'In Progress',
]);

function normalizeStatus(raw: unknown): GrievanceStatus {
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (VALID_STATUSES.has(trimmed)) {
      return trimmed as GrievanceStatus;
    }
    const lower = trimmed.toLowerCase();
    if (lower.includes('reopen')) return 'Reopened';
    if (lower.includes('progress')) return 'In Progress';
    if (lower.includes('close') || lower.includes('resolv')) return 'Resolved';
  }
  return 'Open';
}

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function validateAndNormalizeRow(
  raw: Record<string, unknown>,
  rowLabel: string
): { record: GrievanceRecord | null; error?: string; warning?: string } {
  const id = String(raw.id ?? '').trim();
  const createdAtRaw = String(raw.createdAt ?? '').trim();
  const department = String(raw.department ?? '').trim();
  const ward = String(raw.ward ?? '').trim();
  const category = String(raw.category ?? '').trim();

  if (!id) return { record: null, error: `${rowLabel}: Missing required field "id".` };
  if (!createdAtRaw || !Number.isFinite(Date.parse(createdAtRaw))) {
    return {
      record: null,
      error: `${rowLabel} (${id}): Invalid or missing ISO date in "createdAt" ("${createdAtRaw}").`,
    };
  }
  if (!department) {
    return { record: null, error: `${rowLabel} (${id}): Missing required field "department".` };
  }
  if (!ward) {
    return { record: null, error: `${rowLabel} (${id}): Missing required field "ward".` };
  }
  if (!category) {
    return { record: null, error: `${rowLabel} (${id}): Missing required field "category".` };
  }

  const closedAtRaw = raw.closedAt !== undefined && raw.closedAt !== null ? String(raw.closedAt).trim() : '';
  const closedAt =
    closedAtRaw && Number.isFinite(Date.parse(closedAtRaw))
      ? new Date(closedAtRaw).toISOString()
      : null;

  const reopenedNum = Number(raw.reopenedCount ?? 0);
  const slaNum = Number(raw.slaHours ?? 24);
  const resolvedRaw = raw.resolvedHours;
  const resolvedNum =
    resolvedRaw === undefined || resolvedRaw === null || String(resolvedRaw).trim() === ''
      ? null
      : Number(resolvedRaw);
  const rainfallRaw = raw.rainfallMm;
  const rainfallNum =
    rainfallRaw === undefined || rainfallRaw === null || String(rainfallRaw).trim() === ''
      ? undefined
      : Number(rainfallRaw);

  let warning: string | undefined;
  const assetOrLocationId = String(raw.assetOrLocationId ?? '').trim() || `${ward}-${category}`;
  if (!raw.assetOrLocationId) {
    warning = `${rowLabel} (${id}): Missing "assetOrLocationId", defaulted to "${assetOrLocationId}".`;
  }

  return {
    record: {
      id,
      createdAt: new Date(createdAtRaw).toISOString(),
      closedAt,
      reopenedCount: Number.isFinite(reopenedNum) && reopenedNum >= 0 ? Math.round(reopenedNum) : 0,
      department,
      ward,
      zone: String(raw.zone ?? '').trim() || 'General Zone',
      assetOrLocationId,
      contractorId: String(raw.contractorId ?? '').trim() || 'CTR-UNASSIGNED',
      category,
      description: String(raw.description ?? '').trim() || category,
      complainantHash: String(raw.complainantHash ?? '').trim() || `CIT-${id}`,
      slaHours: Number.isFinite(slaNum) && slaNum > 0 ? slaNum : 24,
      resolvedHours:
        resolvedNum !== null && Number.isFinite(resolvedNum) && resolvedNum >= 0
          ? resolvedNum
          : null,
      status: normalizeStatus(raw.status),
      rainfallMm:
        rainfallNum !== undefined && Number.isFinite(rainfallNum) && rainfallNum >= 0
          ? rainfallNum
          : undefined,
    },
    warning,
  };
}

export function parseGrievancePayload(content: string, filename: string): ParseResult {
  const trimmed = content.trim();
  if (!trimmed) {
    return { records: [], errors: ['Uploaded file is empty.'], warnings: [] };
  }

  const isJson = filename.toLowerCase().endsWith('.json') || trimmed.startsWith('[') || trimmed.startsWith('{');
  const errors: string[] = [];
  const warnings: string[] = [];
  const records: GrievanceRecord[] = [];

  if (isJson) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(trimmed);
    } catch (err) {
      return {
        records: [],
        errors: [`Invalid JSON syntax: ${err instanceof Error ? err.message : 'Unable to parse JSON'}`],
        warnings: [],
      };
    }

    const rows = Array.isArray(parsed)
      ? parsed
      : typeof parsed === 'object' && parsed !== null && Array.isArray((parsed as { records?: unknown }).records)
        ? (parsed as { records: unknown[] }).records
        : null;

    if (!rows) {
      return {
        records: [],
        errors: ['JSON must be an array of grievance objects or an object with a "records" array.'],
        warnings: [],
      };
    }

    if (rows.length === 0) {
      return { records: [], errors: ['JSON array contains zero grievance records.'], warnings: [] };
    }

    rows.forEach((item, idx) => {
      if (typeof item !== 'object' || item === null) {
        errors.push(`Item #${idx + 1}: Expected a JSON object.`);
        return;
      }
      const res = validateAndNormalizeRow(item as Record<string, unknown>, `Item #${idx + 1}`);
      if (res.error) errors.push(res.error);
      if (res.warning && warnings.length < 5) warnings.push(res.warning);
      if (res.record) records.push(res.record);
    });
  } else {
    const lines = trimmed.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lines.length < 2) {
      return {
        records: [],
        errors: ['CSV must include a header row and at least one grievance data row.'],
        warnings: [],
      };
    }

    const headers = parseCsvLine(lines[0]);
    const requiredHeaders = ['id', 'createdAt', 'department', 'ward', 'category'];
    const missingHeaders = requiredHeaders.filter((h) => !headers.includes(h));
    if (missingHeaders.length > 0) {
      return {
        records: [],
        errors: [
          `CSV header is missing required column(s): ${missingHeaders.join(', ')}. Expected headers: id, createdAt, department, ward, zone, assetOrLocationId, contractorId, category, reopenedCount, status, slaHours, resolvedHours, complainantHash, description`,
        ],
        warnings: [],
      };
    }

    for (let i = 1; i < lines.length; i++) {
      const cells = parseCsvLine(lines[i]);
      if (cells.length !== headers.length) {
        errors.push(
          `Row ${i + 1}: Expected ${headers.length} columns but found ${cells.length}. Check unquoted commas.`
        );
        continue;
      }
      const obj: Record<string, unknown> = {};
      headers.forEach((h, idx) => {
        obj[h] = cells[idx];
      });
      const res = validateAndNormalizeRow(obj, `Row ${i + 1}`);
      if (res.error) errors.push(res.error);
      if (res.warning && warnings.length < 5) warnings.push(res.warning);
      if (res.record) records.push(res.record);
    }
  }

  return {
    records: records.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)),
    errors: errors.slice(0, 12),
    warnings,
  };
}

export function buildSampleCsvTemplate(): string {
  const headers = [
    'id',
    'createdAt',
    'closedAt',
    'reopenedCount',
    'department',
    'ward',
    'zone',
    'assetOrLocationId',
    'contractorId',
    'category',
    'description',
    'complainantHash',
    'slaHours',
    'resolvedHours',
    'status',
    'rainfallMm',
  ];
  const sampleRows = [
    [
      'CSV-101',
      '2026-11-05T09:15:00Z',
      '2026-11-06T12:00:00Z',
      '2',
      'Sanitation & Drainage',
      'Ward 12 - Basin Market',
      'South Zone',
      'DRAIN-W12-CULVERT04',
      'CTR-04',
      'Stormwater Waterlogging',
      'Storm drain backed up after morning shower despite last week clearance',
      'CIT-W12-001',
      '24',
      '27',
      'Reopened',
      '42',
    ],
    [
      'CSV-102',
      '2026-11-12T10:30:00Z',
      '2026-11-13T18:00:00Z',
      '1',
      'Sanitation & Drainage',
      'Ward 12 - Basin Market',
      'South Zone',
      'DRAIN-W12-CULVERT04',
      'CTR-04',
      'Stormwater Waterlogging',
      'Culvert overflow recurring near market junction',
      'CIT-W12-002',
      '24',
      '31',
      'Reopened',
      '38',
    ],
    [
      'CSV-103',
      '2026-11-19T08:45:00Z',
      '2026-11-19T19:45:00Z',
      '2',
      'Sanitation & Drainage',
      'Ward 12 - Basin Market',
      'South Zone',
      'DRAIN-W12-CULVERT04',
      'CTR-04',
      'Stormwater Waterlogging',
      'Inlet choked with silt again after rain',
      'CIT-W12-001',
      '24',
      '11',
      'Reopened',
      '55',
    ],
    [
      'CSV-104',
      '2026-11-26T14:20:00Z',
      '',
      '1',
      'Sanitation & Drainage',
      'Ward 12 - Basin Market',
      'South Zone',
      'DRAIN-W12-CULVERT04',
      'CTR-04',
      'Stormwater Waterlogging',
      'Persistent waterlogging outside school gate',
      'CIT-W12-003',
      '24',
      '',
      'Reopened',
      '48',
    ],
  ];
  return [
    headers.join(','),
    ...sampleRows.map((row) => row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(',')),
  ].join('\n');
}

export function exportInterventionsCsv(interventions: readonly PreventiveIntervention[]): string {
  const headers = [
    'Intervention ID',
    'Status',
    'Department',
    'Ward',
    'Cluster',
    'Diagnosed Root Cause',
    'Preventive Action',
    'Assigned Officer',
    'Effort Tier',
    'Target Date',
    'Projected Reduction %',
    'Est. Quarterly Prevented',
    'Before Repeat Rate %',
    'After Repeat Rate %',
    'Officer Notes',
  ];
  const escape = (val: string | number | null): string =>
    `"${String(val ?? '').replace(/"/g, '""')}"`;

  const rows = interventions.map((item) =>
    [
      item.id,
      item.status,
      item.department,
      item.ward,
      item.clusterLabel,
      item.rootCauseTitle,
      item.title,
      item.assignedOfficer || item.recommendedOwner,
      item.effortTier,
      item.targetDate,
      item.projectedReductionPct,
      item.estimatedQuarterlyPrevented,
      item.beforeRepeatRatePct,
      item.afterRepeatRatePct ?? 'Pending',
      item.notes,
    ]
      .map(escape)
      .join(',')
  );

  return [headers.map(escape).join(','), ...rows].join('\n');
}

export function triggerFileDownload(content: string, filename: string, mimeType = 'text/csv;charset=utf-8;'): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
