import axiosInstance from '@/lib/axios';
import { ENDPOINTS } from '@/constants/endpoints';
import { unwrapData } from '@/lib/apiResponse';
import type { ApiEnvelope } from '@/types/api.types';
import type { ApiSyncRun } from '@/features/sync/types';

export const syncService = {
  trigger: async (): Promise<ApiSyncRun> => {
    const response = await axiosInstance.post<ApiEnvelope<ApiSyncRun>>(ENDPOINTS.SYNC.TRIGGER);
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
