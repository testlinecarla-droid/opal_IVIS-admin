export type SyncRunStatus = 'SUCCESS' | 'PARTIAL' | 'FAILED';

export interface ApiSyncStatus {
  last_pulled_at?: string | null;
  last_pushed_at?: string | null;
  last_sync_status?: SyncRunStatus | null;
  last_error?: string | null;
}

export interface ApiSyncTriggerResult {
  status: SyncRunStatus;
  pulled: Record<string, number>;
  pushed: Record<string, number>;
  error?: string;
}
