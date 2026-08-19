import axiosInstance from '@/lib/axios';
import { ENDPOINTS } from '@/constants/endpoints';
import { unwrapData } from '@/lib/apiResponse';
import type { ApiEnvelope } from '@/types/api.types';
import type { ApiSyncRun, SyncMode } from '@/features/sync/types';

/** 5 minutes — a full pull over a cold-started central server. */
const SYNC_REQUEST_TIMEOUT_MS = 5 * 60_000;

export const syncService = {
  /**
   * `push` sends this centre's transactions up, `pull` brings central's
   * masters down, `full` does both. The Sync Log page drives these explicitly;
   * the backend defaults to `full` for any caller that omits it.
   */
  trigger: async (mode: SyncMode = 'full'): Promise<ApiSyncRun> => {
    const response = await axiosInstance.post<ApiEnvelope<ApiSyncRun>>(
      ENDPOINTS.SYNC.TRIGGER,
      { mode },
      // The shared 15s default is sized for ordinary CRUD. A sync run holds
      // the request open for its whole duration — every chunk of every entity,
      // over the public internet, and central sleeps when idle so the first
      // call also pays a cold start. Timing out here does not stop the run: it
      // keeps going server-side and lands in Run History, while the operator
      // is told it failed. Long enough to outlast a real run instead.
      { timeout: SYNC_REQUEST_TIMEOUT_MS },
    );
    return unwrapData(response);
  },

  getStatus: async (): Promise<ApiSyncRun | null> => {
    const response = await axiosInstance.get<ApiEnvelope<ApiSyncRun | null>>(ENDPOINTS.SYNC.STATUS);
    return unwrapData(response);
  },

  getRuns: async (): Promise<ApiSyncRun[]> => {
    const response = await axiosInstance.get<ApiEnvelope<ApiSyncRun[]>>(ENDPOINTS.SYNC.RUNS);
    return unwrapData(response);
  },
};
