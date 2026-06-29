import type { ApiJob, JobStatus } from '@/types/job.interface';

export type JobTabFilter =
  | 'Pending'
  | 'In Progress'
  | 'Completed'
  | 'Redo Test'
  | 'Submitted'
  | 'Closed';

export interface JobListItem {
  id: string;
  displayId: string;
  vehicle: string;
  customer: string;
  source: string;
  center: string;
  line: string;
  ropApiStatus: string;
  created: string;
  status: JobTabFilter;
  rawStatus: JobStatus;
  raw: ApiJob;
}

export interface JobDetailView {
  id: string;
  displayId: string;
  vehicle: string;
  customer: string;
  center: string;
  line: string;
  created: string;
  status: string;
  raw: ApiJob;
}
