import type { ApiJob, JobStatus } from '@/types/job.interface';

export type JobTabFilter =
  | 'Job Queue'
  | 'In Progress'
  | 'Redo Test'
  | 'Completed';

// A job's resolved tab bucket. Submitted/Closed jobs fall outside the four
// visible tabs, so they won't surface on the Job Management list screen.
export type JobTabStatus = JobTabFilter | 'Submitted' | 'Closed';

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
  status: JobTabStatus;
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
