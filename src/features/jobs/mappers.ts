import type { ApiJob } from '@/types/job.interface';
import { formatDateTime } from '@/utils/format';
import type { JobDetailView, JobListItem, JobTabStatus } from './types';

function getCentreName(row: ApiJob): string {
  return row.centre?.name ?? row.center?.name ?? '—';
}

/**
 * Resolve the UI tab for a job. Pass/Fail/Redo is an `overall_result` (not a
 * status), so a job needing a redo surfaces under the "Redo Test" tab regardless
 * of its lifecycle status; otherwise the tab mirrors the job's lifecycle status.
 */
export function mapJobToTab(row: ApiJob): JobTabStatus {
  if (row.overall_result === 'Redo') return 'Redo Test';
  switch (row.status) {
    case 'In Progress':
      return 'In Progress';
    case 'Completed':
      return 'Completed';
    case 'Submitted':
      return 'Submitted';
    case 'Closed':
      return 'Closed';
    case 'Pending':
    default:
      return 'Job Queue';
  }
}

export function toJobListItem(row: ApiJob): JobListItem {
  const tabStatus = mapJobToTab(row);
  return {
    id: row.id,
    displayId: `#J${String(row.job_id).padStart(2, '0')}`,
    vehicle: row.vehicleRecord?.plate_number ?? '—',
    customer: row.customer?.name ?? '—',
    source: row.source || '-',
    center: getCentreName(row),
    line: row.line?.name ?? '—',
    ropApiStatus: row.overall_result ?? '-',
    created: formatDateTime(row.created_at),
    status: tabStatus,
    rawStatus: row.status,
    raw: row,
  };
}

export function toJobDetailView(row: ApiJob): JobDetailView {
  return {
    id: row.id,
    displayId: `#J${String(row.job_id).padStart(2, '0')}`,
    vehicle: row.vehicleRecord?.plate_number ?? '—',
    customer: row.customer?.name ?? '—',
    center: getCentreName(row),
    line: row.line?.name ?? '—',
    created: formatDateTime(row.created_at),
    status: row.status,
    raw: row,
  };
}
