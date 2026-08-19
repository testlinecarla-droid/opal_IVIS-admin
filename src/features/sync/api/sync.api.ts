import axiosInstance from '@/lib/axios';
import { ENDPOINTS } from '@/constants/endpoints';
import { unwrapData } from '@/lib/apiResponse';
import type { ApiEnvelope } from '@/types/api.types';
import type { ApiSyncRun, SyncMode } from '@/features/sync/types';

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
