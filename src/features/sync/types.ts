/** Which half of a run to perform — mirrors SyncMode on the backend. */
export type SyncMode = 'push' | 'pull' | 'full';

export type SyncRunStatus = 'IN_PROGRESS' | 'SUCCESS' | 'PARTIAL' | 'FAILED';

/** One persisted sync run — see Database_sync_arch_replan.md §10/§11. Replaces the old single-row cursor status. */
export interface ApiSyncRun {
  id: string;
  started_at: string;
  finished_at?: string | null;
  status: SyncRunStatus;
  pushed: Record<string, number>;
  pulled: Record<string, number>;
  error?: string | null;
}

export type SyncActivityPhase = 'pull' | 'push';
export type SyncActivityStatus = 'started' | 'completed' | 'failed' | 'skipped';

export interface SyncActivityEvent {
  phase: SyncActivityPhase;
  entityKey: string;
  status: SyncActivityStatus;
  message: string;
  count?: number;
  timestamp: string;
}

export interface SyncCompleteEvent {
  status: 'SUCCESS' | 'PARTIAL' | 'FAILED';
  pushed: Record<string, number>;
  pulled: Record<string, number>;
  error?: string;
  timestamp: string;
}
